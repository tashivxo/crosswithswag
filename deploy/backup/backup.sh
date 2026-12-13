#!/usr/bin/env bash
# Dump (or ship) the live `swag` Postgres database, encrypt with age, upload to R2.
# Usage:
#   backup.sh                     nightly dump → daily/weekly/monthly
#   backup.sh /path/to/file.dump  ship an existing dump → predeploy/
#   backup.sh --ship-existing     ship every dump in BACKUP_DIR exactly once
set -euo pipefail
set +x
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

if [[ "$DB_NAME" == "swag_sandbox" ]]; then
  die "refusing to dump swag_sandbox (out of scope)"
fi

WORK=""
cleanup() {
  if [[ -n "$WORK" && -d "$WORK" ]]; then
    rm -rf "$WORK"
  fi
}
trap cleanup EXIT

prepare_work() {
  WORK="$(mktemp -d "${TMPDIR:-/tmp}/swag-backup.XXXXXX")"
  chmod 700 "$WORK"
  # Empty rclone config file — credentials travel only via RCLONE_CONFIG_R2_* env vars.
  : >"$WORK/rclone.conf"
  chmod 600 "$WORK/rclone.conf"
  export RCLONE_CONFIG="$WORK/rclone.conf"
}

dump_live() {
  local dest="$1"
  local tmp="$dest.tmp"
  log "dumping $DB_NAME from $CONTAINER (read-only)"
  docker exec "$CONTAINER" sh -c \
    "PGOPTIONS='-c default_transaction_read_only=on' pg_dump -Fc -U \"\$POSTGRES_USER\" -d $(printf '%q' "$DB_NAME")" \
    >"$tmp"
  [[ -s "$tmp" ]] || die "pg_dump produced an empty file"
  mv "$tmp" "$dest"
}

encrypt_dump() {
  local src="$1" dest="$2"
  [[ -s "$RECIPIENT" ]] || die "age recipient public key is missing or empty"
  grep -q '^age1' "$RECIPIENT" || die "age recipient file must contain an age1... public key"
  local tmp="$dest.tmp"
  age -R "$RECIPIENT" -o "$tmp" -- "$src"
  [[ -s "$tmp" ]] || die "age produced an empty ciphertext"
  mv "$tmp" "$dest"
}

write_sha256() {
  local src="$1" dest="$2"
  local named="${3:-$(basename "$src")}"
  local hash
  hash="$(sha256sum "$src" | awk '{print $1}')"
  printf '%s  %s\n' "$hash" "$named" >"$dest.tmp"
  mv "$dest.tmp" "$dest"
}

# Open the dump once and copy from that fd so a later symlink swap is not hashed/encrypted.
ship_encrypted() {
  local dump="$1"
  shift
  local prefixes=("$@")
  local stem enc sha prefix fd copy path_id fd_id
  stem="$(basename "$dump" .dump)"
  enc="$WORK/${stem}.dump.age"
  sha="$WORK/${stem}.dump.sha256"
  copy="$WORK/${stem}.dump.fdcopy"
  exec {fd}<"$dump" || die "cannot open dump"
  if [[ ! -f /proc/self/fd/${fd} ]]; then
    exec {fd}<&-
    die "dump fd is not a regular file"
  fi
  path_id="$(stat -c '%d:%i' -- "$dump")"
  fd_id="$(stat -L -c '%d:%i' "/proc/self/fd/${fd}")"
  if [[ "$path_id" != "$fd_id" ]]; then
    exec {fd}<&-
    die "dump path changed after open"
  fi
  cat <&"$fd" >"$copy"
  exec {fd}<&-
  [[ -s "$copy" ]] || die "dump is empty"
  write_sha256 "$copy" "$sha" "${stem}.dump"
  encrypt_dump "$copy" "$enc"
  rm -f "$copy"
  export_rclone_env
  for prefix in "${prefixes[@]}"; do
    log "uploading to ${REMOTE_NAME}:${BUCKET}/${prefix}/"
    upload_and_verify "$enc" "$(remote_path "$prefix" "${stem}.dump.age")"
    upload_and_verify "$sha" "$(remote_path "$prefix" "${stem}.dump.sha256")"
  done
  # Ciphertext can go; plaintext must not remain in WORK (trap also removes WORK).
  rm -f "$enc" "$sha"
}

nightly() {
  prepare_work
  local stamp dump
  stamp="$(utc_stamp)"
  dump="$WORK/swag-${stamp}.dump"
  dump_live "$dump"
  local prefixes=()
  mapfile -t prefixes < <(nightly_prefixes)
  ship_encrypted "$dump" "${prefixes[@]}"
  rm -f "$dump"
  log "nightly backup shipped (${prefixes[*]})"
}

# Sudoers `swag-*.dump` is not a sandbox (`*` matches `/` and spaces). Require a
# regular file (not a symlink/dir) then resolve and require it directly under BACKUP_DIR.
validate_dump_path() {
  local dump="$1"
  local dump_real dir_real base
  local name_re='^swag-[A-Za-z0-9T._-]+\.dump$'
  [[ -n "$dump" ]] || die "dump path is empty"
  [[ ! -L "$dump" ]] || die "dump path is a symlink"
  [[ -f "$dump" ]] || die "dump is not a regular file"
  command -v realpath >/dev/null 2>&1 || die "realpath is required to validate dump paths"
  dump_real="$(realpath -e -- "$dump")" || die "dump not found: ${dump}"
  dir_real="$(realpath -e -- "$BACKUP_DIR")" || die "BACKUP_DIR does not exist: ${BACKUP_DIR}"
  [[ "$(dirname "$dump_real")" == "$dir_real" ]] || die "dump must be directly under ${dir_real}"
  [[ ! -L "$dump_real" ]] || die "resolved dump path is a symlink"
  [[ -f "$dump_real" ]] || die "resolved dump is not a regular file"
  base="$(basename "$dump_real")"
  [[ "$base" =~ $name_re ]] || die "dump basename must match ${name_re}: ${base}"
  [[ -s "$dump_real" ]] || die "dump is empty"
  printf '%s\n' "$dump_real"
}

ship_file() {
  local dump
  dump="$(validate_dump_path "$1")"
  prepare_work
  ship_encrypted "$dump" predeploy
  mark_shipped "$(basename "$dump")"
  log "predeploy dump shipped: $(basename "$dump")"
}

ship_existing() {
  prepare_work
  export_rclone_env
  mkdir -p "$BACKUP_DIR"
  local f dump base count=0
  shopt -s nullglob
  for f in "$BACKUP_DIR"/swag-*.dump; do
    dump="$(validate_dump_path "$f")"
    base="$(basename "$dump")"
    if already_shipped "$base"; then
      log "already shipped: $base"
      continue
    fi
    ship_encrypted "$dump" predeploy
    mark_shipped "$base"
    count=$((count + 1))
  done
  log "ship-existing complete ($count new)"
}

main() {
  acquire_lock
  if [[ $# -ge 1 && -z "$1" ]]; then
    die "empty dump path"
  fi
  case "${1:-}" in
    -h | --help)
      [[ $# -eq 1 ]] || die "unexpected extra arguments"
      printf 'usage: backup.sh [--ship-existing | <file.dump>]\n'
      exit 0
      ;;
    --ship-existing)
      [[ $# -eq 1 ]] || die "unexpected extra arguments"
      if skip_if_r2_unconfigured; then
        exit 0
      fi
      ship_existing
      ;;
    "")
      if skip_if_r2_unconfigured; then
        exit 0
      fi
      nightly
      ;;
    -*)
      die "unknown option: $1"
      ;;
    *)
      [[ $# -eq 1 ]] || die "unexpected extra arguments"
      if skip_if_r2_unconfigured; then
        exit 0
      fi
      ship_file "$1"
      ;;
  esac
}

main "$@"

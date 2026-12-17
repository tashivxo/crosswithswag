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
  if [[ ! -s "$copy" ]]; then
    exec {fd}<&-
    die "dump is empty"
  fi
  # Hash the held inode via /proc/self/fd so a post-open path swap cannot
  # change the sidecar. Reopening "$dump" (or "$copy") by path turns the
  # post-open swap test red.
  write_sha256 "/proc/self/fd/${fd}" "$sha" "${stem}.dump"
  exec {fd}<&-
  encrypt_dump "$copy" "$enc"
  rm -f "$copy"
  export_rclone_env
  for prefix in "${prefixes[@]}"; do
    log "uploading to ${REMOTE_NAME}:${BUCKET}/${prefix}/"
    # Sidecar first so a failed upload cannot leave an orphan .age.
    upload_and_verify "$sha" "$(remote_path "$prefix" "${stem}.dump.sha256")"
    upload_and_verify "$enc" "$(remote_path "$prefix" "${stem}.dump.age")"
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

# An explicit dump path is not a sandbox even if a caller globs `swag-*.dump`
# (`*` matches `/` and spaces). Sudoers only permits `--ship-existing`. Require a
# regular file (not a symlink/dir) then resolve and require it directly under BACKUP_DIR.
# Prints the resolved path (0), a reason (1), or nothing for a quiet empty skip (2).
inspect_dump_candidate() {
  local dump="$1"
  local dump_real dir_real base
  local name_re='^swag-[A-Za-z0-9T._-]+\.dump$'
  if [[ -z "$dump" ]]; then
    printf '%s\n' "dump path is empty"
    return 1
  fi
  if [[ -L "$dump" ]]; then
    printf '%s\n' "dump path is a symlink"
    return 1
  fi
  if [[ ! -f "$dump" ]]; then
    printf '%s\n' "dump is not a regular file"
    return 1
  fi
  if [[ ! -s "$dump" ]]; then
    return 2
  fi
  if ! command -v realpath >/dev/null 2>&1; then
    printf '%s\n' "realpath is required to validate dump paths"
    return 1
  fi
  dump_real="$(realpath -e -- "$dump")" || {
    printf '%s\n' "dump not found: ${dump}"
    return 1
  }
  dir_real="$(realpath -e -- "$BACKUP_DIR")" || {
    printf '%s\n' "BACKUP_DIR does not exist: ${BACKUP_DIR}"
    return 1
  }
  if [[ "$(dirname "$dump_real")" != "$dir_real" ]]; then
    printf '%s\n' "dump must be directly under ${dir_real}"
    return 1
  fi
  if [[ -L "$dump_real" ]]; then
    printf '%s\n' "resolved dump path is a symlink"
    return 1
  fi
  if [[ ! -f "$dump_real" ]]; then
    printf '%s\n' "resolved dump is not a regular file"
    return 1
  fi
  base="$(basename "$dump_real")"
  if [[ ! "$base" =~ $name_re ]]; then
    printf '%s\n' "dump basename must match ${name_re}: ${base}"
    return 1
  fi
  if [[ ! -s "$dump_real" ]]; then
    return 2
  fi
  printf '%s\n' "$dump_real"
  return 0
}

validate_dump_path() {
  local dump="$1"
  local resolved rc=0
  resolved="$(inspect_dump_candidate "$dump")" && rc=0 || rc=$?
  case "$rc" in
    0)
      printf '%s\n' "$resolved"
      ;;
    2)
      die "dump is empty"
      ;;
    *)
      die "${resolved:-dump path is invalid}"
      ;;
  esac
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
  local f dump base count=0 failed=0 skipped=0 rc
  shopt -s nullglob
  for f in "$BACKUP_DIR"/swag-*.dump; do
    rc=0
    dump="$(inspect_dump_candidate "$f")" && rc=0 || rc=$?
    if [[ "$rc" -eq 2 ]]; then
      continue
    fi
    if [[ "$rc" -ne 0 ]]; then
      warn "skipping ${f}: ${dump}"
      skipped=$((skipped + 1))
      continue
    fi
    base="$(basename "$dump")"
    if already_shipped "$base"; then
      log "already shipped: $base"
      continue
    fi
    # Subshell so die/exit on one valid dump does not abort the rest.
    # Clear EXIT so the inherited WORK cleanup trap does not wipe the parent.
    if (
      trap - EXIT
      ship_encrypted "$dump" predeploy
    ); then
      mark_shipped "$base"
      count=$((count + 1))
    else
      failed=1
      warn "failed to ship ${base}"
    fi
  done
  log "ship-existing complete ($count new)"
  if [[ "$skipped" -gt 0 ]]; then
    warn "skipped ${skipped} invalid dump(s) (symlink, non-regular, or bad name)"
  fi
  if [[ "$failed" -ne 0 ]]; then
    die "one or more valid dumps failed to ship"
  fi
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

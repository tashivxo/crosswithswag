#!/usr/bin/env bash
# Retain 7 daily, 4 weekly, 6 monthly, and the 10 latest predeploy objects.
# Deletes only objects matching the swag-*.dump.age naming pattern.
# Usage: prune.sh [--dry-run]
set -euo pipefail
set +x
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

DRY_RUN=0
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=1
  shift
elif [[ -n "${1:-}" ]]; then
  die "usage: prune.sh [--dry-run]"
fi

if skip_if_r2_unconfigured; then
  exit 0
fi

acquire_lock
export_rclone_env
WORK="$(mktemp -d "${TMPDIR:-/tmp}/swag-prune.XXXXXX")"
chmod 700 "$WORK"
: >"$WORK/rclone.conf"
chmod 600 "$WORK/rclone.conf"
export RCLONE_CONFIG="$WORK/rclone.conf"
trap 'rm -rf "$WORK"' EXIT

delete_pair() {
  local prefix="$1" age_name="$2"
  local stem sha_name dest_age dest_sha listing has_sidecar
  stem="${age_name%.age}"
  sha_name="${stem}.sha256"
  dest_age="$(remote_path "$prefix" "$age_name")"
  dest_sha="$(remote_path "$prefix" "$sha_name")"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "would delete ${prefix}/${age_name}"
    log "would delete ${prefix}/${sha_name}"
    return 0
  fi
  # Check the sidecar first so a listing error cannot leave an orphan .age
  # half-deleted. rclone 1.60.1 pretty-prints an empty listing as '[' and ']'
  # on separate lines, not `[]`. Require Name or Path to equal the sidecar
  # basename so an object at <sidecar>/Name cannot count as present. An
  # orphan .age with no sidecar is still deleted (confirmed-absent sidecar).
  listing="$(rclone lsjson "$dest_sha")"
  has_sidecar=0
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" =~ \"Name\":[[:space:]]*\"([^\"]+)\" && "${BASH_REMATCH[1]}" == "$sha_name" ]]; then
      has_sidecar=1
      break
    fi
    if [[ "$line" =~ \"Path\":[[:space:]]*\"([^\"]+)\" && "${BASH_REMATCH[1]}" == "$sha_name" ]]; then
      has_sidecar=1
      break
    fi
  done <<<"$listing"
  rclone deletefile "$dest_age"
  if [[ "$has_sidecar" -eq 1 ]]; then
    rclone deletefile "$dest_sha"
  fi
  log "deleted ${prefix}/${age_name}"
}

prune_prefix() {
  local prefix="$1" keep="$2" pattern="$3"
  local -a names=()
  local listing name i
  listing="$(rclone lsf "$(printf '%s:%s/%s/' "$REMOTE_NAME" "$BUCKET" "$prefix")")"
  if [[ -z "$listing" ]]; then
    log "nothing in ${prefix}/"
    return 0
  fi
  mapfile -t names < <(printf '%s\n' "$listing" | grep -E "$pattern" | sort -r || true)
  if [[ "${#names[@]}" -eq 0 || -z "${names[0]:-}" ]]; then
    return 0
  fi
  i=0
  for name in "${names[@]}"; do
    i=$((i + 1))
    if ((i > keep)); then
      delete_pair "$prefix" "$name"
    fi
  done
}

if [[ "$DRY_RUN" -eq 1 ]]; then
  log "dry-run: no objects will be deleted"
fi

prune_prefix daily "$KEEP_DAILY" "$PATTERN_NIGHTLY"
prune_prefix weekly "$KEEP_WEEKLY" "$PATTERN_NIGHTLY"
prune_prefix monthly "$KEEP_MONTHLY" "$PATTERN_NIGHTLY"
prune_prefix predeploy "$KEEP_PREDEPLOY" "$PATTERN_PREDEPLOY"

log "prune complete"

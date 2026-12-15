#!/usr/bin/env bash
# Shared helpers for off-site DB backup scripts. Source, do not execute.
# Never print secret values. Never enable xtrace while credentials are in env.
# shellcheck shell=bash disable=SC2034
set -euo pipefail
set +x
umask 077

ETC="${SWAG_BACKUP_ETC:-/etc/crosswithswag/backup}"
BACKUP_DIR="${SWAG_BACKUP_DIR:-/opt/crosswithswag-backups}"
LOCK="${SWAG_BACKUP_LOCK:-/run/lock/crosswithswag-db-backup.lock}"
SHIPPED="${SWAG_BACKUP_SHIPPED:-$BACKUP_DIR/.shipped}"
R2_ENV="${SWAG_BACKUP_R2_ENV:-$ETC/r2.env}"
RECIPIENT="${SWAG_BACKUP_RECIPIENT:-$ETC/age-recipient.txt}"
ALERT_ENV="${SWAG_BACKUP_ALERT_ENV:-$ETC/alert.env}"
BUCKET="${SWAG_BACKUP_R2_BUCKET:-crosswithswag-db-backups}"
CONTAINER="${SWAG_BACKUP_DB_CONTAINER:-swag-postgres}"
DB_NAME="${SWAG_BACKUP_DB_NAME:-swag}"
TZ_NAME="${SWAG_BACKUP_TZ:-Africa/Johannesburg}"
REMOTE_NAME="${SWAG_BACKUP_R2_REMOTE:-r2}"

KEEP_DAILY="${SWAG_BACKUP_KEEP_DAILY:-7}"
KEEP_WEEKLY="${SWAG_BACKUP_KEEP_WEEKLY:-4}"
KEEP_MONTHLY="${SWAG_BACKUP_KEEP_MONTHLY:-6}"
KEEP_PREDEPLOY="${SWAG_BACKUP_KEEP_PREDEPLOY:-10}"

PATTERN_NIGHTLY='^swag-[0-9]{8}T[0-9]{6}Z\.dump\.age$'
PATTERN_PREDEPLOY='^swag-[0-9]{8}T[0-9]{6}Z-pre-[0-9a-f]+\.dump\.age$'

log() { printf '[swag-backup] %s\n' "$*"; }
warn() { printf '[swag-backup] WARNING: %s\n' "$*" >&2; }
die() {
  printf '[swag-backup] ERROR: %s\n' "$*" >&2
  exit 1
}

# Temporary escape hatch: missing or empty R2 credentials. Returns 0 if we should skip.
r2_credentials_ready() {
  set +x
  if [[ ! -f "$R2_ENV" ]]; then
    return 1
  fi
  local account key secret
  account="$(r2_env_get R2_ACCOUNT_ID)"
  key="$(r2_env_get R2_ACCESS_KEY_ID)"
  secret="$(r2_env_get R2_SECRET_ACCESS_KEY)"
  [[ -n "$account" && -n "$key" && -n "$secret" ]]
}

r2_env_get() {
  set +x
  local want="$1" line key value
  [[ -f "$R2_ENV" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    case "$line" in
      '' | \#*) continue ;;
    esac
    key="${line%%=*}"
    value="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"
    key="${key#"${key%%[![:space:]]*}"}"
    if [[ "$key" == "$want" ]]; then
      printf '%s' "$value"
      return 0
    fi
  done <"$R2_ENV"
}

skip_if_r2_unconfigured() {
  if r2_credentials_ready; then
    return 1
  fi
  warn "$R2_ENV is absent or has empty R2_* keys; skipping off-site backup (temporary escape hatch until keys are installed)."
  return 0
}

# Load R2 credentials into rclone env vars only. Never writes a config that contains secrets.
# Flags are bound to SWAG_BACKUP_R2_REMOTE (default r2), not a hardcoded name.
export_rclone_env() {
  set +x
  r2_credentials_ready || die "R2 credentials are not ready"
  local account key secret prefix
  [[ -n "$REMOTE_NAME" ]] || die "SWAG_BACKUP_R2_REMOTE is empty"
  prefix="$(printf '%s' "$REMOTE_NAME" | tr '[:lower:]' '[:upper:]')"
  [[ "$prefix" =~ ^[A-Z0-9_]+$ ]] || die "invalid rclone remote name: ${REMOTE_NAME}"
  account="$(r2_env_get R2_ACCOUNT_ID)"
  key="$(r2_env_get R2_ACCESS_KEY_ID)"
  secret="$(r2_env_get R2_SECRET_ACCESS_KEY)"
  export "RCLONE_CONFIG_${prefix}_TYPE=s3"
  export "RCLONE_CONFIG_${prefix}_PROVIDER=Cloudflare"
  export "RCLONE_CONFIG_${prefix}_ACCESS_KEY_ID=$key"
  export "RCLONE_CONFIG_${prefix}_SECRET_ACCESS_KEY=$secret"
  export "RCLONE_CONFIG_${prefix}_ENDPOINT=https://${account}.r2.cloudflarestorage.com"
  export "RCLONE_CONFIG_${prefix}_NO_CHECK_BUCKET=true"
  # rclone 1.60 HEADs the new object with ?versionId= after PUT; R2 does not
  # implement object versioning and returns 501 NotImplemented. The upload
  # already succeeded, so the retry looks like a pass. Skip that HEAD.
  export "RCLONE_CONFIG_${prefix}_NO_HEAD=true"
  export "RCLONE_CONFIG_${prefix}_ACL=private"
  unset account key secret prefix
}

acquire_lock() {
  local dir
  dir="$(dirname "$LOCK")"
  mkdir -p "$dir"
  exec 9>"$LOCK"
  flock -n 9 || die "another backup run holds $LOCK"
}

utc_stamp() {
  date -u +%Y%m%dT%H%M%SZ
}

# Print destination prefixes for a nightly dump (one per line): daily, plus weekly on Sunday, monthly on the 1st.
# Date selection uses Africa/Johannesburg so the 02:00 SAST timer lands on the intended calendar day.
nightly_prefixes() {
  local now="${SWAG_BACKUP_NOW:-now}"
  local dow dom
  dow="$(TZ="$TZ_NAME" date -d "$now" +%u)"
  dom="$(TZ="$TZ_NAME" date -d "$now" +%d)"
  printf '%s\n' daily
  if [[ "$dow" == "7" ]]; then
    printf '%s\n' weekly
  fi
  if [[ "$dom" == "01" ]]; then
    printf '%s\n' monthly
  fi
}

remote_path() {
  local prefix="$1" name="$2"
  printf '%s:%s/%s/%s' "$REMOTE_NAME" "$BUCKET" "$prefix" "$name"
}

# copyto + integrity verify. Single-part R2 objects have an MD5 ETag; multipart
# uploads do not, so those fall back to size. Destination is the rclone remote
# path (no secrets). Logs which verify mode ran. Warns when hashsum errors, or
# when size-fallback ETag is not multipart (no -N suffix).
upload_and_verify() {
  set +x
  local src="$1" dest="$2"
  local local_size remote_size local_md5 remote_md5 hash_line listing="" etag=""
  local hashsum_rc=0 lsjson_rc=0
  [[ -s "$src" ]] || die "refusing to upload empty file"
  rclone copyto "$src" "$dest"

  remote_md5=""
  hash_line="$(rclone hashsum MD5 "$dest")" || hashsum_rc=$?
  if [[ "$hashsum_rc" -ne 0 ]]; then
    warn "rclone hashsum MD5 errored (exit ${hashsum_rc})"
  fi
  remote_md5="$(printf '%s\n' "$hash_line" | awk 'NF {print $1; exit}')"
  if [[ ! "$remote_md5" =~ ^[0-9a-fA-F]{32}$ ]]; then
    remote_md5=""
    listing="$(rclone lsjson --hash "$dest")" || lsjson_rc=$?
    if [[ "$lsjson_rc" -ne 0 ]]; then
      warn "rclone lsjson --hash errored (exit ${lsjson_rc})"
      listing=""
    fi
    # rclone lsjson --hash writes lowercase "md5"; match case-insensitively.
    remote_md5="$(printf '%s\n' "$listing" | tr '[:upper:]' '[:lower:]' | sed -n 's/.*"md5":[[:space:]]*"\([0-9a-f]\{32\}\)".*/\1/p' | head -n1)"
  fi
  if [[ "$remote_md5" =~ ^[0-9a-fA-F]{32}$ ]]; then
    local_md5="$(md5sum -- "$src" | awk '{print $1}')"
    remote_md5="$(printf '%s' "$remote_md5" | tr 'A-F' 'a-f')"
    local_md5="$(printf '%s' "$local_md5" | tr 'A-F' 'a-f')"
    if [[ "$local_md5" != "$remote_md5" ]]; then
      die "upload verify failed (md5 mismatch)"
    fi
    log "upload verify mode: md5"
    return 0
  fi

  etag="$(printf '%s\n' "$listing" | tr '[:upper:]' '[:lower:]' | sed -n 's/.*"etag":[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
  etag="${etag#\"}"
  etag="${etag%\"}"
  if [[ ! "$etag" =~ -[0-9]+$ ]]; then
    warn "falling back to size verify for object whose ETag is not multipart${etag:+ (${etag})}"
  fi
  log "upload verify mode: size"

  local_size="$(wc -c <"$src" | tr -d ' ')"
  remote_size="$(rclone lsjson "$dest" | sed -n 's/.*"Size":[[:space:]]*\([0-9][0-9]*\).*/\1/p' | head -n1)"
  if [[ -z "$remote_size" || "$remote_size" != "$local_size" ]]; then
    die "upload verify failed (size mismatch or missing object)"
  fi
}

mark_shipped() {
  local base="$1"
  local tmp dir
  dir="$(dirname "$SHIPPED")"
  mkdir -p "$dir"
  tmp="$(mktemp "$SHIPPED.XXXXXX")"
  if [[ -f "$SHIPPED" ]]; then
    cat "$SHIPPED" >"$tmp"
  fi
  printf '%s\n' "$base" >>"$tmp"
  mv "$tmp" "$SHIPPED"
}

already_shipped() {
  local base="$1"
  [[ -f "$SHIPPED" ]] && grep -Fxq "$base" "$SHIPPED"
}

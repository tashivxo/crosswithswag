#!/usr/bin/env bash
# Idempotent installer for off-site DB backup units, tools, and directories.
# Uses sudo. Never prints secret values. Does not write R2 keys or age private keys.
set -euo pipefail
set +x
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${SWAG_BACKUP_INSTALL_DIR:-/usr/local/lib/crosswithswag/backup}"
ETC="${SWAG_BACKUP_ETC:-/etc/crosswithswag/backup}"
BACKUP_DIR="${SWAG_BACKUP_DIR:-/opt/crosswithswag-backups}"
SYSTEMD_DIR="${SWAG_BACKUP_SYSTEMD_DIR:-/etc/systemd/system}"
SUDOERS_FILE="${SWAG_BACKUP_SUDOERS_FILE:-/etc/sudoers.d/crosswithswag-backup}"
DEPLOY_USER="${SWAG_BACKUP_DEPLOY_USER:-deploy}"
SUDOERS_TMP=""

if [[ "$(id -u)" -eq 0 ]]; then
  run() { "$@"; }
else
  run() { sudo "$@"; }
fi

log() { printf '[swag-backup-install] %s\n' "$*"; }

install_pkg_if_missing() {
  local cmd="$1" pkg="$2"
  if command -v "$cmd" >/dev/null 2>&1; then
    log "$cmd already present"
    return 0
  fi
  log "installing package $pkg"
  run apt-get update -qq
  # As root, run() execs args directly — `DEBIAN_FRONTEND=... apt-get` is not a command.
  run env DEBIAN_FRONTEND=noninteractive apt-get install -y "$pkg"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    printf '[swag-backup-install] ERROR: %s is not on PATH after installing package %s\n' "$cmd" "$pkg" >&2
    exit 1
  fi
}

install_pkg_if_missing age age
install_pkg_if_missing rclone rclone

log "directories $ETC (700) and $DEST"
run install -d -m 700 "$ETC"
run install -d -m 755 "$DEST"
run install -d -m 700 "$BACKUP_DIR"

if ! run test -f "$ETC/r2.env"; then
  log "creating empty r2.env (mode 600); fill R2_* keys over SSH, do not paste them here"
  run install -m 600 /dev/null "$ETC/r2.env"
fi
if ! run test -f "$ETC/alert.env"; then
  run install -m 600 "$SCRIPT_DIR/alert.env.example" "$ETC/alert.env"
fi
if ! run test -f "$ETC/age-recipient.txt"; then
  log "creating empty age-recipient.txt; replace with the age1... public key only"
  run install -m 644 /dev/null "$ETC/age-recipient.txt"
fi

for f in lib.sh backup.sh prune.sh restore-test.sh alert.sh; do
  run install -m 755 "$SCRIPT_DIR/$f" "$DEST/$f"
done

if [[ -d "$SYSTEMD_DIR" ]]; then
  for u in "$SCRIPT_DIR"/systemd/*; do
    [[ -f "$u" ]] || continue
    run install -m 644 "$u" "$SYSTEMD_DIR/$(basename "$u")"
  done
  if command -v systemctl >/dev/null 2>&1; then
    run systemctl daemon-reload
    run systemctl enable --now swag-db-backup.timer
    run systemctl enable --now swag-db-prune.timer
    run systemctl enable --now swag-db-restore-test.timer
  fi
fi

# Let the deploy user ship leftover dumps as root so r2.env can stay mode 600.
# Validate the temp file before installing it; a bad drop-in in sudoers.d is live immediately.
# Only `--ship-existing` is permitted. sudo-rs / visudo-rs reject wildcards in
# command arguments, so a `$BACKUP_DIR/swag-*.dump` rule cannot be installed.
# Nothing in deploy/ or .github/workflows/ needs `sudo backup.sh <path>`.
cleanup_sudoers_tmp() { rm -f "${SUDOERS_TMP:-}"; }
if [[ -d "$(dirname "$SUDOERS_FILE")" ]]; then
  command -v visudo >/dev/null 2>&1 || {
    printf '[swag-backup-install] ERROR: visudo is required to install %s\n' "$SUDOERS_FILE" >&2
    exit 1
  }
  SUDOERS_TMP="$(mktemp)"
  trap cleanup_sudoers_tmp EXIT
  {
    printf '%s\n' "# Managed by deploy/backup/install.sh — deploy may ship dumps without reading r2.env"
    printf '%s\n' "${DEPLOY_USER} ALL=(root) NOPASSWD: ${DEST}/backup.sh --ship-existing"
  } >"$SUDOERS_TMP"
  visudo -cf "$SUDOERS_TMP" >/dev/null
  run install -m 440 "$SUDOERS_TMP" "$SUDOERS_FILE"
  cleanup_sudoers_tmp
  trap - EXIT
fi

log "installed units and scripts."
log "one-time: put the age public recipient in $ETC/age-recipient.txt"
log "one-time: fill $ETC/r2.env with R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (never commit)"
log "one-time: fill $ETC/alert.env with RESEND_API_KEY and ALERT_TO"
log "private age key must never be copied to this host"

#!/usr/bin/env bash
# Email the owner via Resend when a backup systemd unit fails.
# Usage: alert.sh <failed-unit-name>
# Reads RESEND_API_KEY and ALERT_TO from alert.env. Never prints those values.
# Missing key: log loudly and exit 0 (do not crash the OnFailure chain).
set -euo pipefail
set +x
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

UNIT="${1:-unknown-unit}"

journal() {
  printf '[swag-backup-alert] %s\n' "$*" >&2
  if command -v logger >/dev/null 2>&1; then
    logger -t swag-backup-alert -- "$*" || true
  fi
}

alert_env_get() {
  set +x
  local want="$1" line key value
  [[ -f "$ALERT_ENV" ]] || return 0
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
  done <"$ALERT_ENV"
}

if [[ ! -f "$ALERT_ENV" ]]; then
  journal "WARNING: $ALERT_ENV is missing; cannot email about ${UNIT} failure"
  exit 0
fi

KEY="$(alert_env_get RESEND_API_KEY)"
TO="$(alert_env_get ALERT_TO)"
FROM="$(alert_env_get ALERT_FROM)"
if [[ -z "$FROM" ]]; then
  FROM="swag-backups@crosswithswag.co.za"
fi

if [[ -z "$KEY" ]]; then
  journal "WARNING: RESEND_API_KEY is unset in alert.env; cannot email about ${UNIT} failure"
  exit 0
fi
if [[ -z "$TO" ]]; then
  journal "WARNING: ALERT_TO is unset in alert.env; cannot email about ${UNIT} failure"
  exit 0
fi

HDR="$(mktemp "${TMPDIR:-/tmp}/swag-alert-hdr.XXXXXX")"
BODY="$(mktemp "${TMPDIR:-/tmp}/swag-alert-body.XXXXXX")"
trap 'rm -f "$HDR" "$BODY"' EXIT
chmod 600 "$HDR" "$BODY"
printf 'Authorization: Bearer %s\n' "$KEY" >"$HDR"
unset KEY

HOST="$(hostname -f 2>/dev/null || hostname || printf 'unknown-host')"
WHEN="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
python3 - "$BODY" "$FROM" "$TO" "$UNIT" "$HOST" "$WHEN" <<'PY'
import json, sys
body_path, sender, to, unit, host, when = sys.argv[1:7]
payload = {
    "from": sender,
    "to": [to],
    "subject": f"[swag-backup] FAILED: {unit}",
    "text": (
        f"Backup unit {unit} failed on {host} at {when} UTC.\n"
        "Check the journal: journalctl -u " + unit + " -n 100 --no-pager\n"
        "Do not paste secrets into email threads.\n"
    ),
}
with open(body_path, "w", encoding="utf-8") as fh:
    json.dump(payload, fh)
PY

journal "sending failure email for ${UNIT} (recipient not logged)"
if ! curl -fsS https://api.resend.com/emails \
  -H @"$HDR" \
  -H "Content-Type: application/json" \
  --data-binary @"$BODY" >/dev/null; then
  journal "WARNING: Resend API request failed for ${UNIT}"
  exit 0
fi
journal "failure email accepted for ${UNIT}"

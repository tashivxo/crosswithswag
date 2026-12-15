#!/usr/bin/env bash
# Fetch the latest daily backup, decrypt it, restore into a throwaway Postgres
# container, run sanity checks, and always remove the container.
# NEVER attaches to swag-postgres, swag_internal, swag_edge, or the live DB.
#
# Usage: restore-test.sh --identity /path/to/age-key
# The identity file is required at runtime and must not be stored on the VPS.
set -euo pipefail
set +x
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

IDENTITY="${SWAG_BACKUP_AGE_IDENTITY:-}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --identity)
      IDENTITY="${2:-}"
      shift 2
      ;;
    -h | --help)
      printf 'usage: restore-test.sh --identity /path/to/age-identity\n'
      exit 0
      ;;
    *)
      die "unknown option: $1"
      ;;
  esac
done

if skip_if_r2_unconfigured; then
  exit 0
fi

if [[ -z "$IDENTITY" || ! -f "$IDENTITY" ]]; then
  warn "age identity file not given (private key must not live on the VPS). Skipping restore test."
  warn "Run on an admin workstation: restore-test.sh --identity /path/to/key"
  exit 0
fi

NAME="swag-pg-restore-test-$$"
NET="swag-restore-test-$$"
WORK=""
PORT=""

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  if [[ -n "$WORK" && -d "$WORK" ]]; then
    rm -rf "$WORK"
  fi
}
trap cleanup EXIT

acquire_lock
export_rclone_env
WORK="$(mktemp -d "${TMPDIR:-/tmp}/swag-restore.XXXXXX")"
chmod 700 "$WORK"
: >"$WORK/rclone.conf"
chmod 600 "$WORK/rclone.conf"
export RCLONE_CONFIG="$WORK/rclone.conf"

log "listing latest daily backup"
latest=""
listing="$(rclone lsf "$(printf '%s:%s/daily/' "$REMOTE_NAME" "$BUCKET")")"
if [[ -n "$listing" ]]; then
  latest="$(printf '%s\n' "$listing" | grep -E "$PATTERN_NIGHTLY" | sort | tail -n1 || true)"
fi
[[ -n "$latest" ]] || die "no daily backups found to restore-test"

enc="$WORK/$latest"
dump="$WORK/${latest%.age}"
sha="$WORK/${latest%.age}.sha256"
rclone copyto "$(remote_path daily "$latest")" "$enc"
rclone copyto "$(remote_path daily "${latest%.age}.sha256")" "$sha" \
  || die "sha256 sidecar is missing or empty"
[[ -s "$enc" ]] || die "downloaded backup is empty"
[[ -s "$sha" ]] || die "sha256 sidecar is missing or empty"

log "decrypting (identity path not logged)"
age -d -i "$IDENTITY" -o "$dump" -- "$enc"
[[ -s "$dump" ]] || die "decrypt produced an empty dump"
rm -f "$enc"

if ! (cd "$WORK" && sha256sum -c -- "$(basename "$sha")"); then
  die "sha256 sidecar does not match decrypted dump"
fi

PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')"

log "starting throwaway postgres on 127.0.0.1:${PORT} (isolated network, not prod)"
docker network create --internal --label swag.restore-test=1 "$NET" >/dev/null
docker run -d \
  --name "$NAME" \
  --network "$NET" \
  --label swag.restore-test=1 \
  -p "127.0.0.1:${PORT}:5432" \
  -e POSTGRES_PASSWORD=restore-test-only \
  -e POSTGRES_USER=swag \
  -e POSTGRES_DB=swag \
  postgres:16 >/dev/null

# Wait via docker exec so we never talk to the live container.
ready=0
for _ in $(seq 1 30); do
  if docker exec "$NAME" pg_isready -U swag -d swag >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
[[ "$ready" -eq 1 ]] || die "throwaway postgres did not become ready"

docker cp "$dump" "$NAME:/tmp/restore.dump"
rm -f "$dump"
docker exec "$NAME" pg_restore -U swag -d swag --no-owner --role=swag /tmp/restore.dump

tables="$(docker exec "$NAME" psql -U swag -d swag -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'")"
[[ "${tables:-0}" -gt 0 ]] || die "restore sanity: public table count is 0"

for rel in orders products; do
  present="$(docker exec "$NAME" psql -U swag -d swag -Atc "SELECT to_regclass('public.${rel}')")"
  if [[ -n "$present" && "$present" != "" ]]; then
    rows="$(docker exec "$NAME" psql -U swag -d swag -Atc "SELECT count(*) FROM ${rel}")"
    log "sanity: ${rel} rows=${rows}"
  else
    log "sanity: ${rel} table not present (skipped)"
  fi
done

log "restore test passed (table count=${tables}); removing throwaway container"
# cleanup trap removes container, network, and workdir

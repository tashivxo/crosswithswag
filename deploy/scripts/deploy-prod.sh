#!/usr/bin/env bash
# Deploy <sha> (must be contained in origin/main) to the LIVE `api` service only.
# Never touches api-sandbox. Backs up the live DB first and rolls back on failed health.
# Usage: deploy-prod.sh <sha>     (DRY_RUN=1 prints commands instead of running them)
set -euo pipefail

# shellcheck source=deploy/scripts/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SHA="${1:-}"
require_sha "$SHA"
SHORT="${SHA:0:7}"

PROD_WT="${PROD_WT:-/opt/crosswithswag-prod}"
BACKUP_DIR="${BACKUP_DIR:-/opt/crosswithswag-backups}"
LIVE_URL="${LIVE_URL:-https://api.crosswithswag.co.za/actuator/health}"
IMAGE="swag-api:prod-$SHORT"

log "production deploy of $SHORT"

run git -C "$INFRA_DIR" fetch --prune origin main
if [ "$DRY_RUN" = "1" ]; then
  printf '+ git -C %s merge-base --is-ancestor %s origin/main\n' "$INFRA_DIR" "$SHA"
  [ "${DRY_RUN_ON_MAIN:-1}" = "1" ] || die "$SHA is not contained in origin/main; refusing to deploy"
else
  git -C "$INFRA_DIR" merge-base --is-ancestor "$SHA" origin/main ||
    die "$SHA is not contained in origin/main; refusing to deploy"
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="$BACKUP_DIR/swag-$STAMP-pre-$SHORT.dump"
run mkdir -p "$BACKUP_DIR"
if [ "$DRY_RUN" = "1" ]; then
  printf '+ docker exec swag-postgres sh -c %s > %s\n' \
    "'pg_dump -Fc -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\"'" "$BACKUP_FILE"
else
  (
    umask 077
    docker exec swag-postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >"$BACKUP_FILE"
  )
  [ -s "$BACKUP_FILE" ] || die "backup is empty: $BACKUP_FILE"
  log "backup written: $BACKUP_FILE"
fi

# Ship the pre-deploy dump off-site before recreating api (fail closed).
# Temporary escape hatch: if r2.env is absent, warn and continue so deploys
# keep working until R2 keys are installed. Do not weaken this once keys exist.
R2_ENV="${SWAG_BACKUP_R2_ENV:-/etc/crosswithswag/backup/r2.env}"
BACKUP_SH="${SWAG_BACKUP_SH:-$(dirname "${BASH_SOURCE[0]}")/../backup/backup.sh}"
INSTALLED_BACKUP_SH=/usr/local/lib/crosswithswag/backup/backup.sh
if [ "$DRY_RUN" = "1" ]; then
  if [ -f "$R2_ENV" ]; then
    log "shipping off-site backup of $BACKUP_FILE"
    printf '+ sudo -n %s --ship-existing\n' "$INSTALLED_BACKUP_SH"
  else
    log "WARNING: $R2_ENV is absent; skipping off-site R2 backup (temporary escape hatch until keys are installed). Deploy will continue."
  fi
elif [ -x "$INSTALLED_BACKUP_SH" ]; then
  log "shipping off-site backup of $BACKUP_FILE"
  # sudo-rs rejects dump-path globs; sudoers allows only --ship-existing.
  sudo -n "$INSTALLED_BACKUP_SH" --ship-existing ||
    die "off-site backup failed; aborting before api recreate"
elif [ -f "$R2_ENV" ]; then
  log "shipping off-site backup of $BACKUP_FILE"
  "$BACKUP_SH" --ship-existing || die "off-site backup failed; aborting before api recreate"
else
  log "WARNING: $R2_ENV is absent; skipping off-site R2 backup (temporary escape hatch until keys are installed). Deploy will continue."
fi

prepare_worktree "$PROD_WT" "$SHA"
run docker build -t "$IMAGE" -f "$PROD_WT/api/Dockerfile" "$PROD_WT"

PREV_TAG="$(get_tag API_TAG current)"
log "previous API_TAG: $PREV_TAG"
set_tag API_TAG "prod-$SHORT"
compose "$PROD_WT" up -d --no-deps --force-recreate api

if wait_healthy "$LIVE_URL"; then
  log "live api is on $IMAGE"
  exit 0
fi

log "live api unhealthy; rolling back to API_TAG=$PREV_TAG"
set_tag API_TAG "$PREV_TAG"
compose "$PROD_WT" up -d --no-deps --force-recreate api
wait_healthy "$LIVE_URL" || log "WARNING: rollback target is also unhealthy; manual intervention needed"
exit 1

#!/usr/bin/env bash
# Shared helpers for deploy-sandbox.sh and deploy-prod.sh. Source, do not execute.
set -euo pipefail

DRY_RUN="${DRY_RUN:-0}"

# Directory holding the compose file's env files (deploy/api.env, deploy/tags.env) and the git object store.
# It is NEVER used as a build source: builds always come from a dedicated worktree.
INFRA_DIR="${INFRA_DIR:-/opt/crosswithswag}"
COMPOSE_PROJECT="${COMPOSE_PROJECT:-crosswithswag}"
TAGS_FILE="${TAGS_FILE:-$INFRA_DIR/deploy/tags.env}"
API_ENV_FILE="${API_ENV_FILE:-$INFRA_DIR/deploy/api.env}"

log() { printf '[deploy] %s\n' "$*"; }
die() {
  printf '[deploy] ERROR: %s\n' "$*" >&2
  exit 1
}

# Print the command in dry-run mode, otherwise execute it.
run() {
  if [ "$DRY_RUN" = "1" ]; then
    printf '+ %s\n' "$*"
  else
    "$@"
  fi
}

require_sha() {
  local sha="${1:-}"
  [[ "$sha" =~ ^[0-9a-f]{7,40}$ ]] || die "usage: $0 <git-sha> (7-40 lowercase hex chars)"
}

# Create the worktree if missing, fetch, and check out the sha detached.
prepare_worktree() {
  local wt="$1" sha="$2"
  run git -C "$INFRA_DIR" fetch --prune origin
  if [ "$DRY_RUN" = "1" ] || [ ! -e "$wt/.git" ]; then
    run git -C "$INFRA_DIR" worktree add --detach "$wt" "$sha"
  fi
  run git -C "$wt" checkout --detach --force "$sha"
  run git -C "$wt" clean -fdx
}

# Read KEY from the tags file; prints the value or the default.
get_tag() {
  local key="$1" default="$2" value=""
  if [ -f "$TAGS_FILE" ]; then
    value="$(grep -E "^${key}=" "$TAGS_FILE" | tail -n1 | cut -d= -f2- || true)"
  fi
  printf '%s' "${value:-$default}"
}

# Set KEY=VALUE in the tags file (non-secret file only).
set_tag() {
  local key="$1" value="$2"
  if [ "$DRY_RUN" = "1" ]; then
    printf '+ set %s=%s in %s\n' "$key" "$value" "$TAGS_FILE"
    return 0
  fi
  touch "$TAGS_FILE"
  local tmp
  tmp="$(mktemp "${TAGS_FILE}.XXXXXX")"
  grep -vE "^${key}=" "$TAGS_FILE" >"$tmp" || true
  printf '%s=%s\n' "$key" "$value" >>"$tmp"
  mv "$tmp" "$TAGS_FILE"
}

compose() {
  local wt="$1"
  shift
  run docker compose -p "$COMPOSE_PROJECT" --project-directory "$INFRA_DIR" \
    --env-file "$API_ENV_FILE" --env-file "$TAGS_FILE" \
    -f "$wt/docker-compose.prod.yml" "$@"
}

# wait_healthy <url> [attempts] [sleep-seconds]; returns 0 when status is UP.
wait_healthy() {
  local url="$1" attempts="${2:-36}" delay="${3:-5}" i
  if [ "$DRY_RUN" = "1" ]; then
    printf '+ poll %s (up to %ss)\n' "$url" "$((attempts * delay))"
    [ "${DRY_RUN_HEALTH:-ok}" = "ok" ]
    return
  fi
  for ((i = 1; i <= attempts; i++)); do
    if curl -fsS --max-time 5 "$url" 2>/dev/null | grep -q '"status":"UP"'; then
      log "healthy: $url"
      return 0
    fi
    sleep "$delay"
  done
  log "not healthy after $((attempts * delay))s: $url"
  return 1
}

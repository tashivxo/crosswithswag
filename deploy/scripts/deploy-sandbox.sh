#!/usr/bin/env bash
# Deploy <sha> to the sandbox sidecar (api-sandbox) only. Never touches the live `api` service.
# Usage: deploy-sandbox.sh <sha>     (DRY_RUN=1 prints commands instead of running them)
set -euo pipefail

# shellcheck source=deploy/scripts/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SHA="${1:-}"
require_sha "$SHA"
SHORT="${SHA:0:7}"

SANDBOX_WT="${SANDBOX_WT:-/opt/crosswithswag-sandbox}"
SANDBOX_URL="${SANDBOX_URL:-https://api.crosswithswag.co.za/sandbox/actuator/health}"
IMAGE="swag-api:sandbox-$SHORT"

log "sandbox deploy of $SHORT"
prepare_worktree "$SANDBOX_WT" "$SHA"

# api/Dockerfile expects the repository root as build context (it copies packages/catalog).
run docker build -t "$IMAGE" -f "$SANDBOX_WT/api/Dockerfile" "$SANDBOX_WT"

set_tag API_SANDBOX_TAG "sandbox-$SHORT"
compose "$SANDBOX_WT" up -d --no-deps api-sandbox

if ! wait_healthy "$SANDBOX_URL"; then
  die "sandbox did not become healthy (image $IMAGE)"
fi
log "sandbox is on $IMAGE"

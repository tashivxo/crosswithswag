#!/usr/bin/env bash
# Guard tests for the deploy scripts. Runs them in DRY_RUN=1 mode only; nothing is executed on a host.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPTS="$(cd "$HERE/.." && pwd)"
SANDBOX_SH="$SCRIPTS/deploy-sandbox.sh"
PROD_SH="$SCRIPTS/deploy-prod.sh"

SHA="0123456789abcdef0123456789abcdef01234567"
SHORT="${SHA:0:7}"
LIVE_TREE_RE='/opt/crosswithswag([^-a-zA-Z0-9]|$)'

FAILS=0
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
printf 'API_TAG=prev-tag\nAPI_SANDBOX_TAG=sandbox-prev\n' >"$TMP/tags.env"

pass() { echo "ok   - $1"; }
fail() { echo "FAIL - $1"; FAILS=$((FAILS + 1)); }
check() { # check <description> <command...>
  local desc="$1"
  shift
  if "$@"; then pass "$desc"; else fail "$desc"; fi
}

has() { grep -Eq -- "$2" <<<"$1"; }
lacks() { ! grep -Eq -- "$2" <<<"$1"; }
line_no() { grep -En -- "$2" <<<"$1" | head -n1 | cut -d: -f1; }

[ -f "$SANDBOX_SH" ] || fail "deploy-sandbox.sh exists"
[ -f "$PROD_SH" ] || fail "deploy-prod.sh exists"
[ "$FAILS" -eq 0 ] || exit 1

run_dry() { # run_dry <script> [env assignments...] -- args ; sets OUT and RC
  local script="$1"
  shift
  OUT="$(env DRY_RUN=1 TAGS_FILE="$TMP/tags.env" "$@" 2>&1)"
  RC=$?
  : "$script"
}

# ---- sandbox ----
run_dry "$SANDBOX_SH" bash "$SANDBOX_SH" "$SHA"
SB_OUT="$OUT"
SB_RC=$RC
check "sandbox: dry run succeeds" test "$SB_RC" -eq 0
check "sandbox: builds swag-api:sandbox-<shortsha>" has "$SB_OUT" "docker build .*-t swag-api:sandbox-$SHORT"
check "sandbox: sets API_SANDBOX_TAG" has "$SB_OUT" "API_SANDBOX_TAG.*sandbox-$SHORT"
check "sandbox: recreates only api-sandbox" has "$SB_OUT" 'up -d --no-deps api-sandbox$'

sb_exec="$(grep -E '^\+ ' <<<"$SB_OUT")"
check "sandbox: no build/checkout/clean line uses the live tree" lacks "$(grep -E '^\+ (docker build|git -C [^ ]+ (checkout|clean))' <<<"$sb_exec")" "$LIVE_TREE_RE"
check "sandbox: build source is /opt/crosswithswag-sandbox" has "$SB_OUT" 'docker build .*/opt/crosswithswag-sandbox'
check "sandbox: never targets the live api service" lacks "$(grep -E ' up ' <<<"$sb_exec")" '(^| )api( |$)'
check "sandbox: never touches API_TAG" lacks "$sb_exec" '(^|[^_A-Z])API_TAG'
check "sandbox: does not reference swag-api container or swag-postgres" lacks "$sb_exec" 'swag-api( |$)|pg_dump'
check "sandbox script source has no service-api compose target" lacks "$(grep -vE '^\s*#' "$SANDBOX_SH")" 'up -d [^|;&]*[ ]api([ ]|$)'
check "sandbox: rejects missing sha" bash -c "! DRY_RUN=1 bash '$SANDBOX_SH' >/dev/null 2>&1"
check "sandbox: rejects malformed sha" bash -c "! DRY_RUN=1 bash '$SANDBOX_SH' 'not a sha;rm' >/dev/null 2>&1"

run_dry "$SANDBOX_SH" DRY_RUN_HEALTH=fail bash "$SANDBOX_SH" "$SHA"
check "sandbox: unhealthy sandbox exits non-zero" test "$RC" -ne 0

# ---- prod ----
run_dry "$PROD_SH" bash "$PROD_SH" "$SHA"
P_OUT="$OUT"
P_RC=$RC
check "prod: dry run succeeds" test "$P_RC" -eq 0
check "prod: verifies sha is contained in origin/main" has "$P_OUT" "merge-base --is-ancestor $SHA origin/main"
check "prod: takes pg_dump -Fc backup" has "$P_OUT" 'pg_dump -Fc'
check "prod: backup via docker exec swag-postgres" has "$P_OUT" 'docker exec swag-postgres'
check "prod: builds swag-api:prod-<shortsha>" has "$P_OUT" "docker build .*-t swag-api:prod-$SHORT"
check "prod: build source is /opt/crosswithswag-prod" has "$P_OUT" 'docker build .*/opt/crosswithswag-prod'
check "prod: records the previous tag" has "$P_OUT" 'previous API_TAG: prev-tag'

l_branch="$(line_no "$P_OUT" 'merge-base --is-ancestor')"
l_dump="$(line_no "$P_OUT" 'pg_dump -Fc')"
l_up="$(line_no "$P_OUT" 'up -d --no-deps --force-recreate api$')"
check "prod: main check precedes backup" test -n "$l_branch" -a -n "$l_dump" -a "$l_branch" -lt "$l_dump"
check "prod: backup precedes recreate" test -n "$l_dump" -a -n "$l_up" -a "$l_dump" -lt "$l_up"
check "prod: recreate only targets api" has "$P_OUT" 'up -d --no-deps --force-recreate api$'
p_exec="$(grep -E '^\+ ' <<<"$P_OUT")"
check "prod: never targets api-sandbox" lacks "$p_exec" 'api-sandbox|API_SANDBOX_TAG|swag-api-sandbox'
check "prod: every compose up is --no-deps api" bash -c "! grep -E ' up ' <<<\"\$1\" | grep -Ev -- '--no-deps( --force-recreate)? api\$' | grep -q ." _ "$p_exec"
check "prod: no build/checkout/clean line uses the live tree" lacks "$(grep -E '^\+ docker build' <<<"$p_exec")" "$LIVE_TREE_RE"

run_dry "$PROD_SH" DRY_RUN_ON_MAIN=0 bash "$PROD_SH" "$SHA"
check "prod: refuses a sha not on main" test "$RC" -ne 0
check "prod: refusal happens before backup/build" lacks "$OUT" 'pg_dump|docker build|force-recreate'

run_dry "$PROD_SH" DRY_RUN_HEALTH=fail bash "$PROD_SH" "$SHA"
F_OUT="$OUT"
check "prod: failed health exits non-zero" test "$RC" -ne 0
check "prod: rollback restores previous API_TAG" has "$F_OUT" 'API_TAG.*prev-tag'
check "prod: rollback recreates api" test "$(grep -Ec 'up -d --no-deps --force-recreate api$' <<<"$F_OUT")" -ge 2
check "prod: rollback message printed" has "$F_OUT" '[Rr]olling back'
check "prod: rollback never touches sandbox" lacks "$F_OUT" 'api-sandbox'

check "prod: rejects missing sha" bash -c "! DRY_RUN=1 bash '$PROD_SH' >/dev/null 2>&1"

# ---- all scripts ----
for f in "$SANDBOX_SH" "$PROD_SH" "$SCRIPTS/lib.sh"; do
  check "$(basename "$f"): set -euo pipefail" grep -q '^set -euo pipefail' "$f"
done
check "scripts do not echo secret env files" bash -c "! grep -Eq 'cat .*\\.env|PASSWORD|PASSPHRASE|MERCHANT_KEY|RESEND' '$SANDBOX_SH' '$PROD_SH' '$SCRIPTS/lib.sh'"

echo
if [ "$FAILS" -ne 0 ]; then
  echo "$FAILS check(s) failed"
  exit 1
fi
echo "all checks passed"

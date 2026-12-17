#!/usr/bin/env bats
# Deploy hook: fail-closed off-site ship, missing-r2.env escape hatch, no secret leak.

load helpers

setup() {
  backup_test_setup
  REPO="$(backup_repo_root)"
  PROD_SH="$REPO/deploy/scripts/deploy-prod.sh"
  SHA="0123456789abcdef0123456789abcdef01234567"
  TAGS="$TEST_ROOT/tags.env"
  printf 'API_TAG=prev-tag\nAPI_SANDBOX_TAG=sandbox-prev\n' >"$TAGS"
}

teardown() {
  backup_test_teardown
}

run_prod_dry() {
  local r2env="${1:-$SWAG_BACKUP_ETC/r2.env}"
  run env \
    DRY_RUN=1 \
    TAGS_FILE="$TAGS" \
    BACKUP_DIR="$SWAG_BACKUP_DIR" \
    SWAG_BACKUP_R2_ENV="$r2env" \
    SWAG_BACKUP_SH="$(backup_scripts_dir)/backup.sh" \
    bash "$PROD_SH" "$SHA"
}

@test "missing r2.env escape hatch: deploy-prod dry-run warns and still recreates api" {
  run_prod_dry "$TEST_ROOT/no-such-r2.env"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"WARNING"* ]]
  [[ "$output" == *"r2.env"* ]]
  [[ "$output" == *"force-recreate api"* ]]
}

@test "when r2.env is present, deploy-prod dry-run ships before recreating api" {
  run_prod_dry
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *backup.sh* ]]
  dump_line="$(printf '%s\n' "$output" | grep -n 'pg_dump -Fc' | head -n1 | cut -d: -f1)"
  ship_line="$(printf '%s\n' "$output" | grep -n 'backup.sh' | head -n1 | cut -d: -f1)"
  rec_line="$(printf '%s\n' "$output" | grep -n 'force-recreate api' | head -n1 | cut -d: -f1)"
  [ -n "$dump_line" ]
  [ -n "$ship_line" ]
  [ -n "$rec_line" ]
  [ "$dump_line" -lt "$ship_line" ]
  [ "$ship_line" -lt "$rec_line" ]
}

@test "deploy-prod.sh sudo of installed backup.sh uses --ship-existing, not a dump path" {
  grep -F -q 'sudo -n "$INSTALLED_BACKUP_SH" --ship-existing' "$PROD_SH"
  ! grep -E 'sudo[[:space:]].*INSTALLED_BACKUP_SH.*BACKUP_FILE' "$PROD_SH"
  ! grep -E 'sudo[[:space:]].*backup\.sh[[:space:]]+"?\$' "$PROD_SH"
}

@test "deploy-prod.sh fail-closes: ship happens before prepare_worktree and api recreate" {
  # Static order on the script itself so a live (non-DRY_RUN) failure cannot recreate api.
  awk '
    /backup\.sh|off-site backup failed/ { ship = NR }
    /prepare_worktree/ { prep = NR }
    /force-recreate api/ { rec = NR }
    END {
      if (!ship || !prep || !rec) {
        print "missing ship/prep/recreate markers" > "/dev/stderr"
        exit 1
      }
      if (!(ship < rec && ship < prep)) {
        print "ship must precede prepare_worktree and recreate" > "/dev/stderr"
        exit 1
      }
    }
  ' "$PROD_SH"
}

@test "deploy-prod dry-run does not print r2 secret values" {
  run_prod_dry
  echo "$output"
  [ "$status" -eq 0 ]
  assert_no_secret_leak "$output"
}

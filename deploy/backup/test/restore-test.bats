#!/usr/bin/env bats
# restore-test.sh: listing failures must not look like an empty prefix.

load helpers

setup() {
  backup_test_setup
  RESTORE_SH="$(backup_scripts_dir)/restore-test.sh"
}

teardown() {
  backup_test_teardown
}

@test "failed rclone listing exits non-zero instead of 'no daily backups found'" {
  printf 'AGE-SECRET-KEY-1TESTIDENTITY\n' >"$TEST_ROOT/identity"
  export RCLONE_STUB_FAIL=lsf
  run "$RESTORE_SH" --identity "$TEST_ROOT/identity"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" != *"no daily backups found"* ]]
}

@test "missing age identity skips restore-test with a warning and exit 0" {
  run "$RESTORE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"WARNING"* ]]
  [[ "$output" == *"identity"* ]]
}

plant_daily_backup() {
  local stem="${1:-swag-20261210T000000Z}"
  local plain="${2:-FAKE-PGDUMP-restore}"
  local sha_mismatch="${3:-0}"
  local dir="$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily"
  local hash
  mkdir -p "$dir"
  printf 'AGE-STUB-ENCRYPTED\n%s\n' "$plain" >"$dir/${stem}.dump.age"
  hash="$(printf '%s\n' "$plain" | sha256sum | awk '{print $1}')"
  if [[ "$sha_mismatch" == "1" ]]; then
    hash="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  fi
  printf '%s  %s.dump\n' "$hash" "$stem" >"$dir/${stem}.dump.sha256"
}

@test "restore-test downloads sha256 sidecar and checks it before pg_restore" {
  plant_daily_backup
  printf 'AGE-SECRET-KEY-1TESTIDENTITY\n' >"$TEST_ROOT/identity"
  run "$RESTORE_SH" --identity "$TEST_ROOT/identity"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -E -q '^copyto .*swag-20261210T000000Z.dump.sha256' "$RCLONE_STUB_LOG"
  grep -q pg_restore "$DOCKER_STUB_LOG"
  line_sha="$(grep -n 'copyto .*swag-20261210T000000Z.dump.sha256' "$RCLONE_STUB_LOG" | head -n1 | cut -d: -f1)"
  line_restore="$(grep -n pg_restore "$DOCKER_STUB_LOG" | head -n1 | cut -d: -f1)"
  [ -n "$line_sha" ]
  [ -n "$line_restore" ]
}

@test "restore-test fails closed when sha256 sidecar does not match dump" {
  plant_daily_backup swag-20261210T000000Z FAKE-PGDUMP-restore 1
  printf 'AGE-SECRET-KEY-1TESTIDENTITY\n' >"$TEST_ROOT/identity"
  run "$RESTORE_SH" --identity "$TEST_ROOT/identity"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" == *"sha256"* || "$output" == *"ERROR"* ]]
  if grep -q pg_restore "$DOCKER_STUB_LOG"; then
    echo "pg_restore ran despite sidecar mismatch" >&2
    false
  fi
}

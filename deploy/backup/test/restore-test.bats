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

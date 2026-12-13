#!/usr/bin/env bats
# Behaviour contract for deploy/backup/backup.sh (stubs on PATH).

load helpers

setup() {
  backup_test_setup
  BACKUP_SH="$(backup_scripts_dir)/backup.sh"
}

teardown() {
  backup_test_teardown
}

@test "folder selection: weekday non-1st uploads to daily only" {
  export SWAG_BACKUP_NOW=2026-12-11 # Friday
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_dest daily
  assert_no_rclone_dest weekly
  assert_no_rclone_dest monthly
  assert_no_rclone_dest predeploy
}

@test "folder selection: Sunday uploads to daily and weekly" {
  export SWAG_BACKUP_NOW=2026-12-13 # Sunday
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_dest daily
  assert_rclone_dest weekly
  assert_no_rclone_dest monthly
  assert_no_rclone_dest predeploy
}

@test "folder selection: 1st of month uploads to daily and monthly" {
  export SWAG_BACKUP_NOW=2026-12-01 # Tuesday
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_dest daily
  assert_rclone_dest monthly
  assert_no_rclone_dest weekly
  assert_no_rclone_dest predeploy
}

@test "folder selection: Sunday 1st uploads to daily, weekly and monthly" {
  export SWAG_BACKUP_NOW=2027-08-01 # Sunday
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_dest daily
  assert_rclone_dest weekly
  assert_rclone_dest monthly
  assert_no_rclone_dest predeploy
}

@test "existing dump path ships to predeploy only" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z-pre-abc1234.dump"
  write_dump "$dump"
  run "$BACKUP_SH" "$dump"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_dest predeploy
  assert_no_rclone_dest daily
  assert_no_rclone_dest weekly
  assert_no_rclone_dest monthly
  [ -f "$dump" ]
}

@test "fail-closed: rclone copyto failure exits non-zero" {
  export RCLONE_STUB_FAIL=1
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" == *"fail"* || "$output" == *"ERROR"* || "$output" == *"rclone"* ]]
}

@test "fail-closed: failed upload does not recreate or leave a successful remote object" {
  export RCLONE_STUB_FAIL=1
  run "$BACKUP_SH"
  [ "$status" -ne 0 ]
  ! assert_rclone_dest daily
  shopt -s nullglob
  files=("$RCLONE_STUB_ROOT"/crosswithswag-db-backups/daily/*)
  [ "${#files[@]}" -eq 0 ]
}

@test "missing r2.env escape hatch: warns and exits 0 without uploading" {
  rm -f "$SWAG_BACKUP_ETC/r2.env"
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"WARNING"* ]]
  [[ "$output" == *"r2.env"* ]]
  ! grep -q copyto "$RCLONE_STUB_LOG"
}

@test "no secret values in output or stub argv logs" {
  export SWAG_BACKUP_NOW=2026-12-11
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_no_secret_leak "$output"
}

@test "plaintext dump is deleted after a successful nightly backup" {
  export SWAG_BACKUP_NOW=2026-12-11
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  leftover="$(find "$TEST_ROOT" -type f -name '*.dump' ! -path '*/r2/*' || true)"
  [ -z "$leftover" ]
}

@test "plaintext of an existing dump is not left as a temp copy; original is kept" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z-pre-deadbee.dump"
  write_dump "$dump"
  run "$BACKUP_SH" "$dump"
  echo "$output"
  [ "$status" -eq 0 ]
  [ -f "$dump" ]
  copies="$(find "$TEST_ROOT" -type f -name '*.dump' ! -path '*/r2/*' | wc -l | tr -d ' ')"
  [ "$copies" -eq 1 ]
}

@test "ship-existing uploads each dump exactly once" {
  write_dump "$SWAG_BACKUP_DIR/swag-20261201T000000Z-pre-aaa1111.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261202T000000Z-pre-bbb2222.dump"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  first_copyto="$(grep -c '^copyto ' "$RCLONE_STUB_LOG" || true)"
  [ "$first_copyto" -ge 2 ]

  : >"$RCLONE_STUB_LOG"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  second_copyto="$(grep -c '^copyto ' "$RCLONE_STUB_LOG" || true)"
  [ "$second_copyto" -eq 0 ]

  write_dump "$SWAG_BACKUP_DIR/swag-20261203T000000Z-pre-ccc3333.dump"
  : >"$RCLONE_STUB_LOG"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  third_copyto="$(grep -c '^copyto ' "$RCLONE_STUB_LOG" || true)"
  [ "$third_copyto" -ge 1 ]
  [ "$third_copyto" -lt 4 ]
}

@test "rclone R2 remote is Cloudflare with no_check_bucket and no_head" {
  export SWAG_BACKUP_NOW=2026-12-11
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  assert_rclone_r2_compat_env
}

@test "rclone flags apply to SWAG_BACKUP_R2_REMOTE, not only a hardcoded r2 name" {
  export SWAG_BACKUP_NOW=2026-12-11
  export SWAG_BACKUP_R2_REMOTE=offsite
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -q 'RCLONE_CONFIG_OFFSITE_PROVIDER=Cloudflare' "$RCLONE_STUB_LOG"
  grep -q 'RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true' "$RCLONE_STUB_LOG"
  grep -q 'RCLONE_CONFIG_OFFSITE_NO_HEAD=true' "$RCLONE_STUB_LOG"
  grep -E -q '^copyto .* offsite:crosswithswag-db-backups/daily/' "$RCLONE_STUB_LOG"
}

@test "dump path that escapes BACKUP_DIR via sudoers glob is rejected" {
  mkdir -p "$SWAG_BACKUP_DIR/swag-" "$TEST_ROOT/outside"
  write_dump "$TEST_ROOT/outside/evil.dump"
  sneak="$SWAG_BACKUP_DIR/swag-/../../outside/evil.dump"
  run "$BACKUP_SH" "$sneak"
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for escaped dump path" >&2
    false
  fi
}

@test "dump basename must match swag-[A-Za-z0-9T._-]+.dump" {
  write_dump "$SWAG_BACKUP_DIR/not-a-swag.dump"
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/not-a-swag.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for invalid basename" >&2
    false
  fi
}

@test "dump not directly under BACKUP_DIR is rejected" {
  mkdir -p "$SWAG_BACKUP_DIR/nested"
  dump="$SWAG_BACKUP_DIR/nested/swag-20261211T010203Z.dump"
  write_dump "$dump"
  run "$BACKUP_SH" "$dump"
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for nested dump path" >&2
    false
  fi
}

@test "extra arguments are rejected" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z-pre-abc1234.dump"
  write_dump "$dump"
  run "$BACKUP_SH" "$dump" extra
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto with extra dump arguments" >&2
    false
  fi
}

@test "extra arguments after --ship-existing are rejected" {
  write_dump "$SWAG_BACKUP_DIR/swag-20261211T010203Z-pre-abc1234.dump"
  run "$BACKUP_SH" --ship-existing extra
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto with extra --ship-existing arguments" >&2
    false
  fi
}

@test "dump path that is a symlink to a file outside BACKUP_DIR is rejected" {
  mkdir -p "$TEST_ROOT/outside"
  write_dump "$TEST_ROOT/outside/secret.dump"
  ln -s "$TEST_ROOT/outside/secret.dump" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for symlink dump path" >&2
    false
  fi
}

@test "ship-existing refuses a symlink pointing outside BACKUP_DIR" {
  mkdir -p "$TEST_ROOT/outside"
  write_dump "$TEST_ROOT/outside/secret.dump"
  ln -s "$TEST_ROOT/outside/secret.dump" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for ship-existing symlink" >&2
    false
  fi
}

@test "directory named swag-x.dump is rejected" {
  mkdir -p "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for directory dump path" >&2
    false
  fi
}

@test "empty string argument is rejected" {
  run "$BACKUP_SH" ""
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for empty dump path" >&2
    false
  fi
}

@test "unknown flags are rejected" {
  run "$BACKUP_SH" --predeploy
  echo "$output"
  [ "$status" -ne 0 ]
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for unknown flag" >&2
    false
  fi
}

@test "nightly dump is read-only against swag-postgres and the live swag database" {
  export SWAG_BACKUP_NOW=2026-12-11
  run "$BACKUP_SH"
  [ "$status" -eq 0 ]
  grep -q swag-postgres "$DOCKER_STUB_LOG"
  ! grep -Eq 'swag-api($| )' "$DOCKER_STUB_LOG"
  if [[ -s "$PG_DUMP_STUB_LOG" ]]; then
    ! grep -q swag_sandbox "$PG_DUMP_STUB_LOG"
  fi
}

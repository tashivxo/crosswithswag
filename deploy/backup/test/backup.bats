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
  dir_real="$(realpath -e -- "$SWAG_BACKUP_DIR")"
  run "$BACKUP_SH" "$sneak"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump must be directly under ${dir_real}"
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
  assert_backup_error "dump basename must match ^swag-[A-Za-z0-9T._-]+\.dump$: not-a-swag.dump"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for invalid basename" >&2
    false
  fi
}

@test "dump not directly under BACKUP_DIR is rejected" {
  mkdir -p "$SWAG_BACKUP_DIR/nested"
  dump="$SWAG_BACKUP_DIR/nested/swag-20261211T010203Z.dump"
  write_dump "$dump"
  dir_real="$(realpath -e -- "$SWAG_BACKUP_DIR")"
  run "$BACKUP_SH" "$dump"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump must be directly under ${dir_real}"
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
  if ! make_symlink "$TEST_ROOT/outside/secret.dump" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"; then
    skip "ln -s did not create a real symlink"
  fi
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump path is a symlink"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for symlink dump path" >&2
    false
  fi
}

@test "symlink to a valid dump inside BACKUP_DIR is rejected" {
  write_dump "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  if ! make_symlink "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump" \
    "$SWAG_BACKUP_DIR/swag-20261211T010204Z.dump"; then
    skip "ln -s did not create a real symlink"
  fi
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010204Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump path is a symlink"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for in-dir symlink dump path" >&2
    false
  fi
}

@test "directory named swag-x.dump is rejected" {
  mkdir -p "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump is not a regular file"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for directory dump path" >&2
    false
  fi
}

@test "empty string argument is rejected" {
  run "$BACKUP_SH" ""
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "empty dump path"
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

@test "ship-existing skips a symlink with a warning and ships the rest" {
  mkdir -p "$TEST_ROOT/outside"
  write_dump "$TEST_ROOT/outside/secret.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261202T000000Z-pre-bbb2222.dump"
  if ! make_symlink "$TEST_ROOT/outside/secret.dump" "$SWAG_BACKUP_DIR/swag-20261201T000000Z.dump"; then
    skip "ln -s did not create a real symlink"
  fi
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"[swag-backup] WARNING: skipping ${SWAG_BACKUP_DIR}/swag-20261201T000000Z.dump: dump path is a symlink"* ]]
  grep -E -q '^copyto .*swag-20261202T000000Z-pre-bbb2222' "$RCLONE_STUB_LOG"
  if grep -E -q '^copyto .*swag-20261201T000000Z' "$RCLONE_STUB_LOG"; then
    echo "symlink candidate was uploaded" >&2
    false
  fi
}

@test "ship-existing skips an empty dump quietly and ships a valid sibling" {
  : >"$SWAG_BACKUP_DIR/swag-20261201T000000Z.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261202T000000Z-pre-bbb2222.dump"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" != *"swag-20261201T000000Z.dump"* ]]
  grep -E -q '^copyto .*swag-20261202T000000Z-pre-bbb2222' "$RCLONE_STUB_LOG"
  if grep -E -q '^copyto .*swag-20261201T000000Z' "$RCLONE_STUB_LOG"; then
    echo "empty dump was uploaded" >&2
    false
  fi
}

@test "ship-existing skips a directory and a badly named dump with warnings" {
  mkdir -p "$SWAG_BACKUP_DIR/swag-20261201T000000Z.dump"
  printf 'x\n' >"$SWAG_BACKUP_DIR/swag-bad@name.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261202T000000Z-pre-bbb2222.dump"
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  printf '%s\n' "$output" | grep -F -q -- "[swag-backup] WARNING: skipping ${SWAG_BACKUP_DIR}/swag-20261201T000000Z.dump: dump is not a regular file"
  printf '%s\n' "$output" | grep -F -q -- "[swag-backup] WARNING: skipping ${SWAG_BACKUP_DIR}/swag-bad@name.dump: dump basename must match ^swag-[A-Za-z0-9T._-]+\.dump$: swag-bad@name.dump"
  grep -E -q '^copyto .*swag-20261202T000000Z-pre-bbb2222' "$RCLONE_STUB_LOG"
}

@test "explicit dump path still fails hard when the dump is empty" {
  : >"$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  run "$BACKUP_SH" "$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "dump is empty"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto for empty explicit dump" >&2
    false
  fi
}

@test "ship-existing exits non-zero after shipping later dumps if one valid dump fails" {
  write_dump "$SWAG_BACKUP_DIR/swag-20261201T000000Z-pre-aaa1111.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261202T000000Z-pre-bbb2222.dump"
  write_dump "$SWAG_BACKUP_DIR/swag-20261203T000000Z-pre-ccc3333.dump"
  export RCLONE_STUB_FAIL_COPYTO_MATCH=bbb2222
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -ne 0 ]
  grep -E -q '^copyto .*swag-20261201T000000Z-pre-aaa1111' "$RCLONE_STUB_LOG"
  grep -E -q '^copyto .*swag-20261203T000000Z-pre-ccc3333' "$RCLONE_STUB_LOG"
}

@test "sha256 sidecar is uploaded before the age ciphertext" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z-pre-abc1234.dump"
  write_dump "$dump"
  export RCLONE_STUB_FAIL=copyto-age
  run "$BACKUP_SH" "$dump"
  echo "$output"
  [ "$status" -ne 0 ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/predeploy/swag-20261211T010203Z-pre-abc1234.dump.sha256" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/predeploy/swag-20261211T010203Z-pre-abc1234.dump.age" ]
}

@test "path swap mid-run does not upload outside content" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  write_dump "$dump"
  mkdir -p "$TEST_ROOT/outside"
  outside="$TEST_ROOT/outside/secret.dump"
  printf 'OUTSIDE-PAYLOAD-MUST-NOT-SHIP\n' >"$outside"
  probe="$TEST_ROOT/symlink-probe"
  if ! make_symlink "$outside" "$probe"; then
    skip "ln -s did not create a real symlink"
  fi

  real_mktemp="$(command -v mktemp)"
  real_age="$(command -v age)"
  shim="$TEST_ROOT/swap-shim"
  mkdir -p "$shim"
  cat >"$shim/mktemp" <<EOF
#!/usr/bin/env bash
if [[ -e "$dump" && ! -L "$dump" ]]; then
  rm -f "$dump"
  ln -s "$outside" "$dump"
fi
exec "$real_mktemp" "\$@"
EOF
  cat >"$shim/age" <<EOF
#!/usr/bin/env bash
if [[ -e "$dump" && ! -L "$dump" ]]; then
  rm -f "$dump"
  ln -s "$outside" "$dump"
fi
exec "$real_age" "\$@"
EOF
  chmod +x "$shim/mktemp" "$shim/age"
  export PATH="$shim:$PATH"

  run "$BACKUP_SH" "$dump"
  echo "$output"
  if grep -R -F -q -- 'OUTSIDE-PAYLOAD-MUST-NOT-SHIP' "$RCLONE_STUB_ROOT" 2>/dev/null; then
    echo "outside content reached the uploaded payload" >&2
    false
  fi
}

# Mutation contract: swapping after the dump fd is open must still ship the
# original bytes. Reopening the dump by path for cat/sha256sum/age, or dropping
# realpath so a ../ BACKUP_DIR path is rejected, turns this red.
@test "path swap after fd open does not upload outside content" {
  dump="$SWAG_BACKUP_DIR/swag-20261211T010203Z.dump"
  write_dump "$dump"
  mkdir -p "$TEST_ROOT/outside"
  outside="$TEST_ROOT/outside/secret.dump"
  printf 'OUTSIDE-PAYLOAD-MUST-NOT-SHIP\n' >"$outside"
  probe="$TEST_ROOT/symlink-probe"
  if ! make_symlink "$outside" "$probe"; then
    skip "ln -s did not create a real symlink"
  fi

  dir_parent="$(dirname "$SWAG_BACKUP_DIR")"
  dir_base="$(basename "$SWAG_BACKUP_DIR")"
  argv_dump="${dir_parent}/${dir_base}/../${dir_base}/$(basename "$dump")"
  [[ "$argv_dump" != "$dump" ]]

  orig_hash="$(sha256sum -- "$dump" | awk '{print $1}')"
  outside_hash="$(sha256sum -- "$outside" | awk '{print $1}')"

  real_cat="$(command -v cat)"
  real_sha256sum="$(command -v sha256sum)"
  real_age="$(command -v age)"
  shim="$TEST_ROOT/post-open-shim"
  mkdir -p "$shim"
  cat >"$shim/cat" <<EOF
#!/usr/bin/env bash
if [[ -e "$dump" && ! -L "$dump" ]]; then
  rm -f "$dump"
  ln -s "$outside" "$dump"
fi
exec "$real_cat" "\$@"
EOF
  cat >"$shim/sha256sum" <<EOF
#!/usr/bin/env bash
if [[ -e "$dump" && ! -L "$dump" ]]; then
  rm -f "$dump"
  ln -s "$outside" "$dump"
fi
exec "$real_sha256sum" "\$@"
EOF
  cat >"$shim/age" <<EOF
#!/usr/bin/env bash
if [[ -e "$dump" && ! -L "$dump" ]]; then
  rm -f "$dump"
  ln -s "$outside" "$dump"
fi
exec "$real_age" "\$@"
EOF
  chmod +x "$shim/cat" "$shim/sha256sum" "$shim/age"
  export PATH="$shim:$PATH"

  run "$BACKUP_SH" "$argv_dump"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -R -F -q -- 'FAKE-PGDUMP-swag-20261211T010203Z.dump' "$RCLONE_STUB_ROOT"
  if grep -R -F -q -- 'OUTSIDE-PAYLOAD-MUST-NOT-SHIP' "$RCLONE_STUB_ROOT" 2>/dev/null; then
    echo "outside content reached the uploaded payload" >&2
    false
  fi
  # Sidecar must hash the original dump bytes, not the swapped-in file.
  # Reopening the dump by path for sha256 after the swap turns this red.
  sidecar="$RCLONE_STUB_ROOT/crosswithswag-db-backups/predeploy/swag-20261211T010203Z.dump.sha256"
  [ -f "$sidecar" ]
  got_hash="$(awk '{print $1}' "$sidecar")"
  [ "$got_hash" = "$orig_hash" ]
  [ "$got_hash" != "$outside_hash" ]
}

@test "ship-existing with only invalid dumps exits 0 and warns with skip count" {
  mkdir -p "$TEST_ROOT/outside" "$SWAG_BACKUP_DIR/swag-20261201T000000Z.dump"
  write_dump "$TEST_ROOT/outside/secret.dump"
  printf 'x\n' >"$SWAG_BACKUP_DIR/swag-bad@name.dump"
  skipped=2
  if make_symlink "$TEST_ROOT/outside/secret.dump" "$SWAG_BACKUP_DIR/swag-20261202T000000Z.dump"; then
    skipped=3
  else
    # MSYS ln -s often copies; do not leave a shippable regular dump behind.
    rm -f "$SWAG_BACKUP_DIR/swag-20261202T000000Z.dump"
  fi
  run "$BACKUP_SH" --ship-existing
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"0 new"* ]]
  printf '%s\n' "$output" | grep -F -q -- "[swag-backup] WARNING: skipped ${skipped} invalid dump(s) (symlink, non-regular, or bad name)"
  if grep -q copyto "$RCLONE_STUB_LOG"; then
    echo "unexpected copyto when every ship-existing entry is invalid" >&2
    false
  fi
}

@test "upload fails closed on remote md5 mismatch when sizes match" {
  export SWAG_BACKUP_NOW=2026-12-11
  export RCLONE_STUB_MD5=00000000000000000000000000000000
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  assert_backup_error "upload verify failed (md5 mismatch)"
}

@test "upload verifies remote md5 after copyto for single-part objects" {
  export SWAG_BACKUP_NOW=2026-12-11
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -E -q '^hashsum MD5 |^md5sum ' "$RCLONE_STUB_LOG"
  [[ "$output" == *"[swag-backup] upload verify mode: md5"* ]]
  assert_rclone_dest daily
}

@test "upload falls back to size verify when remote md5 is unavailable" {
  export SWAG_BACKUP_NOW=2026-12-11
  export RCLONE_STUB_NO_MD5=1
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -E -q '^hashsum |^md5sum |lsjson --hash' "$RCLONE_STUB_LOG"
  [[ "$output" == *"[swag-backup] upload verify mode: size"* ]]
  # rclone 1.60.1 lsjson has no ETag; size fallback must not warn about it.
  [[ "$output" != *"not multipart"* ]]
  assert_rclone_dest daily
}

@test "upload verifies md5 via lowercase lsjson hashes when hashsum fails" {
  export SWAG_BACKUP_NOW=2026-12-11
  export RCLONE_STUB_HASHSUM_FAIL=1
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  grep -E -q 'lsjson --hash' "$RCLONE_STUB_LOG"
  [[ "$output" == *"[swag-backup] WARNING:"*"hashsum"* ]]
  [[ "$output" == *"[swag-backup] upload verify mode: md5"* ]]
  [[ "$output" != *"[swag-backup] upload verify mode: size"* ]]
  assert_rclone_dest daily
}

@test "upload warns when hashsum errors and falls back to size" {
  export SWAG_BACKUP_NOW=2026-12-11
  export RCLONE_STUB_HASHSUM_FAIL=1
  export RCLONE_STUB_NO_MD5=1
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"[swag-backup] WARNING:"*"hashsum"* ]]
  [[ "$output" == *"[swag-backup] upload verify mode: size"* ]]
  [[ "$output" != *"not multipart"* ]]
  assert_rclone_dest daily
}

@test "upload warns when lsjson --hash fails and falls back to size" {
  export SWAG_BACKUP_NOW=2026-12-11
  export RCLONE_STUB_HASHSUM_FAIL=1
  export RCLONE_STUB_FAIL_LSJSON_HASH=1
  run "$BACKUP_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"[swag-backup] WARNING:"*"hashsum"* ]]
  [[ "$output" == *"[swag-backup] WARNING: rclone lsjson --hash errored"* ]]
  [[ "$output" == *"[swag-backup] upload verify mode: size"* ]]
  [[ "$output" != *"not multipart"* ]]
  assert_rclone_dest daily
}

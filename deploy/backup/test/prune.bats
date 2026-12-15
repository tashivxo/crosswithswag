#!/usr/bin/env bats
# Retention selection for deploy/backup/prune.sh.

load helpers

setup() {
  backup_test_setup
  PRUNE_SH="$(backup_scripts_dir)/prune.sh"
}

teardown() {
  backup_test_teardown
}

put_object() {
  local prefix="$1" name="$2"
  local dir="$RCLONE_STUB_ROOT/crosswithswag-db-backups/$prefix"
  mkdir -p "$dir"
  printf 'age-bytes-%s\n' "$name" >"$dir/$name"
}

@test "retention selection: keeps 7 newest daily backups, drops the rest" {
  local d
  for d in 01 02 03 04 05 06 07 08 09 10; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
    put_object daily "swag-202612${d}T000000Z.dump.sha256"
  done
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261210T000000Z.dump.age" ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261204T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261203T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261201T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261203T000000Z.dump.sha256" ]
}

@test "retention selection: keeps 4 weekly, 6 monthly, 10 predeploy" {
  local i
  for i in 01 02 03 04 05 06; do
    put_object weekly "swag-2026${i}01T000000Z.dump.age"
  done
  for i in 01 02 03 04 05 06 07 08; do
    put_object monthly "swag-2026${i}01T000000Z.dump.age"
  done
  for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
    put_object predeploy "swag-202612${i}T000000Z-pre-abc${i}.dump.age"
  done

  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]

  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/weekly/swag-20260601T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/weekly/swag-20260201T000000Z.dump.age" ]

  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/monthly/swag-20260801T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/monthly/swag-20260201T000000Z.dump.age" ]

  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/predeploy/swag-20261212T000000Z-pre-abc12.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/predeploy/swag-20261202T000000Z-pre-abc02.dump.age" ]
}

@test "dry-run does not delete objects" {
  put_object daily "swag-20261201T000000Z.dump.age"
  put_object daily "swag-20261202T000000Z.dump.age"
  put_object daily "swag-20261203T000000Z.dump.age"
  put_object daily "swag-20261204T000000Z.dump.age"
  put_object daily "swag-20261205T000000Z.dump.age"
  put_object daily "swag-20261206T000000Z.dump.age"
  put_object daily "swag-20261207T000000Z.dump.age"
  put_object daily "swag-20261208T000000Z.dump.age"

  run "$PRUNE_SH" --dry-run
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"would delete"* || "$output" == *"dry-run"* || "$output" == *"DRY"* ]]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261201T000000Z.dump.age" ]
  ! grep -q '^deletefile ' "$RCLONE_STUB_LOG"
  ! grep -q '^delete ' "$RCLONE_STUB_LOG"
}

@test "does not delete objects that do not match the naming pattern" {
  put_object daily "swag-20261201T000000Z.dump.age"
  put_object daily "README.txt"
  put_object daily "random-backup.age"
  put_object daily "swag-not-a-timestamp.dump.age"

  # 8 matching dailies so something would be pruned if README were counted.
  local d
  for d in 02 03 04 05 06 07 08 09; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
  done

  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/README.txt" ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/random-backup.age" ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-not-a-timestamp.dump.age" ]
}

@test "failed rclone sidecar lsjson exits non-zero instead of treating it as no sidecar" {
  local d
  for d in 01 02 03 04 05 06 07 08; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
    put_object daily "swag-202612${d}T000000Z.dump.sha256"
  done
  export RCLONE_STUB_FAIL=lsjson
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261201T000000Z.dump.age" ]
}

@test "missing sidecar two-line empty lsjson is not a prune failure" {
  local d
  local stem="swag-20261201T000000Z.dump"
  for d in 01 02 03 04 05 06 07 08; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
  done
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"prune complete"* ]]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/${stem}.age" ]
  [ -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261208T000000Z.dump.age" ]
  grep -E -q "^lsjson .*${stem}\\.sha256" "$RCLONE_STUB_LOG"
  grep -E -q "^deletefile .*${stem}\\.age" "$RCLONE_STUB_LOG"
  if grep -E -q "^deletefile .*${stem}\\.sha256" "$RCLONE_STUB_LOG"; then
    echo "deletefile ran on a missing sidecar" >&2
    false
  fi
}

@test "prune lists sidecar before deleting age then deletes a present sidecar" {
  local d line_ls line_age line_sha
  for d in 01 02 03 04 05 06 07 08; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
    put_object daily "swag-202612${d}T000000Z.dump.sha256"
  done
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261201T000000Z.dump.age" ]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/swag-20261201T000000Z.dump.sha256" ]
  line_ls="$(grep -n 'lsjson .*swag-20261201T000000Z.dump.sha256' "$RCLONE_STUB_LOG" | head -n1 | cut -d: -f1)"
  line_age="$(grep -n 'deletefile .*swag-20261201T000000Z.dump.age' "$RCLONE_STUB_LOG" | head -n1 | cut -d: -f1)"
  line_sha="$(grep -n 'deletefile .*swag-20261201T000000Z.dump.sha256' "$RCLONE_STUB_LOG" | head -n1 | cut -d: -f1)"
  [ -n "$line_ls" ]
  [ -n "$line_age" ]
  [ -n "$line_sha" ]
  [ "$line_ls" -lt "$line_age" ]
  [ "$line_age" -lt "$line_sha" ]
}

@test "failed rclone listing exits non-zero instead of treating the prefix as empty" {
  put_object daily "swag-20261210T000000Z.dump.age"
  export RCLONE_STUB_FAIL=lsf
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" != *"nothing in daily/"* ]]
}

@test "missing r2.env escape hatch: prune warns and exits 0" {
  rm -f "$SWAG_BACKUP_ETC/r2.env"
  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"WARNING"* ]]
  [[ "$output" == *"r2.env"* ]]
}

@test "object at sidecar/Name does not count as sidecar presence" {
  local d stem="swag-20261201T000000Z.dump"
  local spoof_dir="$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/${stem}.sha256"
  for d in 01 02 03 04 05 06 07 08; do
    put_object daily "swag-202612${d}T000000Z.dump.age"
    if [[ "$d" != "01" ]]; then
      put_object daily "swag-202612${d}T000000Z.dump.sha256"
    fi
  done
  mkdir -p "$spoof_dir"
  printf 'not-the-sidecar\n' >"$spoof_dir/Name"

  run "$PRUNE_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [[ "$output" == *"prune complete"* ]]
  [ ! -f "$RCLONE_STUB_ROOT/crosswithswag-db-backups/daily/${stem}.age" ]
  [ -f "$spoof_dir/Name" ]
  if grep -E -q "^deletefile .*${stem}\\.sha256$" "$RCLONE_STUB_LOG"; then
    echo "deletefile ran on a spoofed sidecar path" >&2
    false
  fi
}

#!/usr/bin/env bats
# Runbook contract for dump-path guarantees, rclone empty config, and 501 logs.

load helpers

setup() {
  RUNBOOK="$(backup_repo_root)/docs/runbooks/db-backups.md"
}

@test "runbook uses mktemp for rclone empty config and cleans it up" {
  [ -f "$RUNBOOK" ]
  run grep -F '/tmp/rclone-empty.conf' "$RUNBOOK"
  echo "$output"
  [ "$status" -ne 0 ]
  grep -q mktemp "$RUNBOOK"
  grep -Eq 'rm -f.*"\$\{?rclone_|trap .*rm' "$RUNBOOK"
}

@test "runbook documents NotImplemented grep at rclone default log level" {
  [ -f "$RUNBOOK" ]
  grep -q 'journalctl -u swag-db-backup.service' "$RUNBOOK"
  grep -qi 'NotImplemented' "$RUNBOOK"
  grep -Eq 'NOTICE|default log level' "$RUNBOOK"
  run grep -E 'rclone[[:space:]].*(--log-level[[:space:]]+DEBUG|-vv)' "$RUNBOOK"
  echo "$output"
  [ "$status" -ne 0 ]
}

@test "runbook describes dump-path validation, not a sudoers glob-only guarantee" {
  [ -f "$RUNBOOK" ]
  grep -q realpath "$RUNBOOK"
  grep -q 'swag-[A-Za-z0-9T._-]' "$RUNBOOK"
  grep -Eqi 'symlink|regular file' "$RUNBOOK"
  grep -q -- '--ship-existing' "$RUNBOOK"
  run grep -E 'with \*\*only\*\* `--ship-existing` or a `SWAG_BACKUP_DIR/swag-\*\.dump`' "$RUNBOOK"
  echo "$output"
  [ "$status" -ne 0 ]
}

@test "runbook documents ship-existing skip-with-warning for invalid dumps" {
  [ -f "$RUNBOOK" ]
  grep -q -- '--ship-existing' "$RUNBOOK"
  grep -Eqi 'skip' "$RUNBOOK"
  grep -Eqi 'warning|WARN' "$RUNBOOK"
  grep -Eqi 'empty' "$RUNBOOK"
}

@test "runbook documents sha256 sidecar uploaded before ciphertext" {
  [ -f "$RUNBOOK" ]
  grep -Eqi 'sha256.*before|sidecar before|\.sha256.*first' "$RUNBOOK"
}

@test "runbook documents ship-existing skipped-count summary warning" {
  [ -f "$RUNBOOK" ]
  grep -q -- '--ship-existing' "$RUNBOOK"
  grep -Eqi 'skipped [0-9]|skip count|skipped-count|invalid dump' "$RUNBOOK"
}

@test "runbook documents exact sidecar presence check" {
  [ -f "$RUNBOOK" ]
  grep -Eqi 'sidecar/Name|<sidecar>/|objects under .sidecar' "$RUNBOOK"
}

@test "runbook documents remote md5 verify and multipart size fallback" {
  [ -f "$RUNBOOK" ]
  grep -Eqi 'md5|hashsum' "$RUNBOOK"
  grep -Eqi 'multipart' "$RUNBOOK"
  grep -Eqi 'upload verify mode' "$RUNBOOK"
  grep -Eqi 'hashsum' "$RUNBOOK"
  grep -Eqi 'lsjson' "$RUNBOOK"
  # rclone 1.60.1 never returns ETag; do not document a non-multipart ETag warning.
  run grep -Ei 'etag is not multipart|not multipart \(no' "$RUNBOOK"
  echo "$output"
  [ "$status" -ne 0 ]
}

@test "runbook documents restore-test sha256 sidecar check before pg_restore" {
  [ -f "$RUNBOOK" ]
  grep -Eq 'restore-test' "$RUNBOOK"
  grep -Eqi 'sha256sum -c' "$RUNBOOK"
  grep -Eqi 'before pg_restore|before restore|sidecar.*pg_restore' "$RUNBOOK"
}

@test "runbook documents VPS restore timer is a no-op without identity" {
  [ -f "$RUNBOOK" ]
  grep -Eqi 'no-op' "$RUNBOOK"
  grep -Eqi 'identity' "$RUNBOOK"
  grep -Eqi 'admin (PC|machine|workstation)' "$RUNBOOK"
  grep -F -q 'not from the VPS timer' "$RUNBOOK"
  grep -Eqi 'sidecar mismatch fails closed' "$RUNBOOK"
  grep -Eqi 'stays in the bucket|remain in the bucket|left in the bucket' "$RUNBOOK"
  grep -Eqi 'md5 or size mismatch|MD5 or size mismatch' "$RUNBOOK"
  grep -Eqi 'alert' "$RUNBOOK"
  grep -Eqi 'deletefile|rclone delete' "$RUNBOOK"
  grep -Eq '#78' "$RUNBOOK"
  grep -F -q 'sidecar is missing or empty' "$RUNBOOK"
}

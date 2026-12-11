# Shared bats helpers for deploy/backup tests.
# Scripts under test read SWAG_BACKUP_* overrides so nothing touches the real VPS paths.

backup_repo_root() {
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  cd "$here/../../.." && pwd
}

backup_scripts_dir() {
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  cd "$here/.." && pwd
}

backup_test_setup() {
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

  TEST_ROOT="$(mktemp -d "${BATS_TEST_TMPDIR:-/tmp}/swag-backup.XXXXXX")"
  export TEST_ROOT
  export SWAG_BACKUP_ETC="$TEST_ROOT/etc"
  export SWAG_BACKUP_DIR="$TEST_ROOT/backups"
  export SWAG_BACKUP_LOCK="$TEST_ROOT/backup.lock"
  export SWAG_BACKUP_SHIPPED="$TEST_ROOT/backups/.shipped"
  export TMPDIR="$TEST_ROOT/tmp"
  export RCLONE_STUB_ROOT="$TEST_ROOT/r2"
  export RCLONE_STUB_LOG="$TEST_ROOT/rclone.log"
  export DOCKER_STUB_LOG="$TEST_ROOT/docker.log"
  export AGE_STUB_LOG="$TEST_ROOT/age.log"
  export PG_DUMP_STUB_LOG="$TEST_ROOT/pg_dump.log"
  export CURL_STUB_LOG="$TEST_ROOT/curl.log"
  export RCLONE_STUB_FAIL="${RCLONE_STUB_FAIL:-0}"

  mkdir -p "$SWAG_BACKUP_ETC" "$SWAG_BACKUP_DIR" "$TMPDIR" "$RCLONE_STUB_ROOT"

  printf 'age1testrecipientpublickeyplaceholder\n' >"$SWAG_BACKUP_ETC/age-recipient.txt"
  chmod 644 "$SWAG_BACKUP_ETC/age-recipient.txt"

  cat >"$SWAG_BACKUP_ETC/r2.env" <<'EOF'
R2_ACCOUNT_ID=testaccountid1234567890
R2_ACCESS_KEY_ID=AKIAFAKEACCESSKEY99
R2_SECRET_ACCESS_KEY=s3cretTESTVALUE999
EOF
  chmod 600 "$SWAG_BACKUP_ETC/r2.env"

  : >"$RCLONE_STUB_LOG"
  : >"$DOCKER_STUB_LOG"
  : >"$AGE_STUB_LOG"
  : >"$PG_DUMP_STUB_LOG"
  : >"$CURL_STUB_LOG"

  export PATH="$here/stubs:$PATH"
  export SWAG_BACKUP_R2_BUCKET=crosswithswag-db-backups
  export SWAG_BACKUP_DB_CONTAINER=swag-postgres
  export SWAG_BACKUP_DB_NAME=swag
  export SWAG_BACKUP_TZ=Africa/Johannesburg
  umask 077
}

backup_test_teardown() {
  if [[ -n "${TEST_ROOT:-}" && -d "${TEST_ROOT:-}" ]]; then
    rm -rf "$TEST_ROOT"
  fi
}

# Distinctive values that must never appear in command output or stub argv logs.
SECRET_VALUES=(
  s3cretTESTVALUE999
  AKIAFAKEACCESSKEY99
  testaccountid1234567890
)

assert_no_secret_leak() {
  local blob="$1"
  local secret
  for secret in "${SECRET_VALUES[@]}"; do
    if [[ "$blob" == *"$secret"* ]]; then
      echo "secret value leaked into output: $secret" >&2
      return 1
    fi
  done
  if [[ -f "$RCLONE_STUB_LOG" ]]; then
    for secret in "${SECRET_VALUES[@]}"; do
      if grep -F -q -- "$secret" "$RCLONE_STUB_LOG" "$DOCKER_STUB_LOG" "$AGE_STUB_LOG" "$PG_DUMP_STUB_LOG"; then
        echo "secret value leaked into stub argv log: $secret" >&2
        return 1
      fi
    done
  fi
}

assert_rclone_dest() {
  local prefix="$1"
  grep -E -q "^copyto .* r2:crosswithswag-db-backups/${prefix}/" "$RCLONE_STUB_LOG"
}

assert_no_rclone_dest() {
  local prefix="$1"
  ! grep -E -q "^copyto .* r2:crosswithswag-db-backups/${prefix}/" "$RCLONE_STUB_LOG"
}

write_dump() {
  local path="$1"
  printf 'FAKE-PGDUMP-%s\n' "$(basename "$path")" >"$path"
}

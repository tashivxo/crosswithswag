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

  export SWAG_BACKUP_TEST_ORIG_PATH="${SWAG_BACKUP_TEST_ORIG_PATH:-$PATH}"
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
  if [[ -n "${SWAG_BACKUP_TEST_ORIG_PATH:-}" ]]; then
    export PATH="$SWAG_BACKUP_TEST_ORIG_PATH"
  fi
  if [[ -n "${TEST_ROOT:-}" && -d "${TEST_ROOT:-}" ]]; then
    # install_test_setup puts a PATH shim dir inside TEST_ROOT; do not
    # resolve `rm` from that dir while deleting it.
    /bin/rm -rf "$TEST_ROOT"
  fi
}

# Isolated PATH for install.sh: fake uid 0, stub apt-get/id, no age/rclone on PATH.
install_test_setup() {
  local cmd src bin
  export SWAG_BACKUP_TEST_ORIG_PATH="${SWAG_BACKUP_TEST_ORIG_PATH:-$PATH}"
  TEST_ROOT="$(mktemp -d "${BATS_TEST_TMPDIR:-/tmp}/swag-backup-install.XXXXXX")"
  export TEST_ROOT
  export SWAG_BACKUP_ETC="$TEST_ROOT/etc"
  export SWAG_BACKUP_INSTALL_DIR="$TEST_ROOT/dest"
  export SWAG_BACKUP_DIR="$TEST_ROOT/backups"
  export APT_GET_STUB_LOG="$TEST_ROOT/apt-get.log"
  export SUDO_STUB_LOG="$TEST_ROOT/sudo.log"
  export VISUDO_STUB_LOG="$TEST_ROOT/visudo.log"
  export ID_STUB_UID="${ID_STUB_UID:-0}"
  export SWAG_BACKUP_SUDOERS_FILE="$TEST_ROOT/sudoers.d/crosswithswag-backup"
  export SWAG_BACKUP_SYSTEMD_DIR="$TEST_ROOT/systemd"

  bin="$TEST_ROOT/bin"
  mkdir -p "$bin" "$SWAG_BACKUP_ETC" "$SWAG_BACKUP_INSTALL_DIR" "$SWAG_BACKUP_DIR" \
    "$TEST_ROOT/sudoers.d" "$SWAG_BACKUP_SYSTEMD_DIR"
  : >"$APT_GET_STUB_LOG"
  : >"$SUDO_STUB_LOG"
  : >"$VISUDO_STUB_LOG"

  # Real tools the installer and bats assertions may call. Omit age and rclone
  # so install.sh takes the "package missing" path.
  for cmd in env bash mkdir chmod rm cat mktemp install true false printf \
    basename dirname pwd head tee touch grep sed awk cut tr wc sort find \
    uname ls mv cp ln sleep date getent; do
    src="$(command -v "$cmd" 2>/dev/null || true)"
    if [[ -n "$src" && -e "$src" && ! -e "$bin/$cmd" ]]; then
      ln -s "$src" "$bin/$cmd"
    fi
  done

  cat >"$bin/id" <<'EOF'
#!/usr/bin/env bash
if [[ "${1:-}" == "-u" ]]; then
  printf '%s\n' "${ID_STUB_UID:-0}"
  exit 0
fi
printf 'id stub: unsupported: %s\n' "$*" >&2
exit 1
EOF
  chmod +x "$bin/id"

  cat >"$bin/apt-get" <<'EOF'
#!/usr/bin/env bash
{
  printf 'DEBIAN_FRONTEND=%s\n' "${DEBIAN_FRONTEND-UNSET}"
  printf 'argv:%s\n' "$(printf ' %s' "$@")"
} >>"${APT_GET_STUB_LOG:?}"

action=""
pkg=""
for arg in "$@"; do
  case "$arg" in
    update) action=update ;;
    install) action=install ;;
    -*) ;;
    *)
      if [[ "$action" == "install" && -z "$pkg" ]]; then
        pkg="$arg"
      fi
      ;;
  esac
done

# APT_GET_STUB_FAIL=update: fail update (never reaches install).
# APT_GET_STUB_FAIL=install|1: create the package binary on PATH, then exit 1
# so a `|| true` on apt-get install cannot hide the failure.
if [[ "$action" == "update" && "${APT_GET_STUB_FAIL:-0}" == "update" ]]; then
  echo "apt-get stub: simulated update failure" >&2
  exit 1
fi
# Plant age/rclone then fail update so `apt-get update || true` cannot hide it.
if [[ "$action" == "update" && "${APT_GET_STUB_FAIL:-0}" == "update-plant" ]]; then
  printf '#!/usr/bin/env bash\nexit 0\n' >"${TEST_ROOT:?}/bin/age"
  printf '#!/usr/bin/env bash\nexit 0\n' >"${TEST_ROOT}/bin/rclone"
  chmod +x "${TEST_ROOT}/bin/age" "${TEST_ROOT}/bin/rclone"
  echo "apt-get stub: simulated update failure after planting binaries" >&2
  exit 1
fi
if [[ "$action" == "install" && ( "${APT_GET_STUB_FAIL:-0}" == "install" || "${APT_GET_STUB_FAIL:-0}" == "1" ) ]]; then
  if [[ -n "$pkg" ]]; then
    printf '#!/usr/bin/env bash\nexit 0\n' >"${TEST_ROOT:?}/bin/${pkg}"
    chmod +x "${TEST_ROOT}/bin/${pkg}"
  fi
  echo "apt-get stub: simulated install failure" >&2
  exit 1
fi
exit 0
EOF
  chmod +x "$bin/apt-get"

  cat >"$bin/sudo" <<'EOF'
#!/usr/bin/env bash
printf 'sudo:%s\n' "$(printf ' %s' "$@")" >>"${SUDO_STUB_LOG:?}"
exec "$@"
EOF
  chmod +x "$bin/sudo"

  cat >"$bin/systemctl" <<'EOF'
#!/usr/bin/env bash
exit 0
EOF
  chmod +x "$bin/systemctl"

  cat >"$bin/visudo" <<'EOF'
#!/usr/bin/env bash
dest_exists=no
if [[ -n "${SWAG_BACKUP_SUDOERS_FILE:-}" && -f "${SWAG_BACKUP_SUDOERS_FILE}" ]]; then
  dest_exists=yes
fi
printf 'visudo dest_exists=%s argv:%s\n' "$dest_exists" "$(printf ' %s' "$@")" >>"${VISUDO_STUB_LOG:?}"
if [[ "${VISUDO_STUB_FAIL:-0}" == "1" ]]; then
  echo "visudo stub: simulated invalid sudoers" >&2
  exit 1
fi
exit 0
EOF
  chmod +x "$bin/visudo"

  export PATH="$bin"
  umask 077
}

# command -v age/rclone succeed so install.sh continues past package install.
install_provide_tools() {
  printf '#!/usr/bin/env bash\nexit 0\n' >"$TEST_ROOT/bin/age"
  printf '#!/usr/bin/env bash\nexit 0\n' >"$TEST_ROOT/bin/rclone"
  chmod +x "$TEST_ROOT/bin/age" "$TEST_ROOT/bin/rclone"
}

assert_rclone_r2_compat_env() {
  grep -q 'RCLONE_CONFIG_R2_PROVIDER=Cloudflare' "$RCLONE_STUB_LOG"
  grep -q 'RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true' "$RCLONE_STUB_LOG"
  grep -q 'RCLONE_CONFIG_R2_NO_HEAD=true' "$RCLONE_STUB_LOG"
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

# ln -s on MSYS often copies; skip symlink assertions unless this is a real link.
make_symlink() {
  local target="$1" link="$2"
  ln -s "$target" "$link"
  [[ -L "$link" ]]
}

assert_backup_error() {
  local needle="$1"
  # bats `run` sets $output; shellcheck cannot see that.
  # shellcheck disable=SC2154
  printf '%s\n' "$output" | grep -F -q -- "[swag-backup] ERROR: ${needle}"
}

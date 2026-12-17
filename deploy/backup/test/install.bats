#!/usr/bin/env bats
# Behaviour contract for deploy/backup/install.sh (PATH shims; fake uid 0).

load helpers

setup() {
  install_test_setup
  INSTALL_SH="$(backup_scripts_dir)/install.sh"
}

teardown() {
  backup_test_teardown
}

@test "install.sh as root invokes apt-get with DEBIAN_FRONTEND set when age is missing" {
  run "$INSTALL_SH"
  echo "$output"
  echo "--- apt-get log ---"
  cat "$APT_GET_STUB_LOG"

  grep -Eq 'argv:.*install -y age' "$APT_GET_STUB_LOG"
  awk '
    /^DEBIAN_FRONTEND=/ { fe = $0 }
    /argv:.*install -y (age|rclone)/ {
      if (fe !~ /DEBIAN_FRONTEND=noninteractive/) {
        print "apt-get install without DEBIAN_FRONTEND=noninteractive: " $0 > "/dev/stderr"
        exit 1
      }
    }
  ' "$APT_GET_STUB_LOG"
}

@test "install.sh as root exits non-zero if age is still missing after apt-get" {
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" == *"[swag-backup-install] ERROR: age is not on PATH after installing package age"* ]]
}

@test "install.sh as root exits non-zero if rclone is still missing after apt-get" {
  printf '#!/usr/bin/env bash\nexit 0\n' >"$TEST_ROOT/bin/age"
  chmod +x "$TEST_ROOT/bin/age"
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" == *"[swag-backup-install] ERROR: rclone is not on PATH after installing package rclone"* ]]
}

@test "install.sh exits non-zero when apt-get install fails" {
  # Stub creates age/rclone on PATH then exits 1 so `apt-get … || true` cannot hide it.
  export APT_GET_STUB_FAIL=install
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [ -x "$TEST_ROOT/bin/age" ]
}

@test "install.sh exits non-zero when apt-get update fails" {
  export APT_GET_STUB_FAIL=update
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [ ! -e "$TEST_ROOT/bin/age" ]
}

@test "install.sh exits non-zero when apt-get update fails after planting the binary" {
  export APT_GET_STUB_FAIL=update-plant
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [ -x "$TEST_ROOT/bin/age" ]
}

@test "install.sh uses SWAG_BACKUP_DIR for the local dump directory" {
  install_provide_tools
  export SWAG_BACKUP_DIR="$TEST_ROOT/dumps-from-install"
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [ -d "$SWAG_BACKUP_DIR" ]
}

@test "install.sh validates sudoers with visudo -cf on a temp file before installing it" {
  install_provide_tools
  export SWAG_BACKUP_DIR="$TEST_ROOT/dumps-from-install"
  run "$INSTALL_SH"
  echo "$output"
  echo "--- visudo log ---"
  cat "$VISUDO_STUB_LOG"
  [ "$status" -eq 0 ]
  grep -q -- '-cf' "$VISUDO_STUB_LOG"
  grep -q 'dest_exists=no' "$VISUDO_STUB_LOG"
  ! grep -F -- "$SWAG_BACKUP_SUDOERS_FILE" "$VISUDO_STUB_LOG"
  [ -f "$SWAG_BACKUP_SUDOERS_FILE" ]
}

@test "install.sh does not install sudoers if visudo -cf fails" {
  install_provide_tools
  export SWAG_BACKUP_DIR="$TEST_ROOT/dumps-from-install"
  export VISUDO_STUB_FAIL=1
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  grep -q -- '-cf' "$VISUDO_STUB_LOG"
  [ ! -f "$SWAG_BACKUP_SUDOERS_FILE" ]
}

@test "generated sudoers allows only --ship-existing and is sudo-rs compatible" {
  install_provide_tools
  export SWAG_BACKUP_DIR="$TEST_ROOT/dumps-from-install"
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -eq 0 ]
  [ -f "$SWAG_BACKUP_SUDOERS_FILE" ]
  cat "$SWAG_BACKUP_SUDOERS_FILE"
  # Exact-content: bats `! grep` never fails unless it is the last line (`set -e`
  # ignores negated commands), so a bare backup.sh / NOPASSWD: ALL / wildcard
  # extra rule would still pass. Non-comment, non-blank lines must be only:
  #   deploy ALL=(root) NOPASSWD: <DEST>/backup.sh --ship-existing
  expected="${SWAG_BACKUP_DEPLOY_USER:-deploy} ALL=(root) NOPASSWD: ${SWAG_BACKUP_INSTALL_DIR}/backup.sh --ship-existing"
  rules="$(awk '/^[[:space:]]*($|#)/ { next } { print }' "$SWAG_BACKUP_SUDOERS_FILE")"
  [ "$rules" = "$expected" ]

  # sudo-rs / visudo-rs reject wildcards in command arguments. Assert no glob
  # metacharacters on non-comment rule lines so GNU visudo cannot hide this.
  awk '
    /^[[:space:]]*($|#)/ { next }
    index($0, "*") || index($0, "?") || index($0, "[") {
      print "wildcard on sudoers rule line: " $0 > "/dev/stderr"
      err = 1
    }
    END { exit err+0 }
  ' "$SWAG_BACKUP_SUDOERS_FILE"

  run grep -F -q 'swag-*.dump' "$SWAG_BACKUP_SUDOERS_FILE"
  [ "$status" -ne 0 ]
  run grep -E -q 'backup\.sh[[:space:]]*$' "$SWAG_BACKUP_SUDOERS_FILE"
  [ "$status" -ne 0 ]

  orig_visudo=""
  if [[ -n "${SWAG_BACKUP_TEST_ORIG_PATH:-}" ]]; then
    orig_visudo="$(PATH="$SWAG_BACKUP_TEST_ORIG_PATH" command -v visudo || true)"
  fi
  if [[ -z "$orig_visudo" || "$orig_visudo" == "$TEST_ROOT/bin/visudo" ]]; then
    orig_visudo="$(command -v visudo || true)"
  fi
  if [[ -n "$orig_visudo" && "$orig_visudo" != "$TEST_ROOT/bin/visudo" ]]; then
    run "$orig_visudo" -cf "$SWAG_BACKUP_SUDOERS_FILE"
    echo "real visudo ($orig_visudo): status=$status output=$output"
    [ "$status" -eq 0 ]
  fi
}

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
  [[ "$output" == *"age"* ]]
  [[ "$output" != *"DEBIAN_FRONTEND=noninteractive: command not found"* ]]
  [[ "$output" != *"DEBIAN_FRONTEND=noninteractive: No such file"* ]]
}

@test "install.sh as root exits non-zero if rclone is still missing after apt-get" {
  printf '#!/usr/bin/env bash\nexit 0\n' >"$TEST_ROOT/bin/age"
  chmod +x "$TEST_ROOT/bin/age"
  run "$INSTALL_SH"
  echo "$output"
  [ "$status" -ne 0 ]
  [[ "$output" == *"rclone"* ]]
  [[ "$output" != *"DEBIAN_FRONTEND=noninteractive: command not found"* ]]
  [[ "$output" != *"DEBIAN_FRONTEND=noninteractive: No such file"* ]]
}

@test "install.sh uses set -euo pipefail and does not mask failures through tail" {
  grep -q 'set -euo pipefail' "$INSTALL_SH"
  ! grep -E '[^#[:space:]]\|[[:space:]]*tail' "$INSTALL_SH"
}

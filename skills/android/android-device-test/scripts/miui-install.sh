#!/usr/bin/env bash
# Install APKs on a MIUI / Xiaomi phone and auto-tap the "Install via USB" prompt (10 s countdown).
# Usage: miui-install.sh <serial> <apk>...
#
# Rules:
# - Never uninstalls (`install -r -d` only); fresh installs after an uninstall require manual approval.
# - Detects MIUI's `AdbInstallActivity` via `dumpsys window` so it works even while AndroidWorld or
#   Maestro holds the single `UiAutomation` connection (where `uiautomator dump` would fail/kill it).
# - Taps the left button ("Install", ~28.8% width, ~91.2% height; 113x796 dp on 393x873 dp MIUI) and
#   NEVER ticks "Remember my choice".
# - Stops immediately on the first failure: MIUI locks out USB installs after repeated failed tries.
set -u

serial="${1:?usage: miui-install.sh <serial> <apk>...}"
shift
[ "$#" -ge 1 ] || { echo "usage: miui-install.sh <serial> <apk>..." >&2; exit 2; }

export LM_ENFORCE=0

size_raw=$(adb -s "$serial" shell wm size 2>/dev/null | awk -F': ' '/Override|Physical/{s=$2} END{print s}' | tr -d '\r')
w_px="${size_raw%x*}"
h_px="${size_raw#*x}"
if [ -z "$w_px" ] || [ "$w_px" = "$size_raw" ]; then
  density=$(adb -s "$serial" shell wm density 2>/dev/null | awk '{print $NF}' | tr -d '\r' | tail -1)
  density="${density:-440}"
  tap_x=$((113 * density / 160))
  tap_y=$((796 * density / 160))
else
  tap_x=$((w_px * 113 / 393))
  tap_y=$((h_px * 796 / 873))
fi

tap_prompt_if_focused() {
  adb -s "$serial" shell dumpsys window 2>/dev/null | grep -q 'mCurrentFocus=.*AdbInstallActivity' || return 1
  printf '%s %s\n' "$tap_x" "$tap_y"
}

for apk in "$@"; do
  [ -f "$apk" ] || { echo "APK not found: $apk" >&2; exit 1; }
  echo "== Installing $apk on $serial"
  out=$(mktemp)
  adb -s "$serial" install -r -d "$apk" >"$out" 2>&1 &
  pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if xy=$(tap_prompt_if_focused); then
      echo "MIUI AdbInstallActivity detected -> tapping Install at $xy"
      # shellcheck disable=SC2086
      adb -s "$serial" shell input tap $xy
      sleep 1
    fi
    sleep 1
  done
  rc=0
  wait "$pid" || rc=$?
  tail -3 "$out"
  rm -f "$out"
  if [ "$rc" -ne 0 ]; then
    echo "Install failed (exit $rc); stopping immediately without retries (MIUI locks out repeated failures)." >&2
    exit 1
  fi
done

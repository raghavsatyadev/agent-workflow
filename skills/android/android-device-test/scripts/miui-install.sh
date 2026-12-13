#!/usr/bin/env bash
# Install APKs on a MIUI / Xiaomi phone and auto-tap the "Install via USB" prompt (10 s countdown).
# Usage: miui-install.sh <serial> <apk>...
#
# Rules:
# - Never uninstalls (`install -r -t -d` only); fresh installs after an uninstall require manual approval.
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

if ! command -v adb >/dev/null 2>&1; then
  for _sdk in "${ANDROID_HOME:-}" "${ANDROID_SDK_ROOT:-}" "$HOME/Library/Android/sdk" "$HOME/Android/Sdk" "${LOCALAPPDATA:-$HOME/AppData/Local}/Android/Sdk"; do
    [ -n "$_sdk" ] && [ -d "$_sdk/platform-tools" ] && { PATH="$PATH:$_sdk/platform-tools"; export PATH; break; }
  done
fi

# Wake the screen and keep it awake on USB so MIUI's AdbInstallActivity isn't hidden behind Doze.
adb -s "$serial" shell input keyevent KEYCODE_WAKEUP >/dev/null 2>&1 || true
adb -s "$serial" shell wm dismiss-keyguard >/dev/null 2>&1 || true
adb -s "$serial" shell svc power stayon usb >/dev/null 2>&1 || true

# Refuse before starting adb install if the device is securely PIN/pattern locked — MIUI hides
# AdbInstallActivity behind Keyguard and counts the 10 s timeout toward USB-install lockout.
if adb -s "$serial" shell dumpsys trust 2>/dev/null | grep -q 'deviceLocked=1'; then
  echo "Device $serial is securely locked (deviceLocked=1). Unlock the screen first so MIUI's Install via USB prompt can appear." >&2
  exit 2
fi

size_raw=$(adb -s "$serial" shell wm size 2>/dev/null | awk -F': ' '/Override|Physical/{s=$2} END{print s}' | tr -d '\r')
w_px="${size_raw%x*}"
h_px="${size_raw#*x}"
if [ -z "$w_px" ] || [ "$w_px" = "$size_raw" ]; then
  density=$(adb -s "$serial" shell wm density 2>/dev/null | awk '{print $NF}' | tr -d '\r' | tail -n 1)
  density="${density:-440}"
  tap_x=$((113 * density / 160))
  tap_y=$((796 * density / 160))
else
  tap_x=$((w_px * 113 / 393))
  tap_y=$((h_px * 796 / 873))
fi

tap_prompt_if_focused() {
  adb -s "$serial" shell "dumpsys window displays | grep -q 'mCurrentFocus=.*AdbInstallActivity'" 2>/dev/null || return 1
  printf '%s %s\n' "$tap_x" "$tap_y"
}

for apk in "$@"; do
  [ -f "$apk" ] || { echo "APK not found: $apk" >&2; exit 1; }
  echo "== Installing $apk on $serial"
  out=$(mktemp "${TMPDIR:-/tmp}/miui-install.XXXXXX")
  adb -s "$serial" install -r -t -d "$apk" >"$out" 2>&1 &
  pid=$!
  settled=0
  while kill -0 "$pid" 2>/dev/null; do
    if xy=$(tap_prompt_if_focused); then
      if [ "$settled" -eq 0 ]; then
        # Let MIUI's ~450ms bottom-sheet slide-up transition finish before the first tap.
        sleep 0.8
        settled=1
      fi
      echo "MIUI AdbInstallActivity detected -> tapping Install at $xy"
      # shellcheck disable=SC2086
      adb -s "$serial" shell input tap $xy
      sleep 1.2
    else
      sleep 0.4
    fi
  done
  rc=0
  wait "$pid" || rc=$?
  tail -n 3 "$out"
  rm -f "$out"
  if [ "$rc" -ne 0 ]; then
    echo "Install failed (exit $rc); stopping immediately without retries (MIUI locks out repeated failures)." >&2
    exit 1
  fi
done

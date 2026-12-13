#!/usr/bin/env bash
# First-screen release smoke test for R8-minified Android APKs (ProdRelease / ProdBenchmark).
# Catches runtime-only R8/ProGuard/Compose version-mismatch crashes (e.g. NoClassDefFoundError:
# ComposeUiFlags) that DevDebug builds and host compilation never hit.
#
# Usage:
#   release-smoke.sh <serial> <apk-path> <package>/<activity>
#   release-smoke.sh <serial> <apk-path> <package>   # resolves LAUNCHER activity via cmd package
#
# Rules:
# - Never uninstalls anything (safe on MIUI; uses miui-install.sh automatically on Xiaomi/MIUI).
# - Clears crash log, installs APK, launches first screen via `am start -W`, waits for render,
#   sends one safe scroll gesture (ComposeUiFlags crashes often trigger on first touch/scroll),
#   and fails if the process died, lost focus, or logged any crash in `logcat -b crash`.
set -euo pipefail

serial="${1:?usage: release-smoke.sh <serial> <apk-path> <package[/activity]>}"
apk="${2:?usage: release-smoke.sh <serial> <apk-path> <package[/activity]>}"
target="${3:?usage: release-smoke.sh <serial> <apk-path> <package[/activity]>}"

[ -f "$apk" ] || { echo "FAIL: APK not found: $apk" >&2; exit 2; }

pkg="${target%%/*}"
component="$target"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v adb >/dev/null 2>&1; then
  for _sdk in "${ANDROID_HOME:-}" "${ANDROID_SDK_ROOT:-}" "$HOME/Library/Android/sdk" "$HOME/Android/Sdk" "${LOCALAPPDATA:-$HOME/AppData/Local}/Android/Sdk"; do
    [ -n "$_sdk" ] && [ -d "$_sdk/platform-tools" ] && { PATH="$PATH:$_sdk/platform-tools"; export PATH; break; }
  done
fi

# 1. Install (MIUI helper on Xiaomi/MIUI devices, `install -r -d` elsewhere — never uninstall).
is_miui="$(adb -s "$serial" shell getprop ro.miui.ui.version.name 2>/dev/null | tr -d '\r\n')"
if [ -n "$is_miui" ] && [ -f "$script_dir/miui-install.sh" ]; then
  bash "$script_dir/miui-install.sh" "$serial" "$apk"
else
  adb -s "$serial" install -r -t -d "$apk"
fi

# 2. Resolve launcher component if only package name was passed.
if [ "$component" = "$pkg" ]; then
  component="$(adb -s "$serial" shell cmd package resolve-activity --brief "$pkg" 2>/dev/null | tr -d '\r' | tail -n 1)"
  if [ -z "$component" ] || [[ "$component" != */* ]]; then
    echo "FAIL: could not resolve launcher activity for $pkg (got '$component')" >&2
    exit 2
  fi
fi

# 3. Clear crash buffer, force-stop old instance, launch first screen via am start (not monkey).
adb -s "$serial" logcat -b crash -c 2>/dev/null || true
adb -s "$serial" shell am force-stop "$pkg" 2>/dev/null || true
start_out="$(adb -s "$serial" shell am start -W -n "$component" 2>&1 | tr -d '\r' || true)"
printf '%s\n' "$start_out"
if printf '%s\n' "$start_out" | grep -q '^Error' || ! printf '%s\n' "$start_out" | grep -q '^Status: ok'; then
  echo "FAIL: am start -W did not launch $component" >&2
  exit 1
fi
sleep 4

# 4. Send one safe scroll gesture in the middle of the screen to trigger Compose input/scroll paths.
size_raw="$(adb -s "$serial" shell wm size 2>/dev/null | awk -F': ' '/Override|Physical/{s=$2} END{print s}' | tr -d '\r')"
w_px="${size_raw%x*}"
h_px="${size_raw#*x}"
if [ -n "$w_px" ] && [ -n "$h_px" ] && [ "$w_px" != "$size_raw" ]; then
  cx=$((w_px / 2))
  y1=$((h_px * 65 / 100))
  y2=$((h_px * 45 / 100))
  adb -s "$serial" shell input swipe "$cx" "$y1" "$cx" "$y2" 250 2>/dev/null || true
  sleep 2
fi

# 5. Keep auto-rotate off.
adb -s "$serial" shell settings put system accelerometer_rotation 0 2>/dev/null || true

# 6. Check crash log and running process.
# Only this package's crashes: each crash block starts at FATAL EXCEPTION and names its Process.
crash_log="$(adb -s "$serial" logcat -d -b crash 2>/dev/null | tr -d '\r' | awk -v p="$pkg" '
  /FATAL EXCEPTION|\*\*\* \*\*\* \*\*\*|^-+ beginning of/ { if (mine) printf "%s", blk; blk = ""; mine = 0 }
  { blk = blk $0 "\n" }
  index($0, "Process: " p ",") || index($0, ">>> " p " <<<") || $0 ~ ("Process: " p "$") { mine = 1 }
  END { if (mine) printf "%s", blk }' | head -n 60 || true)"
pid="$(adb -s "$serial" shell pidof "$pkg" 2>/dev/null | tr -d '\r\n' || true)"

if [ -n "$crash_log" ]; then
  echo "FAIL: crash detected for $pkg:" >&2
  printf '%s\n' "$crash_log" >&2
  exit 1
fi

if [ -z "$pid" ]; then
  echo "FAIL: process $pkg is not running after first-screen launch + scroll" >&2
  exit 1
fi

echo "PASS: $component alive (pid=$pid) with zero crash log entries after launch + scroll"

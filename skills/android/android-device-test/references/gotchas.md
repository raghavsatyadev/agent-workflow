# Device-test gotchas

> Read when: an adb/Maestro/instrumentation step behaves oddly (services unbound, duplicate devices, rotation flips, silent DB failures, dim/idle screens).

1. `uiautomator dump` (and `dev.sh dump/find/tap/scroll/wait/gone`) rebinds every accessibility
   service: fine for setup, never while testing one.
2. Git Bash rewrites `/sdcard/…`; prefix `MSYS_NO_PATHCONV=1` (dev.sh does).
3. Wireless debugging may list a phone twice (`… (2)`): `adb disconnect` the `(2)` one, or
   `adb mdns services` → `adb connect ip:port`.
4. Lookalike overlays from other apps (keyboards, assistants): check the owner with
   `adb shell dumpsys window windows | grep -E "Window #|package="`.
5. `connectedDebugAndroidTest` uninstalls the app. Install app + test APK, then
   `adb shell am instrument -w -e class <Test> <pkg>.test/androidx.test.runner.AndroidJUnitRunner`.
6. Reinstalling stops overlay/accessibility services: start and grant again, confirm with
   `adb shell dumpsys accessibility | grep "Bound services"`.
7. `monkey` (and ARTEMIS launches) turn auto-rotate on: check `settings get system accelerometer_rotation`
   before/after, restore to `0`.
8. A Room schema older than the device DB can stop writes silently: stop the app, then
   `run-as <pkg> sh -c 'rm -f databases/<db>*'`.
9. Screenshot before a coordinate tap; aim at plain text, confirm the next screen.
10. Restore every global setting you change (`animator_duration_scale`, `font_scale`) in the same
    command and read it back. Record at `--size 720x1560`.
11. Some OEM skins dim and palm-reject when idle: `svc power stayon true` for long runs.
12. MIUI `AdbInstallActivity`: `scripts/miui-install.sh <serial> <apk>` watches `dumpsys window` (safe
    even when `UiAutomation` is held) and taps the left "Install" without ticking "Remember my choice".

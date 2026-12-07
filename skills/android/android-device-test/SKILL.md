---
name: android-device-test
description: On-device testing and bug reproduction for an Android app (Maestro/Mobly flows, ARTEMIS + 429 key rotation, ADB and dev.sh for install, permissions, logcat and files). Use when a change needs checking on a phone, a bug needs reproducing, or ARTEMIS hits quota limits.
---

# Android device test

Package = `APPLICATION_ID`, module = `APP_MODULE`, variant = `APP_VARIANT` (all in `agent-kit.env`).
The app's own flows, prompts, log tags and gotchas live in the project at **`.agents/flows/`**
(`flows.md` + `*.yaml`) — read that first.

**Use the developer's physical phone** (`adb devices -l`; a preferred model may be named in the
user's global rules or machine-local notes). An emulator only when no phone is attached or the user
asks — then use the global `headless-emulator` skill (`emu up`), never a windowed one.

## Pick the driver

- **Interactive inspection & driving (default when available):** **AndroidWorld MCP** (`androidworld` server). Always use it instead of native `adb` / `emu adb` / `emu shot` for devices, UI tree (`get_ui`), screenshots, tap/swipe/type/keys, apps (`list_apps`/`open_app`/`manage_app`), runtime permissions (`set_permission`), device settings (`set_device_settings`), logs/crashes (`logcat`/`get_last_crash`/`get_work_jobs`), SharedPreferences, and SQLite. `tool-guard` blocks native `adb` equivalents while AndroidWorld MCP is running.
  - **If AndroidWorld is not running**, start it automatically (`"$env:LOCALAPPDATA\AndroidWorld\AndroidWorld.exe" --mcp` on Windows, `/Applications/AndroidWorld.app/Contents/MacOS/AndroidWorld --mcp` on macOS, `androidworld --mcp` on Linux; closing its GUI window keeps it running in the system tray).
  - **If AndroidWorld is not installed**, guide the user to install it from `https://github.com/raghavsatyadev/AndroidWorld/releases` (MSI/DMG/DEB), open **Settings › MCP server**, set **Full control**, and click their agent's one-click **Connect** button.
- **Fast Compose UI iteration (when HotSwan plugin is enabled in the project):** **HotSwan** (`hotswan` skill — `hotswan reload --json`) pushes structural/literal Kotlin edits live to the running `DevDebug` app in seconds with state preserved and before/after visual diffs. Opt in per project via `hotswan-setup`. `ProdRelease` still requires `release-smoke.sh`.
- **Known repeatable flows** (regression suites, system pickers, multi-device): a **Maestro** flow in `.agents/flows/`, or a **Mobly** test when it needs Python logic or two devices. Fast, no model calls.
- **Really dynamic** (long exploration, accessibility overlays when Maestro can't run): **ARTEMIS** or **AndroidWorld MCP**. When a run finds a fixed path, save it as a Maestro flow and replay that next time.
- **Below MCP / fallback** (APK install, `push`/`pull`, `am instrument`, overlay/a11y grants, or when AndroidWorld MCP is off): ADB / `dev.sh`.

## Maestro

```bash
MAESTRO_CLI_NO_ANALYTICS=1 ~/.maestro/maestro/bin/maestro --platform android --device <serial> --no-reinstall-driver test .agents/flows
```

Pass `--no-reinstall-driver` on Xiaomi / MIUI phones so Maestro doesn't uninstall and reinstall
`dev.mobile.maestro(.test)` (which triggers manual USB-install prompts). Maestro can drive other
apps' screens. It **cannot test accessibility overlays**: Android unbinds the app's accessibility
service during a run. If the app has one, keep `launchApp: {stopApp: false}` in every flow (a
force-stop disables the service).

## ARTEMIS

Basics are in the `artemis-mobile-testing` rule. `mobile_get_device_state` for ground truth,
`mobile_inspect_trace` screenshots as evidence; never guess coordinates. Write prompts as explicit
steps: the current screen, each element to tap by name, and what to report (local models loop on
vague goals). Skip `locked_app_package` when the flow leaves the app; check at one minute and stop a
run that hasn't moved, finishing with Maestro or adb. On `429` / `RESOURCE_EXHAUSTED` quota errors,
rotate keys per [artemis-key-rotation.md](references/artemis-key-rotation.md).

## ADB and dev.sh

`D=.agents/skills/android-device-test/scripts/dev.sh` — device cache in `memory/devices/`, dumps
in `tmp/` ([workspace-cleanup](../workspace-cleanup/SKILL.md)).

| Task | Command |
| --- | --- |
| Install | `./gradlew <APP_MODULE>:install<APP_VARIANT>` |
| Install on MIUI (10 s prompt) | `bash .agents/skills/android-device-test/scripts/miui-install.sh <serial> <apk>...` (auto-taps `AdbInstallActivity` Install, `install -r -d` only, never retries) |
| Release first-screen smoke test | `bash .agents/skills/android-device-test/scripts/release-smoke.sh <serial> <apk> <pkg>` (installs R8 `ProdRelease`/`ProdBenchmark` APK, launches first screen, scrolls once, asserts live process and zero crash-buffer errors; after dependency/plugin changes, smoke-test **both** `DevDebug` and `ProdRelease` APKs) |
| Grant overlay / accessibility | `bash $D grant overlay` / `bash $D grant a11y` |
| Logs | `bash $D log <Tag>` |
| App files | `bash $D files` |
| Launch (not `monkey`) | `adb shell am start -n "$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER <pkg> \| tail -1 \| tr -d '\r')"` |
| Keep awake | `adb shell "svc power stayon true; settings put system screen_off_timeout 600000"` |
| Reset app (wipes data) | `adb shell pm clear <pkg>` |

## CI Baseline Profile reliability

Gradle Managed Device baseline-profile runs flake on emulators that never go idle. Checklist:

- **No endless animations:** gate every `rememberInfiniteTransition` (shimmer, drift, pulse) behind
  `animationsEnabled()`, so a `0` animator scale stops it and UiAutomator can reach idle.
- **Animation scales:** in `@Before`, read each of the three global scales, store it in a map, set
  `0`; do each setting in its own `runCatching` so one failure doesn't skip the rest. `@After`
  restores from the map.
- **App start:** `device.wait(Until.hasObject(By.pkg(packageName).depth(0)), timeout)`, not a
  text match on the first screen.
- **Idle:** `Configurator.getInstance().waitForIdleTimeout = 500` (ms); the default waits far
  longer on a busy emulator.
- **Stale nodes:** wrap scroll/click helpers in a short retry on `StaleObjectException`.
- **One shard:** `-Pandroid.experimental.androidTest.numManagedDeviceShards=1`.
- **Clean start (local runs):** `./gradlew --stop` and stop stray emulators before the managed device launches, so a stale daemon or emulator doesn't hold the device.
- **Locale-safe selectors:** `Modifier.testTag("x")` with `testTagsAsResourceId = true` on the
  root, then `By.res("x")`. Never select by visible text; CI locale and strings change.

## Direct Boot TV launchers

A launcher marked `directBootAware` runs before the user unlocks, when only device-protected (DE)
storage is readable:

- Cache one `applicationContext.createDeviceProtectedStorageContext()` and use it for settings and
  favourites; guard helpers that may already receive a DE-only context (don't wrap it twice).
- Migrate credential-protected data once, then write a `_de_migrated` sentinel. Never overwrite
  values the app already wrote to DE storage during Direct Boot.
- Register for `Intent.ACTION_USER_UNLOCKED` and reload cached settings/favourites after unlock.

## Gotchas

1. `uiautomator dump` (and `dev.sh dump/find/tap/scroll/wait/gone`) rebinds every accessibility
   service — fine for setup, never while testing one.
2. PowerShell corrupts `adb exec-out screencap -p > f.png`; use `screencap -p /sdcard/s.png` + pull.
3. Git Bash rewrites `/sdcard/…`; prefix `MSYS_NO_PATHCONV=1` (dev.sh does).
4. Wireless debugging may list a phone twice (`… (2)`); `adb disconnect` the `(2)` one, or
   `adb mdns services` → `adb connect ip:port`.
5. Lookalike overlays from other apps (keyboards, assistants): check the owner with
   `adb shell dumpsys window windows | grep -E "Window #|package="`.
6. `connectedDebugAndroidTest` uninstalls the app. Instead install app + test APK, then
   `adb shell am instrument -w -e class <Test> <pkg>.test/androidx.test.runner.AndroidJUnitRunner`.
7. Reinstalling stops overlay/accessibility services: start and grant again, then confirm with
   `adb shell dumpsys accessibility | grep "Bound services"`.
8. `monkey` (and ARTEMIS launches) turn auto-rotate on. Check
   `settings get system accelerometer_rotation` before/after; restore to `0`.
9. A Room schema older than the device DB can stop writes silently: stop the app, then
   `run-as <pkg> sh -c 'rm -f databases/<db>*'`.
10. Screenshot before a coordinate tap; aim at plain text, confirm the next screen.
11. Put back every global setting you change (`animator_duration_scale`, `font_scale`) in the same
    command, and read it back. Record at `--size 720x1560`.
12. Samsung dims and palm-rejects when idle — `svc power stayon true` for long runs.
13. **Xiaomi / MIUI USB-install 10 s dialog (`AdbInstallActivity`):** Never uninstall apps on a MIUI
    phone (`pm clear` instead; update in place via `install -r -d`). First-time packages show a 10 s
    countdown dialog; `scripts/miui-install.sh <serial> <apk>` watches `dumpsys window` (safe even
    when `UiAutomation` is held) and taps the left "Install" button automatically without ticking
    "Remember my choice". Never retry failed installs in a loop (MIUI locks out USB installs).
14. **Desktop companion / local server apps:** When smoke-testing an Android app that pairs with a
    desktop companion or local server app (e.g. a backup server, LAN sync host, or local relay),
    launch and keep that desktop app running during the Android smoke test so the mobile app
    exercises its live companion/server path instead of an offline error screen.

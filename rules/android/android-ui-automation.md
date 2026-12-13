---
trigger: model_decision
description: When reading an Android screen, tapping/typing, inspecting devices, apps, logs, crashes or WorkManager, changing device settings, auditing a11y, or running instrumentation.
---

# Android UI automation

**Use the AndroidWorld MCP server (`androidworld`) instead of native `adb` / `emu adb` / `emu shot` whenever it is available.**

1. **Running?** The `SessionStart` hook (`start-services.mjs`) launches headless `AndroidWorld --mcp` for projects with `START_SERVICES="androidworld"` (or detected Android `agent-kit.env`). Not responding but installed → start it:
   - Windows: `Start-Process "$env:LOCALAPPDATA\AndroidWorld\AndroidWorld.exe" -ArgumentList "--mcp"`
   - macOS: `/Applications/AndroidWorld.app/Contents/MacOS/AndroidWorld --mcp &`
   - Linux: `androidworld --mcp &` (or `/opt/androidworld/bin/AndroidWorld --mcp &`)
   Closing the window keeps it in the tray. **Not installed** → stop and guide the user: install from `https://github.com/raghavsatyadev/AndroidWorld/releases` (`.msi`/`.dmg`/`.deb`, or `./gradlew :desktop:packageReleaseMsi` / `packageDmg` / `packageDeb`), open **Settings › MCP server**, set **Full control**, click their agent's **Connect** (or **Copy JSON**).
2. **Mandatory while MCP listens** (`tool-guard` checks `~/.androidworld/state.json`):
   - Devices/state: `list_devices`, `get_device_state`, `set_device_settings` (not `adb devices`, `settings put`, `wm density`, `cmd uimode night`).
   - Screen/input: `get_ui` (~20 ms, TalkBack-safe), `screenshot` (`annotate=true`), `tap`, `swipe`, `type_text` (Unicode, multiline), `press_key`; pass `expect_text=` / `expect_gone=` / `return_ui=true` to wait and diff in one call.
   - Apps/permissions: `list_apps`, `open_app`, `manage_app`, `list_permissions`, `set_permission` (not `pm`, `am start`, `monkey`, `am force-stop`, `adb uninstall`). On MIUI never uninstall via `manage_app`; clear data instead.
   - Logs/data: `get_last_crash`, `get_work_jobs`, `logcat`, `read_preferences`, `query_database`, `accessibility_audit`.
3. **Still direct:** `emu up/down/ls/pause/web`, installs (`./gradlew install*`, `adb install`, `miui-install.sh`), `release-smoke.sh`, `hotswan reload --json`, `adb push`/`pull`/`forward`/`reverse`/`connect`/`pair`, `am instrument`, timed `screenrecord` + `input swipe` captures (prefix `LM_ENFORCE=0`).
4. **No MCP at all** (user continues without it): `android-device-test` `dev.sh dump/find/tap/text`.
5. **Always blocked:** raw `adb shell uiautomator dump` (1.5–3 s, unbinds TalkBack) and non-ASCII `adb shell input text`.
6. **Before `./gradlew connected*AndroidTest`:** call `release_ui_agent` to free the single `UiAutomation` slot (auto-releases after 60 s idle).
7. **Smoke tests:** keep any desktop companion / local server app running; after dependency or plugin changes check both `DevDebug` and `ProdRelease` first screens.

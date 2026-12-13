---
trigger: model_decision
description: When reading an Android screen, tapping, typing, inspecting devices/apps/logs/crashes/WorkManager, changing device settings, auditing accessibility, or running instrumentation tests on a device or emulator.
---

# Android UI Automation & Device Inspection

**Always use the AndroidWorld MCP server (`androidworld`) instead of native `adb` / `emu adb` / `emu shot` commands whenever AndroidWorld MCP is available.**

1. **Ensure AndroidWorld is running first:**
   - The `agent-workflow` `SessionStart` hook (`start-services.mjs`) automatically launches headless `AndroidWorld --mcp` in the background for projects with `START_SERVICES="androidworld"` (or auto-detected Android `agent-kit.env` markers) in Claude Code, Antigravity, and T3 Code Antigravity.
   - If the `androidworld` MCP server is still not responding or not running yet, **turn it on automatically** if installed:
     - **Windows:** `Start-Process "$env:LOCALAPPDATA\AndroidWorld\AndroidWorld.exe" -ArgumentList "--mcp"` (or launch `AndroidWorld.exe` — closing its window keeps it running in the system tray).
     - **macOS:** `/Applications/AndroidWorld.app/Contents/MacOS/AndroidWorld --mcp &` (or `open -a AndroidWorld`).
     - **Linux:** `androidworld --mcp &` (or `/opt/androidworld/bin/AndroidWorld --mcp &`).
   - **If AndroidWorld is not installed**, stop and guide the user on how to install & connect it:
     1. Download and install the latest release for their OS from `https://github.com/raghavsatyadev/AndroidWorld/releases` (Windows `.msi`, macOS `.dmg`, Linux `.deb`), or build locally from the repo with `./gradlew :desktop:packageReleaseMsi` / `packageDmg` / `packageDeb`.
     2. Open **AndroidWorld › Settings › MCP server**, switch access to **Full control**, and click their AI agent's one-click **Connect** button (**Antigravity**, **Claude Code**, **Cursor**, **VS Code**, **Gemini CLI**, **Codex**, **Windsurf**, or **Copy JSON**).
     3. Once connected, they can close the window and AndroidWorld will keep running in the system tray.
2. **Mandatory when AndroidWorld MCP is available** (enforced by `tool-guard` whenever `~/.androidworld/state.json` shows MCP listening):
   - **Devices & state:** `list_devices`, `get_device_state`, `set_device_settings` (instead of `adb devices`, `adb shell settings put`, `wm density`, `cmd uimode night`).
   - **Screen & input:** `get_ui` (~20 ms via warm `UiAgentMain`, TalkBack-safe), `screenshot` (visuals / `annotate=true`), `tap`, `swipe`, `type_text` (full Unicode & multiline), `press_key` — pass `expect_text=` / `expect_gone=` and/or `return_ui=true` to wait for settle and get the `appeared`/`gone` diff in one call (instead of `adb shell uiautomator dump`, `screencap`, `emu shot`, `adb shell input ...`).
   - **Apps & permissions:** `list_apps`, `open_app`, `manage_app`, `list_permissions`, `set_permission` (instead of `pm list packages`, `am start`, `monkey`, `am force-stop`, `pm clear`, `adb uninstall`, `pm grant/revoke`).
   - **Logs, crashes, WorkManager & app data:** `get_last_crash`, `get_work_jobs`, `logcat`, `read_preferences`, `query_database`, `accessibility_audit` (instead of raw `adb logcat -d`, `dumpsys jobscheduler`).
3. **What still uses `emu` / `adb` / `hotswan` directly:** emulator lifecycle (`emu up/down/ls/pause/web`), APK installs (`./gradlew install*` / `adb install` / `miui-install.sh`), `release-smoke.sh`, Compose hot reload (`hotswan reload --json` in projects opted into the `hotswan` skill), `adb push`/`pull`, `adb forward`/`reverse`, wireless `adb connect`/`pair`, `am instrument`, and timed `screenrecord` + `input swipe` motion captures (`android-visual-qa` skill; prefix `LM_ENFORCE=0`).
4. **Shell fallback (`android-device-test`):** Only when AndroidWorld MCP is genuinely unavailable (e.g. not installed and user chooses to continue without it), use `dev.sh dump/find/tap/text` (backed by `UiAgentMain`).
5. **Always blocked by `tool-guard`:** raw `adb shell uiautomator dump` (1.5–3 s, breaks during animations, unbinds TalkBack) and raw non-ASCII `adb shell input text`.
6. **Before Espresso / Instrumentation tests** (`./gradlew connected*AndroidTest`): call AndroidWorld MCP `release_ui_agent` so Android's single `UiAutomation` slot is free immediately (it also auto-releases after 60 s idle).
7. **Desktop companion / server apps during smoke tests:** Whenever an Android app pairs with a desktop companion or local server app, launch and keep that desktop app running for the duration of the Android smoke test (and verify both `DevDebug` and `ProdRelease` first-screen launches after dependency or plugin changes).

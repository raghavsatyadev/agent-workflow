---
trigger: model_decision
description: When reading an Android screen, tapping, typing, auditing accessibility, inspecting crashes/WorkManager, or running instrumentation tests on a device or emulator.
---

# Android UI Automation & Device Inspection

Use the fast warm `UiAutomation` path instead of slow raw `adb` dumps:

1. **Prefer AndroidWorld MCP** (`androidworld` server) whenever driving or inspecting an Android device/emulator:
   - Read the screen with `get_ui` (~20 ms via warm `UiAgentMain`, TalkBack-safe) instead of `screenshot` or `adb shell uiautomator dump`.
   - Use `tap`, `swipe`, `type_text` (full Unicode & multiline), and `press_key` with `expect_text=` / `expect_gone=` and/or `return_ui=true` to wait for settle, verify postconditions, and get the `appeared`/`gone` screen diff in one call.
   - Use `get_last_crash`, `get_work_jobs`, `read_preferences`, `query_database`, and `accessibility_audit` for bounded runtime evidence.
   - If the `androidworld` MCP server isn't running yet, start AndroidWorld headlessly (`--mcp`) or ask the user to open AndroidWorld with MCP enabled.
2. **Shell fallback (`android-device-test`):** When AndroidWorld MCP is unavailable in a shell-only session, use `dev.sh dump/find/tap/text` (which routes through AndroidWorld's `UiAgentMain` DEX jar via `app_process`).
3. **Never run raw `adb shell uiautomator dump`** (blocked by `tool-guard`: takes 1.5–3 s, breaks during animations, and unbinds TalkBack) or raw non-ASCII `adb shell input text`.
4. **Before Espresso / Instrumentation tests** (`./gradlew connected*AndroidTest`): call AndroidWorld MCP `release_ui_agent` so Android's single `UiAutomation` slot is free immediately (it also auto-releases after 60 s idle).

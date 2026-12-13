---
name: hotswan
description: "Hot reload a running Compose/CMP debug app with the hotswan CLI and verify via before/after visual diffs. Use for iterative Compose UI work instead of rebuild + reinstall."
---

# HotSwan: edit → reload → verify

[Compose HotSwan](https://github.com/skydoves/compose-hotswan) pushes structural and literal Kotlin
edits into a running `DevDebug` app in seconds, keeping back stack, scroll and `remember` state.
Always `--json` (one object: `ok`, `exitCode`, `outcome`, `message`, `remedy`, `screen`). Not set up
(`hotswan doctor --json`)? Follow [references/setup.md](references/setup.md).

Other tools: AndroidWorld MCP for inspection (`get_ui`, `logcat`, `get_last_crash`,
`read_preferences`, `query_database`, `accessibility_audit`); Maestro/Mobly for regression flows;
`release-smoke.sh` for R8 `ProdRelease` (HotSwan is `debugOnly = true`, never a release gate).

## Loop

1. `hotswan status --json`. Not running: `hotswan run --json` (MIUI: install the first debug APK with
   `miui-install.sh`, launch via `am start`).
2. Edit Kotlin/Compose.
3. `hotswan reload --json` (or `hotswan reload path/to/Screen.kt --json`).
4. By `outcome`:
   - `APPLIED` + `screen.changed: true`: inspect `screen.images.compare` / `screen.images.zoom` (read only what's needed) and `screen.textAdded` / `screen.textRemoved`.
   - `APPLIED` + `screen.changed: false`: navigate there (AndroidWorld MCP or `hotswan ui tap/scroll-to`), re-check.
   - `COMPILE_ERROR`: fix `errors[]` (`file:line:message`), reload.
   - `RESTART_REQUIRED` / `APP_CRASHED` / resource or manifest edits: `hotswan reload --restart` (MIUI: rebuild and `miui-install.sh` instead).
   - `NOT_RELOADABLE`: first check the APK was built with `-Photswan=true`, then setup.

## Rules

- **Opt-in only:** root `alias(libs.plugins.hotswan.compiler) apply false`; app module applies it only
  inside `if (providers.gradleProperty("hotswan").orNull == "true") { apply(plugin = "com.github.skydoves.compose.hotswan.compiler") }`
  (always-on crashes layoutlib `Interpreter.dispatch` and `Application.attachBaseContext`). Build with
  `-Photswan=true`; for the CLI's own Gradle calls `export ORG_GRADLE_PROJECT_hotswan=true` in that
  shell only. Never in `~/.gradle/gradle.properties` (leaks into screenshot and release builds).
- One Gradle build at a time: non-literal reloads compile incrementally.
- MIUI/Xiaomi: reload pushes deltas without reinstalling; never let `hotswan run` / `--restart` loop on a failed USB install; stop after one failure, use `miui-install.sh`.
- Verified: Android `DevDebug` and iOS simulator through Kotlin 2.5.0 + AGP 9.x; desktop (`--target desktop`) experimental on Kotlin 2.5.x.
- First `hotswan doctor --json` per project can take a minute; reloads take seconds.

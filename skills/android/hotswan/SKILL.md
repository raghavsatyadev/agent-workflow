---
name: hotswan
description: Hot reload a running Jetpack Compose / CMP debug app in seconds with the `hotswan` CLI and verify the change with before/after visual diffs. Use during iterative Compose UI work instead of full rebuild + APK reinstall. Check `hotswan doctor` first; if the project does not apply HotSwan yet, follow `references/setup.md`.
---

# HotSwan: Fast Compose Edit → Reload → Verify Loop

Use [Compose HotSwan](https://github.com/skydoves/compose-hotswan) (`hotswan` CLI) during iterative
Compose UI work to push structural and literal Kotlin edits into a running `DevDebug` app in seconds
with navigation back stack, scroll position, and `remember` state preserved — instead of waiting for
a full Gradle assemble + APK reinstall.

Always pass `--json` so stdout is one compact JSON object (`ok`, `exitCode`, `outcome`, `message`,
`remedy`, `screen`).

## When to use HotSwan vs other device tools

- **HotSwan (`hotswan reload --json`):** Fast inner loop while editing Compose UI / ViewModel logic
  on a running debug app (includes automatic `screen.images.compare` / `screen.images.zoom` visual
  diffs and `textAdded`/`textRemoved`).
- **AndroidWorld MCP (`androidworld`):** General device inspection (`get_ui`, `logcat`,
  `get_last_crash`, `read_preferences`, `query_database`, `accessibility_audit`).
- **Maestro / Mobly:** Repeatable end-to-end regression flows (`.agents/flows/`).
- **`release-smoke.sh`:** Final R8 `ProdRelease` verification — **HotSwan is `debugOnly = true`**
  and never runs on release builds, so a passing `hotswan reload` never replaces the release smoke
  gate.

## Loop

1. Confirm the app is running with HotSwan active:
   ```bash
   hotswan status --json
   ```
   If not running, launch it (`hotswan run --json`, or on Xiaomi/MIUI phones install the initial
   debug APK with `miui-install.sh` and launch via `am start` so MIUI USB-install limits are never
   tripped).
2. Edit Kotlin / Compose code.
3. Push the live delta and inspect the verdict:
   ```bash
   hotswan reload --json
   # or target specific files:
   hotswan reload path/to/Screen.kt --json
   ```
4. Act on `outcome`:
   - `APPLIED` + `screen.changed: true`: change is live on screen. Inspect `screen.images.compare` or
     `screen.images.zoom` (downscale or read only what is needed) and `screen.textAdded` /
     `screen.textRemoved`.
   - `APPLIED` + `screen.changed: false`: navigate to the edited screen (`AndroidWorld MCP` or
     `hotswan ui tap/scroll-to`) and re-check.
   - `COMPILE_ERROR`: fix `errors[]` (`file:line:message`) and reload again.
   - `RESTART_REQUIRED` / `APP_CRASHED` / resource or manifest edits: run `hotswan reload --restart`
     (on MIUI devices, rebuild and update in place with `miui-install.sh` instead of letting the CLI
     retry installs).
   - `NOT_RELOADABLE` (module does not apply HotSwan): first check the running APK was built with
     `-Photswan=true`; only then follow `references/setup.md`.

## Rules & caveats

- **Opt-in only:** keep `alias(libs.plugins.hotswan.compiler) apply false` in the root build and
  apply it in the app module only behind
  `if (providers.gradleProperty("hotswan").orNull == "true") { apply(plugin = "com.github.skydoves.compose.hotswan.compiler") }`.
  An always-on plugin crashes layoutlib screenshot tests (`Interpreter.dispatch`), and code in
  `Application.attachBaseContext` runs before the HotSwan runtime starts and crashes at launch.
  Build with `-Photswan=true`; for the `hotswan` CLI's own Gradle calls, export
  `ORG_GRADLE_PROJECT_hotswan=true` in that shell only. Never put it in `~/.gradle/gradle.properties`
  (it leaks into screenshot and release builds). Setup: `references/setup.md` step 3.
- **One Gradle build at a time:** `hotswan reload` invokes incremental Gradle compilation for
  non-literal edits; never run it concurrently with another Gradle build on the same machine.
- **MIUI / Xiaomi phones:** `hotswan reload` pushes deltas over socket/adb without reinstalling the
  APK (ideal on MIUI). Never let `hotswan run` or `--restart` loop on a failed USB install; stop
  after one failure and install via `miui-install.sh`.
- **Target support:** Android `DevDebug` and iOS simulator are verified through Kotlin 2.5.0 + AGP
  9.x. Compose Desktop hot reload (`--target desktop`) is experimental on Kotlin 2.5.x — verify
  before relying on it.
- **First run per project:** `hotswan doctor --json` reads the Gradle model once and can take a
  minute; subsequent reloads take a few seconds.

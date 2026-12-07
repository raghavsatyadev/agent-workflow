# Set Up Compose HotSwan (`hotswan`) in a Project

Follow this skill when `hotswan` is not installed or `hotswan doctor --json` reports that a project
does not apply the HotSwan Gradle plugin yet.

**Ask the user before** adding the HotSwan plugin to a repo, upgrading Kotlin/AGP/Gradle, or editing
a shell profile.

## 1. Requirements

- Java 17+ and `adb` on `PATH`.
- Kotlin `2.3.20`–`2.5.0` and AGP `9.x` (Compose Desktop hot reload is not yet verified on Kotlin
  `2.5.x`).
- Release builds are unaffected (`debugOnly = true` is the default).

## 2. Install or verify the CLI

```bash
hotswan --version
# If missing, download the official installer from https://hotswan.dev, inspect it, and run it, then verify:
~/.hotswan/bin/hotswan --version
```

On Windows PowerShell, call `~/.hotswan/bin/hotswan.cmd` (or add `~/.hotswan/bin` to user `PATH`).

## 3. Check the project

```bash
hotswan doctor --json
```

If `HotSwan plugin` is already OK, skip to step 5.

## 4. Apply the Gradle plugin (only after user approval)

Use the installed CLI version (`hotswan --version`) for `<version>` (e.g. `2.4.0`):

1. **`gradle/libs.versions.toml`**:
   ```toml
   [versions]
   hotswan = "<version>"

   [plugins]
   hotswan-compiler = { id = "com.github.skydoves.compose.hotswan.compiler", version.ref = "hotswan" }
   ```
2. **Root `build.gradle.kts` / `project.gradle.kts`** (register without applying):
   ```kotlin
   plugins {
     alias(libs.plugins.hotswan.compiler) apply false
   }
   ```
3. **App module (`:app` / `:androidCMP`) — and in CMP apps, `:composeApp` if `hotswan doctor` says
   it was configured too early to be reached automatically** — apply it **only on opt-in**, outside
   the `plugins {}` block:
   ```kotlin
   // Opt-in (-Photswan=true): an always-on HotSwan crashes layoutlib screenshot rendering
   // (Interpreter.dispatch), and Application.attachBaseContext code crashes before its runtime starts.
   if (providers.gradleProperty("hotswan").orNull == "true") {
     apply(plugin = "com.github.skydoves.compose.hotswan.compiler")
   }
   ```
   Never `alias(libs.plugins.hotswan.compiler)` unconditionally in the app module.
4. Ensure `mavenCentral()` is in `pluginManagement { repositories { } }` and
   `dependencyResolutionManagement { repositories { } }`.
5. If `org.gradle.unsafe.isolated-projects=true` is enabled, also add to `settings.gradle.kts`:
   ```kotlin
   plugins {
     id("com.github.skydoves.compose.hotswan.settings") version "<version>"
   }
   ```

## 5. Verify one live reload

1. Build and run the `DevDebug` app with `-Photswan=true` (on MIUI phones, install via
   `miui-install.sh`), and `export ORG_GRADLE_PROJECT_hotswan=true` in the shell that runs
   `hotswan`.
2. Run `hotswan doctor --json` and confirm the plugin and running app are both detected.
3. Make a small visible Compose edit, run `hotswan reload --json`, confirm `outcome: "APPLIED"` and
   `screen.changed: true`, then revert the test edit and reload back.
4. Switch to the `hotswan` skill for normal UI iteration.


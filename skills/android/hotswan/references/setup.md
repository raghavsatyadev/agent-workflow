# Set up Compose HotSwan

> Read when: `hotswan` is missing or `hotswan doctor --json` says the project does not apply the HotSwan Gradle plugin.

**Ask the user before** adding the plugin, upgrading Kotlin/AGP/Gradle, or editing a shell profile.

## 1. Requirements

Java 17+ and `adb` on `PATH`; Kotlin `2.3.20`–`2.5.0`, AGP `9.x` (desktop hot reload unverified on
`2.5.x`). Release builds unaffected (`debugOnly = true` default).

## 2. CLI

```bash
hotswan --version
# Missing: download the official installer from https://hotswan.dev, inspect it, run it, then:
~/.hotswan/bin/hotswan --version
```

PowerShell: `~/.hotswan/bin/hotswan.cmd` (or add `~/.hotswan/bin` to user `PATH`).

## 3. Check

`hotswan doctor --json`; `HotSwan plugin` OK → step 5.

## 4. Apply the plugin (after approval)

`<version>` = `hotswan --version` (e.g. `2.4.0`).

1. `gradle/libs.versions.toml`:
   ```toml
   [versions]
   hotswan = "<version>"

   [plugins]
   hotswan-compiler = { id = "com.github.skydoves.compose.hotswan.compiler", version.ref = "hotswan" }
   ```
2. Root `build.gradle.kts` / `project.gradle.kts`: `plugins { alias(libs.plugins.hotswan.compiler) apply false }`.
3. App module (`:app` / `:androidCMP`; in CMP also `:composeApp` if `hotswan doctor` says it was
   configured too early), outside `plugins {}`, opt-in only:
   ```kotlin
   // Opt-in (-Photswan=true): always-on crashes layoutlib (Interpreter.dispatch) and
   // Application.attachBaseContext code before the runtime starts.
   if (providers.gradleProperty("hotswan").orNull == "true") {
     apply(plugin = "com.github.skydoves.compose.hotswan.compiler")
   }
   ```
   Never `alias(libs.plugins.hotswan.compiler)` unconditionally in the app module.
4. `mavenCentral()` in `pluginManagement { repositories { } }` and `dependencyResolutionManagement { repositories { } }`.
5. With `org.gradle.unsafe.isolated-projects=true`, also in `settings.gradle.kts`:
   `plugins { id("com.github.skydoves.compose.hotswan.settings") version "<version>" }`.

## 5. Verify one reload

1. Build and run `DevDebug` with `-Photswan=true` (MIUI: `miui-install.sh`); `export ORG_GRADLE_PROJECT_hotswan=true` in the `hotswan` shell.
2. `hotswan doctor --json`: plugin and running app detected.
3. Small visible edit → `hotswan reload --json` → `outcome: "APPLIED"`, `screen.changed: true`; revert and reload.
4. Continue with the `hotswan` skill.

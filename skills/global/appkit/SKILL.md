---
name: appkit
description: Use AppKit shared KMP/CMP modules and central catalog consistently across apps, and always publish AppKit changes (mavenLocal + master + tag) immediately after any edit.
---

# AppKit — Shared KMP/CMP Library, M3E Consistency & Mandatory Publish Workflow

`AppKit` (`C:\Raghav\Work\CurrentProjects\Important\AppKit`, `com.github.raghavsatyadev.AppKit`) is the single source of truth for shared KMP/CMP UI, onboarding, theme, diagnostics, navigation transitions, encrypted Room/SQLite drivers, updater, LAN discovery, crypto, desktop shell, and the central Gradle version catalog (`:catalog`).

## 1. Never Re-Implement Shared Modules Per App

Before writing any shared UI or infrastructure in an app, check `AppKit`'s modules first:

- **Onboarding:** `:onboarding` (`appkit.appkit.onboarding`) — adaptive branching `OnboardingJourneyGraph`, `rememberOnboardingFlowState`, `OnboardingFlowScaffold`, `CompactOnboardingScaffold`, `OnboardingMediaStage`, `OnboardingVideoCard`, reusable animated Canvas graphics (`PulsingRadarGraphic`, `DeviceLinkGraphic`, `ShieldPulseGraphic`, `WaveMotionGraphic`, `ChecklistSparkGraphic`, `MediaPlaybackGraphic`, `SparkFocusGraphic`).
- **Theme:** `:theme-reveal` + `:theme-ui` — `AppThemeMode` (`LIGHT`/`DARK` only, never Follow System), `ExpressiveThemeToggleButton(mode = ..., onModeChange = ...)`, `ExpressiveThemeSwitchRow(mode = ..., onModeChange = ...)`.
- **Diagnostics:** `:diagnostics-core` + `:diagnostics-ui` — root `DiagnosticsHost()`, Settings `DiagnosticsSettingsSection()`.
- **UI & Navigation:** `:ui-motion` (`animationsEnabled()`), `:ui-components`, `:ui-nav` (`0.2.49+`: `LocalSharedTransitionScope`, `LocalNavAnimatedVisibilityScope` / `ProvideNavVisibility`, zero-hack `Modifier.sharedContainer` with `popEnterTransition = { EnterTransition.None }`, `AppNavTransitions`, platform-split `serializableNavType<T>()`, and intra-screen `rememberPredictiveBack` on `navigationevent-compose:1.2.0` — **zero** `navigation3*` or JetBrains nav wrappers on Android). Central `:catalog` provides `androidx-navigation-compose` (`2.10.2`, Android), `navigation-compose-mp` (`2.10.0`, strictly `desktopMain`/`jvmMain`/`iosMain` only), and `androidx-wear-compose-navigation` (`1.8.0-beta01`, Wear OS).
- **AI-Era Energy UI:** `:energy-core` + `:energy-widgets` (`appkit.bundles.appkit.energy`, `0.2.38+`) — Android AGSL + API <33 fallback, unified `skikoMain` for Desktop & iOS, `LocalAppEnergyHue` + `energyDarkColorScheme`/`energyLightColorScheme`, branchless aurora/rim/filament/comet/blob/halftone/prism shaders, and full zero-M3 Borealis control kit (`EnergyScaffold`, `StageLight`, `EnergySnackbarHost`, `EnergyFloatingDock`, `EnergyNavRail`, `GlassPanel`, `EnergySectionHeader`, `EnergyBadge`, `EnergyLoadingContainer`, `EnergyButton`, `EnergySecondaryButton`, `EnergyGhostButton`, `EnergyIconButton`, `EnergyVolumetricOrb`, `EnergySwitch`, `EnergyCheckbox`, `EnergyRadio`, `EnergySlider`, `EnergyChip`, `EnergySegmentedRow`, `EnergyTextField`, `EnergyBar`, `EnergyRingProgress`, `EnergyOpenRing`, `EnergyBlob`, `EnergyCometPill`, `EnergyTaskBanner`, `EnergyVoiceEqualizer`, `GradientWaveText`, `OpticalFocusReveal`, `EnergySheet`, `EnergyDialog`, `EnergyRow`, `EnergyDivider`, `EnergyThemeToggleButton`, `EnergyThemeSwitchRow`, `Modifier.filamentPill`, `HalftoneSparkleSurface`, `PrismHaloPanel`). Shared `RelatedAppsSection`, `diagnostics-ui`, `updater-ui`, and `onboarding` consume `LocalAppEnergyHue` automatically. See `ai-era-energy` skill.
- **Updates:** `:updater-core`, `:updater-ui`, and `:updater-android-installer` (**strictly `DevImplementation`/`GitImplementation` only, NEVER `Prod`**).
- **Platform & Infra:** `:encrypted-database` (OS-keystore encrypted Room/SQLite driver across Android Keystore, Windows DPAPI, macOS Keychain, Linux Secret Service, and iOS Keychain `iosArm64`/`iosSimulatorArm64`), `:settings-transfer`, `:desktop-window`, `:desktop-tray`, `:lan-discovery`, `:backup-crypto`, `:core-utils`, `:sample-mode`, `:benchmark-support`, `:catalog`.

## 2. M3E Suite Consistency Contract (Same Look, Same Place)

Every M3E app consuming `AppKit` must place common controls in the exact same slots:

1. **Home Top-Right:** `ExpressiveThemeToggleButton(mode = ..., onModeChange = ...)` immediately beside the Settings entry (Wear OS tiny round watches keep theme switching in Settings).
2. **Onboarding Chrome:** Use `OnboardingFlowScaffold` (or Wear `ScreenScaffold` + `AppKit` step primitives) with `topBarTrailing = { ExpressiveThemeToggleButton(...) }`, segmented progress bar, animated visuals/video stage, and all main prerequisites configured live in-flow.
3. **Settings Order & Labels:**
   - **Appearance** (`ExpressiveThemeSwitchRow`, Dark/Light only)
   - **Re-run Setup Guide** (replays the adaptive onboarding flow)
   - **Diagnostics & Logs** (`DiagnosticsSettingsSection()`, backed by root `DiagnosticsHost()`)
   - **Updates** (`Dev`/`Git` builds only)
4. Always pass **named arguments** (`mode = ..., onModeChange = ...`) to `ExpressiveThemeToggleButton` and `ExpressiveThemeSwitchRow` to avoid signature drift.

## 3. Mandatory Publish Workflow After ANY AppKit Change

Whenever you modify **any** file in `AppKit` (source code, resources, `build.gradle.kts`, or `gradle/libs.versions.toml`):

1. **Check for concurrent edits first:** Run `git -C C:\Raghav\Work\CurrentProjects\Important\AppKit status --short`. Never publish from a stale worktree that is missing catalog entries or modules present in `AppKit`'s main checkout — otherwise `publishToMavenLocal` will overwrite `~/.m2/repository` and break sibling apps (e.g. `DashLink`).
2. **Keep version aligned:** Update `appkit = "<ver>"` in `gradle/libs.versions.toml` and `version = "<ver>"` in `build.gradle.kts` together. If you add a new module, add it to both `settings.gradle.kts` and `[libraries]` in `gradle/libs.versions.toml`.
3. **Publish locally immediately (mandatory):**
   ```powershell
   Push-Location C:\Raghav\Work\CurrentProjects\Important\AppKit
   .\gradlew.bat --no-daemon "-Pkotlin.compiler.execution.strategy=in-process" publishToMavenLocal --console=plain -q
   Pop-Location
   ```
   - Always quote `"-Pkotlin.compiler.execution.strategy=in-process"` in Windows PowerShell 5.1 (unquoted dots get split by PowerShell).
   - If you edited `gradle/libs.versions.toml`, verify the generated `~/.m2/repository/com/github/raghavsatyadev/AppKit/catalog/<ver>/catalog-<ver>.toml` contains your new alias; if Gradle cached it, run `:catalog:generateCatalogAsToml :catalog:publishToMavenLocal --rerun-tasks`.
4. **Publish remotely (when ready to ship):**
   - Commit on `master` (never commit another session's unrelated edits).
   - Push `master` to `origin` (`git -c credential.helper= -c "credential.helper=!gh auth git-credential" push origin master`).
   - Tag and push the release version (`git tag -f <ver>` && `git push origin <ver>`) so JitPack builds and serves the exact same `<ver>` for CI and release builds.
5. **Downstream app consumption:**
   - Ensure `mavenLocal()` appears before `jitpack.io` in `settings.gradle.kts` (`dependencyResolutionManagement.repositories`).
   - Run the first downstream Gradle build with `--refresh-dependencies` whenever `catalog-<ver>.toml` changed in place.

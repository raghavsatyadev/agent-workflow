---
name: compose-screenshot-test
description: >-
  Compose Preview rendering (android studio render-compose-preview) and Compose Preview
  Screenshot Testing (AGP com.android.compose.screenshot — @PreviewTest, reference goldens,
  updateScreenshotTest / validateScreenshotTest). Use when rendering a @Preview, adding a
  screenshot test, or updating goldens after a UI change.
---

# Compose previews & screenshot testing

`<app>` is `APP_MODULE`, `<Variant>` is `APP_VARIANT` (both in `agent-kit.env`).

## Testing & Preview Policy

- **No new unit tests:** Verify UI changes with Compose Previews + screenshot tests, user journeys with Maestro/Mobly flows (`.agents/flows/`), and major features with physical/headless-emulator E2E runs (`AndroidWorld` MCP / `android-device-test` / ARTEMIS).
- **Every screen must be previewable (inline below each composable):** Split every screen into a thin stateful entry point (injecting ViewModel/DI/navigation) and a stateless `*Content(state, ...)` composable, then place `@Preview` functions (using realistic fake state and `AppTheme`) **directly below the composable declaration in the same file** — never in a separate `*Previews.kt` file (shared fake fixture objects / `PreviewHost` helpers may live in a small support file so each screen file stays ≤500 lines). Refactor freely so previews need zero ViewModels, DBs, or DI.

## Ad-hoc preview rendering (Android CLI)

Render any `@Preview` to a PNG without driving the IDE by hand:

```bash
android studio render-compose-preview <path/to/File.kt> <PreviewFunction> --output-image-file=tmp/preview.png
```

- Needs a running Android Studio (Quail 1+) with this project open and synced
  (`android studio check` lists instances). Pass `--project=.` when several are open, and
  `--print-semantics` for the semantics tree as text.
- Inspect the rendered PNG (`Read` / `read_file`). Keep ad-hoc renders in gitignored `tmp/`.
- Place new `@Preview` functions **directly below the composable in the same file** (never in a separate `*Previews.kt`), wrapped in `AppTheme` / `PreviewHost`, with fake data — never a real ViewModel. A known-good example path is in `.agents/rules/project.md`.

## Screenshot tests (`com.android.compose.screenshot`)

| Task | Command |
| --- | --- |
| Check against goldens | `./gradlew <app>:validate<Variant>ScreenshotTest` |
| Record / update goldens | `./gradlew <app>:update<Variant>ScreenshotTest` |

Setup: `alias(libs.plugins.compose.screenshot)` and `experimental.enableScreenshotTest = true` in
the app's `build.gradle.kts`, `android.experimental.enableScreenshotTest=true` in
`gradle.properties`. Tests live in `<app>/src/screenshotTest/kotlin/`, goldens in
`<app>/src/screenshotTest<Variant>/reference/` (committed). With `Dev`/`Prod` flavors the variant
includes the flavor: `<app>/src/screenshotTestDevDebug/reference/`.

### Setup traps

- **HotSwan off in screenshot runs:** an always-applied HotSwan plugin crashes layoutlib
  (`Interpreter.dispatch`) and crashes code in `Application.attachBaseContext` at launch. Gate it behind
  `-Photswan=true` (see the `hotswan` skill); never pass that flag to screenshot tasks.
- **LeakCanary launcher icon:** LeakCanary adds a second launcher activity in debug builds, so
  launching `DevDebug` by intent opens Android's app chooser (`ResolverActivity`). Disable it with
  `<app>/src/debug/res/values/leakcanary.xml`:
  ```xml
  <resources><bool name="leak_canary_add_launcher_icon">false</bool></resources>
  ```
  If `.gitignore` has a bare `debug` line (meant for build output), add `!**/src/debug/` after it
  so the source set is tracked.

### Writing & updating tests

1. Annotate with `@PreviewTest` + `@Preview(showBackground = true)`, following existing tests.
2. Wrap in `AppTheme { }`. Screens taking a DI ViewModel need DI around them
   (`KoinApplication(application = { modules(appModule) }) { }`) or a fake-backed ViewModel.
3. Pass explicit, fixed state and no-op lambdas — nothing device- or time-dependent.
4. `FullApp_*` tests that render the whole shell need the navigation Koin modules too: include
   them in `appModule` (or the test's `modules(...)`), or the first `koinInject()` in a nav entry
   throws.
5. Change the UI, run `validate` (HTML diffs land in `<app>/build/reports/screenshotTest/`). For
   intended changes, run `update`, inspect a few new PNGs, and commit the goldens with the code.

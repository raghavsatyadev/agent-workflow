---
name: compose-screenshot-test
description: "Render Compose @Preview to PNG (android studio render-compose-preview) and AGP Compose Preview Screenshot Testing (@PreviewTest, goldens, update/validate). Use after UI changes."
---

# Compose previews & screenshot testing

`<app>` = `APP_MODULE`, `<Variant>` = `APP_VARIANT` (`agent-kit.env`).

## Policy

- No new unit tests: UI via previews + screenshot tests, journeys via Maestro/Mobly (`.agents/flows/`), major features via device/headless-emulator E2E (`AndroidWorld` MCP / `android-device-test` / ARTEMIS).
- Every screen previewable: thin stateful entry (ViewModel/DI/navigation) + stateless `*Content(state, ...)`; `@Preview`s with realistic fake state in `AppTheme` **directly below the composable in the same file**, never a `*Previews.kt` (shared fakes / `PreviewHost` may live in a small support file, files `<= 500` lines). Refactor so previews need zero ViewModels, DBs or DI.

## Ad-hoc render

```bash
android studio render-compose-preview <path/to/File.kt> <PreviewFunction> --output-image-file=tmp/preview.png
```

Needs a running Android Studio (Quail 1+) with the project open and synced (`android studio check`
lists instances); `--project=.` when several are open, `--print-semantics` for the semantics tree.
Read the PNG; keep renders in gitignored `tmp/`. A known-good example path is in `.agents/rules/project.md`.

## Screenshot tests (`com.android.compose.screenshot`)

| Task | Command |
| --- | --- |
| Check goldens | `./gradlew <app>:validate<Variant>ScreenshotTest` |
| Record / update | `./gradlew <app>:update<Variant>ScreenshotTest` |

Setup: `alias(libs.plugins.compose.screenshot)` + `experimental.enableScreenshotTest = true` in the
app `build.gradle.kts`, `android.experimental.enableScreenshotTest=true` in `gradle.properties`.
Tests in `<app>/src/screenshotTest/kotlin/`, committed goldens in
`<app>/src/screenshotTest<Variant>/reference/` (with flavors: `screenshotTestDevDebug/reference/`).

Traps:

- **HotSwan off:** an always-applied HotSwan crashes layoutlib (`Interpreter.dispatch`) and
  `Application.attachBaseContext` code; gate it behind `-Photswan=true` (`hotswan` skill), never on screenshot tasks.
- **LeakCanary launcher icon** adds a second launcher, so an intent launch of `DevDebug` opens
  `ResolverActivity`. Add `<app>/src/debug/res/values/leakcanary.xml`:
  ```xml
  <resources><bool name="leak_canary_add_launcher_icon">false</bool></resources>
  ```
  A bare `debug` line in `.gitignore` needs `!**/src/debug/` after it.

Writing tests:

1. `@PreviewTest` + `@Preview(showBackground = true)`, like existing tests; wrap in `AppTheme { }`.
2. DI ViewModels need `KoinApplication(application = { modules(appModule) }) { }` or a fake-backed ViewModel.
3. Fixed explicit state, no-op lambdas, nothing device- or time-dependent.
4. `FullApp_*` shell tests need the navigation Koin modules in `appModule` (or `modules(...)`), else the first `koinInject()` in a nav entry throws.
5. `validate` (HTML diffs in `<app>/build/reports/screenshotTest/`); intended changes: `update`, inspect a few PNGs, commit goldens with the code.

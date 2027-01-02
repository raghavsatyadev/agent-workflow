---
name: cmp-best-practices
description: "Compose Multiplatform conventions: source sets, UDF state, resources, klibs.io deps, pure Android navigation-compose 2.10.2 predictive back, recomposition, Dev/Prod variants. Use for shared Kotlin/Compose code."
---

# Compose Multiplatform conventions

Targets for new or rewritten code; in a bug fix apply them only to what you touch. Project
exceptions in `.agents/rules/project.md` win.

## Layout

```text
<shared-module>/src/
├── commonMain/composeResources/{values,drawable,font}/   # strings.xml, images, fonts
├── commonMain/kotlin/<package>/                          # logic, ui/, di/, theme/
└── androidMain/ iosMain/ jvmMain/                        # platform bindings only
<app-module>/src/                                         # host app shell (APP_MODULE in agent-kit.env)
```

## Rules

- **Strings:** `composeResources/values/strings.xml` via `stringResource(Res.string.x)`.
- **Shared library & central catalog (`AppKit`):** Import `com.github.raghavsatyadev.AppKit:catalog:<ver>` as `appkit` in `settings.gradle.kts` (`mavenLocal { content { includeGroup("com.github.raghavsatyadev.AppKit") } }` + JitPack) and reuse `AppKit` modules (`diagnostics-*`, `theme-reveal`, `theme-ui`, `ui-motion`, `ui-components`, `ui-nav`, `energy-core`, `energy-widgets`, `encrypted-database`, `updater-*`, `settings-transfer`, `desktop-window`, `desktop-tray`, `lan-discovery`, `backup-crypto`, `core-utils`, `sample-mode`, `benchmark-support`) instead of duplicating features across repos. Keep `update-libs` in `AppKit/gradle/libs.versions.toml` as the central Android Studio upgrade point.
- **Dependencies:** only via `gradle/libs.versions.toml` (or `appkit` catalog), never inline coordinates. Search
  https://klibs.io/ first (shared/container transitions, predictive back, navigation, images,
  storage, networking); pick one covering every shipped target; ask before adding or swapping.
- **UDF:** per screen an `@Immutable` `UiState`, sealed `UiEvent` into one `onEvent`, one-shot
  effects `Channel` → `Flow`; private `MutableStateFlow` exposed as `StateFlow`, `update { it.copy(...) }`.
- **expect/actual:** small primitive bridges at the system boundary; no platform types in `commonMain` signatures.
- **Design:** tokens, `Google Sans Flex`, `"tnum"`, anti-slop: global `material3-expressive` +
  [material3-expressive-android](../material3-expressive-android/SKILL.md) /
  [compose-implementation.md](../material3-expressive-android/references/compose-implementation.md).
  Desktop (`jvmMain`) / `>= 840.dp` (`ListDetailPaneScaffold`, `<= 680.dp` rows, `<= 7`-item `NavigationRail`,
  `AppWindowFrame`, `fastEffectsSpec` hovers, `ContextMenuArea`, shortcuts): `material3-expressive`
  `references/spatial-and-desktop.md` + compose-implementation §4.
- **Previews:** stateless `*Content(state, ...)` + thin stateful shell; `@Preview` (light/dark, key
  states, realistic fakes) directly below the composable, never a `*Previews.kt` file (shared fakes / `PreviewHost` in a helper file); see
  [compose-screenshot-test](../compose-screenshot-test/SKILL.md).
- **Navigation & predictive back parity (`navigation-compose:2.10.2`):** `android:enableOnBackInvokedCallback="true"` on `<application>` (`AndroidManifest.xml`). Use pure Google GA `androidx.navigation:navigation-compose:2.10.2` (`NavHost` + `rememberNavController` + `@Serializable` routes + `SeekableTransitionState` + `NavHostEventHandler`) on Android, `androidx.wear.compose:compose-navigation:1.8.0-beta01` (`SwipeDismissableNavHost`) on Wear OS, and `org.jetbrains.androidx.navigation:navigation-compose:2.10.0` scoped **strictly** to non-Android CMP source sets (`desktopMain`/`jvmMain`/`iosMain`) via a thin `@Composable expect fun <App>NavHost(...)` (**zero** `androidx.navigation3:*` or `org.jetbrains.androidx.navigation*` on `devDebugRuntimeClasspath`). Use `AppKit:ui-nav` (`0.2.49+`) `ProvideNavVisibility` (`LocalNavAnimatedVisibilityScope`) + zero-hack `Modifier.sharedContainer` (`popEnterTransition = { EnterTransition.None }`, plain `rememberSharedContentState` — never `SeekToTarget` or `initialAlpha = 0.99f`), identical fixed-duration tweens (never `spring()`) for `pop*` and `predictivePop*`, `selectTopLevelTab` (`saveState`/`restoreState`), `serializableNavType<T>()`, and bottom-to-top conditional `NavigationBackHandler(isBackEnabled = open && !closing)` z-ordering. Full recipe + classpath audit: [references/predictive-back-navigation.md](references/predictive-back-navigation.md).
- **`DevDebug` / `ProdRelease` / `GitRelease` + `[D]` suffix:**
  - Android: `flavorDimensions += "isPlayStoreVersion"`; `Prod` (`applicationId = <prodId>`, `app_name = <AppName>`, Play-clean: `NoOpAppUpdates` and `tools:node="remove"` on `REQUEST_INSTALL_PACKAGES`/`REQUEST_DELETE_PACKAGES`), `Git` (`applicationId = <prodId>`, `app_name = <AppName>`, self-updating via `GitImplementation(appkit.appkit.updater.android.installer)`), `Dev` (`"<prodId>.debug"`, `"<AppName> [D]"`, self-updating via `DevImplementation(appkit.appkit.updater.android.installer)`); disable `DevRelease`, `ProdDebug`, `GitDebug` in `androidComponents.beforeVariants`; `APP_VARIANT=DevDebug` in `agent-kit.env`.
  - Desktop: `-PappVariant=dev` (default `prod`) in `nativeDistributions`; dev sets
    `packageName`/`windows.menuGroup = "<AppName> [D]"`, separate `windows.upgradeUuid`,
    `macOS.bundleID = "<id>.debug"`, `linux.packageName = "<pkg>-debug"` so installers coexist.
  - iOS: `.debug` bundle ID suffix + ` [D]` display name.

## Recomposition

From [skydoves/compose-performance-skills](https://github.com/skydoves/compose-performance-skills).

- `@Immutable`/`@Stable` only when true; prefer `ImmutableList`/`persistentListOf` params.
- No `Flow` params: `collectAsStateWithLifecycle()` at the screen, pass values (or `() -> T` for very hot values).
- Hoist fresh literals (`listOf`, objects, non-capturing lambdas) into `remember {}`/top-level;
  strong skipping compares unstable args by `===`.
- Hot values in later phases: `graphicsLayer { }`, `Modifier.offset { }`, never
  `Modifier.alpha(state.value)`. Never write state already read in the same pass.
- `derivedStateOf` only inside `remember(keys)` and when output changes less than input; never on a
  `collectAsState` result (filter the flow: `distinctUntilChanged`, `conflate`).
- Key effects on what they capture; `rememberUpdatedState` in long-lived `LaunchedEffect`;
  `DisposableEffect` for listeners; no allocation in `SideEffect`.
- Lazy lists: `key` = stable domain id (never index) + `contentType`; no `BoxWithConstraints` in items, no nested `Scaffold`.
- Claim a performance win only from a release build on a device, before and after.

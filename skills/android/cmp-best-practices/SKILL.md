---
name: cmp-best-practices
description: Compose Multiplatform conventions — source-set layout, UDF state, resources, dependencies, Navigation 3 predictive back, Compose stability and recomposition, expect/actual boundaries. Use when writing or reviewing shared Kotlin, Compose, or Nav3 navigation code.
---

# Compose Multiplatform conventions

Targets for new or rewritten code. In a bug fix, apply them to what you touch only. Project
exceptions (module names, strings policy, test policy) are in `.agents/rules/project.md` and win.

## Layout

```text
<shared-module>/src/
├── commonMain/composeResources/{values,drawable,font}/   # strings.xml, images, fonts
├── commonMain/kotlin/<package>/                          # logic, ui/, di/, theme/
└── androidMain/ iosMain/ jvmMain/                        # platform bindings only
<app-module>/src/                                         # host app shell (APP_MODULE in agent-kit.env)
```

Logic goes in `commonMain`; platform source sets only bridge to OS APIs.

## Rules

- **Strings:** user-facing text in `composeResources/values/strings.xml`, via
  `stringResource(Res.string.x)`.
- **Dependencies:** only through `gradle/libs.versions.toml`; never inline coordinates.
- **Finding a library:** search https://klibs.io/ (the Kotlin Multiplatform library index) first, before GitHub or Maven Central, for anything new: shared element or container transitions, back and predictive-back animations, navigation, image loading, storage, networking. Pick one that supports every target the app ships (Android, desktop, later iOS); ask the user before adding or swapping a library.
- **UDF:** per screen an `@Immutable` `UiState`, a sealed `UiEvent` handled by one `onEvent`,
  one-shot effects via `Channel` → `Flow`. Private `MutableStateFlow` exposed as `StateFlow`,
  updated with `update { it.copy(...) }`.
- **expect/actual:** small, primitive bridges at the system boundary; no platform types in
  `commonMain` signatures.
- **Colours, Type & Anti-Slop:** scheme tokens, variable `Google Sans Flex` + expressive display/mono fonts (`"tnum"`), and Bento/anti-slop spatial rules — see the global `material3-expressive` skill (design rules) and [material3-expressive-android](../material3-expressive-android/SKILL.md) + [compose-implementation.md](../material3-expressive-android/references/compose-implementation.md) (Compose APIs).
- **Adaptive Unfolded & Desktop UX (`jvmMain` / `>= 840.dp`):** canonical `ListDetailPaneScaffold` splits, `<= 680.dp` single-column row caps, non-scrolling `<= 7`-item `NavigationRail`, integrated `AppWindowFrame` chrome, `fastEffectsSpec` row/button hovers, `ContextMenuArea`, and keyboard shortcuts — see the global `material3-expressive` skill (`references/spatial-and-desktop.md`) and [compose-implementation.md §4](../material3-expressive-android/references/compose-implementation.md).
- **Previews (inline below every screen composable):** expose a stateless `*Content(state, ...)` composable (hoist ViewModels, DI, and platform APIs into a thin stateful shell) and place working `@Preview` functions (light/dark & key states with realistic fake data) **directly below the composable in the same file** — never in a separate `*Previews.kt` file (keep shared fake fixtures / `PreviewHost` in a helper file if needed) — see [compose-screenshot-test](../compose-screenshot-test/SKILL.md).
- **Navigation 3 & Hardware/Software Back Parity (Android):** always set `android:enableOnBackInvokedCallback="true"` on `<application>` in `AndroidManifest.xml`, guard `onBack` with `backStack.size > 1`, and use `NavigationBackHandler` with strict `isBackEnabled` instead of legacy `BackHandler`/`OnBackPressedCallback`. **Critical `NavDisplay` pitfall on Android 16+:** `NavDisplay` treats *any* `InProgress` event (including hardware / 3-button Back `EDGE_NONE`) as a seekable gesture (Nav3 `<= 1.2.x`: `SeekableTransitionState.seekTo` + `snapTo`), which **skips `SharedTransitionScope` (`sharedBounds`/`sharedElement`)** and cuts spring/shared exit animations to `0 ms`. To make every Back match (in-app button, hardware/3-button Back, edge swipe), hoist `sceneState = rememberSceneState(...)`, bind `NavigationBackHandler` to `backEventState` and **always pass that same `backEventState`** to `NavDisplay` (never toggle to a second idle state: swapping it mid-gesture stops edge-swipe back from following the finger). Use one transform for `popTransitionSpec` and `predictivePopTransitionSpec` (the way-in transform reversed) and keep shared elements on during every back. **Nav3 `1.3.0-alpha05+`** drives back through `DeferredAnimatedContent`: pass `SharedContentConfig(SharedTransitionScope.DeferredTransitionBehavior.SeekToTarget)` to `rememberSharedContentState(...)` or full-screen `sharedBounds` freeze until release; scene transforms behind a container use `hold(D)`, never `EnterTransition.None`. Wide-but-short viewports take a `NavigationRail` (`val floating = !sideBySide && ...`). Full diagnosis and canonical helpers in [references/nav3-predictive-back.md](references/nav3-predictive-back.md).
- **Separate `DevDebug` & `ProdRelease` Variants + `[D]` Name Suffix (Android, iOS, Desktop):**
  - **Android:** use `flavorDimensions += "isPlayStoreVersion"` with `Prod` (`applicationId = <prodId>`, `app_name = <AppName>`) and `Dev` (`applicationId = "<prodId>.debug"`, `app_name = "<AppName> [D]"`), disable `DevRelease` and `ProdDebug` in `androidComponents.beforeVariants` (`(variant.flavorName == "Dev" && variant.buildType != "debug") || (variant.flavorName == "Prod" && variant.buildType == "debug")`), and set `APP_VARIANT=DevDebug` in `agent-kit.env`.
  - **Desktop (Compose Desktop):** support `-PappVariant=dev` (defaulting to `prod`) in `nativeDistributions`: `dev` sets `packageName = "<AppName> [D]"`, `windows.menuGroup = "<AppName> [D]"`, a separate `windows.upgradeUuid`, `macOS.bundleID = "<id>.debug"`, and `linux.packageName = "<pkg>-debug"` so Dev and Prod installers coexist side-by-side.
  - **iOS:** mirror the same split with a distinct debug bundle ID (`.debug` suffix) and ` [D]` display name suffix.

## Recomposition

From [skydoves/compose-performance-skills](https://github.com/skydoves/compose-performance-skills).

- `@Immutable`/`@Stable` only when true; prefer `ImmutableList`/`persistentListOf` parameters.
- No `Flow` parameters: collect at the screen (`collectAsStateWithLifecycle()`), pass values down
  (or `() -> T` for very hot values).
- Hoist fresh literals (`listOf`, objects, non-capturing lambdas) into `remember {}` or top-level
  constants; strong skipping compares unstable args by `===`.
- Hot values in later phases: `graphicsLayer { }`, `Modifier.offset { }`, never
  `Modifier.alpha(state.value)`. Never write state already read in the same pass.
- `derivedStateOf` only inside `remember(keys)` and when output changes less than input; never on a
  `collectAsState` result — filter the flow (`distinctUntilChanged`, `conflate`).
- Key every effect on what it captures; `rememberUpdatedState` for callbacks in long-lived
  `LaunchedEffect`; `DisposableEffect` for listeners; no allocation in `SideEffect`.
- Lazy lists: `key` = stable domain id (never index), plus `contentType`. No `BoxWithConstraints`
  in items, no nested `Scaffold`.
- Claim a performance win only from a release build on a device, before and after.

# Pure Android Native Predictive Back & Compose Navigation (`2.10.2`)

> Read when: adding, reviewing, or migrating `NavHost` / `SwipeDismissableNavHost`, screen transitions, shared container transforms, multi-tab stacks, or in-screen back handlers.

## 1. Manifest & surface rules

- Set `android:enableOnBackInvokedCallback="true"` on `<application>` in `AndroidManifest.xml` (never on a single `<activity>`, so secondary activities and dialogs inherit it; never `"false"`). Required on API 33–35, default on API 36+.
- Every destination root must render an **opaque background** (`MaterialTheme.colorScheme.surface` / `background`) so predictive back shrinking or sliding reveals a clean surface with zero bleed-through.

## 2. Navigation stack by project target (zero Nav3 / zero JetBrains nav on Android)

Pre-release `androidx.navigation3:*`, `org.jetbrains.androidx.navigation3:*`, and `AppKit:ui-nav3` are **retired** (`DeferredAnimatedContent` froze `AnimatedVisibilityScope.transition` during finger drag, forcing `SeekToTarget`, `LatchedBackProgress`, `hold(initialAlpha = 0.99f)` offscreen layers, and manual `rememberSceneState` plumbing).

Use GA **`androidx.navigation:navigation-compose:2.10.2`** on Android: `NavHost` wires `NavHostEventHandler` (native `androidx.navigationevent.NavigationEventHandler` with automatic `isBackEnabled = currentBackStack.size > 1` -> native Android OS back-to-home wallpaper shrink at root) and **`SeekableTransitionState`**, calling `transitionState.seekTo(progress, previousEntry)` on every finger frame so `SharedTransitionScope`, `transition.animateDp` corners, and `Modifier.animateEnterExit` chrome scrub 1:1 natively.

### 2a. Pure Android & single-target Android KMP apps
- `androidx.navigation:navigation-compose:2.10.2` publishes KMP metadata + Android variants, so single-target Android KMP modules (`android { ... }` only) depend directly on `appkit.androidx.navigation.compose` + `appkit.appkit.ui.nav` in `commonMain`/`androidMain` with **zero** `org.jetbrains.androidx.*` dependency.
- Routes are plain `@Serializable` `data object` / `data class` types (no `: NavKey`, no `SavedStateConfiguration` polymorphic tables).
- Wire `val navController = rememberNavController()` inside `SharedTransitionLayout` (`CompositionLocalProvider(LocalSharedTransitionScope provides this)`) + `NavHost(navController = navController, startDestination = HomeRoute) { ... }`.

### 2b. Wear OS apps
- Depend on **`androidx.wear.compose:compose-navigation:1.8.0-beta01`** + **`androidx.navigation:navigation-compose:2.10.2`**.
- Wire `val navController = rememberSwipeDismissableNavController()` + `SwipeDismissableNavHost(navController = navController, startDestination = "remote")`:
  - Runs `PredictiveBackNavHost` (`SeekableTransitionState`, round watch clipping, background scrim, `hierarchicalFocusGroup` rotary focus) on Wear OS 6 / API 36+, and `BasicSwipeToDismissBoxNavHost` on API 30–35.
  - Disables back handling at the start destination automatically for native watch back-to-watchface.

### 2c. Multi-target CMP apps (`Android` + `Desktop`/`JVM`/`iOS`)
Keep Android 100% pure Google `navigation-compose:2.10.2` via a thin platform host boundary:
1. **`commonMain`:**
   - Shared `@Serializable` route types, shared screen composables (plain `onNavigate`/`onBack` callbacks), and `appkit.appkit.ui.nav` (`0.2.49+`).
   - Declare `@Composable expect fun <App>NavHost(...)`.
   - **Zero** `navigation3*` or `org.jetbrains.androidx.navigation*` dependencies in `commonMain`.
2. **`androidMain` (`<App>NavHost.android.kt`):**
   - Depends **exclusively** on `androidx.navigation:navigation-compose:2.10.2` (`NavHost`, `composable<Route>`, `rememberNavController`, `entry.toRoute<Route>()`).
3. **`desktopMain` / `jvmMain` / `iosMain` (`<App>NavHost.nonAndroid.kt`):**
   - Depends on **`org.jetbrains.androidx.navigation:navigation-compose:2.10.0`** scoped **strictly** to non-Android source sets (never `commonMain` or `androidMain`).
4. **Koin ViewModels:** Inside `composable<Route> { ... }`, standard `koinViewModel()` automatically scopes to `NavBackStackEntry` (`LocalViewModelStoreOwner`); do not use `@KoinExperimentalAPI` `koin-compose-navigation3` / `koinEntryProvider`.

### 2d. Complex `@Serializable` route payloads (`serializableNavType<T>()`)
When a route carries a nested `@Serializable` object or nullable enum, register `AppKit:ui-nav`'s platform-split `serializableNavType<T>()` (`androidMain` `2.10.2` / `nonAndroidMain` `2.10.0` RFC-3986 percent-encoded JSON):

```kotlin
composable<DetailRoute>(
  typeMap = mapOf(typeOf<SummaryPayload?>() to serializableNavType<SummaryPayload?>()),
) { entry ->
  val route = entry.toRoute<DetailRoute>()
  ProvideNavVisibility(this) { DetailScreen(route, onBack = navController::navigateUp) }
}
```

## 3. Transition specs & multi-back-stack tabs

1. **Same curve for `pop*` and `predictivePop*`:** Set `predictivePopEnterTransition` == `popEnterTransition` and `predictivePopExitTransition` == `popExitTransition` (the way-in transform reversed, shared elements active) so the in-app Back button, hardware/3-button Back (`EDGE_NONE` on API 36+), and edge swipe match 1:1 without jumping on commit.
2. **Fixed-duration eased tweens, never `spring()`:** Springs overshoot screen edges and do not scrub linearly by duration under `SeekableTransitionState`. Use `tween(350..400, easing = AppMotion.Emphasized)`.
3. **Reduced motion (`!animationsEnabled()`):** Return `EnterTransition.None` / `ExitTransition.None` across all `NavHost` transitions and bypass `Modifier.sharedContainer`.
4. **Multi-back-stack top-level tabs (`selectTopLevelTab`):**
   ```kotlin
   fun NavHostController.selectTopLevelTab(route: Any) {
     navigate(route) {
       popUpTo(graph.findStartDestination().id) { saveState = true }
       launchSingleTop = true
       restoreState = true
     }
   }
   ```
   Swiping Back on any secondary tab pops to `graph.findStartDestination()` with full finger-tracking predictive back; swiping Back at `startDestination` (`currentBackStack.size == 1`) triggers native OS back-to-home. Peer tab switches use M3 Fade-Through (`fadeIn(tween(210, delayMillis = 90)) + scaleIn(tween(210, delayMillis = 90), initialScale = 0.94f)` / `fadeOut(tween(90))`).

## 4. Zero-hack container transforms (`AppKit:ui-nav` `0.2.49+`)

Because `NavHost`'s `SeekableTransitionState` scrubs `AnimatedVisibilityScope.transition` directly from `0f..1f`, plain `rememberSharedContentState(key)` scrubs bounds, `transition.animateDp` scrubs corner radius (`cardCorner -> 0.dp`), and `Modifier.animateEnterExit` scrubs non-shared chrome (`fadeOut(tween(70..90))`) natively on every drag frame.

- **Provide visibility once per route:** Wrap each `composable<Route>` body in `ProvideNavVisibility(this) { ... }` (`LocalNavAnimatedVisibilityScope`). `Modifier.sharedContainer(key = ...)` reads `LocalNavAnimatedVisibilityScope.current` by default so cards and grids need zero prop-drilling.
- **Zero offscreen alpha layer (`popEnterTransition = { EnterTransition.None }`):**
  - `containerEnter = fadeIn(tween(150))`
  - `containerExit = fadeOut(tween(80, delayMillis = CONTAINER_DURATION - 80))` (keeps underlying list visible while card expands)
  - `containerPopEnter = EnterTransition.None` (keeps revealed background list at true `alpha = 1.0f` with **zero offscreen hardware `RenderNode` buffer** — never use `fadeIn(initialAlpha = 0.99f)`!)
  - `containerPopExit = fadeOut(tween(80, delayMillis = CONTAINER_DURATION - 80))` (matches `CONTAINER_DURATION = 400`, keeping `Transition.totalDurationNanos` aligned with `sharedBounds`)
- **Rounded surface clip on `fullScreen = true`:** Apply draw-phase `isMatchFound`-gated `containerShape` clip + opaque backdrop right after `.skipToLookaheadSize()`, and use `ResizeMode.scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` (never `RemeasureToBounds`):
  ```kotlin
  val containerShape = RoundedCornerShape(corner) // never name `shape` (`this.shape = shape` self-assigns!)
  Modifier
    .graphicsLayer {
      shape = containerShape
      clip = sharedState.isMatchFound && corner > 0.dp
    }
    .background(backdrop)
  ```
- **Distinct keys per trigger:** If multiple triggers (hero card + list row + FAB) open one route, pass the tapped `originKey` in the route data class so only one source matches during pop:
  ```kotlin
  @Serializable data class DetailRoute(val id: Long, val originKey: String)
  ```

## 5. Bottom-to-top conditional `NavigationBackHandler` z-ordering

Compose dispatches Back to the **last composed enabled handler**. Always compose back handlers in visual bottom-to-top z-order:

1. `NavHost` (bottom layer; auto-disabled when `currentBackStack.size == 1`)
2. In-screen selection / search mode handler (inside `composable<Route>`)
3. Persistent bottom / player sheet handler (composed after `NavHost`)
4. Nested queue / lyrics / secondary sheet handler
5. Modal drawer or fullscreen media/photo lightbox overlay (topmost layer)

Rules for intra-screen handlers:
- Use `androidx.navigationevent.compose.NavigationBackHandler` (`navigationevent-compose:1.2.0`) in `commonMain`, or `AppKit:ui-nav`'s `rememberPredictiveBack` to scrub an intra-screen `SeekableTransitionState` overlay (e.g. a photo lightbox).
- **Strict boolean `isBackEnabled`:** Every `NavigationBackHandler`, `PredictiveBackHandler`, and `BackHandler` **must** pass `isBackEnabled = overlayIsOpen && !closing` (disable immediately once closing begins so rapid back gestures aren't swallowed during exit fades).
- Never add a parent-window back handler outside a `Dialog(...)` that already manages `dismissOnBackPress = true`.
- Never override `ComponentActivity.navigationEventDispatcher` or re-provide `LocalNavigationEventDispatcherOwner` inside dialogs/sheets.

## 6. Audit & Android classpath gate

Audit every route in `NavHost` (including card/tile/row/FAB container routes and secondary tabs), never a spot-check of 1–2 screens:

| # | Check | See |
| --- | --- | --- |
| 1 | **Android Classpath Gate:** run `./gradlew --no-daemon -Pkotlin.compiler.execution.strategy=in-process :<androidModule>:dependencies --configuration devDebugRuntimeClasspath` and verify `androidx.navigation:navigation-compose-android:2.10.2` (`wear.compose:compose-navigation:1.8.0-beta01` on Wear OS) with **ZERO** `androidx.navigation3:*` or `org.jetbrains.androidx.navigation*` artifacts | §2 |
| 2 | Zero stale Nav3 hacks in source: `rg -n "navigation3|NavDisplay|rememberSceneState|SeekToTarget|initialAlpha = 0\.99f"` returns 0 hits | §2, §4 |
| 3 | Container routes use `popEnterTransition = { EnterTransition.None }` + `popExitTransition = { fadeOut(tween(80, delayMillis = D - 80)) }` | §4 |
| 4 | Fixed-duration tweens (`AppMotion.Emphasized`) for `pop*`, `predictivePop*`, and closing chrome (`fadeOut(tween(70..90))`); zero `spring()` / `motionScheme.*Spec()` | §3, §4 |
| 5 | `predictivePopEnterTransition` == `popEnterTransition` and `predictivePopExitTransition` == `popExitTransition`; `sharedBounds`/`sharedElement` active on every back | §3, §4 |
| 6 | `fullScreen = true` containers carry opaque `isMatchFound`-gated `containerShape` backdrop (local variable named `containerShape`, never `shape`) | §4 |
| 7 | Unique active shared keys per screen; `originKey` passed in `@Serializable` route when multiple triggers open one destination | §4 |
| 8 | `android:enableOnBackInvokedCallback="true"` on `<application>` in `AndroidManifest.xml` | §1 |
| 9 | Multi-tab switching uses `selectTopLevelTab` (`saveState`/`restoreState`); root destination leaves `currentBackStack.size == 1` for native OS back-to-home | §2, §3 |
| 10 | Overlays/sheets/drawers composed in bottom-to-top z-order with strict `isBackEnabled = open && !closing`; zero unconditional back handlers | §5 |
| 11 | `!animationsEnabled()` returns `EnterTransition.None` / `ExitTransition.None` and skips `sharedContainer`; wide-but-short / `>= 840.dp` viewports follow the two-pane guard; live `0% -> ~35% -> ~65% -> settled` mid-swipe strip verified (`android-visual-qa` §3) | §3, §7 |

## 7. Adaptive two-pane list-detail & rail guard

- **Wide-but-short rail guard:** Landscape phones and tabletop foldables can partition horizontally (`sideBySide = directive.maxHorizontalPartitions > 1`) while `calculateFromAdaptiveInfo` still suggests `NavigationBar`. Always switch `sideBySide` layouts to `NavigationRail` so inner screens never hide the floating dock without a back control:
  ```kotlin
  val windowInfo = currentWindowAdaptiveInfo()
  val directive = remember(windowInfo) { calculatePaneScaffoldDirective(windowInfo) }
  val sideBySide = directive.maxHorizontalPartitions > 1
  val floating = !sideBySide &&
    NavigationSuiteScaffoldDefaults.calculateFromAdaptiveInfo(windowInfo) ==
      NavigationSuiteType.NavigationBar
  ```
- **Adaptive list-detail without Nav3 `SceneStrategy`:** Inside the root `composable<ListRoute>`:
  - When `isTwoPane` (`maxWidth >= 840.dp` or `sideBySide`), render `ListDetailPanes(list = ..., detail = selectedId?.let { ... })` inline (holding `selectedId` in `rememberSaveable` / list ViewModel) with a conditional `NavigationBackHandler(..., isBackEnabled = isTwoPane && selectedId != null, onBackCompleted = { selectedId = null })`.
  - When `!isTwoPane`, navigate via `navController.navigate(DetailRoute(id))` for native `NavHost` predictive back container morph on phones; if a foldable unfolds while on `DetailRoute`, a `LaunchedEffect(isTwoPane)` pops `DetailRoute` and seeds `selectedId` seamlessly.

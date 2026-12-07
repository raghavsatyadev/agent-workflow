# Navigation 3 Predictive Back (CMP Android)

Follow this checklist whenever adding, reviewing, or modifying Navigation 3 (`NavDisplay`), screen transitions, or back handlers in a Compose Multiplatform Android app.

## 1. AndroidManifest opt-in

Always declare `android:enableOnBackInvokedCallback="true"` on `<application>` in the Android app's `AndroidManifest.xml`:

```xml
<application
    ...
    android:enableOnBackInvokedCallback="true">
```

- Put it on `<application>` (not just one `<activity>`) so secondary activities and dialogs inherit it.
- Required on Android 13–15 (API 33–35); default on API 36+. Never set it to `"false"`.

## 2. `NavDisplay` setup

- Use `compileSdk >= 36`, `org.jetbrains.androidx.navigation3:navigation3-ui` (1.2.0+), and `androidx.activity:activity-compose` (1.10+).
- Pass a **stable** back stack (`rememberNavBackStack(...)` or `SnapshotStateList<NavKey>`) — never allocate a fresh `List` per recomposition.
- Include both entry decorators:
  ```kotlin
  entryDecorators = listOf(
    rememberSaveableStateHolderNavEntryDecorator(),
    rememberViewModelStoreNavEntryDecorator(),
  )
  ```
- Guard `onBack` so the stack never empties:
  ```kotlin
  onBack = { if (backStack.size > 1) backStack.removeAt(backStack.lastIndex) }
  ```
  When `backStack.size == 1`, `NavDisplay`'s `NavigationBackHandler` sets `isBackEnabled = false`, automatically enabling Android's predictive back-to-home animation.
- Give every screen root an **opaque background** (`MaterialTheme.colorScheme.surface` or `background`) so the scene underneath never bleeds through during transitions.

## 3. `predictivePopTransitionSpec` rules

Every system back goes through the predictive path: an edge swipe (`EDGE_LEFT = 0`, `EDGE_RIGHT = 1`) always does, and on Android 16 (API 36+) the hardware / 3-button Back key (`EDGE_NONE = 2`) does too. `NavDisplay` scrubs `predictivePopTransitionSpec(swipeEdge)` with `progress` in `0f..1f` and sets `targetContentZIndex = initialZIndex - 1f` (outgoing scene on top, previous scene underneath). How it scrubs depends on the version: Nav3 `<= 1.2.x` uses `SeekableTransitionState.seekTo(progress, previousScene)`; `1.3.0-alpha05+` uses `DeferredAnimatedContent` (§4b).

`AnimatedContent` keeps the predictive spec for the committed pop, so a different curve (such as a separate `LinearEasing` spec) makes a system back look different from the in-app back button.

Every custom `predictivePopTransitionSpec` MUST obey these rules:

1. **Return the exact same `ContentTransform` as `popTransitionSpec`, for every edge.** Build both `popTransitionSpec` and `predictivePopTransitionSpec` from one shared function so they cannot drift apart (this matches Google's Nav3 animations recipe). Do not use a separate `LinearEasing`, per-edge, or finger-tracking spec.
2. **Use a fixed-duration eased tween** (not `spring()` or bouncy `MaterialTheme.motionScheme.*Spec()` — springs overshoot full-width slides and don't seek cleanly by duration) and never replace pop transitions with a short crossfade (`fadeIn(150) togetherWith fadeOut(90)`) when screens slide.
3. **Memoize the motion specs** in `remember(animationsEnabled)` when constructed inside a composable so they are not rebuilt on every recomposition.
4. **Respect reduced motion / instant desktop / two-pane swaps:** return `EnterTransition.None togetherWith ExitTransition.None` when animations are disabled or side-by-side panes swap without popping.

### Canonical shared pop / predictive-pop transition

```kotlin
private const val DURATION = 400
private val Emphasized = CubicBezierEasing(0.2f, 0f, 0f, 1f)

private fun reverseSlide(spec: FiniteAnimationSpec<IntOffset>): ContentTransform =
  slideInHorizontally(spec) { -it / 4 } togetherWith slideOutHorizontally(spec) { it }

@Composable
fun rememberNavMotion(animationsEnabled: Boolean): NavMotion =
  remember(animationsEnabled) {
    if (!animationsEnabled) {
      val none: NavSpec = { ContentTransform(EnterTransition.None, ExitTransition.None) }
      NavMotion(none, none) { ContentTransform(EnterTransition.None, ExitTransition.None) }
    } else {
      val slide = tween<IntOffset>(DURATION, easing = Emphasized)
      NavMotion(
        push = {
          slideInHorizontally(slide) { it } togetherWith slideOutHorizontally(slide) { -it / 4 }
        },
        pop = { reverseSlide(slide) },
        predictivePop = { reverseSlide(slide) },
      )
    }
  }
```

> Reference constants (`NavigationEvent.SwipeEdge`): `EDGE_LEFT = 0`, `EDGE_RIGHT = 1`, `EDGE_NONE = 2`.
> If you don't need custom motion, omitting `predictivePopTransitionSpec` falls back to Nav3's `defaultPredictivePopTransitionSpec()`, which is better than a broken spring/fade override.

## 4. Matching In-App Back, Hardware Back Key, and Edge Swipe (API 36+/37+)

On Android 16+ (API 36+), pressing the **hardware / 3-button Back button** fires
`onBackStarted(progress = 0f, swipeEdge = EDGE_NONE)` on key-down, followed milliseconds later by
`onBackCompleted` on key-up, so `NavDisplay` routes **all** system backs (both edge swipes and
hardware/3-button Back) through `predictivePopTransitionSpec`.

### Canonical Fix: one `backEventState`, one back transform

Hoist `sceneState`, wire `NavigationBackHandler` to `backEventState`, and **always** pass that same
`backEventState` to `NavDisplay`. Do not toggle between `backEventState` and a second
"idle" state based on `swipeEdge` (the old `isEdgeSwipe` / `idleNavEventState` pattern): the
object changes mid-gesture, `NavDisplay` loses the seek, and edge-swipe back stops following the
finger (only the system arrow shows). Verified on API 37 with gesture navigation, December 2026.

```kotlin
val sceneState = rememberSceneState(
  entries = decoratedEntries,
  sceneStrategies = sceneStrategies,
  sharedTransitionScope = sharedScope,
  onBack = onBack,
)
val backEventState = rememberNavigationEventState(sceneState)
NavigationBackHandler(sceneState, backEventState, onBackCompleted = onBack)

// Every back uses the way-in transform in reverse. Keep sharedBounds/sharedElement on during
// back (Nav3 1.3.0-alpha05+ also needs SeekToTarget, §4b): NavDisplay seeks them under the finger (edge swipe) and, for the back key, seeks the
// transition to the end, so the container shrinks back into its card for all three backs.
val popTransform: Scene<NavKey>.() -> ContentTransform = {
  if (growsFromContainer()) containerFade else quickFade
}
NavDisplay(
  sceneState = sceneState,
  navigationEventState = backEventState,
  transitionSpec = { targetState.popTransform() },
  popTransitionSpec = { initialState.popTransform() },
  predictivePopTransitionSpec = { initialState.popTransform() },
)
```

Result: the edge swipe scrubs the reverse container transform under the finger; the back key
(Android 16+ sends it as an `EDGE_NONE` predictive event) and the in-app back button play it in full. Reference
implementations: SCUS `AppNavHost.kt`, JobFinder `AppShell.kt`.

Keep container transforms snappy (fixed-duration emphasized tween `tween(260, easing = CubicBezierEasing(0.2f, 0f, 0f, 1f))`, matching §3, §6 and JobFinder `AppMotion.kt`; `ResizeMode.scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` instead of `RemeasureToBounds`) so taps and back never stall or drop clicks.
   - Forward navigation (`transitionSpec`) runs the container transform.
   - Every back (in-app button, back key, edge swipe) plays that transform in reverse, shared elements included; the edge swipe scrubs it under the finger.

## 4b. Nav3 `1.3.0-alpha05+`: deferred back needs `SeekToTarget`

With Nav3 `1.3.0-alpha05+` and Compose Animation `1.14+`, `NavDisplay` drives predictive back
through `DeferredAnimatedContent` (a `DeferredTransitionState`) instead of
`SeekableTransitionState`. Only the scene's own fade / scale / slide follow the finger.
`SharedContentConfig.deferredTransitionBehavior` defaults to `FollowContainer`: a shared element
copies the scene's scale and offset. A full-screen `sharedBounds` whose scene has no scale or
offset (the `hold()` scenes below) therefore **sits frozen until release**, then jumps.

Fix: opt every container-transform key into `SeekToTarget` so the bounds move with gesture progress.
This applies to **both** the container's `sharedBounds(...)` **and** every nested
`sharedElement(...)` (hero image, title) inside it; a nested element left on `FollowContainer`
freezes the same way.

```kotlin
val seek = SharedContentConfig(SharedTransitionScope.DeferredTransitionBehavior.SeekToTarget)
sharedBounds(
  sharedContentState = rememberSharedContentState(key = key, config = seek),
  animatedVisibilityScope = LocalNavAnimatedContentScope.current,
  ...
)
// nested inside the container:
Modifier.sharedElement(
  sharedContentState = rememberSharedContentState(key = "image-$id", config = seek),
  animatedVisibilityScope = LocalNavAnimatedContentScope.current,
)
```

Verify with the mid-swipe contact sheet in `android-visual-qa` §3. Reference implementation:
BulkYoutubeSearch `SharedContainer.kt`.

## 4c. `hold()`: the scene transform behind a container transform

When a shared container grows into a full screen, the scene transform only has to keep the
previous screen visible underneath until the container covers it.

- **Never** `EnterTransition.None togetherWith fadeOut(targetAlpha = 1f)`: `None` gives the
  deferred/seekable back nothing to drive, and the "no-op" fade still ends abruptly.
- **Always** a near-invisible fade with a late, short exit (`D` = container duration):
  ```kotlin
  fun hold(d: Int): ContentTransform =
    fadeIn(tween(d), initialAlpha = 0.99f) togetherWith fadeOut(tween(80, delayMillis = d - 80))
  ```
- Pair it with a draw-phase, `isMatchFound`-gated clip before the backdrop on `fullScreen = true`
  containers, so the shrinking screen is an opaque rounded surface and nothing (FAB, bottom bar)
  draws past it:
  ```kotlin
  val containerShape = RoundedCornerShape(corner)
  Modifier
    .graphicsLayer {
      shape = containerShape
      clip = sharedState.isMatchFound && corner > 0.dp
    }
    .background(backdrop)
  ```
  Name the local `containerShape`, not `shape`: inside `GraphicsLayerScope`, `shape = shape`
  resolves to `this.shape = this.shape` (a silent self-assignment, so no rounding). Gating on
  `isMatchFound` keeps unmatched full-screen exits (no source card on the previous screen) square.
- Fade non-shared chrome (top bar actions, FAB, detail body) out with `fadeOut(tween(70))` (70–90 ms)
  (never a spring) via small modifiers such as `screenChrome()` / `detailBodyFade()` /
  `entryContentFade()`, so only the container is seen moving.
- One active key per trigger: when two triggers on one screen open the same route (hero card and
  list row), give each its own container key and pass the tapped key to the destination:
  ```kotlin
  data class Detail(val id: Long, val originKey: String) : NavKey
  // hero:  Modifier.sharedContainer("hero-$id")  -> Detail(id, "hero-$id")
  // row:   Modifier.sharedContainer("row-$id")   -> Detail(id, "row-$id")
  // dest:  Modifier.sharedContainer(detail.originKey, fullScreen = true)
  ```

## 5. Custom In-Screen Back Handlers

- Use `androidx.navigationevent.compose.NavigationBackHandler` in `commonMain` (with `rememberNavigationEventState(NavigationEventInfo.None)`) — **not** legacy `androidx.activity.compose.BackHandler` or `ComponentActivity.onBackPressedDispatcher.addCallback(...)`.
- Gate `isBackEnabled` strictly to when the overlay/search/selection/sheet is open. An always-enabled handler steals back events from `NavDisplay` and disables predictive back-to-home.
- Never override `ComponentActivity.navigationEventDispatcher` (causes recursion) and never manually wrap `Dialog` or `ModalBottomSheet` in `CompositionLocalProvider(LocalNavigationEventDispatcherOwner ...)`.
- For custom in-screen swipe-to-dismiss layers (photo viewer, full-screen overlay), drive a `SeekableTransitionState` from `(navigationEventState.transitionState as? InProgress)?.latestEvent?.progress`.

## 6. Audit checklist (all must pass)

Scope: every app, and in each app **every route** in `entryProvider` / `navigationModule` that a
card, tile, row or FAB opens, checked route by route. Never infer from a sample of 2–3 apps or one
screen; each item below has broken a production app that "looked like the others".

- [ ] **Resolved `navigation3-ui` version.** Read the app's `build.gradle.kts` **and**
  `gradle/libs.versions.toml` (not just the `navigation3-mp` alias), then confirm with
  `./gradlew --no-daemon -Pkotlin.compiler.execution.strategy=in-process :<app>:dependencies --configuration <variant>RuntimeClasspath | rg navigation3-ui`.
  If it resolves `androidx.navigation3:navigation3-ui:1.3.0-alpha05+` (`DeferredAnimatedContent`),
  every container-transform `rememberSharedContentState(...)`, on both `sharedBounds(...)` and
  nested `sharedElement(...)`, passes
  `config = SharedContentConfig(SharedTransitionScope.DeferredTransitionBehavior.SeekToTarget)`;
  otherwise the container freezes until finger release (§4b). `1.2.x` needs no config.
- [ ] **No `EnterTransition.None` + `targetAlpha = 1f`.** Container scenes use `hold(D)`:
  `fadeIn(tween(D), initialAlpha = 0.99f) togetherWith fadeOut(tween(80, delayMillis = D - 80))`
  (§4c). `EnterTransition.None` is only for reduced motion / instant swaps.
- [ ] **No springs in `predictivePopTransitionSpec` or closing chrome.** Seeked screen pops use a
  fixed-duration M3 emphasized tween (`CubicBezierEasing(0.2f, 0f, 0f, 1f)`); closing non-shared
  chrome (`screenChrome` / `detailBodyFade` / `entryContentFade`) uses `fadeOut(tween(70))` (70–90 ms).
  No `spring()` / `motionScheme.*Spec()`, no short crossfade replacing a slide.
- [ ] **Opaque rounded backdrop on `fullScreen = true`.** `sharedContainer(fullScreen = true)`
  chains, right after `.skipToLookaheadSize()`, `val containerShape = RoundedCornerShape(corner)` +
  `Modifier.graphicsLayer { shape = containerShape; clip = sharedState.isMatchFound && corner > 0.dp }.background(backdrop)`
  (§4c); without it the background bleeds through or corners clip square. The local is named
  `containerShape` so `shape = shape` never self-assigns inside `GraphicsLayerScope`; the
  `isMatchFound` gate keeps unmatched full-screen exits square.
- [ ] **No duplicate active shared keys on one screen.** Two triggers opening the same route
  (hero card + list row) each get a distinct container key; the origin key travels in the nav key
  to the destination (§4c).
- [ ] `predictivePopTransitionSpec` returns the same `ContentTransform` as `popTransitionSpec`
  from one shared function, for every edge; shared elements stay on for every back.
- [ ] `android:enableOnBackInvokedCallback="true"` on `<application>`; `onBack` guards
  `if (backStack.size > 1)`; no unconditional `BackHandler` / `OnBackPressedCallback`.
- [ ] Animations disabled returns `EnterTransition.None togetherWith ExitTransition.None`.
- [ ] Two-pane guard: wide-but-short viewports show a `NavigationRail` (§7).
- [ ] Live mid-swipe frame strip captured and inspected for every changed app
  (`android-visual-qa` §3).

## 7. Adaptive two-pane guard

A landscape phone or tabletop fold can show two panes while the suite default still says
`NavigationBar`. An inner screen there hides the floating bar and shows no back arrow, leaving no
way out. Give any side-by-side layout the rail:

```kotlin
val windowInfo = currentWindowAdaptiveInfo()
val directive = remember(windowInfo) { calculatePaneScaffoldDirective(windowInfo) }
val sideBySide = directive.maxHorizontalPartitions > 1
val floating = !sideBySide &&
  NavigationSuiteScaffoldDefaults.calculateFromAdaptiveInfo(windowInfo) ==
    NavigationSuiteType.NavigationBar
NavigationSuiteScaffold(
  layoutType = if (floating) NavigationSuiteType.None else NavigationSuiteType.NavigationRail,
  ...
) { /* floating tab bar drawn by the screen when `floating` */ }
```

Reference implementation: JobFinder `AppShell.kt`.

# Navigation 3 Predictive Back (CMP Android)

> Read when: adding, reviewing or changing `NavDisplay`, screen transitions, container transforms or back handlers.

## 1. Manifest opt-in

`android:enableOnBackInvokedCallback="true"` on `<application>` (not one `<activity>`, so secondary
activities and dialogs inherit it). Required on API 33–35, default on API 36+. Never `"false"`.

## 2. `NavDisplay` setup

- `compileSdk >= 36`, `org.jetbrains.androidx.navigation3:navigation3-ui` (1.2.0+), `androidx.activity:activity-compose` (1.10+).
- **Stable** back stack (`rememberNavBackStack(...)` or `SnapshotStateList<NavKey>`), never a fresh `List` per recomposition.
- Decorators: `entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator(), rememberViewModelStoreNavEntryDecorator())`.
- `onBack = { if (backStack.size > 1) backStack.removeAt(backStack.lastIndex) }`. At `backStack.size == 1`
  `NavDisplay`'s `NavigationBackHandler` sets `isBackEnabled = false`, enabling predictive back-to-home.
- Every screen root gets an **opaque background** (`MaterialTheme.colorScheme.surface`/`background`).

## 3. `predictivePopTransitionSpec` rules

Edge swipes (`NavigationEvent.SwipeEdge`: `EDGE_LEFT = 0`, `EDGE_RIGHT = 1`) always go predictive; on Android 16 (API 36+) the
hardware / 3-button Back (`EDGE_NONE = 2`) does too: `onBackStarted(progress = 0f, swipeEdge = EDGE_NONE)`
on key-down, `onBackCompleted` on key-up. `NavDisplay` scrubs `predictivePopTransitionSpec(swipeEdge)`
with `progress` `0f..1f` and `targetContentZIndex = initialZIndex - 1f` (outgoing on top). Nav3
`<= 1.2.x`: `SeekableTransitionState.seekTo(progress, previousScene)` + `snapTo`; `1.3.0-alpha05+`:
`DeferredAnimatedContent` (§4b). `AnimatedContent` keeps the predictive spec for the committed pop,
so a different curve makes system back differ from the in-app button.

1. **Same `ContentTransform` as `popTransitionSpec`, every edge**, built from one shared function
   (Google's Nav3 animations recipe). No separate `LinearEasing`, per-edge or finger-tracking spec.
2. **Fixed-duration eased tween**, never `spring()` / bouncy `MaterialTheme.motionScheme.*Spec()`
   (overshoot, don't seek by duration); never swap a slide pop for a short crossfade (`fadeIn(150) togetherWith fadeOut(90)`).
3. **Memoize** specs in `remember(animationsEnabled)`.
4. Reduced motion / instant desktop / two-pane swaps: `EnterTransition.None togetherWith ExitTransition.None`.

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
        push = { slideInHorizontally(slide) { it } togetherWith slideOutHorizontally(slide) { -it / 4 } },
        pop = { reverseSlide(slide) },
        predictivePop = { reverseSlide(slide) },
      )
    }
  }
```

No custom motion needed? Omit `predictivePopTransitionSpec`; Nav3's `defaultPredictivePopTransitionSpec()` beats a broken spring/fade override.

## 4. One `backEventState`, one back transform (API 36+/37+)

Hoist `sceneState`, wire `NavigationBackHandler` to `backEventState`, and **always** pass that same
`backEventState` to `NavDisplay`. Never toggle to a second "idle" state by `swipeEdge` (old
`isEdgeSwipe` / `idleNavEventState` pattern): the object changes mid-gesture, `NavDisplay` loses the
seek and edge swipe stops following the finger. Verified on API 37 gesture nav, December 2026.

```kotlin
val sceneState = rememberSceneState(
  entries = decoratedEntries,
  sceneStrategies = sceneStrategies,
  sharedTransitionScope = sharedScope,
  onBack = onBack,
)
val backEventState = rememberNavigationEventState(sceneState)
NavigationBackHandler(sceneState, backEventState, onBackCompleted = onBack)

// Every back = way-in transform reversed; sharedBounds/sharedElement stay on (1.3.0-alpha05+ also needs SeekToTarget, §4b).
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

Edge swipe scrubs the reverse container transform under the finger; Back key and in-app button play
it in full. For apps using AppKit `ui-nav3`, keep `CONTAINER_DURATION` (400 ms) so `NavTransitions.hold()`
matches the container morph; standalone apps can keep container transforms snappy (`tween(260, easing = CubicBezierEasing(0.2f, 0f, 0f, 1f))`) with matching `hold(260)`. Use
`ResizeMode.scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` instead of `RemeasureToBounds`,
so taps and back never stall or drop clicks.

## 4b. Nav3 `1.3.0-alpha05+`: `SeekToTarget`

**AppKit `>= 0.2.20` (`ui-nav3`):** use `rememberSeekableSharedContentState(key)`,
`Modifier.sharedContainer(...)`, `NavTransitions`, and `rememberPredictiveBack(...)`; add no app
workaround.

With Compose Animation `1.14+`, `NavDisplay` drives back through `DeferredAnimatedContent`
(`DeferredTransitionState`); only the scene's own fade/scale/slide follow the finger.
`SharedContentConfig.deferredTransitionBehavior` defaults to `FollowContainer` (copies scene
scale/offset), so a full-screen `sharedBounds` over a `hold()` scene **freezes until release**, then
jumps. Opt every container key into `SeekToTarget`, on the container `sharedBounds(...)` **and** every
nested `sharedElement(...)` (hero image, title).

Raw sample for **`androidMain` without AppKit** (`SharedContentConfig` / `SeekToTarget` exists in
Android Compose Animation `1.14+` only; CMP `commonMain` / non-Android targets on `navigation3-mp 1.2.x`
need an `expect`/`actual` wrapper like AppKit's `rememberSeekableSharedContentState`):

```kotlin
// androidMain only (without AppKit)
val seek = SharedContentConfig(SharedTransitionScope.DeferredTransitionBehavior.SeekToTarget)
sharedBounds(
  sharedContentState = rememberSharedContentState(key = key, config = seek),
  animatedVisibilityScope = LocalNavAnimatedContentScope.current,
  ...
)
Modifier.sharedElement( // nested inside the container
  sharedContentState = rememberSharedContentState(key = "image-$id", config = seek),
  animatedVisibilityScope = LocalNavAnimatedContentScope.current,
)
```

Verify with the mid-swipe contact sheet (`android-visual-qa` §3).

## 4c. `hold()` scene transform behind a container

- **Never** `EnterTransition.None togetherWith fadeOut(targetAlpha = 1f)`: `None` gives back nothing to drive; the no-op fade ends abruptly.
- **Always** (`D` = container duration):
  ```kotlin
  fun hold(d: Int): ContentTransform =
    fadeIn(tween(d), initialAlpha = 0.99f) togetherWith fadeOut(tween(80, delayMillis = d - 80))
  ```
- `fullScreen = true` containers: draw-phase, `isMatchFound`-gated clip before the backdrop, chained
  right after `.skipToLookaheadSize()`, so the shrinking screen is an opaque rounded surface and
  nothing (FAB, bottom bar) draws past it:
  ```kotlin
  val containerShape = RoundedCornerShape(corner)
  Modifier
    .graphicsLayer {
      shape = containerShape
      clip = sharedState.isMatchFound && corner > 0.dp
    }
    .background(backdrop)
  ```
  Name the local variable `containerShape` (not `shape`): inside `GraphicsLayerScope`, writing
  `shape = shape` assigns `this.shape` to itself, so the container stays square. The `isMatchFound`
  gate keeps unmatched full-screen exits square.
- Non-shared chrome (top-bar actions, FAB, detail body) exits with `fadeOut(tween(70))` (70–90 ms,
  never a spring), for example via app-local helper modifiers like `screenChrome()`, `detailBodyFade()`,
  or `entryContentFade()`.
- One active key per trigger: two triggers opening one route get distinct keys; the tapped key travels in the nav key:
  ```kotlin
  data class Detail(val id: Long, val originKey: String) : NavKey
  // hero:  Modifier.sharedContainer("hero-$id")  -> Detail(id, "hero-$id")
  // row:   Modifier.sharedContainer("row-$id")   -> Detail(id, "row-$id")
  // dest:  Modifier.sharedContainer(detail.originKey, fullScreen = true)
  ```

## 5. In-screen back handlers

- `androidx.navigationevent.compose.NavigationBackHandler` in `commonMain` (with
  `rememberNavigationEventState(NavigationEventInfo.None)`), not `androidx.activity.compose.BackHandler`
  or `ComponentActivity.onBackPressedDispatcher.addCallback(...)`.
- `isBackEnabled` only while the overlay/search/selection/sheet is open; always-enabled steals back from `NavDisplay` and kills back-to-home.
- Never override `ComponentActivity.navigationEventDispatcher` (recursion); never wrap `Dialog`/`ModalBottomSheet` in `CompositionLocalProvider(LocalNavigationEventDispatcherOwner ...)`.
- Custom swipe-to-dismiss layers: drive a `SeekableTransitionState` from `(navigationEventState.transitionState as? InProgress)?.latestEvent?.progress`.

## 6. Audit

Every app, and every route in `entryProvider` / `navigationModule` that a card, tile, row or FAB opens; never infer from a sample of 2-3 apps.

| # | Check | See |
| --- | --- | --- |
| 1 | Resolved version: read `build.gradle.kts` **and** `gradle/libs.versions.toml` (not just the `navigation3-mp` alias), confirm `./gradlew --no-daemon -Pkotlin.compiler.execution.strategy=in-process :<app>:dependencies --configuration <variant>RuntimeClasspath \| rg navigation3-ui`. `androidx.navigation3:navigation3-ui:1.3.0-alpha05+` → `SeekToTarget` on every container key (AppKit `>= 0.2.20`'s `rememberSeekableSharedContentState` / `Modifier.sharedContainer` satisfies this); `1.2.x` needs no config | §4b |
| 2 | No `EnterTransition.None` + `targetAlpha = 1f`; container scenes use `hold(D)` | §4c |
| 3 | No `spring()` / `motionScheme.*Spec()` in predictive pop or closing chrome; emphasized tween, chrome `fadeOut(tween(70))` | §3, §4c |
| 4 | Opaque rounded `containerShape` backdrop on `fullScreen = true`, `isMatchFound`-gated | §4c |
| 5 | No duplicate active shared keys on one screen; origin key in the nav key | §4c |
| 6 | `predictivePopTransitionSpec` == `popTransitionSpec` (one function, every edge); shared elements on for every back | §3, §4 |
| 7 | One `backEventState` always passed to `NavDisplay` | §4 |
| 8 | `enableOnBackInvokedCallback="true"` on `<application>` | §1 |
| 9 | `onBack` guards `if (backStack.size > 1)`; no unconditional `BackHandler` / `OnBackPressedCallback` | §2, §5 |
| 10 | Animations disabled → `EnterTransition.None togetherWith ExitTransition.None` | §3 |
| 11 | Wide-but-short viewports show a `NavigationRail` | §7 |
| 12 | Live mid-swipe frame strip captured and inspected per changed app (`android-visual-qa` §3) | §4b |

## 7. Adaptive two-pane guard

Landscape phones / tabletop folds can show two panes while the suite default says `NavigationBar`;
an inner screen then hides the floating bar with no back arrow. Give side-by-side layouts the rail:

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

Reference shells: an app's `AppNavHost.kt` / `AppShell.kt`, `SharedContainer.kt`, `AppMotion.kt`.

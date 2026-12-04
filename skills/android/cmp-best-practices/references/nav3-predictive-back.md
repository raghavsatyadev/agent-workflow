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

Every system back goes through the predictive path: an edge swipe (`EDGE_LEFT = 0`, `EDGE_RIGHT = 1`) always does, and on Android 16 (API 36+) the hardware / 3-button Back key (`EDGE_NONE = 2`) does too. `NavDisplay` scrubs `predictivePopTransitionSpec(swipeEdge)` with `SeekableTransitionState.seekTo(progress, previousScene)` (`progress` in `0f..1f`) and automatically sets `targetContentZIndex = initialZIndex - 1f` (outgoing scene on top, previous scene underneath).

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

## 4. `SharedTransitionLayout` (`sharedBounds` / `sharedElement`) + Predictive Back

`Modifier.sharedBounds(..., renderInOverlayDuringTransition = true)` renders full-screen container-transform roots in `SharedTransitionLayout`'s top-level overlay. While active, it **bypasses** `AnimatedContent`'s `scaleOut`/`slideOutHorizontally` `graphicsLayer` and fights `predictivePopTransitionSpec`.

When an app uses full-screen container transforms (`SharedTransitionLayout` + `sharedBounds`):

1. Hoist the public Nav3 scene & navigation-event state instead of the shorthand `NavDisplay(backStack, ...)`:
   ```kotlin
   val decoratedEntries = rememberDecoratedNavEntries(
     backStack = backStack,
     entryDecorators = listOf(
       rememberSaveableStateHolderNavEntryDecorator(),
       rememberViewModelStoreNavEntryDecorator(),
     ),
     entryProvider = entryProvider,
   )
   val sceneState = rememberSceneState(
     entries = decoratedEntries,
     sceneStrategies = sceneStrategies,
     sharedTransitionScope = sharedScope,
     onBack = onBack,
   )
   val navigationEventState = rememberNavigationEventState(sceneState)
   NavigationBackHandler(sceneState, navigationEventState, onBackCompleted = onBack)
   val transitionState = navigationEventState.transitionState
   // Only finger-tracked edge swipes (EDGE_LEFT / EDGE_RIGHT) suppress sharedBounds.
   // Never suppress on EDGE_NONE (hardware / 3-button Back on Android 16+): hardware Back must
   // play the exact same software Back container transform as the in-app back arrow.
   val inPredictiveBack =
     transitionState is NavigationEventTransitionState.InProgress &&
       transitionState.latestEvent.swipeEdge != NavigationEvent.EDGE_NONE
   ```
2. Provide `inPredictiveBack` down (e.g., via a `CompositionLocal`) to your `sharedContainer` / `sharedContent` modifiers.
3. Suppress `sharedBounds` / `sharedElement` from the moment `inPredictiveBack` becomes `true` until `!inPredictiveBack && !visibility.transition.isRunning` (so suppression stays active through the commit/cancel finish animation and resets cleanly with zero timers).
   - Forward navigation (`transitionSpec`) and in-app Back button (`popTransitionSpec`) keep the full container transform.
   - System predictive back (`predictivePopTransitionSpec`) peels and scales the screen smoothly under the finger.

## 5. Custom In-Screen Back Handlers

- Use `androidx.navigationevent.compose.NavigationBackHandler` in `commonMain` (with `rememberNavigationEventState(NavigationEventInfo.None)`) — **not** legacy `androidx.activity.compose.BackHandler` or `ComponentActivity.onBackPressedDispatcher.addCallback(...)`.
- Gate `isBackEnabled` strictly to when the overlay/search/selection/sheet is open. An always-enabled handler steals back events from `NavDisplay` and disables predictive back-to-home.
- Never override `ComponentActivity.navigationEventDispatcher` (causes recursion) and never manually wrap `Dialog` or `ModalBottomSheet` in `CompositionLocalProvider(LocalNavigationEventDispatcherOwner ...)`.
- For custom in-screen swipe-to-dismiss layers (photo viewer, full-screen overlay), drive a `SeekableTransitionState` from `(navigationEventState.transitionState as? InProgress)?.latestEvent?.progress`.

## 6. Quick Audit Checklist (Anti-Patterns)

- [ ] `android:enableOnBackInvokedCallback="true"` present on `<application>` in `AndroidManifest.xml`
- [ ] `predictivePopTransitionSpec` returns the exact same `ContentTransform` as `popTransitionSpec` via one shared function for every edge (no separate `LinearEasing` or per-edge curve)
- [ ] Pop / predictive-pop transitions do NOT use bouncy `spring()` specs or replace slide transitions with short crossfades (`fadeIn(150) togetherWith fadeOut(90)`)
- [ ] Animations disabled returns `EnterTransition.None togetherWith ExitTransition.None`
- [ ] `onBack` guards `if (backStack.size > 1)`
- [ ] Full-screen `sharedBounds` suppressed while `inPredictiveBack` (until transition settles)
- [ ] No unconditional `BackHandler` / `OnBackPressedCallback` stealing events from `NavDisplay`

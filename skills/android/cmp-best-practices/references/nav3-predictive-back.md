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

`NavDisplay` scrubs `predictivePopTransitionSpec(swipeEdge)` with `SeekableTransitionState.seekTo(progress, previousScene)` (`progress` in `0f..1f`) and automatically sets `targetContentZIndex = initialZIndex - 1f` (outgoing scene on top, previous scene underneath).

Every custom `predictivePopTransitionSpec` MUST obey all five rules:

1. **Use `LinearEasing` on every enter/exit spec** with the same total duration (`~300–350 ms`) so the animation tracks the finger 1:1. Do **not** pass `tween(300)` without `easing = LinearEasing` (Compose's default is `FastOutSlowInEasing`), and never pass springs (`spring()`, `MaterialTheme.motionScheme.*Spec()`).
2. **Respect all three `NavigationEvent.SwipeEdge` values:**
   - `EDGE_LEFT` (swiping from left edge → moving right): pivot `TransformOrigin(0.75f, 0.5f)`, slide right (`+`).
   - `EDGE_RIGHT` (swiping from right edge → moving left): pivot `TransformOrigin(0.25f, 0.5f)`, slide left (`-`).
   - `EDGE_NONE` (3-button back / keyboard on Android 16+): centered `TransformOrigin.Center`, zero horizontal slide (`0`).
3. **Delay `fadeOut` to the final third** (`tween(ms / 3, delayMillis = ms * 2 / 3, easing = LinearEasing)`) so the exiting screen stays solid while dragging instead of vanishing halfway across the screen.
4. **Never reuse `popTransitionSpec` blindly** unless it already satisfies rules 1–3, and never replace `predictivePopTransitionSpec` with a short crossfade (`fadeIn(150) togetherWith fadeOut(90)`).
5. **Respect reduced motion / instant desktop / two-pane swaps:** return `EnterTransition.None togetherWith ExitTransition.None` when animations are disabled or side-by-side panes swap without popping.

### Canonical `predictivePopTransition`

```kotlin
private const val PREDICTIVE_BACK_MS = 300

fun predictivePopTransition(
  swipeEdge: Int,
  animate: Boolean = true,
): ContentTransform {
  if (!animate) return EnterTransition.None togetherWith ExitTransition.None
  val slideDir = when (swipeEdge) {
    NavigationEvent.EDGE_LEFT -> 1
    NavigationEvent.EDGE_RIGHT -> -1
    else -> 0
  }
  val pivotX = when (swipeEdge) {
    NavigationEvent.EDGE_LEFT -> 0.75f
    NavigationEvent.EDGE_RIGHT -> 0.25f
    else -> 0.5f
  }
  val linearFloat = tween<Float>(PREDICTIVE_BACK_MS, easing = LinearEasing)
  val linearOffset = tween<IntOffset>(PREDICTIVE_BACK_MS, easing = LinearEasing)
  val enter =
    scaleIn(linearFloat, initialScale = 0.94f) +
      slideInHorizontally(linearOffset) { -slideDir * (it / 12) } +
      fadeIn(linearFloat, initialAlpha = 0.85f)
  val exit =
    scaleOut(linearFloat, targetScale = 0.88f, transformOrigin = TransformOrigin(pivotX, 0.5f)) +
      slideOutHorizontally(linearOffset) { slideDir * (it / 8) } +
      fadeOut(
        tween(
          durationMillis = PREDICTIVE_BACK_MS / 3,
          delayMillis = PREDICTIVE_BACK_MS * 2 / 3,
          easing = LinearEasing,
        )
      )
  return enter togetherWith exit
}
```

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
   val inPredictiveBack =
     navigationEventState.transitionState is NavigationEventTransitionState.InProgress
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
- [ ] `predictivePopTransitionSpec` does NOT use `spring()`, `MaterialTheme.motionScheme.*Spec()`, or default `tween()` without `LinearEasing`
- [ ] `predictivePopTransitionSpec` does NOT reuse a short fade (`fadeIn(150) togetherWith fadeOut(90)`) or fade out in the first half (`DURATION / 2`)
- [ ] `predictivePopTransitionSpec` handles `EDGE_LEFT`, `EDGE_RIGHT`, and `EDGE_NONE`
- [ ] `onBack` guards `if (backStack.size > 1)`
- [ ] Full-screen `sharedBounds` suppressed while `inPredictiveBack` (until transition settles)
- [ ] No unconditional `BackHandler` / `OnBackPressedCallback` stealing events from `NavDisplay`

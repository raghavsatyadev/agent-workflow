---
name: material3-expressive-android
description: Android / Jetpack Compose / Compose Multiplatform implementation of Material 3 Expressive — AppTheme with MaterialExpressiveTheme + MotionScheme.expressive(), MaterialKolor overrides, Google Sans Flex gflex_variable.ttf with FontVariation + tnum, MaterialShapes/Morph, M3E components, AppMotion specs, SharedTransitionLayout container transforms with Nav3 back parity, SplashScreen API, and adb screenrecord motion checks. Use with the global material3-expressive skill when building, restyling, or reviewing any Compose screen, component, or animation.
---

# Material 3 Expressive — Android & Compose Multiplatform

**Always pair with the global `material3-expressive` skill** (design brief, OKLCH colour, type axes,
anti-slop layout, motion roles, critique checklist). That skill says *what*; this one says *which
Compose API* and the Android-only pitfalls. Detailed API tables and snippets:
**[references/compose-implementation.md](references/compose-implementation.md)**.

Reference helpers (`AppMotion`, `animationsEnabled()`, `StaggeredEntrance`, `DriftingShape`,
`sharedContainer`, `liquidRipple`, `ThemeReveal`, `CelebrationOverlay`) live in
[SimpleCricketUmpireScorer](https://github.com/raghavsatyadev/SimpleCricketUmpireScorer/tree/migration-cmp)
(`composeApp/.../support/theme/` and `support/components/`). App-specific tokens live in `.agents/rules/project.md`.

## 1. Theme (`commonMain`)

- `AppTheme` (usually `.../support/theme/Theme.kt`) wraps `MaterialExpressiveTheme(colorScheme, typography, shapes, motionScheme = MotionScheme.expressive())` with `@file:OptIn(ExperimentalMaterial3ExpressiveApi::class)`. In a CMP app it lives in `commonMain`; platform source sets only supply dynamic colour / system bars.
- **MaterialKolor** (`PaletteStyle.Expressive`, `ColorSpec.SpecVersion.SPEC_2025`) via `rememberDynamicMaterialThemeState` / `DynamicMaterialExpressiveTheme`, then override its four pitfalls (table in the reference):
  - Clamp `backgroundLight` / `surfaceLight` to warm alabaster (`OKLCH L 0.975..0.988, C <= 0.016`).
  - Keep `surfaceContainerLowestDark = #000000` only behind an AMOLED toggle; step dark containers `L 0.10 -> 0.25` in the seed hue.
  - Always pass explicit `secondary` and `tertiary` seeds.
  - Avoid default AI cyan/teal seeds.
- Semantic multi-hue families go in a typed `ExtendedColors` `CompositionLocal` (`LocalExtendedColors`), never raw `Color(0x…)` in screens. Screens read `MaterialTheme.colorScheme` + `ExtendedColors` only.
- Harmonise semantic error/success/warning toward the seed with MaterialKolor or an HCT blend.

## 2. Typography

- Bundle `gflex_variable.ttf` in `commonMain/composeResources/font/` in every app (never `FontFamily.Default` or static `Montserrat`/`Poppins`). Build display/body `FontFamily`s with `FontVariation.Settings(weight, width, opticalSizing, grade, Setting("ROND", …))` — never `scaleX`.
- Dark mode: `FontVariation.grade(if (isDark) -25 else 0)` on body/label styles.
- `TextStyle(fontFeatureSettings = "tnum")` on `display*`, `headline*`, `titleLarge`, `labelLarge`, plus a `MonoNumerals` style (`Google Sans Code` / `Geist Mono`) for prices, scores, timers, byte counts.

## 3. Shapes & Components

- Cards `shapes.large` (`24.dp`), sheets/hero `28–32.dp`, pills `shapes.small`.
- Buttons: `shapes = ButtonDefaults.shapes()` (press morph); connected groups: `ButtonGroupDefaults.connectedLeadingButtonShapes()` / `connectedTrailingButtonShapes()`.
- Identity: each domain entity gets a `(MaterialShapes.*, ContainerTone)` pair; morph with `Morph(a, b)` **cached once** (`remember`), drawn via `toPath()` / `RoundedPolygon` shape.
- Grouped lists: `SegmentedItemShape` (`24.dp` outer, `4.dp` inner, `2.dp` gap) instead of `HorizontalDivider`.
- Progress: `LinearWavyProgressIndicator(amplitude = { 1f })` (flat `StrokeCap.Round` only when animations are off); `LoadingIndicator` / `ContainedLoadingIndicator` only after `~400 ms`.
- FAB: `SmallExtendedFloatingActionButton` on list screens; Medium/Large only for a single-job screen. Form submit: full-width `ButtonDefaults.MediumContainerHeight`; errors via `isError` + `supportingText`; destructive confirm in `AlertDialog` with `colorScheme.error`.
- Icons: `Icons.Rounded.*` selected, `Icons.Outlined.*` unselected.
- Haptics (`HapticFeedbackType`): `SegmentTick` add, `Reject` undo, `GestureThresholdActivate`/`GestureEnd` drags, `Confirm` done.
- Adaptive: `currentWindowAdaptiveInfo().windowSizeClass`; `>= 840.dp` → `ListDetailPaneScaffold` / `SupportingPaneScaffold`, `NavigationRail`/`WideNavigationRail` (`<= 7` items), rows `widthIn(max = 680.dp)`.
- **Floating tab bar clearance:** bottom padding = `padding.calculateBottomPadding() + tabInset`, never `maxOf(...)`. With `maxOf` the system nav-bar inset swallows the tab inset and bottom docks slide under the floating bar.
- **Press springs:** read `rememberPressScale(...).value` only inside `graphicsLayer { scaleX = s; scaleY = s }`, never as a `Modifier.scale(value)` argument (that recomposes every frame).
- **Segmented touch targets:** keep each segment `>= 48dp` and flush (`Arrangement.spacedBy(0.dp)`). Negative spacing overlaps siblings and clips their TalkBack bounds below `48dp`.

## 4. Motion (`AppMotion`)

| Role (global skill) | Compose spec |
| --- | --- |
| Data | `dataSpec()` / `tapDataSpec()` — critically damped |
| Container | `containerSpec()` / `motionScheme.*SpatialSpec()` |
| Effects / desktop hover | `effectsSpec()` / `motionScheme.*EffectsSpec()` / `fastEffectsSpec()` |
| Gesture | `scrubSpec()` while dragging; release via `Animatable.animateTo(initialVelocity = …)` / `animateDecay` |
| Ambient loop | `driftSpec()` (linear 60 s; pauses off-screen and when `animationsEnabled()` is false) |
| First-open cascade | `StaggeredEntrance` (180 ms, 40 ms steps, cap 120 ms, `play = false` after first open) |

- Springs from `MaterialTheme.motionScheme`; `tween` only for the last three rows.
- Animate scale/translation/rotation/alpha in `Modifier.graphicsLayer { }` and read state inside the lambda.
- Reduced motion: gate loops and wavy indicators with `animationsEnabled()` (`LocalReduceMotion` + system animator scale).
- **Never** put `animateContentSize` on an elevated `Card`/`Surface` (F-006) — put it on the content inside. Use `AnimatedVisibility` / `AnimatedContent` with exits that only fade.
- Selection pop: `1.25f` on `Spring.StiffnessMedium`, settle on `DampingRatioMediumBouncy` + `StiffnessLow`; press `~0.96f`.

## 5. Container Transform & Back Parity

1. `SharedTransitionLayout { NavDisplay(..., sharedTransitionScope = this) }`; entries read `LocalNavAnimatedContentScope.current`. Card and screen `Scaffold` share one key, `sharedBounds` outermost.
2. `resizeMode = scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` (`RemeasureToBounds` reflows text mid-flight).
3. Bounds on `screenTransformSpec()` (critically damped, ~450 ms); back ~260 ms.
4. Keep the list behind with `hold(D)`: `fadeIn(tween(D), initialAlpha = 0.99f) togetherWith fadeOut(tween(80, delayMillis = D - 80))` — never `EnterTransition.None togetherWith fadeOut(targetAlpha = 1f)`. `fullScreen` containers add `.clip(shape).background(backdrop)`; non-shared chrome fades out in `70–80 ms` ([nav3-predictive-back.md §4c](../cmp-best-practices/references/nav3-predictive-back.md)).
5. Pass summary data in the route so the destination renders on frame 1.
6. Overlay clip corners card radius → `0.dp`; `enter = fadeIn(defaultEffectsSpec)`, `exit = fadeOut(fastEffectsSpec)`; pure fade when reduced motion.
7. Fly key pieces (`item-<id>-score`) with `sharedElement` on `scaleToBounds(ContentScale.Fit, Alignment.Center)`, one twin per side.
8. **Back parity (Android 16+):** `NavDisplay` treats any `InProgress` event (including hardware/3-button `EDGE_NONE`) as a seekable gesture (Nav3 `<= 1.2.x`: `SeekableTransitionState.seekTo` + `snapTo`), skipping shared transforms and cutting exits to `0 ms`. Hoist one `backEventState`, bind `NavigationBackHandler` to it, and **always pass that same state** to `NavDisplay`; use one transform for `popTransitionSpec` and `predictivePopTransitionSpec`; never suppress `sharedBounds` during back. Full diagnosis: [nav3-predictive-back.md](../cmp-best-practices/references/nav3-predictive-back.md).
9. **Nav3 `1.3.0-alpha05+` / Compose Animation `1.14+`:** back runs through `DeferredAnimatedContent`, and the default `FollowContainer` freezes full-screen `sharedBounds` until release. Pass `config = SharedContentConfig(SharedTransitionScope.DeferredTransitionBehavior.SeekToTarget)` to `rememberSharedContentState(...)` (§4b of the same reference).

## 6. Splash Screen

Use the official `androidx.core:core-splashscreen` API (`installSplashScreen()` before `super.onCreate`, `Theme.SplashScreen` parent, `windowSplashScreenAnimatedIcon` = an `AnimatedVectorDrawable` of the single-hue app mark, `windowSplashScreenBackground` = the light/dark canvas, `postSplashScreenTheme` = app theme). Keep it on screen with `setKeepOnScreenCondition { state == null }` only until first data, and hand off with a short exit (`setOnExitAnimationListener`) — never a custom splash `Activity`.

### Animated SplashScreen AVD

- `androidx.core:core-splashscreen:1.2.0`; call `installSplashScreen()` **before** `super.onCreate()`.
- Inline the start-state `<vector>` inside `<aapt:attr name="android:drawable">` of the `<animated-vector>`, drawn at frame 0 (`trimPathEnd="0"` on strokes, `scaleX/scaleY="0"` on groups). A finished-state vector flashes as a static icon first, then snaps back when `startOffset` begins.
- Canvas `288dp`, circular mask `192dp`: keep the overshoot peak `< 96dp` radius or the bounce clips.
- `postSplashScreenTheme` points to a DayNight app theme, never a light-only theme placed in `values-night/`.
- Define `Theme.App.Starting` in `values/` (plus `values-v31/` if needed), never in `values-night/`: `night` outranks `v31` in resource qualifier order, so a night copy silently drops the v31 attributes.
- Handoff timing: `SplashScreenViewProvider.iconAnimationStartMillis` is wall-clock. Compute the remaining time as `start + duration - System.currentTimeMillis()`, never with `SystemClock.uptimeMillis()`.

## 7. Device Motion Check

Record on a test device/emulator (release builds only for jank, F-009):

```bash
adb -s <serial> shell screenrecord --time-limit 6 --size 720x1560 /sdcard/rec.mp4 &   # then tap
adb -s <serial> pull /sdcard/rec.mp4 tmp/rec.mp4
ffmpeg -i tmp/rec.mp4 -vf "crop=iw:ih-120:0:120,select='gt(scene,0.004)',showinfo" -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'
ffmpeg -y -ss <t-0.1> -i tmp/rec.mp4 -t 1.06 -vf "fps=30,scale=180:-1,tile=8x4" tmp/sheet.png
```

For predictive back, record a slow edge swipe and tile it into a contact sheet ([android-visual-qa §3](../android-visual-qa/SKILL.md)) and confirm the in-app back arrow, 3-button Back, and edge swipe all show the same reversed container transform. Then run the global skill's critique checklist (Dark, Light, `font_scale = 1.5`, Expanded `>= 840.dp`) on Compose screenshot tests (`compose-screenshot-test`).

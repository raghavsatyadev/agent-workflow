---
name: material3-expressive-android
description: "Compose/CMP Material 3 Expressive: MaterialExpressiveTheme, MaterialKolor, Google Sans Flex, AppMotion, shared transforms, splash. Use with material3-expressive for Compose UI."
---

# Material 3 Expressive — Android & Compose Multiplatform

Pair with global `material3-expressive` (M3E shape/motion/components) and `ui-design-taste` (brief, OKLCH, type axes, layout, critique): they say *what*, this says *which Compose API* plus Android pitfalls. Snippets and API tables: [references/compose-implementation.md](references/compose-implementation.md). Splash: [references/splash-avd.md](references/splash-avd.md).

Shared helpers (`AppMotion`, `animationsEnabled()`, `StaggeredEntrance`, `DriftingShape`, `sharedContainer`, `liquidRipple`, `ThemeReveal`, `ExpressiveThemeToggleButton`, `ExpressiveThemeSwitchRow`, `CelebrationOverlay`, `withContrastFloor`, `flexFontFamily`): consume from [AppKit](https://github.com/raghavsatyadev/AppKit) (`com.github.raghavsatyadev.AppKit:<module>`) instead of copying per app. App tokens: `.agents/rules/project.md`.

## 1. Theme (`commonMain`)
- `AppTheme` (`.../support/theme/Theme.kt`) wraps `MaterialExpressiveTheme(colorScheme, typography, shapes, motionScheme = MotionScheme.expressive())` with `@file:OptIn(ExperimentalMaterial3ExpressiveApi::class)`; platform source sets only supply dynamic colour / system bars.
- MaterialKolor (`PaletteStyle.Expressive`, `ColorSpec.SpecVersion.SPEC_2025`) via `rememberDynamicMaterialThemeState` / `DynamicMaterialExpressiveTheme`, then the 4 overrides:
  1. `backgroundLight`/`surfaceLight` -> warm alabaster `OKLCH L 0.975..0.988, C <= 0.016`.
  2. `surfaceContainerLowestDark = #000000` only when `isAmoled`; dark containers `L 0.10 -> 0.25` in seed hue.
  3. Explicit `secondary` + `tertiary` seeds.
  4. No default AI cyan/teal seeds.
- Semantic families in typed `ExtendedColors` (`LocalExtendedColors`); screens read `MaterialTheme.colorScheme` + `ExtendedColors` only, never `Color(0x…)`. Harmonise error/success/warning toward the seed (MaterialKolor or HCT blend).

## 2. Typography
- Use `AppKit` `:theme-ui` (`flexFontFamily` / `expressiveTypography`, which ships `gflex_variable.ttf` once in shared compose resources — never duplicate the 4 MB TTF per repo, never `FontFamily.Default`, static `Montserrat`/`Poppins`). `FontVariation.Settings(weight, width, opticalSizing, grade, Setting("ROND", …))`, never `scaleX`.
- Dark: `FontVariation.grade(if (isDark) -25 else 0)` on body/label. `TextStyle(fontFeatureSettings = "tnum")` on `display*`, `headline*`, `titleLarge`, `labelLarge` + `MonoNumerals` (`Google Sans Code` / `Geist Mono`).

## 3. Shapes, Components & Layout Traps
- Cards `shapes.large` (`24.dp`), sheets/hero `28–32.dp`, pills `shapes.small`. `ButtonDefaults.shapes()` press morph; `ButtonGroupDefaults.connectedLeadingButtonShapes()` / `connectedTrailingButtonShapes()`.
- Identity `(MaterialShapes.*, ContainerTone)`; `Morph(a, b)` **cached once** in `remember`, drawn via `toPath()` / `RoundedPolygon`. `SegmentedItemShape` (`24.dp`/`4.dp`/`2.dp`) instead of `HorizontalDivider`.
- `LinearWavyProgressIndicator(amplitude = { 1f })` (flat `StrokeCap.Round` only with animations off); `LoadingIndicator` / `ContainedLoadingIndicator` after `~400 ms`.
- `SmallExtendedFloatingActionButton` on lists; Medium/Large for single-job screens. Submit: full-width `ButtonDefaults.MediumContainerHeight`; `isError` + `supportingText`; destructive `AlertDialog` with `colorScheme.error`. `Icons.Rounded.*` selected / `Icons.Outlined.*` unselected. `HapticFeedbackType`: `SegmentTick`, `Reject`, `GestureThresholdActivate`/`GestureEnd`, `Confirm`.
- Adaptive: `currentWindowAdaptiveInfo().windowSizeClass`; `>= 840.dp` -> `ListDetailPaneScaffold`/`SupportingPaneScaffold`, `NavigationRail`/`WideNavigationRail` (`<= 7`), rows `widthIn(max = 680.dp)`.
- **Floating tab bar:** bottom padding = `padding.calculateBottomPadding() + tabInset`, never `maxOf(...)` (system inset swallows the tab inset; docks slide under the bar).
- **Press springs:** read `rememberPressScale(...).value` only inside `graphicsLayer { scaleX = s; scaleY = s }`, never `Modifier.scale(value)` (recomposes every frame).
- **Segmented targets:** each segment `>= 48dp`, flush `Arrangement.spacedBy(0.dp)`; negative spacing clips TalkBack bounds below `48dp`.

## 4. Motion (`AppMotion`)
| Role | Compose spec |
| --- | --- |
| Data | `dataSpec()` / `tapDataSpec()`, critically damped |
| Container | `containerSpec()` / `motionScheme.*SpatialSpec()` |
| Effects / hover | `effectsSpec()` / `motionScheme.*EffectsSpec()` / `fastEffectsSpec()` |
| Gesture | `scrubSpec()` while dragging; release `Animatable.animateTo(initialVelocity = …)` / `animateDecay` |
| Ambient | `driftSpec()` linear 60 s, paused off-screen and when `animationsEnabled()` is false |
| Cascade | `StaggeredEntrance` (180 ms, 40 ms steps, cap 120 ms, `play = false` after first open) |

- Springs from `MaterialTheme.motionScheme`; `tween` only for the last three rows. Transforms in `Modifier.graphicsLayer { }`, state read inside the lambda.
- `animationsEnabled()` = `LocalReduceMotion` + system animator scale; gates loops and wavy indicators.
- **F-006:** never `animateContentSize` on an elevated `Card`/`Surface`; put it on inner content. `AnimatedVisibility`/`AnimatedContent` exits only fade.
- Selection pop `1.25f` on `Spring.StiffnessMedium`, settle `DampingRatioMediumBouncy` + `StiffnessLow`; press `~0.96f`.

## 5. Container Transform & Back Parity
`SharedTransitionLayout` provides `LocalSharedTransitionScope` around `NavHost(navController, startDestination)` (pure Google `androidx.navigation:navigation-compose:2.10.2` on Android; `expect/actual` host in multi-target CMP apps keeping `org.jetbrains.androidx.navigation:navigation-compose:2.10.0` strictly in non-Android source sets). Each `composable<Route>` wraps content in `ProvideNavVisibility(this)` (`LocalNavAnimatedVisibilityScope` from `AppKit:ui-nav` `0.2.49+`); `Modifier.sharedContainer` places `sharedBounds` outermost with plain `rememberSharedContentState(key)` and `scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)`; full recipe in [compose-implementation.md §5](references/compose-implementation.md). Back parity checklist:
- `NavHost`'s built-in `SeekableTransitionState` + `NavHostEventHandler` scrubs `sharedBounds`, `transition.animateDp` corners, and `animateEnterExit` chrome 1:1 with finger drag and automatically enables native OS back-to-home at root (`currentBackStack.size == 1`).
- Identical fixed-duration tween specs for `popEnterTransition`/`popExitTransition` and `predictivePopEnterTransition`/`predictivePopExitTransition` (never `spring()`); never suppress `sharedBounds` on back.
- Container routes use `popEnterTransition = { EnterTransition.None }` + `popExitTransition = { fadeOut(tween(80, delayMillis = D - 80)) }` (true `alpha = 1.0f` background list with zero `initialAlpha = 0.99f` offscreen layer and zero `SeekToTarget` workarounds).
- Compose intra-screen `NavigationBackHandler` overlays in bottom-to-top z-order with strict `isBackEnabled = open && !closing`.
Full specification & classpath audit: [predictive-back-navigation.md](../cmp-best-practices/references/predictive-back-navigation.md).

## 6. Splash & motion verification
- Splash (`core-splashscreen:1.2.0`, AVD frame 0, never `Theme.App.Starting` in `values-night/`, wall-clock handoff): [references/splash-avd.md](references/splash-avd.md).
- Record and contact-sheet motion (release builds only, F-009) with [android-visual-qa](../android-visual-qa/SKILL.md); confirm back arrow, 3-button Back and edge swipe show the same reversed transform; then the critique checklist on `compose-screenshot-test` renders.

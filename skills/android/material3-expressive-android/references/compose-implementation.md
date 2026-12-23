> Read when: writing `AppTheme`/`Type.kt`, mapping M3E spatial rules to Compose APIs, building Compose Desktop chrome, or wiring a container transform.

# Compose Implementation Reference (M3E)

## 1. MaterialKolor overrides (`Theme.kt` / `BrandColorScheme.kt`)
| Pitfall | Compose fix |
| --- | --- |
| Over-tinted light bg (`#E8FFF0`, `#E2FFFF`) | `.copy(background = …, surface = …)` warm alabaster `OKLCH L 0.975..0.988, C 0.006..0.016`; `surfaceContainerLow..High` `L 0.95 -> 0.91` |
| `surfaceContainerLowestDark = #000000` | only with `isAmoled = true`; dark `surface`/`background` `L 0.13..0.16, C 0.015..0.035`, `Lowest` `L ~0.10`, `Low..Highest` `0.15 -> 0.18 -> 0.21 -> 0.25` |
| Muddy auto-rotated `secondaryContainer` | explicit `secondary = …, tertiary = …` |
| Default AI teal / neon purple | domain seeds (global seed matrix), vivid on 5–10% of pixels |

```kotlin
@file:OptIn(ExperimentalMaterial3ExpressiveApi::class)

@Composable
fun AppTheme(isDark: Boolean = isSystemInDarkTheme(), isAmoled: Boolean = false, content: @Composable () -> Unit) {
    val state = rememberDynamicMaterialThemeState(
        seedColor = BrandSeed, secondary = BrandSecondary, tertiary = BrandTertiary,
        isDark = isDark, isAmoled = isAmoled,
        style = PaletteStyle.Expressive, specVersion = ColorSpec.SpecVersion.SPEC_2025,
    )
    val scheme = state.colorScheme.tamed(isDark, isAmoled)   // clamp light bg, dusk dark steps
    CompositionLocalProvider(LocalExtendedColors provides extendedColors(isDark)) {
        MaterialExpressiveTheme(colorScheme = scheme, typography = appTypography(isDark),
            shapes = AppShapes, motionScheme = MotionScheme.expressive(), content = content)
    }
}
```

`ExtendedColors`: 3–4 `{container, onContainer, accent}` triples (`L ~0.24` dark / `~0.92` light) via `staticCompositionLocalOf { … }`, read as `LocalExtendedColors.current.solar.container`. Secondary ink: `lerp(onContainer, container, 0.18f)` or `onContainer.copy(alpha = 0.78f)`. Dark: seed-tinted surfaces, elevation by `surfaceContainer*` tones, `Color.Black` only via `isAmoled`, no pure `Color.White` small text (use `onSurface`).

## 2. `Google Sans Flex` (CMP)
Bundle `gflex_variable.ttf` (+ `gsans_code.ttf`) in `commonMain/composeResources/font/`.
```kotlin
@OptIn(ExperimentalTextApi::class)
@Composable
fun flexFamily(opsz: Float, wght: Int, wdth: Float, rond: Float, grade: Int) = FontFamily(
    Font(Res.font.gflex_variable, weight = FontWeight(wght),
        variationSettings = FontVariation.Settings(
            FontVariation.weight(wght), FontVariation.width(wdth),
            FontVariation.opticalSizing(opsz.sp),
            FontVariation.grade(grade),              // -25 on body/label in dark mode
            FontVariation.Setting("ROND", rond),
        )),
)
val TabularDisplay = TextStyle(fontFamily = DisplayFontFamily, fontWeight = FontWeight.SemiBold,
    fontSize = 44.sp, lineHeight = 48.sp, letterSpacing = (-0.9).sp, fontFeatureSettings = "tnum")
```
`fontFeatureSettings = "tnum"` in `Type.kt` on `displayLarge..Small`, `headlineLarge..Small`, `titleLarge`, `labelLarge`, `MonoNumerals`. Never `Modifier.graphicsLayer(scaleX = …)` for width.

## 3. Spatial rules -> APIs
- Bento: `Row(horizontalArrangement = Arrangement.spacedBy(12.dp))` + `Modifier.weight(1f)` tiles on `ExtendedColors`.
- Peek carousel: `HorizontalMultiBrowseCarousel` or `LazyRow` `contentPadding` showing 15–25%.
- Grouped list: `SegmentedItemShape` (or `RoundedCornerShape(top = 24.dp, bottom = 4.dp)` first / `4.dp` middle / inverse last), `2.dp` gaps.
- Tonal pill in a card: `Surface(color = surfaceContainerHigh, tonalElevation = 0.dp, shadowElevation = 0.dp)`; never `shadowElevation > 0.dp` with `border = BorderStroke(...)`.
- Lottie frame 0: verify `progress = 0f`; rest at `0.35f..0.5f` when `animationsEnabled()` is false.
- Sparkline: `Brush.verticalGradient(listOf(accent.copy(alpha = 0.28f), Color.Transparent))`.
- Pinned busy controls: `BoxWithConstraints(Modifier.weight(1f))` + `verticalScroll` + `heightIn(min = maxHeight)` for the secondary area.
- No empty flash: collect initial `StateFlow` as `null`; empty state only for a non-null empty list.

## 4. Adaptive & Compose Desktop (`jvmMain`)
- Compact `NavigationBar`/`HorizontalFloatingToolbar`; medium collapsed `NavigationRail`; expanded `NavigationRail`/`WideNavigationRail` (`<= 7`) + `ListDetailPaneScaffold` (`38–42%`/`58–62%`) or `SupportingPaneScaffold`; `Modifier.widthIn(max = 680.dp)`; empty detail = `MaterialShapes` illustration + title + hint.
- `Window(state = rememberWindowState(size = DpSize(1280.dp, 840.dp)))`, `window.minimumSize = Dimension(900, 620)`, borderless `AppWindowFrame` (`WindowDraggableArea`, `#C42B1C` close hover).
- `hoverable` + `collectIsHoveredAsState()` on `fastEffectsSpec()` (`onSurface.copy(alpha = 0.06f)`); `SelectionContainer`/`ContextMenuArea`; `onPreviewKeyEvent`; `2.dp` `colorScheme.primary` ring via `onFocusChanged` + `border`.
- Tray: never `androidx.compose.ui.window.Tray(menu = { … })` (AWT `PopupMenu`). On right-click (`MouseAdapter`/`WM_CONTEXTMENU`) open an undecorated transparent `alwaysOnTop` `TrayFlyoutWindow` clamped to `GraphicsEnvironment.maximumWindowBounds`, dismissed on `windowLostFocus`/`Esc`, styled per `material3-expressive/references/spatial-and-desktop.md` §4; call `uxtheme.dll` ordinal 135 `SetPreferredAppMode(1)` + `FlushMenuThemes()` via JNA at startup.

## 5. Container transform recipe
1. Card and screen `Scaffold` share one key; `sharedBounds` outermost, `resizeMode = scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` (`RemeasureToBounds` reflows text).
2. Bounds on `screenTransformSpec()` (critically damped ~450 ms); back ~260 ms.
3. `hold(D)`: `fadeIn(tween(D), initialAlpha = 0.99f) togetherWith fadeOut(tween(80, delayMillis = D - 80))`, never `EnterTransition.None togetherWith fadeOut(targetAlpha = 1f)`. `fullScreen` containers add `.clip(shape).background(backdrop)`; non-shared chrome fades in `70–80 ms` (nav3 reference §4c).
4. Summary data in the route (frame-1 render). Overlay corners card radius -> `0.dp`; `enter = fadeIn(defaultEffectsSpec)`, `exit = fadeOut(fastEffectsSpec)`; pure fade under reduced motion.
5. Key pieces (`item-<id>-score`) via `sharedElement` + `scaleToBounds(ContentScale.Fit, Alignment.Center)`, one twin per side.
6. Android 16+: `NavDisplay` treats any `InProgress` event (incl. 3-button `EDGE_NONE`) as a seekable gesture (Nav3 `<= 1.2.x`: `SeekableTransitionState.seekTo` + `snapTo`), skipping shared transforms and cutting exits to `0 ms` unless the hoisted `backEventState` is passed (see `SKILL.md` §5).
7. Nav3 `1.3.0-alpha05+` / Compose Animation `1.14+`: back runs through `DeferredAnimatedContent`; default `FollowContainer` freezes full-screen `sharedBounds` until release, so use AppKit `>= 0.2.20` (`rememberSeekableSharedContentState` / `Modifier.sharedContainer`) or `SeekToTarget` in `androidMain` (nav3 reference §4b). Reference: [nav3-predictive-back.md](../../cmp-best-practices/references/nav3-predictive-back.md).

## 6. Quick motion capture
```bash
adb -s <serial> shell screenrecord --time-limit 6 --size 720x1560 /sdcard/rec.mp4 &   # then tap
adb -s <serial> pull /sdcard/rec.mp4 tmp/rec.mp4
ffmpeg -i tmp/rec.mp4 -vf "crop=iw:ih-120:0:120,select='gt(scene,0.004)',showinfo" -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'
ffmpeg -y -ss <t-0.1> -i tmp/rec.mp4 -t 1.06 -vf "fps=30,scale=180:-1,tile=8x4" tmp/sheet.png
```

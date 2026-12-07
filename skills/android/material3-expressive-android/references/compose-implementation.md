# Compose Implementation Reference (M3E)

Compose / CMP code for the rules in the global `material3-expressive` skill (`references/color-and-typography.md`, `references/spatial-and-desktop.md`).

---

## 1. MaterialKolor & `PaletteStyle.Expressive` Overrides

`MaterialKolor` (`PaletteStyle.Expressive`, `ColorSpec.SpecVersion.SPEC_2025`) generates energetic primaries; override its raw output in `Theme.kt` / `BrandColorScheme.kt`:

| Generator pitfall | Compose fix |
| --- | --- |
| Over-tinted light `background`/`surface` (`#E8FFF0`, `#E2FFFF`) | After `rememberDynamicMaterialThemeState(...)`, `.copy(background = …, surface = …)` with warm alabaster (`OKLCH L 0.975..0.988, C 0.006..0.016`) and `surfaceContainerLow..High` stepping `L 0.95 -> 0.91`. |
| `surfaceContainerLowestDark = #000000` | Only when the user's AMOLED toggle is on (`isAmoled = true` on the state). Default dark `surface`/`background` `L 0.13..0.16, C 0.015..0.035`, `surfaceContainerLowest` `L ~0.10`, `Low..Highest` `0.15 -> 0.18 -> 0.21 -> 0.25`. |
| Muddy auto-rotated `secondaryContainer` (indigo seed → swamp olive) | Pass explicit `secondary = …, tertiary = …` to `rememberDynamicMaterialThemeState` / `DynamicMaterialExpressiveTheme`. |
| Default AI teal / neon purple | Domain-grounded seeds from the global seed matrix; vivid chroma on 5–10% of pixels. |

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
        MaterialExpressiveTheme(
            colorScheme = scheme,
            typography = appTypography(isDark),
            shapes = AppShapes,
            motionScheme = MotionScheme.expressive(),
            content = content,
        )
    }
}
```

`ExtendedColors` holds 3–4 `{container, onContainer, accent}` triples at equal perceived lightness (`L ~0.24` dark / `~0.92` light), exposed via `staticCompositionLocalOf { … }` and read as `LocalExtendedColors.current.solar.container`. Hue-tinted secondary ink: `lerp(onContainer, container, 0.18f)` or `onContainer.copy(alpha = 0.78f)`.

---

## 2. `Google Sans Flex` in Compose Multiplatform

Bundle `gflex_variable.ttf` (and `gsans_code.ttf` if needed) in `commonMain/composeResources/font/` so Android, iOS, and Desktop render identically.

```kotlin
@OptIn(ExperimentalTextApi::class)
@Composable
fun flexFamily(opsz: Float, wght: Int, wdth: Float, rond: Float, grade: Int) = FontFamily(
    Font(
        Res.font.gflex_variable,
        weight = FontWeight(wght),
        variationSettings = FontVariation.Settings(
            FontVariation.weight(wght),
            FontVariation.width(wdth),
            FontVariation.opticalSizing(opsz.sp),
            FontVariation.grade(grade),              // -25 on body/label in dark mode
            FontVariation.Setting("ROND", rond),
        ),
    ),
)

val TabularDisplay = TextStyle(
    fontFamily = DisplayFontFamily,
    fontWeight = FontWeight.SemiBold,
    fontSize = 44.sp,
    lineHeight = 48.sp,
    letterSpacing = (-0.9).sp,
    fontFeatureSettings = "tnum",
)
```

Apply `fontFeatureSettings = "tnum"` in `Type.kt` across `displayLarge..Small`, `headlineLarge..Small`, `titleLarge`, `labelLarge`, plus a `MonoNumerals` style. Never `Modifier.graphicsLayer(scaleX = …)` to fake width.

---

## 3. Spatial Primitives → Compose APIs

| Global rule | Compose API |
| --- | --- |
| Bento tiles | `Row(horizontalArrangement = Arrangement.spacedBy(12.dp))` + `Modifier.weight(1f)` tiles with `ExtendedColors` containers |
| Peek carousel | `HorizontalMultiBrowseCarousel` or `LazyRow` with `contentPadding` showing 15–25% of the next item |
| Grouped list | `SegmentedItemShape` (or `RoundedCornerShape(top = 24.dp, bottom = 4.dp)` first / `4.dp` middle / inverse last) with `2.dp` gaps |
| Flat tonal pill inside a card | `Surface(color = surfaceContainerHigh, tonalElevation = 0.dp, shadowElevation = 0.dp)` |
| No muddy shadows | Never `shadowElevation > 0.dp` together with `border = BorderStroke(...)` |
| Blank frame-0 Lottie | Verify `progress = 0f`; rest at `0.35f..0.5f` when `animationsEnabled()` is false |
| Sparkline area fill | `Brush.verticalGradient(listOf(accent.copy(alpha = 0.28f), Color.Transparent))` |
| Busy controls pinned | `BoxWithConstraints(Modifier.weight(1f))` + `verticalScroll` + `heightIn(min = maxHeight)` for the secondary area |
| Initial empty-state flash | Collect initial `StateFlow` as `null`; render empty state only for a non-null empty list |

## 4. Adaptive, Unfolded & Compose Desktop (`jvmMain`)

- `currentWindowAdaptiveInfo().windowSizeClass`: compact → `NavigationBar` / `HorizontalFloatingToolbar`; medium → collapsed `NavigationRail`; expanded → `NavigationRail` / `WideNavigationRail` (`<= 7` items) + `ListDetailPaneScaffold` (`38–42%` / `58–62%`) or `SupportingPaneScaffold`. Single columns: `Modifier.widthIn(max = 680.dp)`.
- Empty detail pane: centred `MaterialShapes` illustration + display title + 1-line hint.
- Window: `Window(state = rememberWindowState(size = DpSize(1280.dp, 840.dp)))`, `window.minimumSize = Dimension(900, 620)`, borderless `AppWindowFrame` caption (drag region via `WindowDraggableArea`, `#C42B1C` close hover on Windows).
- Pointer/keyboard: `hoverable` + `collectIsHoveredAsState()` animated on `fastEffectsSpec()` (`onSurface.copy(alpha = 0.06f)`); `SelectionContainer` / `ContextMenuArea`; `onPreviewKeyEvent` shortcuts; `2.dp` `colorScheme.primary` focus ring via `onFocusChanged` + `border`.
- Tray: never `androidx.compose.ui.window.Tray(menu = { … })` (AWT `PopupMenu`). Handle right-click (`MouseAdapter` / `WM_CONTEXTMENU`) and open an undecorated, transparent, `alwaysOnTop` Compose `TrayFlyoutWindow` clamped to `GraphicsEnvironment.maximumWindowBounds`, dismissed on `windowLostFocus` / `Esc`, styled per the Windows 11 `MenuFlyout` spec in the global reference. Call `uxtheme.dll` ordinal 135 `SetPreferredAppMode(1)` + `FlushMenuThemes()` via JNA at startup.

## 5. Dark Theme in Compose

- Base dark on seed-tinted `surface` tones (not `Color.Black`); elevation through `surfaceContainer*` tones, not shadows.
- True black (`surface = Color.Black`) only via the AMOLED setting (`isAmoled`).
- Avoid pure `Color.White` small text; use `onSurface` from the tamed scheme.

---
name: ai-era-energy
description: "Google AI-era 'energising gradient' UI for Compose Multiplatform: pure black/white pages, quiet glass, hue-shifting fills, aurora light, four-colour filament. Use when asked for this look or a style like Borealis Lab or CashbackPicker."
---

# AI-Era Energy UI

Based on a frame-by-frame study of `design.google/library/google-ai-era-visual-identity`. Ready Kotlin and AGSL/SkSL are in `assets/cmp/`: copy the files, don't rewrite the shaders.

When a project uses this look, it overrides `ui-design-taste` on three points: pure `#000000`/`#FFFFFF` pages, one four-colour element per app, and colour per kind of thing. Everything else there (contrast, type, layout, critique) still applies.

## The idea
**Quiet glass, and energy only on what acts, pays or is alive.** Most of the screen is black or white with nearly colourless panels. Colour arrives as light: it has a source, it shifts hue as it brightens, and it moves only when something happens.

**Not this:** the "shared light" look, where every panel is lit by lamps and neighbours catch the glow, with thin numerals and dim green boards. The user tried it and turned it down on 2026-12-31.

## Rules
1. **Page:** pure black at night, pure white by day. Panels one small step off it with a 1dp hairline. No shadows, no tinted page.
2. **Hue shift, never a tint:** each hue is `core -> mid -> high`, turning into its neighbour as it brightens (emerald -> glacier cyan, gold -> blossom pink, coral -> rose, cobalt -> periwinkle).
3. **One app hue** for actions, selection and navigation. **One hue per meaning** besides that (money, limit reached, each category), and the same hue for the same thing on every screen: key, icon, chart bar, list row, hero light.
4. **One filled thing per group.** The main action has the energy fill; its neighbours are glass.
5. **One aurora per screen**, behind the thing the screen is about, in that thing's hue. If the thing changes, the light glides to the new hue.
6. **Four colours together once per app:** the "ask anything" or search pill.
7. **Ink:** near-black `#07130D` (`--on-energy`) on bright `--energy-*` gradient/accent fills in both themes (white fails on emerald, cyan and gold; ensure `--energy-grad` stop 0 has relative luminance `>= 0.20`, e.g. `#4b8bff` at `5.81:1`, never dark `#2b6bff` at `4.02:1`). On the Web/CSS side, when Light-mode `--primary` is dark link ink (`#1746b3` / `#2563eb`), **keep `--on-primary: #ffffff`** (`>= 5.1:1`) — never set Light `--on-primary: #07130d`. Body text over aurora stays white or ink and the aurora is held back (58 % at night, 42 % by day).
8. **Figures:** one big number per screen, SemiBold with `tnum`. Earned or achieved values may carry a gradient; everything else is plain ink.
9. **Still by default:** time runs about 2 s after a change, eases to a stop, then 0 frames. Only real work (loading, listening) loops, and its loop closes.
10. **Less motion:** no clock, no springs, same picture.

## Pieces (`AppKit` `0.2.38+`: `appkit.bundles.appkit.energy` — `:energy-core` + `:energy-widgets`, or standalone `assets/cmp/`)
Prefer `implementation(appkit.bundles.appkit.energy)` in `AppKit`-backed CMP apps (Android AGSL + API <33 fallback, unified `skikoMain` for Desktop & iOS, branchless per-mode shaders, dp units, 0 idle frames). Set `LocalAppEnergyHue provides <AppHue>` once in the root theme (plus `energyDarkColorScheme` / `energyLightColorScheme`) so every Energy widget AND shared AppKit module (`RelatedAppsSection`, `diagnostics-ui`, `updater-ui`, `onboarding`) inherits the app's signature hue automatically. Never mix stock Material 3 controls (`Surface`, `Card`, `Switch`, `Checkbox`, `RadioButton`, `FilterChip`, `AssistChip`, `OutlinedTextField`, `FilledTonalButton`, `OutlinedButton`, `HorizontalFloatingToolbar`, `LinearProgressIndicator`, `LinearWavyProgressIndicator`, `CircularProgressIndicator`, `AlertDialog`, `ModalBottomSheet`, `SnackbarHost`, `HorizontalDivider`) on AI-era screens — replace every control with its Energy counterpart:

| Piece | Use |
| --- | --- |
| `LocalAppEnergyHue`, `energyDarkColorScheme`, `energyLightColorScheme` | Root app signature hue + pure `#000000`/`#FFFFFF` hue-tinted smoked/frost glass color schemes |
| `EnergyScaffold`, `StageLight`, `EnergySnackbarHost` | Page with content below a clear top bar, one stage light behind the screen, smoked-glass snackbars |
| `EnergyFloatingDock`, `EnergyNavRail` | Smoked-glass floating dock with stretch-and-settle energy pill (replaces `NavigationBar`/`HorizontalFloatingToolbar`) and desktop/tablet rail |
| `GlassPanel(hue, glow)`, `EnergyRow`, `EnergyDivider`, `EnergySectionHeader`, `EnergyBadge` | Quiet smoked/frost glass surface with specular top/bottom rim, clean rows (`ListItem`), hairlines, luminous section headers, hue-tinted tags |
| `Modifier.aurora(hue, HORIZON / ARC / HALO, time)` | Branchless per-mode aurora light behind content |
| `EnergyKey`, `EnergyButton`, `EnergySecondaryButton`, `EnergyGhostButton`, `EnergyIconButton`, `EnergyVolumetricOrb` | Primary energy fill, quiet smoked glass / ghost controls, and living volumetric orb FAB/mode toggle (`EnergyVolumetricOrb(onClick = null)` for decorative status/empty-state emblems — omits `Role.Button` & click semantics; pass `enabled` + `contentDescription` when interactive) |
| `EnergySwitch`, `EnergyCheckbox`, `EnergyTriStateCheckbox`, `EnergyRadio`, `EnergySlider` | Luminous toggles, selectors, and volumetric 44–48dp split-track slider |
| `EnergyChip`, `EnergySegmentedRow`, `EnergyTextField` | Glass pills, sliding segmented capsule, focus-glowing glass input |
| `EnergyIcon`, `EnergyBar`, `EnergyRingProgress`, `EnergyOpenRing`, `EnergyBlob`, `FourPointSparkIcon` | Glowing icon, split meter, ring gauge, rotating open-arc ring, morphing loader, 4-point spark |
| `EnergyCometPill`, `EnergyTaskBanner`, `EnergyVoiceEqualizer`, `EnergyLoadingContainer` | Orbiting laser-comet status pill, bioluminescent task banner, live audio/voice waveform, luminous skeleton container |
| `GradientWaveText`, `OpticalFocusReveal` | Live horizontal hue-shifting shimmer text (zero text recomp) & optical blur-to-sharp entrance |
| `EnergySheet`, `EnergyDialog`, `EnergyThemeToggleButton`, `EnergyThemeSwitchRow` | Glass bottom sheet, glass dialog, dark/light orb toggle & switch row with ThemeReveal |
| `Modifier.filamentPill(continuous)` | Four-colour search pill (set `continuous = true` for steady slow drift, `false` to settle idle) |
| `HalftoneSparkleSurface`, `PrismHaloPanel` | Interactive halftone star matrix and chromatic prism halo container from Borealis Lab |
| `EnergyHue.from(color)`, `rememberEnergyTime`, `rememberContinuousEnergyTime`, `rememberGlidingHue` | Adaptive hue, idle-stopping clock, 60 fps capped continuous clock, smooth hue glide |

## Steps
1. Load `ui-design-taste`; in Android/CMP repos read [references/apply-to-app.md](references/apply-to-app.md) before touching code.
2. Write down the app hue, what each other hue means, what gets the aurora on each screen, and where the filament goes.
3. Copy the kit, set the colour scheme, then swap components screen by screen.
4. Animations or a new widget: [references/motion.md](references/motion.md).
5. Check dark, light, 150 % text, Android 12 fallback, reduced motion and the idle frame count.

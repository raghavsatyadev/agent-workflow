---
name: ai-era-energy
description: "Google AI-era 'energising gradient' UI for Compose Multiplatform: pure black/white pages, quiet glass, hue-shifting fills, aurora light, four-colour filament. Use when asked for this look, or an app styled like Borealis Lab or CashbackPicker."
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
7. **Ink:** near-black `#07130D` on every energy fill, both themes; white fails on emerald, cyan and gold. Body text over aurora stays white or ink and the aurora is held back (58 % at night, 42 % by day).
8. **Figures:** one big number per screen, SemiBold with `tnum`. Earned or achieved values may carry a gradient; everything else is plain ink.
9. **Still by default:** time runs about 2 s after a change, eases to a stop, then 0 frames. Only real work (loading, listening) loops, and its loop closes.
10. **Less motion:** no clock, no springs, same picture.

## Pieces (`assets/cmp/commonMain`)
| Piece | Use |
| --- | --- |
| `EnergyScaffold`, `StageLight` | Page with content below a clear top bar, and one light behind the whole screen |
| `GlassPanel(hue, glow)` | Material `Surface` look-alike. `hue` only for the panel the screen is about |
| `Modifier.aurora(hue, HORIZON / ARC / HALO, time)` | Light behind content |
| `EnergyKey(on, hue)`, `EnergyButton` | Keys, chips, tabs; the filled button |
| `EnergyIcon`, `EnergyBar`, `EnergyBlob` | Glowing icon, split meter, loader |
| `Modifier.filamentPill()` | The four-colour search pill |
| `EnergyHue.from(color)` | A hue from artwork: album cover, card, app icon |
| `rememberEnergyTime(vararg wake)`, `rememberGlidingHue` | The clock that stops, and hue changes without a cut |

## Steps
1. Load `ui-design-taste`; in Android/CMP repos read [references/apply-to-app.md](references/apply-to-app.md) before touching code.
2. Write down the app hue, what each other hue means, what gets the aurora on each screen, and where the filament goes.
3. Copy the kit, set the colour scheme, then swap components screen by screen.
4. Animations or a new widget: [references/motion.md](references/motion.md).
5. Check dark, light, 150 % text, Android 12 fallback, reduced motion and the idle frame count.

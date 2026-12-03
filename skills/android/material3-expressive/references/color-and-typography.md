# Colour Harmony & Expressive Typography Reference

Distilled from the 10 Material 3 Expressive reference apps on [m3e.c5inco.dev](https://m3e.c5inco.dev/), OKLCH perceptual colour math, and lessons from auditing our Compose Multiplatform apps.

---

## 1. Fixing `MaterialKolor` & `PaletteStyle.Expressive` Pitfalls

`MaterialKolor` (`PaletteStyle.Expressive`, `ColorSpec.SpecVersion.SPEC_2025`) generates energetic primaries, **but raw generator output has four recurring failure modes** that you must override in `Theme.kt` / `BrandColorScheme.kt`:

| Generator pitfall | Symptom seen in apps | Fix |
| --- | --- | --- |
| **Over-tinted light backgrounds** (`#E8FFF0` mint, `#F1FBFF` / `#E2FFFF` cyan) | Entire light theme looks clinical or radioactive instead of editorial | Clamp `backgroundLight` and `surfaceLight` to warm alabaster/stone (`OKLCH L 0.975..0.988, C 0.006..0.016`), keeping subtle hue warmth in `surfaceContainerLow..High` (`L 0.95 -> 0.91`). |
| **`surfaceContainerLowestDark = #000000`** | Pure black pits inside dark cards break tonal cohesion | Keep `#000000` strictly behind an opt-in **AMOLED** toggle. Default dark `surface` / `background` sits at `OKLCH L 0.13..0.16, C 0.015..0.035` (`dusk`), with `surfaceContainerLowest` at `L ~0.10` and `surfaceContainerLow..Highest` stepping `0.15 -> 0.18 -> 0.21 -> 0.25`. |
| **Muddy auto-rotated `secondaryContainer`** | Seed `#1B1B1F` (indigo) auto-rotates secondary 120° into swamp-olive (`#262F13`) | Always pass explicit `secondary` and `tertiary` seeds to `rememberDynamicMaterialThemeState` / `DynamicMaterialExpressiveTheme` rather than letting `PaletteStyle.Expressive` pick arbitrary hue rotations. |
| **Default AI teal / neon purple** (`155°..200°` cyan-on-dark) | Looks indistinguishable from generic LLM templates | Pick domain-grounded seeds (see table below) and reserve vivid seed chroma for 5–10% of pixels (primary CTA, selected nav pill, `MaterialShapes` badge). |

### Contrast & Ink Rules (OKLCH)

- **Preserve brand seeds, adapt dark ink:** A mid-dark brand seed (e.g. cobalt `#1F3FB8` or terracotta `#B4532F`) has poor contrast raw on dark `dusk` surfaces. Mix toward white in OKLCH until contrast against both `surface` (`>= 4.5:1`) and `surfaceContainer` (`>= 3.2:1`) passes, and compute `onPrimary` against actual luminance (`>= 4.5:1`).
- **Hue-tinted secondary text:** Inside any coloured container (`primaryContainer`, `tertiaryContainer`, or custom semantic Bento card), derive subtitle/caption colour by mixing `80–85%` of `on*Container` with `15–20%` of the container colour (or `.copy(alpha = 0.78f)` on a hue-matched `onContainer`) — **never** drop `colorScheme.onSurfaceVariant` (neutral grey) onto a saturated card.
- **Semantic Multi-Hue Container Families:** On dashboards, preference lists, or Bento grids with 3–4 distinct concepts, define a small `ExtendedColors` `CompositionLocal` holding 3–4 harmonized `{container, onContainer, accent}` triples at equal perceived lightness (`OKLCH L ~0.24` dark / `~0.92` light):
  - *Example (Energy — Heliotrope):* Solar = warm amber (`#3E3312` / `#FACC43`), Battery = forest emerald (`#143B29` / `#36D68B`), Grid = heliotrope (`#2F2552` / `#A78BFA`), EV = ocean slate (`#1A2F45` / `#7DD3FC`).
  - *Example (Practice modes — Trill):* Daily review = burnt sienna (`#6B250F` / `#FFB79E`), Timed rush = twilight plum (`#3E2D4D` / `#E5C7FF`), Ear training = deep pine (`#12423D` / `#8CE7D5`).
- **Content-driven per-item themes:** Media, book, album, and card-wallet detail screens (`Shelfie`, `OpenPlayer`, `CashbackPicker`) can derive a scoped `MaterialExpressiveTheme` from cover/card artwork — always clamping container lightness and running a `>= 4.5:1` foreground check so pale or dark covers never wash out text (`Tern` dark airport-label pitfall).

---

## 2. Domain Seed & Typeface Pairing Matrix (`m3e.c5inco.dev` Reference)

Every standout M3 Expressive app pairs **`Google Sans Flex`** (UI workhorse) with **1–2 domain voice fonts** and an optional **monospace** face for codes/metrics:

| Domain archetype | Reference app | Seed & dark `dusk` / `deep` | Display / Editorial voice | UI & Body | Data / Code mono | Signature `MaterialShapes` |
| --- | --- | --- | --- | --- | --- | --- |
| **Finance, investing, cashback** | *Sherwood* | `#B3EE46` chartreuse · `#1D2416` / `#242D1B` moss | `Bricolage Grotesque` + `Instrument Serif` (empty/editorial) | `Google Sans Flex` | `Geist Mono` | `Cookie9Sided` |
| **Music, audio, creative learning** | *Trill* | `#FFB79E` warm peach · `#2C1C17` / `#42261D` umber | `Fraunces` (headings + italic accents) | `Google Sans Flex` | — (`Bravura` notation) | `Clover4Leaf` |
| **Maps, transit, fitness, outdoor** | *Greenwave* | `#81DFA2` meadow mint · `#13261D` / `#173B2B` pine | `Google Sans Flex` (wide/heavy display axes) | `Google Sans Flex` | `Google Sans Code` | `SoftBurst` (12-sided) |
| **Team chat, AI agents, notes** | *Magpie* | `#B8A9FF` iris · `#221A31` / `#33244B` aubergine | `Instrument Serif` + `Bricolage Grotesque` | `Google Sans Flex` | `Geist Mono` | `Flower` / `Cookie6Sided` |
| **Clocks, health, routines, flights** | *Prime Meridian* | `#FFD07B` solar gold · `#2B2215` / `#42321C` night-amber | `Doto` (dot-matrix codes/countdowns) | `Google Sans Flex` | `Google Sans Code` | `Sunny` |
| **Books, writing, grammar, PKM** | *Shelfie* | `#B4532F` terracotta · `#2D1D22` / `#442832` walnut | `Fraunces` (roman + italic names) | `Google Sans Flex` | `Google Sans Code` | `Cookie6Sided` |
| **Food, commerce, joyful habits** | *Dollop* | `#E0507F` raspberry · `#2D1A1F` / `#43232B` ganache | `DynaPuff` (headings) + `Shrikhand` (badges) | `Google Sans Flex` | — | `Cookie12Sided` |
| **Travel, rewards, wallets, tickets** | *Tern* | `#1F3FB8` royal cobalt · `#1A202F` / `#222D47` navy | `Big Shoulders Display` (condensed routes/totals) | `Google Sans Flex` | `Google Sans Code` | `Slanted` / `Puffy` |
| **Camera, media editing, coaching** | *Pinhole* | `#E0891F` darkroom amber · `#2B1D11` / `#3F2811` sepia | `Fraunces` | `Google Sans Flex` | `Google Sans Code` | `Square` / `Cookie9Sided` |
| **IoT, home energy, system monitors** | *Heliotrope* | `#7652C9` heliotrope · `#211E2D` / `#2F2944` dusk-violet | `Google Sans Flex` (heavy tabular display) | `Google Sans Flex` | `Google Sans Code` | `Clover8Leaf` |

---

## 3. `Google Sans Flex` Variable Axes & `tnum` in Compose Multiplatform

Bundle variable `.ttf` files in `commonMain/composeResources/font/` so Android, iOS, and Desktop render identical typography instead of falling back to `FontFamily.Default`.

### Variable Axes (`FontVariation.Settings`)

`Google Sans Flex` exposes 6 axes: `wght` (100–900), `wdth` (25–151), `opsz` (6–144), `GRAD` (-50–200), `ROND` (0–100), `slnt` (-10–0).

- **Dark-mode optical grade (`GRAD`):** White text on dark backgrounds radiates visually. Pass `FontVariation.grade(if (isDark) -25 else 0)` on body/label styles so dark mode stays crisp without changing glyph advance widths.
- **Expressive display hero (`wdth` + `ROND` + `opsz`):** Use `opsz = 72..144`, `wght = 650..750`, and `ROND = 50..100` (friendly apps) or `wdth = 110..125` (bold technical headers) instead of fake `scaleX` stretching.
- **Mandatory tabular numerals (`tnum`):** Apply `fontFeatureSettings = "tnum"` in `Type.kt` across `displayLarge..Small`, `headlineLarge..Small`, `titleLarge`, and `labelLarge`, plus a dedicated `MonoNumerals` style (`Geist Mono` / `Google Sans Code` with `"tnum"`) for prices, scores, durations, byte counts, and table cells.

```kotlin
val TabularDisplay = TextStyle(
    fontFamily = DisplayFontFamily,
    fontWeight = FontWeight.SemiBold,
    fontSize = 44.sp,
    lineHeight = 48.sp,
    letterSpacing = (-0.9).sp,
    fontFeatureSettings = "tnum",
)
```

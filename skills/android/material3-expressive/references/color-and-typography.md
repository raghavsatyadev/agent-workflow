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

## 2. Domain Seed, Dusk Undertone & `Google Sans Flex` Axis Matrix

We standardize on **`Google Sans Flex` (`gflex_variable.ttf`) everywhere** (just as *Greenwave* and *Heliotrope* on `m3e.c5inco.dev` and Google's first-party M3 Expressive spec do), tuning its variable axes (`wdth`, `ROND`, `wght`, `opsz`) to match each app's domain character, plus **`Google Sans Code`** (or monospace) strictly for literal logs, shell commands, model IDs, and pairing codes:

| Domain archetype | Inspiration (`m3e.c5inco.dev`) | Recommended Seed & Dark `dusk` / `deep` | `Google Sans Flex` Display Axis Profile | Signature `MaterialShapes` |
| --- | --- | --- | --- | --- |
| **Finance, cashback, wallets** | *Sherwood* / *Tern* | `#B3EE46` chartreuse (`#1D2416`/`#242D1B`) or `#E0A100` gold + `#4D58AA` indigo (`#14151E`/`#222538`) | `opsz 96`, `wght 700`, `wdth 94` (crisp dense totals), `ROND 50`, `"tnum"` | `Cookie9Sided` |
| **Music, audio, media players** | *Trill* | `#FFB79E` peach (`#2C1C17`/`#42261D`) or `#E57A9E` rose-berry (`#1A1116`/`#2E1B24`) | `opsz 120`, `wght 700`, `wdth 112`, `ROND 100` (expressive rounded titles) | `Clover4Leaf` / `Cookie9Sided` |
| **Desktop dev tools & ADB/IoT** | *Greenwave* / *Heliotrope* | `#81DFA2` meadow (`#13261D`/`#173B2B`) or `#7652C9` heliotrope (`#181523`/`#2B2440`) | `opsz 72`, `wght 650`, `wdth 104`, `ROND 40` + `Google Sans Code` for logs/IDs | `SoftBurst` / `Clover8Leaf` |
| **Writing, grammar, PKM, AI chat** | *Shelfie* / *Magpie* | `#B4532F` terracotta (`#1E1512`/`#36221C`) or `#B8A9FF` iris (`#191526`/`#2E2346`) | `opsz 96`, `wght 650`, `wdth 106`, `ROND 65` (warm humanist rhythm) | `Cookie6Sided` / `Flower` |
| **Sports scoring, timers, watch** | *Prime Meridian* / *Pinhole* | `#E0891F` amber (`#1E150D`/`#382512`) or `#3B68C4` stadium cobalt (`#111622`/`#1E2942`) | `opsz 144`, `wght 750`, `wdth 92` (high-impact scoreboard numerals), `ROND 60`, `"tnum"` | `Sunny` / `Cookie12Sided` |
| **Jobs, career, backups, sync** | *Tern* / *Heliotrope* | `#3D5AFE` / `#4A5FC1` royal indigo + `#D9822B` warmochre (`#131620`/`#1F2538`) | `opsz 84`, `wght 700`, `wdth 105`, `ROND 50`, `"tnum"` | `Slanted` / `Gem` |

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

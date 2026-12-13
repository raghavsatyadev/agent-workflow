> Read when: picking an M3E seed/palette for a domain, defining multi-hue container families, or setting per-slot `Google Sans Flex` axes.

# M3E Colour & Typography Recipes
From the 10 M3E apps on m3e.c5inco.dev, OKLCH math, and app audits. Canvas/ink/contrast numbers live in `ui-design-taste` §2–§3; Compose code in `material3-expressive-android`.

## 1. Colour roles
- Colour only through theme roles (scheme tokens + typed semantic extended colours), never raw hex in screens.
- Expressive generators (dynamic colour, HCT, MaterialKolor `PaletteStyle.Expressive`, Theme Builder) have four failure modes to override: over-tinted light bg, `#000000` lowest dark container, auto-rotated muddy secondary (indigo `#1B1B1F` -> olive `#262F13`), default AI teal/neon purple. Fixes: `ui-design-taste` §2.
- **Brand seed on dark:** mid-dark seeds (cobalt `#1F3FB8`, terracotta `#B4532F`) mix toward white in OKLCH until `>= 4.5:1` on `surface` and `>= 3.2:1` on `surfaceContainer`; compute `onPrimary` from actual luminance (`>= 4.5:1`).
- **Multi-hue container families:** 3–4 `{container, onContainer, accent}` triples at equal lightness (`OKLCH L ~0.24` dark / `~0.92` light):
  - Energy (Heliotrope): Solar amber `#3E3312`/`#FACC43`, Battery emerald `#143B29`/`#36D68B`, Grid heliotrope `#2F2552`/`#A78BFA`, EV ocean slate `#1A2F45`/`#7DD3FC`.
  - Practice modes (Trill): Daily review sienna `#6B250F`/`#FFB79E`, Timed rush plum `#3E2D4D`/`#E5C7FF`, Ear training pine `#12423D`/`#8CE7D5`.
- Semantic error/success/warning stay outside the dynamic scheme, harmonised slightly toward the seed (HCT blend).
- Per-item themes from cover/card art (media, books, wallets): clamp container lightness and check `>= 4.5:1` so pale/dark covers never wash out text (`Tern` dark airport-label pitfall).

## 2. Domain seed matrix (`Google Sans Flex` everywhere + `Google Sans Code` for logs/IDs)
| Domain | Inspiration | Seed & dark `dusk`/`deep` | Display axes | Signature shape |
| --- | --- | --- | --- | --- |
| Finance, cashback, wallets | Sherwood / Tern | `#B3EE46` chartreuse (`#1D2416`/`#242D1B`) or `#E0A100` gold + `#4D58AA` indigo (`#14151E`/`#222538`) | `opsz 96`, `wght 700`, `wdth 94`, `ROND 50`, `"tnum"` | Cookie 9-sided |
| Music, audio, media | Trill | `#FFB79E` peach (`#2C1C17`/`#42261D`) or `#E57A9E` rose-berry (`#1A1116`/`#2E1B24`) | `opsz 120`, `wght 700`, `wdth 112`, `ROND 100` | Clover 4-leaf / Cookie 9-sided |
| Desktop dev tools, ADB/IoT | Greenwave / Heliotrope | `#81DFA2` meadow (`#13261D`/`#173B2B`) or `#7652C9` heliotrope (`#181523`/`#2B2440`) | `opsz 72`, `wght 650`, `wdth 104`, `ROND 40` | Soft burst / Clover 8-leaf |
| Writing, grammar, PKM, AI chat | Shelfie / Magpie | `#B4532F` terracotta (`#1E1512`/`#36221C`) or `#B8A9FF` iris (`#191526`/`#2E2346`) | `opsz 96`, `wght 650`, `wdth 106`, `ROND 65` | Cookie 6-sided / Flower |
| Sports scoring, timers, watch | Prime Meridian / Pinhole | `#E0891F` amber (`#1E150D`/`#382512`) or `#3B68C4` cobalt (`#111622`/`#1E2942`) | `opsz 144`, `wght 750`, `wdth 92`, `ROND 60`, `"tnum"` | Sunny / Cookie 12-sided |
| Jobs, career, backups, sync | Tern / Heliotrope | `#3D5AFE` / `#4A5FC1` indigo + `#D9822B` ochre (`#131620`/`#1F2538`) | `opsz 84`, `wght 700`, `wdth 105`, `ROND 50`, `"tnum"` | Slanted / Gem |
| Portfolio & personal web | Shelfie | owner's brand seed; ivory light / `dusk` dark | `opsz 120`, `wght 700`, `wdth 108`, `ROND 60`; body `opsz 16` | One shape as avatar/section mark |

## 3. Per-slot axis recipe
Axes: `wght` 100–900, `wdth` 25–151, `opsz` 6–144, `GRAD` -50–200, `ROND` 0–100, `slnt` -10–0. Bundle the font (shared resources; web `@font-face`).

| Slot | Axes |
| --- | --- |
| Display hero | `opsz 72..144`, `wght 650..750`, `ROND 50..100` friendly, or `wdth 110..125` bold technical headers |
| Body/label | `opsz 14..18`, `ROND 0..25`, `wdth 100`, normal weight; `GRAD -25` in dark mode |
| Numbers | `"tnum"` on display, headline, `titleLarge`, `labelLarge` + mono-numerals style (`Geist Mono` / `Google Sans Code`) for prices, scores, durations, bytes, table cells |

Web: `font-variation-settings: "opsz" 96, "wdth" 106, "ROND" 65;` + `font-feature-settings: "tnum";` (or `font-variant-numeric: tabular-nums`).

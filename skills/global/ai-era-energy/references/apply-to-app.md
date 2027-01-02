> Read when: bringing the AI-era energy look into an existing Compose app.

# Applying the kit

## 1. Copy
- `assets/cmp/commonMain/*.kt` into `ui/energy/`, `androidMain` and `skikoMain` (desktop, iOS) into the matching source sets. Replace the package `app.ui.energy`.
- The app already has an "animations on" local or motion helpers? Delete the copies in `EnergyMotion.kt` and import the app's own.
- No library is needed. Android 12 and older, or a driver that rejects a shader, gets gradients: `rememberEnergyShader` returns null.

## 2. Colour scheme
| Role | Dark | Light |
| --- | --- | --- |
| `background`, `surface` | `#000000` | `#FFFFFF` |
| `surfaceContainerLow` (panels) | `#0C1110` | `#F5F9F7` |
| `surfaceContainerHigh` (inner panels) | `#171F1D` | `#E9F0ED` |
| `surfaceContainerHighest` (tracks) | `#212A27` | `#DFE8E4` |
| `outlineVariant` (hairline) | `#29322E` | `#D5DFDA` |
| `primary` (text links, switches) | app hue, light | the hue's `ink` (`#1746B3` / `#2563EB`) |
| `onPrimary` / `--on-primary` (solid `primary` fills, skip links) | `#07130D` | `#FFFFFF` (never `#07130D` over dark Light `primary`!) |
| `--on-energy` (bright `--energy-*` gradient fills, stop-0 luminance `>= 0.20` e.g. `#4B8BFF`) | `#07130D` | `#07130D` |

Tint the greys very slightly to the app hue. Pin `error` too: a generated scheme gives a harsh red on black.

## 3. Swap, mostly by script
- `Scaffold` -> `EnergyScaffold` with `energyTopBarColors()`. Content now starts below the bar, so sticky headers pin in the right place; give them the page colour as background.
- `Surface`/`Card` -> `GlassPanel` (same parameters). Leave `hue` out, then add it to the one panel that matters.
- `Button` -> `EnergyButton`, filter chips and category tiles -> `EnergyKey`, progress bars -> `EnergyBar`, loading indicators -> `EnergyBlob`.
- Tab bar: one pill behind the tabs. Its two edges use a fast and a normal spring, so it stretches as it moves.

## 4. Then by hand
- **Home:** filament pill on search, filled main action, category tiles each in their hue, hero panel with `ARC` in the chosen category's hue.
- **Artwork screens:** `StageLight` with `EnergyHue.from(artColour)`. In a pager, `lerp` between the two neighbours by the page offset, so a swipe carries the light. On a details screen, fade its gain with the screen transition or it hangs behind on back.
- **Lists:** glass rows, no glow. A disc in the row's hue at 14-18 % is enough.
- **Charts:** each bar in its category's hue. Keep the labels in plain ink.

## 5. Mistakes already made once
- Deep fills with white text by day look dull on energy buttons. Use the same bright `--energy-*` gradient fill (stop 0 `>= #4B8BFF`, relative luminance `>= 0.20`) with near-black `--on-energy: #07130D` (`>= 5.5:1`) in both themes — **but** keep Light-mode `--on-primary: #FFFFFF` whenever `--primary` is dark link ink (`#1746B3` / `#2563EB`), or solid `--primary` buttons/skip-links collapse to `2.16–3.67:1`, and never start `--energy-grad` at `#2B6BFF` (`4.02:1 < 4.5:1`).
- Passing `onClick = {}` to a decorative `EnergyVolumetricOrb` exposes a dead `Role.Button` to TalkBack and E2E audits; pass `onClick = null` for non-interactive status or empty-state badges.
- An elevated FAB with a transparent container shows a shadow ring inside. Draw the button yourself (`EnergyKey` at 56dp).
- `Text(color = ...)` hides a gradient `TextStyle.brush`. Leave `color` unset.
- Orange art turned maroon behind the card because only the dim outer light was visible. The `HALO` shape leans to `core` for that reason.
- The bloom needs room: `filamentPill()` draws 18dp past its bounds, so don't clip the parent.
- A bigger look costs height. Check that the main screen still fits above the tab bar.

## 6. Check
- Screenshot tests for dark, light and 150 % text, then look at every screen.
- `adb shell dumpsys gfxinfo <pkg> reset`, wait 5 s, wait 3 more: `Total frames` must be 0 when idle.
- Frame timing: compare against the old build in turns on the same idle machine, twice. An emulator right after a Gradle build is 3-5 times slower and proves nothing. Make sure the old APK really installed (a lower version code is refused and you measure the new one twice).

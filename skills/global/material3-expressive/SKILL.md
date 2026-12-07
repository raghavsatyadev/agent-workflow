---
name: material3-expressive
description: Material 3 Expressive (M3E) design system craft for any platform (Android, iOS, desktop, web) — design brief, OKLCH colour harmony & contrast, Google Sans Flex variable type axes, expressive shape & icon language, anti-slop spatial rhythm, wide/desktop panes, motion roles & judgement, container transforms, and unanchored visual critique. Use when designing, restyling, or reviewing any Material-styled screen, component, or animation. On Android / Compose Multiplatform also load material3-expressive-android for the Compose APIs.
---

# Material 3 Expressive (platform-agnostic)

This skill is the **design system**: what M3E should look, read, and move like on any surface
(Compose, SwiftUI, Compose Desktop, web). It names roles and values, not framework APIs.

- **Android / Compose Multiplatform:** pair it with the per-project skill **`material3-expressive-android`**
  (`AppTheme` + `MaterialExpressiveTheme`, MaterialKolor overrides, `gflex_variable.ttf` bundling,
  `MaterialShapes`, `AppMotion` specs, `SharedTransitionLayout` container transforms, SplashScreen,
  `adb screenrecord` motion checks). It is linked into Android repos by `scripts/link-project.sh --profile android`.
- **General taste for any UI (Material or not):** `ui-design-taste`.
- App-specific tokens and exceptions live in the project's `.agents/rules/project.md` (or `.agents/DESIGN.md`) and win.

Visual craft references: [m3e.c5inco.dev](https://m3e.c5inco.dev/), [c5inco/Mesh](https://github.com/c5inco/Mesh),
[pbakaus/impeccable](https://github.com/pbakaus/impeccable), [ibelick/ui-skills](https://github.com/ibelick/ui-skills),
and [rock3r/android-ux-skills](https://github.com/rock3r/android-ux-skills).

## 1. Design Brief Before Code

Before building or restyling an app/screen, decide 5 things (record in `.agents/DESIGN.md` or `.agents/rules/project.md`):
1. **Domain world & mood** (e.g., *darkroom & contact sheets*, *botanical trading floor*, *printed timetable* — never generic "clean modern UI").
2. **Surface atmosphere:** calm warm-ivory light canvas + hue-undertone dark `dusk` canvas (never neon mint/cyan light backgrounds or `#000000` card pits).
3. **Semantic multi-hue containers:** 1 vivid brand seed (5–10% pixel budget) + 2–4 harmonized container hues for distinct categories/metrics.
4. **Typography (`Google Sans Flex` everywhere):** one bundled variable font across every app and platform, driving display vs. body personality via its axes (`opsz`, `wdth`, `wght`, `ROND`, dark-mode `GRAD = -25`) + `"tnum"` on numbers; pair `Google Sans Code` / monospace strictly for literal code, logs, and IDs.
5. **1–2 signature domain surfaces:** bespoke chart, dial, proportional bar, tactile pass/card art, or custom vector illustration — plus **one** hero motion per screen.

## 2. Colour, Type & Shape Craft

Full OKLCH contrast rules, multi-hue container families, and the domain seed / `Google Sans Flex` axis matrix: **[references/color-and-typography.md](references/color-and-typography.md)**.
Research-backed lessons from the Google Design Library (what "expressive" means, theming vs forking, dark theme, components, motion, haptics, award patterns), each with its source: **[references/material-library-lessons.md](references/material-library-lessons.md)**.

- **Tame expressive palette generators** (dynamic colour, HCT/MaterialKolor-style tonal palettes):
  - Clamp light `background`/`surface` chroma low (`OKLCH L 0.975..0.988, C <= 0.016` warm alabaster) — never hospital-mint (`#E8FFF0`) or cyan (`#E2FFFF`).
  - Keep pure `#000000` surfaces strictly behind an opt-in AMOLED toggle; step default dark surfaces smoothly (`L ~0.12 -> 0.25`) in the seed's hue (`dusk` / `deep`).
  - Pass explicit secondary and tertiary seeds so expressive palettes never auto-rotate into muddy swamp-olive; avoid default AI cyan/teal (`155°..200°`).
- **Hue-shifted OKLCH luminance ("1 + 1 = 3" translucent layering):** For active glows, translucent overlays, and bespoke card art, shift gradient stops `±10–20°` toward warmer/brighter neighbouring hues as luminance rises (avoiding chalky linear tint ramps) so overlapping translucent layers create a third intermediate hue. Derive exclusively from the app's own domain seed — never generic AI purple/cyan or 4-colour spark palettes.
- **Single dominant hue per tool app icon (+20% recognition):** Give each standalone tool app one distinct dominant launcher/taskbar/favicon hue; reserve multi-colour spectrums strictly for platform hubs.
- **Hue-tinted ink & contrast:** Colour only through theme roles (scheme tokens plus typed semantic extended colours) — never raw hex in screens. Secondary text on coloured cards is hue-tinted toward `on*Container`, never neutral grey. Enforce `>= 4.5:1` body / `>= 3.0:1` large text & controls in both modes.
- **`Google Sans Flex` everywhere & `"tnum"`:** Ship the variable font with the app (never rely on a platform default or legacy static `Montserrat`/`Poppins` sets). Differentiate display (`opsz 72..144`, `ROND 60..100`, `wdth 90..118`) from body (`opsz 14..18`, `ROND 0..25`, `GRAD -25` in dark mode) through real variation axes — never fake horizontal scaling. Turn on tabular numerals (`"tnum"`) for display, headline, `titleLarge`, `labelLarge`, and every live counter/price/timer/byte readout.
- **Shapes & identity:** Cards `24dp` (large), sheets/hero `28–32dp`, pills small. Buttons morph shape on press; connected button groups use leading/trailing connected shapes. Give each domain entity (ticker, agent, collection, status) its own `(expressive shape, container tone)` pair from the M3E shape library (cookie, clover, burst, gem, sunny…) and morph between shapes rather than cross-fading.
- **Icons:** rounded/filled for selected, outlined for unselected — no emoji.

## 3. Spatial Rhythm, Anti-Slop & Adaptive/Desktop Panes

Full anti-slop rules, signature surfaces, and the compact → expanded (`>= 840dp`) / desktop / web specification: **[references/spatial-and-desktop.md](references/spatial-and-desktop.md)**.

- **Hard layout bans:**
  - **Never** build a screen from 3+ uniform full-width cards stacked vertically (round icon + title + subtitle). Mix open canvas heroes, 2/3-up multi-hue Bento stat tiles, horizontal peek carousels, segmented grouped lists, and floating pill toolbars.
  - **Never** nest an elevated card inside a card, combine a shadow + border, drop grey shadows under pastel buttons, or slice screens with wireframe dividers.
  - **Never** ship `#1..#10` placeholder chips, flat empty rectangles as "card art", or animations whose frame `0` is invisible in static screenshots / reduced motion.
  - **One dominant CTA:** Sibling secondary actions (`Prev/Next`, `From photo`, `Cancel`) step down in container chroma and footprint. Keep the primary one large and within thumb reach ([src](https://design.google/library/expressive-material-design-google-research)).
- **Unfolded, tablet, desktop & web (`>= 840dp`):**
  - Never stretch single-column rows across `1280px` with badges stranded on the far right — bound single columns to `<= 680dp` or split into a canonical list-detail (`~40% / 60%`) / 3–4 column masonry.
  - Never leave an unselected detail pane empty: show a calm illustrated empty-selection state (*"Pick a stock"* / *"Pick a channel"*).
  - Keep the primary navigation rail at `<= 7` items so it never scrolls vertically in an `840dp` window; add fast effects-only hovers, context menus, keyboard focus rings and shortcuts, and integrated window chrome on desktop (Windows 11 tray flyouts, not legacy menus).

## 4. Motion Roles & Judgement

| What moves | Motion role |
| --- | --- |
| A value read as data (count, %, progress end) | **Data** — critically damped spring, never overshoots past a value it doesn't have |
| A container (card, pane, sheet, button size, list placement) | **Container / spatial** — gentle spatial bounce allowed |
| Alpha, colour, tint, scrim, elevation, desktop hover | **Effects** — never past 0 or 1 |
| A gesture-driven transition (predictive back, sheet drag) | **Scrub** — follow the finger while dragging; hand off finger velocity on release |
| A decorative endless loop | **Ambient drift** (linear, ~60 s; pauses off-screen and under reduced motion) |
| First-open list cascade | **Staggered entrance** (~180 ms, 40 ms steps, cap 120 ms, first open only) |

- Springs from the theme's motion scheme for state changes; tweens only for the last three rows. Fast tier for toggles/icons, default for cards/dialogs/sheets, slow for full-screen transforms.
- Animate transforms (scale/translation/rotation/alpha) on the compositor layer, not via layout. Grow containers from their anchor edge, not centre. Desktop hover changes effects only, never size/position.
- **Reduced motion:** Respect the OS setting for custom loops and wavy indicators; swap spatial travel for short fades, and carry every motion meaning in static colour/text/icon too.
- **Motion judgement ([rock3r/android-ux-skills](https://github.com/rock3r/android-ux-skills)):**
  - *Frequency sets the ceiling* (T-009): 100+ taps/day -> press morph only; tens -> fast; rare -> delight. *Prefer no animation over the wrong one.*
  - *Correction != celebration* (T-027): undo resolves plainer and faster with a reject haptic.
  - *Never gate input on animation* (T-012); *motion starts on the input frame* (T-023) and preserves velocity when interrupted mid-flight.
  - *Exits only fade* (T-010); *back retraces forward* (T-024); *never animate content size on an elevated container itself* (F-006 — animate the content inside it).
  - *Every Back looks the same:* in-app back arrow, hardware/system Back, and predictive back gesture play the identical reversed transition, including the container transform.

## 5. Component & Interaction Patterns

- **Wavy stays wavy:** Pick one progress style per screen, never per state; use the plain variant in calm/work apps ([src](https://design.google/library/design-notes-material-3-expressive-liam-spradlin)). Wavy indicators keep a visible amplitude; flat only when animations are off.
- **One hero motion per screen** (ambient drifting shape or interactive domain canvas), never competing loops.
- **Target-anchored calm luminous processing (*listening / reasoning / ready*):** For AI/smart computation, prefer a lightweight hue-shifted gradient sweep anchored to the active text span, tile, or target (from the app's own seed hue, never generic AI purple/cyan) over blocking spinners. Static tinted ring/badge under reduced motion; pause off-screen; no heavy particle shaders.
- **Editorial restraint for tactile utility tools:** Keep high-frequency tools crisp and deterministic — use ambient intelligence only to remove friction, never to hide direct manipulation behind chat-only UX or runtime-generated layouts; pair proactive suggestions with clear accept/reject controls.
- **Selection pop & press:** newly selected chip pops to `~1.25x` then settles with a medium-bouncy spring; custom interactive surfaces press to `~0.96x`.
- **Loading & empty:** show the expressive loading indicator only after `~400 ms`; treat initial state as unknown so empty states (shape/vector + expressive headline + warm body copy) never flash on open. Stale data: `0.6` alpha, `0.15` saturation + a plain reason.
- **FAB & forms:** small extended FAB on list screens; medium/large only when it is the screen's single job. Form submit is a full-width medium-height button; errors inline under the field; irreversible deletes confirm in a dialog using the error role.
- **Busy controls never scroll away:** Pin repeated-input controls and their readout; only secondary details scroll.
- **Haptics:** light tick on add, reject on undo, threshold/end on drags, confirm on done. Pair each with motion; the more frequent the cue, the lighter it should be ([src](https://design.google/library/ux-sound-haptic-material-design)).

## 6. Container Transform (Card -> Screen)

Prefer continuous spatial transitions to page-to-page jumps; a FAB or card grows into the surface it opens ([src 1](https://design.google/library/rich-fulcher-material-ux-system), [src 2](https://design.google/library/absolutely-fab-button)).

1. Card and destination share one key; the shared bounds are the outermost layer.
2. Scale content to the morphing bounds (top-anchored, fill width) instead of re-laying it out mid-flight, so text never reflows.
3. Bounds on a critically damped transform (~450 ms): no edge overshoot. Back/pop transforms stay snappy (~260 ms).
4. Keep the source list visible behind the transform (near-opaque fade in, late fade out).
5. Complete on frame 1: pass summary data with the navigation so the destination renders before slower data loads.
6. Animate overlay corner radius from card radius to `0`; pure fade when reduced motion is active.
7. Fly key pieces (title, score, artwork) as matched twins on both ends (never duplicate a shared key on one side).
8. Every Back (button, hardware, predictive gesture) plays the same transform reversed — never disable the shared transform on back.

## 7. Unanchored Visual Critique

Record transitions on a real device/emulator or browser and review them frame by frame (judge jank on release builds only, F-009). Android/Compose capture commands live in `material3-expressive-android`.

Before finishing UI work, inspect rendered screenshots **unanchored** across **Dark, Light, 150% font scale, and Expanded (`>= 840dp`)**:

- [ ] **Focal point & anti-slop:** One clear hero; zero uniform card stacks, zero card-in-card nesting, zero wireframe dividers, zero muddy shadows, zero blank frame-0 animation boxes.
- [ ] **Colour taste:** Calm warm-ivory light bg (`C <= 0.016`), hue-rich dark `dusk` (`!= #000000`), curated non-muddy secondary/tertiary, hue-tinted secondary ink, `>= 4.5:1` contrast.
- [ ] **Typography:** `Google Sans Flex` with role-specific variable axes (`opsz`, `ROND`, `wdth`, dark `GRAD -25`) + `"tnum"` on every live/aligned number; clean reflow at 150% font scale.
- [ ] **Wide/Desktop (`>= 840dp`):** Rows bounded (`<= 680dp`) or split into list-detail with an illustrated empty-detail state; rail `<= 7` items (no scroll); desktop hovers & keyboard focus live.
- [ ] **Motion:** No data/alpha overshoot; transforms on the compositor layer; velocity preserved on interrupt; loops stop under reduced motion; software back and hardware/system Back play the exact same transition; verified frame-by-frame.

Sketch new screens in [M3E Canvas](https://lnkiai.github.io/m3e-canvas/).

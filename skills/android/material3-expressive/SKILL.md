---
name: material3-expressive
description: Material 3 Expressive UI & design taste — OKLCH colour harmony, multi-font variable typography, spatial Bento/anti-slop layouts, adaptive unfolded & desktop panes, motion roles, container transforms, and unanchored visual critique. Use when building, restyling, or reviewing any Compose screen, component, or animation.
---

# Material 3 Expressive

The app theme (`AppTheme`, usually `.../support/theme/Theme.kt`) wraps `MaterialExpressiveTheme`
with `MotionScheme.expressive()`, project typography, and shapes (`@file:OptIn(ExperimentalMaterial3ExpressiveApi::class)`).
In a CMP app all of this lives in `commonMain`. App-specific tokens and exceptions live in `.agents/rules/project.md` (or `.agents/DESIGN.md`).

Reference helpers (`AppMotion`, `animationsEnabled()`, `StaggeredEntrance`, `DriftingShape`,
`sharedContainer`, `liquidRipple`, `ThemeReveal`, `CelebrationOverlay`) live in
[SimpleCricketUmpireScorer](https://github.com/raghavsatyadev/SimpleCricketUmpireScorer/tree/migration-cmp)
(`composeApp/.../support/theme/` and `support/components/`). Visual craft references come from
[m3e.c5inco.dev](https://m3e.c5inco.dev/), [c5inco/Mesh](https://github.com/c5inco/Mesh),
[pbakaus/impeccable](https://github.com/pbakaus/impeccable), [ibelick/ui-skills](https://github.com/ibelick/ui-skills),
and [rock3r/android-ux-skills](https://github.com/rock3r/android-ux-skills).

## 1. Design Brief Before Code

Before building or restyling an app/screen, decide 5 things (record in `.agents/DESIGN.md` or `.agents/rules/project.md`):
1. **Domain world & mood** (e.g., *darkroom & contact sheets*, *botanical trading floor*, *printed timetable* — never generic "clean modern UI").
2. **Surface atmosphere:** calm warm-ivory light canvas + hue-undertone dark `dusk` canvas (never neon mint/cyan light backgrounds or `#000000` card pits).
3. **Semantic multi-hue containers:** 1 vivid brand seed (5–10% pixel budget) + 2–4 harmonized container hues for distinct categories/metrics.
4. **Typography (`Google Sans Flex` everywhere):** Bundle `gflex_variable.ttf` in `commonMain/composeResources/font/` across every app, driving display vs. body personality via its variable axes (`opsz`, `wdth`, `wght`, `ROND`, dark-mode `GRAD = -25`) + `"tnum"` on numbers; pair `Google Sans Code` / monospace strictly for literal code, logs, and IDs.
5. **1–2 signature domain surfaces:** bespoke `Canvas` chart, dial, proportional bar, tactile pass/card art, or custom vector illustration — plus **one** hero motion per screen.

## 2. Colour, Type & Shape Craft

Full MaterialKolor override table, OKLCH contrast rules, and 10-domain font pairing matrix: **[references/color-and-typography.md](references/color-and-typography.md)**.
Research-backed Material lessons from the Google Design Library (what "expressive" means, theming vs forking, dark theme, components, motion, haptics, award patterns), with a source cited beside each rule: **[references/material-library-lessons.md](references/material-library-lessons.md)**. Platform-agnostic library lessons live in `ui-design-taste/references/`.

- **Tame MaterialKolor `PaletteStyle.Expressive`:**
  - Clamp light `background`/`surface` chroma low (`OKLCH L 0.975..0.988, C <= 0.016` warm alabaster) — never hospital-mint (`#E8FFF0`) or cyan (`#E2FFFF`).
  - Keep `surfaceContainerLowestDark = #000000` strictly behind an opt-in AMOLED toggle; step default dark surfaces smoothly (`L ~0.12 -> 0.25`) in the seed's hue (`dusk` / `deep`).
  - Pass explicit `secondary` and `tertiary` seeds so `PaletteStyle.Expressive` never auto-rotates into muddy swamp-olive; avoid default AI cyan/teal (`155°..200°`).
- **Hue-shifted OKLCH luminance ("1 + 1 = 3" translucent layering):** For active glows, translucent overlays, and bespoke card art, shift gradient stops `±10–20°` toward warmer/brighter neighboring hues as luminance rises (avoiding chalky linear tint ramps) so overlapping translucent layers create a third intermediate hue. Derive exclusively from the app's own domain seed — never generic AI purple/cyan or 4-color spark palettes.
- **Single dominant hue per tool app icon (+20% recognition):** Give each standalone tool app one distinct dominant launcher/taskbar icon hue; reserve multi-color spectrums strictly for platform hubs.
- **Hue-tinted ink & contrast:** `MaterialTheme.colorScheme` (plus typed semantic `ExtendedColors`) only — never raw `Color(0x…)` in screens. Secondary text on coloured cards must be hue-tinted toward `on*Container`, never neutral grey. Enforce `>= 4.5:1` body / `>= 3.0:1` large text & controls in both modes.
- **`Google Sans Flex` everywhere & `"tnum"`:** Bundle `gflex_variable.ttf` in `composeResources/font/` in every app (never rely on bare `FontFamily.Default` or legacy static `Montserrat`/`Poppins` sets). Differentiate display (`opsz 72..144`, `ROND 60..100`, `wdth 90..118`) from body (`opsz 14..18`, `ROND 0..25`, `GRAD -25` in dark mode) using `FontVariation.Settings` — never `scaleX`. Set `fontFeatureSettings = "tnum"` on `display*`, `headline*`, `titleLarge`, `labelLarge`, and every live counter/price/timer/byte readout.
- **Shapes & identity:** Cards `24.dp` (`shapes.large`), sheets/hero `28–32.dp`, pills `shapes.small`. Buttons take `shapes = ButtonDefaults.shapes()` (press morph); connected groups use `ButtonGroupDefaults.connectedLeading/TrailingButtonShapes()`. Give each domain entity (ticker, agent, collection, status) its own `(MaterialShapes.*, ContainerTone)` pair; morph with `Morph(a, b)` cached once.
- **Icons:** `Icons.Rounded.*` selected, `Icons.Outlined.*` unselected — no emoji.

## 3. Spatial Rhythm, Anti-Slop & Adaptive/Desktop Panes

Full Compose anti-slop rules and unfolded/desktop (`>= 840.dp`) specification: **[references/spatial-and-desktop.md](references/spatial-and-desktop.md)**.

- **Hard layout bans:**
  - **Never** build a screen from 3+ uniform full-width `Card`s stacked vertically (`CircleShape` icon + title + subtitle). Mix open canvas heroes, 2/3-up multi-hue Bento stat tiles, horizontal peek carousels, `SegmentedItemShape` grouped lists, and floating pill toolbars.
  - **Never** nest elevated `Card` inside `Card`, combine `shadowElevation` + `border`, drop grey shadows under pastel buttons, or slice screens with wireframe `HorizontalDivider`s.
  - **Never** ship `#1..#10` placeholder chips, flat empty rectangles as "card art", or Lottie animations whose frame `0` is invisible in static screenshots / reduced motion.
  - **One dominant CTA:** Sibling secondary actions (`Prev/Next`, `From photo`, `Cancel`) step down in container chroma and footprint. Keep the primary one large and within thumb reach ([src](https://design.google/library/expressive-material-design-google-research)).
- **Unfolded, Tablet & Compose Desktop (`>= 840.dp`):**
  - Never stretch single-column list rows across `1280px` with badges stranded on the far right — bound single columns to `widthIn(max = 680.dp)` or split into canonical `ListDetailPaneScaffold` (`~40% / 60%`) / 3–4 column Masonry.
  - Never leave an unselected detail pane empty: show a calm illustrated empty-selection state (*"Pick a stock"* / *"Pick a channel"*).
  - Keep primary `NavigationRail` at `<= 7` items so it never scrolls vertically in an `840.dp` window; add `fastEffectsSpec` row/button hovers, `ContextMenuArea`, keyboard focus rings, and integrated `AppWindowFrame` chrome on desktop.

## 4. Motion Roles (`AppMotion`) & Judgement

| What moves | Spec |
| --- | --- |
| A value read as data (count, %, progress end) | `dataSpec()` / `tapDataSpec()` — critically damped, never overshoots past a value it doesn't have |
| A container (card, pane, sheet, button size, list placement) | `containerSpec()` / `motionScheme.*SpatialSpec()` — gentle spatial bounce allowed |
| Alpha, colour, tint, scrim, elevation, desktop hover | `effectsSpec()` / `motionScheme.*EffectsSpec()` — never past 0 or 1 |
| A gesture-driven transition (predictive back, sheet drag) | `scrubSpec()` while dragging; hand off finger velocity via `Animatable` / `animateDecay` on release |
| A decorative endless loop | `driftSpec()` (linear, 60 s; pauses off-screen and when `animationsEnabled()` is false) |
| First-open list cascade | `StaggeredEntrance` (180 ms, 40 ms steps, cap 120 ms, `play = false` after first open) |

- Springs from `MaterialTheme.motionScheme` for state changes; `tween` only for the last three rows. Fast tier for toggles/icons, default for cards/dialogs/sheets, slow for full-screen transforms.
- Animate scale/translation/rotation/alpha in `Modifier.graphicsLayer { }` and read state inside the lambda. Grow containers from their anchor edge, not centre. Desktop hover changes effects only (`fastEffectsSpec`), never size/position.
- **Reduced motion:** Check `animationsEnabled()` (`LocalReduceMotion` / system scale) for custom loops and wavy indicators; swap spatial travel for short fades, and carry every motion meaning in static colour/text/icon too.
- **Motion judgement ([rock3r/android-ux-skills](https://github.com/rock3r/android-ux-skills)):**
  - *Frequency sets the ceiling* (T-009): 100+ taps/day -> press morph only; tens -> fast; rare -> delight. *Prefer no animation over the wrong one.*
  - *Correction != celebration* (T-027): undo resolves plainer and faster with `Reject` haptic.
  - *Never gate input on animation* (T-012); *motion starts on the input frame* (T-023) and preserves velocity when interrupted mid-flight.
  - *Exits only fade* (T-010); *back retraces forward* (T-024); *never put `animateContentSize` on an elevated `Card`/`Surface`* (F-006 — put it inside).
  - *Software & hardware Back must match identically (including `sharedBounds`/`sharedElement` and exit animations):* in Navigation 3 `NavDisplay`, Android 16+ hardware/3-button Back (`EDGE_NONE`) enters `SeekableTransitionState.seekTo` + `snapTo`, which skips shared-element transforms and cuts spring exits to `0 ms`. Always pass the same `backEventState` that `NavigationBackHandler` uses into `NavDisplay` (no idle-state toggle), use one transform for pop and predictive pop, and keep the container transform on for every back (reversed) (see `cmp-best-practices/references/nav3-predictive-back.md`). Keep container transforms snappy (~260 ms, `scaleToBounds` instead of `RemeasureToBounds`).

## 5. Component & Interaction Patterns

- **Wavy stays wavy:** Pick one progress style per screen, never per state; use the plain variant in calm/work apps ([src](https://design.google/library/design-notes-material-3-expressive-liam-spradlin)). Pass `amplitude = { 1f }` to `LinearWavyProgressIndicator` (flat `StrokeCap.Round` only when animations are off).
- **One hero motion per screen** (`DriftingShape` or interactive domain canvas), never competing loops.
- **Target-anchored calm luminous processing (*listening / reasoning / ready*):** For AI/smart computation, prefer a lightweight Compose `Canvas` / hue-shifted gradient sweep anchored to the active text span, tile, or target (derived from the app's own domain seed hue, never generic AI purple/cyan) over generic blocking spinners. Strictly gate by `animationsEnabled()` (static tinted ring/badge fallback when reduced motion is on, pause off-screen, no heavy particle shaders).
- **Editorial restraint for tactile utility tools:** Keep high-frequency tactile tools crisp and deterministic — use ambient intelligence only to remove friction, never to hide direct manipulation behind chat-only UX or runtime LLM-generated layouts; pair proactive suggestions with clear human-in-the-loop accept/reject controls (`Confirm`/`Reject` haptics).
- **Selection pop & press:** newly selected chip -> `1.25f` on `StiffnessMedium`, settle on `DampingRatioMediumBouncy` + `StiffnessLow`; custom interactive surfaces press to `~0.96f`.
- **Loading & empty:** `LoadingIndicator`/`ContainedLoadingIndicator` only after `~400 ms`; collect initial state as `null` so empty states (`DriftingShape`/vector + expressive `headlineSmall` + warm `bodyLarge`) never flash on open. Stale data: `0.6f` alpha, `0.15f` saturation + plain reason.
- **FAB & forms:** `SmallExtendedFloatingActionButton` on list screens; Medium/Large only when it is the screen's single job. Form submit = full-width `ButtonDefaults.MediumContainerHeight`; form errors inline (`isError` + `supportingText`); irreversible deletes confirm in `AlertDialog` (`colorScheme.error`).
- **Busy controls never scroll away:** Pin repeated-input controls and their readout; only secondary details scroll (`BoxWithConstraints(weight(1f))` + `verticalScroll` + `heightIn(min = maxHeight)`).
- **Haptics:** `SegmentTick` add, `Reject` undo, `GestureThresholdActivate`/`GestureEnd` drags, `Confirm` done. Pair each with motion, and the more frequent the cue, the lighter it should be ([src](https://design.google/library/ux-sound-haptic-material-design)).

## 6. Container Transform (Card -> Screen)

Prefer continuous spatial transitions to page-to-page jumps; a FAB or card grows into the surface it opens ([src 1](https://design.google/library/rich-fulcher-material-ux-system), [src 2](https://design.google/library/absolutely-fab-button)).

1. `SharedTransitionLayout` around `NavDisplay(sharedTransitionScope = this)`; entries pass `LocalNavAnimatedContentScope.current`. Card and screen `Scaffold` share one key, `sharedBounds` outermost.
2. `resizeMode = scaleToBounds(ContentScale.FillWidth, Alignment.TopCenter)` (`RemeasureToBounds` reflows text mid-flight).
3. Bounds on `screenTransformSpec()` (critically damped, ~450 ms): no edge overshoot.
4. Keep the list behind: `fadeIn(tween(500), initialAlpha = 0.99f) togetherWith fadeOut(tween(120, delayMillis = 380))`.
5. Complete on frame 1: pass summary data in the route so the destination renders synchronously before DB hydration.
6. Animate overlay clip corners from card radius -> `0.dp` on entry visibility; `enter = fadeIn(defaultEffectsSpec)`, `exit = fadeOut(fastEffectsSpec)`; pure fade when reduced motion is active.
7. Fly key pieces (`item-<id>-score`) on `scaleToBounds(ContentScale.Fit, Alignment.Center)` with matching twins on both ends (never duplicate a shared key on one side).

## 7. Device Motion Check & Unanchored Visual Critique

Record transitions on a test device/emulator (judge jank on release builds only, F-009):

```bash
adb -s <serial> shell screenrecord --time-limit 6 --size 720x1560 /sdcard/rec.mp4 &   # then tap
adb -s <serial> pull /sdcard/rec.mp4 tmp/rec.mp4
ffmpeg -i tmp/rec.mp4 -vf "crop=iw:ih-120:0:120,select='gt(scene,0.004)',showinfo" -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'
ffmpeg -y -ss <t-0.1> -i tmp/rec.mp4 -t 1.06 -vf "fps=30,scale=180:-1,tile=8x4" tmp/sheet.png
```

Before finishing UI work, inspect rendered screenshots **unanchored** across **Dark, Light, `font_scale = 1.5`, and Expanded (`>= 840.dp`)**:

- [ ] **Focal point & anti-slop:** One clear hero; zero uniform card stacks, zero card-in-card nesting, zero `HorizontalDivider` wireframes, zero muddy shadows, zero blank frame-0 Lottie boxes.
- [ ] **Colour taste:** Calm warm-ivory light bg (`C <= 0.016`), hue-rich dark `dusk` (`!= #000000`), curated non-muddy secondary/tertiary, hue-tinted secondary ink, `>= 4.5:1` contrast.
- [ ] **Typography:** `Google Sans Flex` (`gflex_variable.ttf`) with role-specific variable axes (`opsz`, `ROND`, `wdth`, dark `GRAD -25`) + `"tnum"` on every live/aligned number; clean reflow at `font_scale 1.5` (`FlowRow`, weights).
- [ ] **Wide/Desktop (`>= 840.dp`):** Rows bounded (`<= 680.dp`) or split into `ListDetail` with illustrated empty-detail state; rail `<= 7` items (no scroll); desktop hovers & keyboard focus live.
- [ ] **Motion:** No data/alpha overshoot; transforms in `graphicsLayer`; velocity preserved on interrupt; loops stop when `animationsEnabled()` is false; software back arrow and hardware/system Back play the exact same `NavDisplay` pop animation; verified frame-by-frame.

Sketch new screens in [M3E Canvas](https://lnkiai.github.io/m3e-canvas/).

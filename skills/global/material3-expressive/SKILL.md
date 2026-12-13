---
name: material3-expressive
description: "Material 3 Expressive craft for any platform: shape and icon identity, motion roles, expressive components, haptics, container transforms. Use for Material-styled screens."
---

# Material 3 Expressive (platform-agnostic)

Pair with `ui-design-taste` (which owns the design brief, OKLCH canvas/ink/contrast, Google Sans Flex axes, anti-slop layout, `>=840dp` panes, and 4-state critique). This skill adds Material 3 Expressive (M3E) shape, motion, component, and container-transform craft. Android/CMP Compose APIs (`AppTheme`, MaterialKolor, `AppMotion`, `SharedTransitionLayout`, SplashScreen, `adb screenrecord`): `material3-expressive-android` (linked by `scripts/link-project.sh --profile android`). Project tokens in `.agents/rules/project.md` / `.agents/DESIGN.md` win.

References (load when needed): [color-and-typography.md](references/color-and-typography.md) (domain seed + per-slot `Google Sans Flex` recipes, multi-hue containers) · [spatial-and-desktop.md](references/spatial-and-desktop.md) (width classes, spatial primitives, signature surfaces, desktop/tray spec) · [material-library-lessons.md](references/material-library-lessons.md) (research-backed M3E lessons). Craft inspiration: [m3e.c5inco.dev](https://m3e.c5inco.dev/), [c5inco/Mesh](https://github.com/c5inco/Mesh), [rock3r/android-ux-skills](https://github.com/rock3r/android-ux-skills); sketch in [M3E Canvas](https://lnkiai.github.io/m3e-canvas/).

## 1. Shape & Icon Identity
- Cards `24dp` (large), sheets/hero `28–32dp`, pills small. Grouped lists: `SegmentedItemShape` (`24dp` outer, `4dp` inner, `2dp` gap) instead of dividers.
- State-driven morph pairs, never cross-fades: button press morph, pill ↔ squircle on select, circle → rounded-square toggle, FAB → sheet. Connected button groups use leading/trailing connected shapes.
- Each domain entity (ticker, agent, collection, status) gets a deterministic `(expressive shape, container tone)` pair from the M3E library (cookie, clover, burst, gem, sunny…); asymmetric shapes for hierarchy.
- Icons: `Icons.Rounded`/filled when selected, `Outlined` unselected; no emoji.

## 2. Motion Roles & Judgement
| Role | What moves | Tier |
| --- | --- | --- |
| Data | values (count, %, progress end) | critically damped; never overshoots a value it doesn't have |
| Container | toggles/icons; cards, dialogs, sheets, list placement; full-screen transforms | `fastSpatial` · `defaultSpatial` · `slowSpatial` (gentle bounce ok) |
| Effects | alpha, colour, tint, scrim, elevation, desktop hover | `fastEffects` · `defaultEffects`; never past 0 or 1 |
| Scrub | predictive back, sheet drag | follow the finger; hand off release velocity |
| Ambient | decorative loop | `drift`: linear `60s`, paused off-screen and under reduced motion |
| Stagger | first-open list cascade | `<=180ms` total, `40ms` step, `120ms` cap, first open only |

- Springs from the theme motion scheme for state changes; tweens only for scrub/drift/stagger. Spatial springs may overshoot geometry; effects springs NEVER overshoot opacity/colour.
- Transforms (scale/translation/rotation/alpha) on the compositor layer, not layout; grow from the anchor edge; desktop hover changes effects only.
- Reduced motion: stop loops and wavy motion, swap travel for short fades, carry meaning in colour/text/icon too.
- Selection pop `1.25f` then medium-bouncy settle; press `0.96f`. Never `animateContentSize` on an elevated card/container itself (F-006, animate its content).
- rock3r judgement: frequency sets the ceiling (T-009: 100+ taps/day -> press morph only; tens -> fast; rare -> delight; no animation beats the wrong one); correction != celebration (T-027: undo plainer, faster, reject haptic); never gate input on animation (T-012); motion starts on the input frame (T-023) and keeps velocity when interrupted; exits only fade (T-010); back retraces forward (T-024); every Back (in-app arrow, hardware/3-button, predictive gesture) plays the identical reversed transition. Judge jank on release builds only (F-009).

## 3. Expressive Components & Haptics
- `LinearWavyProgressIndicator` / `CircularWavyProgressIndicator`: one style per screen (not per state), visible amplitude, flat only with animations off; plain variant in calm/work apps. `LoadingIndicator` only after `~400ms`.
- `FloatingToolbar`: `<=5` actions, `16dp` margin, bottom padding additive to the system inset. `SplitButtonLayout` for primary + menu; `ButtonGroup` for related actions.
- One hero motion per screen. Initial state unknown, so empty states (shape + expressive headline + warm copy) never flash on open; stale data `0.6` alpha, `0.15` saturation + plain reason.
- FAB: small extended on list screens; medium/large only for a single-job screen. Form submit full-width medium height; inline field errors; irreversible deletes confirm in an error-role dialog. Pin busy repeated-input controls and readouts; only secondary details scroll.
- Haptics (pair with motion, lighter when frequent): `SegmentTick` add, `Reject` undo, `GestureThresholdActivate`/`GestureEnd` drags, `Confirm` done.

## 4. Container Transform (card -> screen)
1. Shared bounds (`sharedBounds`) are the outermost layer; key pieces (title, score, artwork) use `sharedElement`, one twin per side, unique `originKey` per source (never a duplicate key on one side).
2. `ScaleToBounds(FillWidth, TopCenter)` so text never reflows mid-flight.
3. Bounds critically damped (~450 ms); back/pop ~260 ms.
4. Keep the source list visible behind (near-opaque fade in, late fade out); non-shared chrome `fadeOut(70ms)`.
5. Pass summary data with navigation so the destination renders on frame 1.
6. Overlay corners animate card radius -> `0`; pure fade under reduced motion.
7. Grow FAB/card into the surface it opens; prefer continuous spatial transitions to page jumps.
8. Matching reverse pop: every Back plays the same transform reversed; never disable shared transforms on back.

Verify by recording on device/browser and reviewing frame by frame, then run the `ui-design-taste` §5 critique.

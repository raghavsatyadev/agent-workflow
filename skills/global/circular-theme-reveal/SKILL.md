---
name: circular-theme-reveal
description: >-
  1000 ms soft-edged (36px/36dp) 3-leg circular light/dark theme reveal from the tapped
  toggle on Web (View Transitions API + CSS radial mask) and Compose (GraphicsLayer + DstOut
  radial mask), with reduced-motion bypass, re-entrant tap safety, and video verification.
  Use when adding, porting, or tuning a circular light/dark theme switch animation.
---

# Circular Theme Reveal

Uncover the new theme inside a soft-edged circle expanding from the center of the tapped theme toggle (never the screen center).

## Spec (identical on every platform)

- **Soft edge:** `36px` (Web) / `36dp` (Compose) blurred radial seam — never a sharp `clip-path` / `clipPath`.
- **Target radius `R`:** `hypot(max(cx, width - cx), max(cy, height - cy)) + feather` (so the blurred band clears the farthest corner).
- **Duration & 3-leg sine curve (`1000 ms` total, fractions of `R`):**
  - `0–300 ms`: `0.00 → 0.10 R` (`EaseOutSine`: `sin(u * π / 2)`) — gentle grow out of toggle
  - `300–550 ms`: `0.10 → 0.08 R` (`EaseInOutSine`: `(1 - cos(u * π)) / 2`) — small soft glide back
  - `550–1000 ms`: `0.08 → 1.00 R` (`EaseInOutSine`) — smooth sweep to corner, calm landing
  - Every turning point is at rest: no spring overshoot past the corner, no wobble.
- **No content distortion:** never scale, zoom, or cross-fade content underneath — only the mask moves.
- **Instant swap (no reveal):** when `prefers-reduced-motion: reduce` / `MotionDurationScale <= 0f`, when the API is unsupported, or when target theme already matches the visible theme.
- **Re-entrant taps:** a second tap mid-reveal cancels/replaces the active reveal cleanly (no flash, leftover overlay, or half-masked frame baked into the next snapshot).

## Implementation

First check if the stack has an open-source circular reveal helper worth reusing.

### Web (View Transitions API + CSS radial mask)
- Register `@property --vt-r { syntax: "<length>"; inherits: false; initial-value: 0px; }` and disable default `::view-transition-{group,image-pair,old}(root)` animations (`old` `z-index: 1`, `new` `z-index: 2`, `mix-blend-mode: normal`, `object-fit: none`, `object-position: top left`).
- Suppress child CSS transitions during the switch via `.theme-switching * { transition: none !important; }`.
- Generate a 96-sample CSS `linear(...)` string for the 3-leg curve and animate `--vt-r` from `0px` to `${R}px` on `::view-transition-new(root)` with:
  `mask-image: radial-gradient(circle at ${cx}px ${cy}px, #000 calc(var(--vt-r) - 36px), transparent var(--vt-r))`.
- Use the toggle's `getBoundingClientRect()` center, call `activeVt.skipTransition()` on rapid re-taps, guard with a sequence counter + fallback timer (`REVEAL_MS + 400`) for hidden tabs, and clean up on `vt.finished`.

### Compose (Android / Desktop / CMP)
- Keep in one reusable `ThemeReveal.kt`: `ThemeRevealHost(themeKey)` at app root (inside the theme), `LocalThemeReveal`, and `rememberThemeRevealTrigger()` attached to each theme button.
- **Record on demand only:** call `layer.record { drawContent() }` only when capturing a switch, never every frame (avoids freezing Compose Desktop redraws/tickers).
- Capture `layer.toImageBitmap()`, switch theme, wait for `snapshotFlow { themeKey() }.first { it != before }` (1 s timeout), then animate `progress` `0f → 1f` with:
  `keyframes { durationMillis = 1000; 0.10f at 300 using EaseOutSine; 0.08f at 550 using EaseInOutSine; 1f at 1000 using EaseInOutSine }`.
- Draw the old-theme bitmap inside `withSaveLayer` and punch out the circle with `Brush.radialGradient(..., blendMode = BlendMode.DstOut)` (when `r <= featherPx`, fade center alpha `r / featherPx` to avoid an initial pop; when `r > featherPx`, solid black to `(r - featherPx) / r`, transparent at `1f`).
- Translate window coordinates (`origin = triggerCenterInWindow - hostPositionInWindow`) so toggles inside sheets/popups work; guard rapid taps with a `generation` counter and cancel previous `Job`.

## Verification (video, not screenshots)
- Record both directions (`light → dark`, `dark → light`) into `tmp/` (`adb shell screenrecord` on Android, window capture on desktop, browser recording on web).
- Inspect frame-by-frame around the toggle: confirm origin at toggle center, grow → soft glide back → smooth sweep, soft 36px/36dp edge, no flash, no end jump, no leftover overlay, and clean rapid double-tap recovery.

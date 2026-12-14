---
name: circular-theme-reveal
description: "1000 ms soft-edged (36px/36dp) 3-leg circular light/dark theme reveal from the tapped toggle, for Web (View Transitions + radial mask) and Compose (GraphicsLayer + DstOut)."
---

# Circular theme reveal

The new theme appears inside a soft-edged circle growing from the centre of the tapped toggle (never the screen centre). Check first for a reusable open-source reveal helper in the stack.

## Spec (all platforms)

- **Dark / Light only (no "Follow System"):** Offer Light and Dark explicitly (default `DARK` on first launch; coerce any legacy stored `"SYSTEM"` / `"follow_system"` / `"auto"` value safely to `DARK` on read). Do not attach live `prefers-color-scheme` JS listeners or `isSystemInDarkTheme()` defaults.
- **Edge:** `36px` (Web) / `36dp` (Compose) blurred radial seam; never a sharp `clip-path` / `clipPath`.
- **Radius `R`:** `hypot(max(cx, width - cx), max(cy, height - cy)) + feather` (band clears the farthest corner).
- **Curve (`1000 ms`, fractions of `R`):**
  - `0–300 ms`: `0.00 → 0.10 R`, `EaseOutSine` `sin(u * π / 2)` (grow out of toggle)
  - `300–550 ms`: `0.10 → 0.08 R`, `EaseInOutSine` `(1 - cos(u * π)) / 2` (soft glide back)
  - `550–1000 ms`: `0.08 → 1.00 R`, `EaseInOutSine` (sweep to corner, calm landing)
  - Every turn at rest: no spring overshoot past the corner, no wobble.
- Only the mask moves: never scale, zoom or cross-fade content.
- **Instant swap** when `prefers-reduced-motion: reduce` / `MotionDurationScale <= 0f`, the API is unsupported, or the target theme is already visible.
- **Re-entrant taps:** a second tap mid-reveal cancels/replaces cleanly (no flash, leftover overlay, or half-masked frame baked into the next snapshot).

## Web (View Transitions API + CSS radial mask)

- Register `@property --vt-r { syntax: "<length>"; inherits: false; initial-value: 0px; }`; disable default `::view-transition-{group,image-pair,old}(root)` animations (`old` `z-index: 1`, `new` `z-index: 2`, `mix-blend-mode: normal`, `object-fit: none`, `object-position: top left`).
- Suppress child transitions: `.theme-switching * { transition: none !important; }`.
- Build a 96-sample CSS `linear(...)` for the curve; animate `--vt-r` `0px` → `${R}px` on `::view-transition-new(root)` with `mask-image: radial-gradient(circle at ${cx}px ${cy}px, #000 calc(var(--vt-r) - 36px), transparent var(--vt-r))`.
- Origin from the toggle's `getBoundingClientRect()` centre; `activeVt.skipTransition()` on rapid re-taps; sequence counter + fallback timer (`REVEAL_MS + 400`) for hidden tabs; clean up on `vt.finished`.

## Compose (Android / Desktop / CMP)

- **Use `AppKit` (`com.github.raghavsatyadev.AppKit`)** instead of copying `ThemeReveal.kt` per repo: `:theme-reveal` (pure `compose.foundation`/`compose.ui`, zero Material3 — works on Wear OS too) provides `AppThemeMode`, `ThemeRevealHost(themeKey)`, `LocalThemeReveal`, `rememberThemeRevealTrigger()`, and `SystemBarsFollow`; `:theme-ui` adds `ExpressiveThemeToggleButton` (home top-right) and `ExpressiveThemeSwitchRow` (Settings), both wired to circular reveal from the control's window centre.
- **Record on demand only:** `layer.record { drawContent() }` only when capturing a switch, never every frame (freezes Compose Desktop redraws/tickers).
- Capture `layer.toImageBitmap()`, switch theme, wait `snapshotFlow { themeKey() }.first { it != before }` (1 s timeout), animate `progress` `0f → 1f` with `keyframes { durationMillis = 1000; 0.10f at 300 using EaseOutSine; 0.08f at 550 using EaseInOutSine; 1f at 1000 using EaseInOutSine }`.
- Draw the old-theme bitmap in `withSaveLayer`, punch the circle with `Brush.radialGradient(..., blendMode = BlendMode.DstOut)`: `r <= featherPx` → centre alpha `r / featherPx` (no initial pop); `r > featherPx` → solid black to `(r - featherPx) / r`, transparent at `1f`.
- `origin = triggerCenterInWindow - hostPositionInWindow` so toggles in sheets/popups work; `generation` counter + cancel the previous `Job` on rapid taps.

## Verify with video, not screenshots

Record `light → dark` and `dark → light` into `tmp/` (`adb shell screenrecord`, desktop window capture, browser recording). Step frames near the toggle: origin at toggle centre, grow → glide back → sweep, soft 36px/36dp edge, no flash, no end jump, no leftover overlay, clean rapid double-tap recovery.

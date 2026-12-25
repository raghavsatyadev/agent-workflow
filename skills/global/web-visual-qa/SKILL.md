---
name: web-visual-qa
description: "Rendered and real-device QA of any website: viewport x font-scale x theme matrix, true overflow/sticky audit, pixel contrast over imagery, runtime checks, optional Lighthouse."
---

# Web visual QA

Proves a site works on screen. Static code rules: run `web-review` first. Taste/critique:
`ui-design-taste`. Scripts for §4, §5, §7: [references/browser-audits.md](references/browser-audits.md).

## 1. Never trust headless Playwright alone

Headless `scrollWidth` can pass while real mobile Chrome clips edges, drags sideways on a hard fling,
loses `position: sticky` or ignores `env(safe-area-inset-*)`. Every run pairs:

1. **Automated multi-viewport checks** (Playwright or any headless driver).
2. **Real mobile Chrome** (headless emulator via `emu up` from `headless-emulator`, a phone, or
   `AndroidWorld` MCP / `android-device-test`, always with an explicit `serial`):
   `adb -s <serial> reverse tcp:8124 tcp:8124`, open `http://localhost:8124`. Then:
   - real touch scroll, fling hard left/right at every section: no sideways move or edge gaps;
   - scroll to bottom and back: sticky headers stay put, nothing hides under URL bar or notch;
   - toggle dark/light and font size (note the original:
     `adb -s <serial> shell settings get system font_scale`; then
     `adb -s <serial> shell settings put system font_scale 1.3` / `1.5` / `2.0`), reload;
   - open menus, dialogs, tabs, and the keyboard on a form field.

No real mobile browser: say so and mark mobile **unverified**. Never call a site mobile-ready from Playwright alone.

## 2. Prepare

1. Serve the real build (never `file://`): `npx -y serve -l tcp://127.0.0.1:8124 .` (supports HTTP
   `Range` for `<video>`), or `python -m http.server 8124 --bind 127.0.0.1` (`python`, not `python3`,
   which hits the Microsoft Store stub on Windows; no `Range`, so `<video>` seeking breaks).
2. Captures and scripts in project `tmp/` (gitignored), never source folders.
3. Deterministic hooks only if the project wants them: `?p=<0..1>`, `?screenshot=1` (no smoothing,
   wait for images + `document.fonts.ready`, two rAF ticks), `?reducedMotion=1`.
4. `START_SERVICES="chrome"` (or `"chrome androidworld"`) in `agent-kit.env` auto-launches Chrome's
   main profile (if not running) and headless `AndroidWorld --mcp` on `SessionStart`; a running
   Chrome is attached via `cua-driver` `browser_prepare` (`strategy: {"kind": "existing_profile"}`).

## 3. Matrix

| Axis | Values |
| --- | --- |
| Viewport (px) | `320`, `360`, `384`, `412`, `560–768` (plus `±1px` around every parsed CSS `@media` width), `1280×800` (fold), `1366×768`, `1440×900`, `1920×1080` (ultrawide `max-width` cap) |
| Theme | Light, Dark (`prefers-color-scheme` and the site toggle) |
| Font scale | `100%`, `130–150%` (root `21–24px`), `200%` (root `32px`, WCAG 1.4.4) |
| Motion | default, `prefers-reduced-motion: reduce` |

Full matrix on home and every distinct template; others at `320`, `412`, `1440×900` both themes.
Capture first screen + full page per cell and look at them unanchored, like a first-time visitor.

## 4. Overflow & sticky

Run the IIFE from the reference at every cell, after load and after scrolling to the bottom. Pass:
`scrollWidth <= clientWidth` on `html`, `body`, `header`, `main`, `section`, `footer`; nothing visible
outside `[0, clientWidth]` except in a deliberate scroller; each sticky element at its expected `top`
with empty `breakers` (`overflow: hidden|auto|scroll` ancestors break sticky; `clip` does not); no
text collisions or clipped words. Passing only via `overflow-x: hidden` on `html`/`body` is a fail:
find the real element; prefer `overflow-x: clip`.

## 5. Pixel contrast & transition boundaries

Text over imagery: median and worst-15% pixels `>= 4.5:1` (large/UI `>= 3.0:1`), plus bottom-line and
`3×2` grid cells; capture each transition seam. Protocol in the reference. Look at every screenshot
yourself; a script pass is not a visual pass.

## 6. Interactive & runtime

Real input (Playwright `page.keyboard`/`touchscreen`, or the device):

- Zero console errors, page errors, failed requests (`4xx`/`5xx`, mixed content); log `page.on('console'|'pageerror'|'requestfailed'|'response')`.
- Every `<img>` `naturalWidth > 0` (lazy ones after scrolling); no broken `poster`, `srcset`, favicon,
  OG image. With `objectFit === 'fill'`: `Math.abs((naturalWidth / naturalHeight) / (r.width / r.height) - 1) <= 0.05`. Verify `object-fit: cover` crops preserve key subjects (`objectPosition`) across aspect ratios, and inspect exact frame `0` of every `<video>` before choosing its `poster`.
- **Fold, hit-test, no-JS & scroll-walk gates:** at `1280×800` verify hero headline + lead + primary CTA fit above the fold; at `1920px` verify `max-width` caps measure/grids; run 5-point `elementFromPoint` (center + 4 inset corners) on visible interactive controls to catch invisible overlays/sticky bars covering clicks; verify a full-page **no-JS** render has no permanently invisible `.reveal` blocks; at `375px` verify active input + primary result stay visible while editing; step-scroll `0.25–0.5` viewports (no 2 consecutive wordless half-screens, no resting step showing only cut fragments, `>= 40px` gap between consecutive product frames); at `320px` + `200%` text verify prices/numbers never split mid-token.
- **Regression check:** compare screenshots side-by-side against the prior run so checklist fixes never flatten visual hierarchy.
- Modals, lightboxes, palettes, shortcuts (`Ctrl+K`/`Cmd+K`, `Esc`, arrows) open, trap focus, close, return focus; on mobile, verify browser/hardware Back (`popstate`) closes full-screen lightboxes and modals without leaving the page.
- **Playwright video recording on Windows:** launch with `--force-device-scale-factor=1`, `--window-size=W,H`, `device_scale_factor=1`, and even dimensions (`412x916`, not `915`); inspect exact frame `0.0s` for `#808080` grey-canvas padding and trim/normalize to BT.709 H.264 `yuv420p` (`+faststart`).
- Tabs/filters change content and URL/state; carousels take swipe **and** arrows; skip link works;
  `Tab` order logical, focus never under a sticky bar.
- Theme persists across reload, follows system on first load, no flash; after a manual toggle
  `<meta name="theme-color">` and root `color-scheme` match (static `media` tags only track the OS).
- Videos/canvases pause off-screen and in hidden tabs, stop under reduced motion.
- Forms: inline validation, focusable errors, autofill and paste work.

## 7. Lighthouse (optional)

Command and targets (a11y/best-practices/SEO `>= 95`, performance `>= 90`) in the reference. Never replaces §1, §4, §5.

## 8. Report and clean up

1. Per finding: matrix cell, evidence path in `tmp/`, `P0`/`P1`/`P2`/`Nit` (web-review scale); state what a real mobile browser verified.
2. Fix, re-run failing cells plus one neighbour each.
3. Stop temp servers; `adb -s <serial> reverse --remove tcp:8124` (never `--remove-all`, it drops
   other tools' forwards); restore font scale
   (`adb -s <serial> shell settings put system font_scale <original>`, `1.0` default on emulators) and
   theme; `emu down` if started; remove stray captures; nothing QA-only in the production bundle.

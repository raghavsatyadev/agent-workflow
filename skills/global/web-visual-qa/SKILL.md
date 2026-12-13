---
name: web-visual-qa
description: Rendered visual, browser, responsive, parallax, contrast, and real-device QA of any website. Multi-viewport Playwright captures paired with real mobile Chrome verification, viewport × font-scale × theme matrix, true overflow and sticky audit, pixel-contrast checks over imagery, interaction and runtime audit, optional Lighthouse gate. Use when verifying how a site actually renders, scrolls, themes, or behaves on a phone.
---

# Web visual QA

Rendered verification of a site on real browsers. Code-level rules (semantics, ARIA, SEO, security)
live in the global `web-review` skill; run it first for a static pass. Visual taste and critique come
from `ui-design-taste`. This skill proves the result actually works on screen.

## 1. Rule #1: never trust headless Playwright alone

Headless Chromium on a desktop viewport is a smoke test. Playwright's `documentElement.scrollWidth`
can pass while real mobile Chrome clips edges, drags the page sideways on a hard fling, loses
`position: sticky`, or ignores `env(safe-area-inset-*)`. Every QA run must pair:

1. **Automated multi-viewport checks** (Playwright or any headless driver) for speed and
   repeatability.
2. **Real mobile browser verification**: real Android Chrome on a headless emulator or a real phone,
   with the dev server forwarded via `adb reverse` (`adb -s <serial> reverse tcp:8124 tcp:8124`, then
   open `http://localhost:8124` on the device; use `emu up` from the `headless-emulator` skill, or
   the `AndroidWorld` MCP / `android-device-test` flows, always with an explicit `serial`). On it:
   - scroll with real touch and fling hard left/right at every section: the page must not move
     sideways or reveal edge gaps;
   - scroll to the bottom and back: sticky headers stay at the top, nothing jumps or hides under the
     URL bar or notch;
   - toggle system dark/light theme and font size (note the original first with
     `adb -s <serial> shell settings get system font_scale`, then
     `adb -s <serial> shell settings put system font_scale 1.3` / `1.5` / `2.0`) and reload;
   - open menus, dialogs, tabs, and the keyboard on a form field.

If no real mobile browser is available, say so in the report and mark mobile as **unverified**. Never
report a site as mobile-ready from Playwright alone.

## 2. Prepare

1. Serve the real build so fonts and assets load. Prefer `npx -y serve -l tcp://127.0.0.1:8124 .`
   (loopback-bound, supports HTTP `Range` for `<video>`), or `python -m http.server 8124 --bind 127.0.0.1`
   (use `python`, not `python3`, which hits the Microsoft Store stub on Windows; no `Range`, so `<video>`
   seeking breaks). Avoid `file://`.
2. Keep captures and scripts in the project's `tmp/` (ensure `/tmp/` is gitignored); never in source
   folders.
3. Prefer deterministic hooks when the page has scroll-driven or animated scenes: `?p=<0..1>`
   progress, `?screenshot=1` (disable smoothing, wait for images and `document.fonts.ready`, then
   two rAF ticks), `?reducedMotion=1`. Add them only if the project already wants them.
4. **Chrome main profile (`cua-driver`) & AndroidWorld auto-start:** Projects with `START_SERVICES="chrome"` (or `"chrome androidworld"` when pairing with real mobile Chrome) in `agent-kit.env` automatically launch Google Chrome's main user profile (only when Chrome is not already running) and headless `AndroidWorld --mcp` on `SessionStart` in Claude Code and Antigravity / T3 Code. If Chrome is already running, `cua-driver` attaches directly via `browser_prepare` (`strategy: {"kind": "existing_profile"}`).

## 3. Viewport × font-scale × theme matrix

| Axis | Values |
| --- | --- |
| Viewport (px) | `320`, `360`, `384`, `412`, one width inside `560–768` (breakpoint seams, check each seam ±1px), `1366×768` (short laptop), `1440×900` |
| Theme | Light, Dark (`prefers-color-scheme`, and the site's own toggle) |
| Font scale | `100%`, `130–150%` (root `21–24px`), `200%` (root `32px`, WCAG 1.4.4), or browser/OS font size |
| Motion | default, `prefers-reduced-motion: reduce` |

Run the full matrix on the home page and every distinct template; spot-check the rest at `320`,
`412`, `1440×900` in both themes. At each cell capture the first screen and the full page, then look at
the images directly, unanchored (no pre-reading of the code), the way a first-time visitor would.

## 4. True overflow & sticky audit

Run in the page context at every matrix cell, after load and again after scrolling to the bottom:

```js
(() => {
  const w = document.documentElement.clientWidth;
  const name = e => e.tagName.toLowerCase() + '.' + (e.getAttribute('class') || '');
  const over = [...document.querySelectorAll('html,body,header,main,section,footer')]
    .filter(e => e.scrollWidth > e.clientWidth + 1).map(name);
  const scroller = e => /(auto|scroll)/.test(getComputedStyle(e).overflowX);
  const outside = [...document.querySelectorAll('body *')].filter(e => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || !r.height || s.visibility === 'hidden' || s.display === 'none') return false;
    if (s.clipPath === 'inset(50%)' || e.matches('.sr-only,.visually-hidden')) return false;
    if (!(r.left < -1 || r.right > w + 1)) return false;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
      if (scroller(p)) return false;              // intentional horizontal scroll container
    return !e.closest('[data-scroller],pre,table,.carousel');
  }).slice(0, 20).map(name);
  const stuck = [...document.querySelectorAll('body *')]
    .filter(e => getComputedStyle(e).position === 'sticky').map(e => {
      const breakers = [];                        // overflow hidden|auto|scroll breaks sticky; clip does not
      for (let p = e.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if ([s.overflow, s.overflowX, s.overflowY].some(v => /hidden|auto|scroll/.test(v))) breakers.push(name(p));
      }
      return { el: name(e), top: e.getBoundingClientRect().top, breakers };
    });
  return { w, over, outside, stuck };
})()
```

The snippet is an IIFE: paste it into DevTools or pass it to Playwright `page.evaluate(...)`. It skips
zero-size and visually-hidden elements (`.sr-only`, `clip-path: inset(50%)`) and descendants of
`overflow-x: auto|scroll` containers, so noise does not fill the 20-item cap.

Pass when: `scrollWidth <= clientWidth` on `html`, `body`, `header`, `main`, `section`, `footer`; no
visible descendant lies outside `[0, clientWidth]` except inside a deliberate inner scroller; every
`position: sticky` element reads its expected `top` (usually `0`) after scrolling and has an empty
`breakers` list (an ancestor with `overflow: hidden|auto|scroll` breaks sticky; `clip` does not); no text
collisions or clipped display words. A page that only "passes" because `html`/`body` use
`overflow-x: hidden` is a failure: find the real overflowing element. Prefer `overflow-x: clip`.

## 5. Pixel-contrast & transition-boundary QA

Skimming misses low-contrast small text and partial overlaps with imagery. For every text block over
a photo, gradient, video, or parallax plane:

1. Capture the page, extract each visible text box (`getBoundingClientRect`) with its computed colour,
   font size and weight, and sample the **rendered pixels behind it** in the screenshot. The box from
   `getBoundingClientRect()` also contains the text's own glyph pixels, so capture a paired background
   shot with the text temporarily `color: transparent` (or mask out glyph-coloured pixels) before
   measuring the median and worst-15%.
2. Compute WCAG contrast of the text colour against the sampled background: **median** and
   **worst-15% pixels** both `>= 4.5:1` for body/small text and `>= 3.0:1` for large text (`>= 24px`, or
   `>= 18.66px` bold) and UI. Also check the **bottom-line** (last 30% of the box) and each cell of a
   `3×2` grid, because a busy edge (horizon, treeline, bright prop) often fails only there.
3. Run on desktop `1440×900` and `1366×768`, and on mobile in both themes. Fix and re-run until green.
4. **Transition boundaries:** for scroll-driven, wipe, parallax, or section-swap effects, capture the
   cover (top), just before and at each seam, mid-wipe (`25%`, `50%`, `95%`), mid-page, and footer. No
   flash of the next scene before its wipe, no culling pops, no text sitting on a bright seam, visible
   depth between early and late captures.
5. Look at every screenshot yourself. A script pass is not a visual pass.

## 6. Interactive & runtime audit

Drive the page with real input (Playwright `page.keyboard`/`touchscreen`, or the real device):

- Zero console errors/warnings, uncaught page errors, and failed network requests (`4xx`/`5xx`,
  blocked mixed content); log `page.on('console'|'pageerror'|'requestfailed'|'response')`.
- Every `<img>` has `naturalWidth > 0` once loaded (also lazy ones after scrolling); no broken
  `poster`, `srcset`, favicon, or OG image. No distortion: when `objectFit === 'fill'`,
  `Math.abs((naturalWidth / naturalHeight) / (r.width / r.height) - 1) <= 0.05`.
- Every modal, command palette, and keyboard shortcut (`Ctrl+K`/`Cmd+K`, `Esc`, arrows) opens, traps
  focus, closes, and returns focus to the trigger.
- Every tab/filter switcher changes content and the URL/state where applicable; deck/carousel responds
  to swipe **and** arrow keys; skip link works; full-page `Tab` order is logical and the focused
  element is never hidden under a sticky bar.
- Theme toggle persists across reload and follows system theme on first load, with no flash of the
  wrong theme. After a manual toggle, `<meta name="theme-color">` and the root `color-scheme` match the
  active theme (static `media="(prefers-color-scheme: ...)"` tags only track the OS preference).
- Videos and animated canvases pause when off-screen and in a hidden tab, and stop under
  `prefers-reduced-motion: reduce`.
- Forms: validation messages appear inline, errors are focusable, autofill and paste work.

## 7. Optional Lighthouse gate

When Node is available and the user wants a score:

```bash
mkdir -p tmp
npx -y lighthouse http://localhost:8124 --chrome-flags="--headless" \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output-path=tmp/lighthouse.json --quiet
```

Targets: accessibility `>= 95`, best-practices `>= 95`, SEO `>= 95`, performance `>= 90` on mobile
emulation (LCP `<= 2.5s`, CLS `<= 0.1`, TBT low). Report failing audits by id, not the whole JSON. A
green Lighthouse does not replace §1, §4, or §5.

## 8. Report and clean up

1. List per finding the matrix cell (viewport, theme, font scale, motion), evidence path in `tmp/`, and
   severity as `P0`/`P1`/`P2`/`Nit` (same scale as `web-review`). State what was verified on a real
   mobile browser and what was not.
2. Fix, then re-run the failing cells and one neighbour of each.
3. Before finishing: stop temporary servers, `adb -s <serial> reverse --remove tcp:8124` (never bare
   `--remove-all`, it drops other tools' forwards), restore the device font scale to the value you noted
   (`adb -s <serial> shell settings put system font_scale <original>`; `1.0` by default on emulators) and theme, `emu down` if started, and delete stray captures
   from source folders and keep nothing QA-only in the production bundle.

# Browser audit scripts

> Read when: running the overflow/sticky audit (§4), pixel-contrast QA (§5) or the Lighthouse gate (§7) of `web-visual-qa`.

## Overflow & sticky IIFE

Run at every matrix cell, after load and again after scrolling to the bottom. Paste into DevTools or
pass to Playwright `page.evaluate(...)`.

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

It skips zero-size and visually-hidden elements (`.sr-only`, `clip-path: inset(50%)`) and
descendants of `overflow-x: auto|scroll` containers, so noise does not fill the 20-item cap.

## Pixel-contrast protocol

For every text block over a photo, gradient, video or parallax plane:

1. Capture, extract each visible text box (`getBoundingClientRect`) with computed colour, size and
   weight, and sample the **rendered pixels behind it**. The box includes the glyph pixels, so take a
   paired background shot with the text `color: transparent` (or mask glyph-coloured pixels) before
   measuring.
2. WCAG contrast vs sampled background: **median** and **worst-15% pixels** both `>= 4.5:1`
   body/small text, `>= 3.0:1` large text (`>= 24px`, or `>= 18.66px` bold) and UI. Also check the
   **bottom-line** (last 30% of the box) and each cell of a `3×2` grid; busy edges (horizon,
   treeline, bright prop) often fail only there.
3. Desktop `1440×900` and `1366×768`, plus mobile, both themes. Fix and re-run until green.
4. **Transition boundaries** (scroll-driven, wipe, parallax, section swap): capture cover (top), just
   before and at each seam, mid-wipe (`25%`, `50%`, `95%`), mid-page, footer. No flash of the next
   scene before its wipe, no culling pops, no text on a bright seam, visible depth early vs late.

## Lighthouse gate (optional, when Node is available and a score is wanted)

```bash
mkdir -p tmp
npx -y lighthouse http://localhost:8124 --chrome-flags="--headless" \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output-path=tmp/lighthouse.json --quiet
```

Targets: accessibility `>= 95`, best-practices `>= 95`, SEO `>= 95`, performance `>= 90` on mobile
emulation (LCP `<= 2.5s`, CLS `<= 0.1`, TBT low). Report failing audits by id, not the JSON. Green
Lighthouse never replaces real-device, overflow or contrast checks.

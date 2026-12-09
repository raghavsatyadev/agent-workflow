---
name: web-review
description: Code review of any website or web app (HTML, CSS, JS/TS, React/Vue/Svelte) across fluid layout and zero overflow, WCAG 2.2 AA accessibility, motion and touch craft, typography and contrast, media and Core Web Vitals, SEO and security, and content restraint. Outputs terse P0/P1/P2/Nit findings with file:line. Use for website code reviews, UX / a11y / SEO / performance audits, or "check if this website is perfect". Pair with web-visual-qa for rendered checks.
---

# Web review

Static code audit of a site against a fixed rule sheet. Rendered, real-device, and pixel checks
belong to the global `web-visual-qa` skill; visual taste (palette, type pairing, anti-slop) belongs
to the global `ui-design-taste` skill. Never review from memory: the rules live in
`references/guidelines.md` and work fully offline (Vercel Web Interface Guidelines, WCAG 2.2 AA,
Core Web Vitals, SEO/security, and frontend-design hygiene in one sheet).

## 1. Scope

1. Read [references/guidelines.md](references/guidelines.md) once before reviewing.
2. Pick targets: files in the current diff, a path or glob the user named, or the whole site when asked
   ("check if this website is perfect"). Include `index.html`, global CSS, shared JS/TS, `robots.txt`,
   `sitemap.xml`, and the manifest alongside page files.
3. Find candidates with `rg -n` over the targets (patterns in §3), then read only the surrounding line
   ranges. Do not dump whole files.
4. Never edit during Pass 1 unless the user asked for fixes.

## 2. Audit the seven pillars

Check each pillar against the matching section of `references/guidelines.md`.

1. **Fluid layout & zero-overflow geometry:** `width: 100%; max-width: 100%` on page wrappers; zero
   negative inline margins widening `<main>`/`<section>`; grids use `minmax(0, 1fr)` or
   `minmax(min(100%, 16rem), 1fr)`; `min-width: 0` on flex/grid children holding text or media;
   `overflow-x: clip` (never `hidden`) so `position: sticky` survives; `env(safe-area-inset-*)` on
   full-bleed or fixed UI; fluid type uses `clamp()` with a readable floor, in `rem`.
2. **Accessibility & keyboard (WCAG 2.2 AA):** semantic HTML before ARIA; a single `<h1>` and no
   skipped levels; skip link; `<button>` for actions, `<a>` for navigation; icon buttons carry
   `aria-label`, decorative icons `aria-hidden="true"`; `:focus-visible` never clipped by sticky bars
   (`scroll-margin-top`/`scroll-padding-top`); `aria-live="polite"` for async updates; `44×44px`
   targets on coarse pointers; usable at `200%` text zoom; `user-scalable=no` banned;
   `prefers-contrast: more` handled.
3. **Motion & touch craft:** `prefers-reduced-motion: reduce` honoured; compositor-only
   `transform`/`opacity`/`clip-path`; **zero `transition: all`**; loops pause off-screen and in
   hidden tabs; `touch-action: manipulation`; `overscroll-behavior: contain` on dialogs/sheets; every
   swipe/drag has a keyboard and tap fallback.
4. **Typography, colour & contrast:** `color-scheme` plus a dynamic `<meta name="theme-color">`;
   WCAG `>= 4.5:1` text and `>= 3.0:1` large text/UI in light **and** dark; `tabular-nums` for
   numbers; `text-wrap: balance` on headings; real `…` and curly quotes; `<= 2–3` font families;
   zero text `< 13px` above the fold; direct human copy with no AI clichés. Defer palette and pairing
   judgement to `ui-design-taste`.
5. **Media, performance & Core Web Vitals (LCP/CLS/INP):** explicit `width`/`height` on
   `<img>`/`<video>`; `loading="lazy"` below the fold; `fetchpriority="high"` on the LCP hero;
   compressed `<video muted loop playsinline poster>` instead of GIFs; `<link rel="preconnect">` for
   asset origins; zero layout thrashing inside rAF/scroll handlers; every internal
   `href`/`src`/`srcset`/`poster`/`url()` exists on disk.
6. **SEO, metadata & security:** `<title>`, meta description, canonical, OpenGraph with exact image
   dimensions, valid JSON-LD; `noindex, nofollow` and sitemap exclusion for preview/sample routes;
   `rel="noopener noreferrer"` on external `target="_blank"`; zero unsafe `innerHTML` with
   untrusted input; zero hardcoded secrets.
7. **Content & visual restraint:** no decorative fake telemetry or badges masquerading as controls,
   no eyebrow kickers or `01/02` prefixes, no button walls or nested card cages, real data over
   placeholder copy.

## 3. Fast `rg` sweeps

```bash
rg -n 'transition:\s*all|transition-all|user-scalable|maximum-scale|outline:\s*(none|0)\b|outline-(none|0)\b' <targets>
rg -n '<(div|span)[^>]*(on[Cc]lick|@click|on:click)|innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML|\beval\(|new\s+Function\(' <targets>
rg -n 'target=[\x27\x22]_blank[\x27\x22]' <targets> | rg -v 'noopener'
rg -n -U --pcre2 '<img\b(?!(?=[^>]*\bwidth\b)(?=[^>]*\bheight\b))[^>]*>' <targets>
rg -n '100vh|overflow-x:\s*hidden|margin(-inline|-left|-right)?:\s*-' <targets>
rg -n 'prefers-reduced-motion|color-scheme|theme-color|canonical|application/ld\+json' <targets>   # absence is the finding
rg -n -i '(api[_-]?key|secret|token|password)\s*[:=]\s*[\x27\x22][^\x27\x22]{8,}' <targets>
```

Also verify referenced files exist on disk, preview/sample routes are `noindex` and absent from the
sitemap, and each page has exactly one `<h1>`. Patterns are single-quoted (`[\x27\x22]` = either quote) so they run unchanged in Bash and PowerShell 5.1. A hit is a lead, not a verdict: confirm in context.

## 4. Two-pass workflow

1. **Pass 1, deep audit:** run §2 and §3, then write findings in the output format below. Group by
   file, most severe first. Report absence findings (missing canonical, no reduced-motion block) once
   per site, not per page, unless a page overrides it.
2. **Fix (only if asked or the task is "make it perfect"):** apply the smallest edit per finding,
   keep files `<= 500` lines, and do not reformat unrelated code.
3. **Pass 2, verification:** re-run the sweeps and re-read each fixed range. Prefer a different
   provider or a fresh `delegate_task` reviewer (`cross-delegate` skill) for this pass, with the
   Pass 1 findings and the diff in its brief. Close with a one-line status per original finding:
   `fixed`, `wontfix` (reason), or `still open`.
4. Hand rendered verification to `web-visual-qa`; state in the report that this review was
   code-only.

## 5. Output format

Terse, adapted from the Vercel Web Interface Guidelines: group by file, `file:line` (clickable),
state the issue and the fix in a few words, no preamble. Severity first:

- **P0:** breaks use, leaks data, or ships secrets (unsafe `innerHTML`, hardcoded key, page not
  keyboard-operable, broken internal asset on a core route).
- **P1:** fails WCAG 2.2 AA or a Core Web Vitals target, horizontal overflow, missing
  `prefers-reduced-motion`, `transition: all`, indexable preview route.
- **P2:** polish a user would notice (dimension-less image below the fold, missing `tabular-nums`,
  weak copy, missing `theme-color`).
- **Nit:** taste or consistency.

```text
## src/Hero.tsx

P1 src/Hero.tsx:42 - icon button missing aria-label
P1 src/Hero.tsx:67 - transition: all → opacity, transform
P2 src/Hero.tsx:18 - <img> no width/height (CLS)
Nit src/Hero.tsx:5 - "..." → "…"

## src/Modal.tsx

P1 src/Modal.tsx:12 - missing overscroll-behavior: contain

## src/Card.tsx

✓ pass
```

End with one line: counts per severity, then `Code-only review; run web-visual-qa for rendered
and real-device checks.` Explain a finding only when the fix is not obvious.

## 6. Rules

- Cite the rule's source only when contested; the sheet is the authority.
- A rule that does not apply (no forms, static page without JS) is skipped silently, not marked passed.
- Never claim a page is "perfect" from code alone; contrast, overflow, and sticky behaviour need the
  rendered pass.
- This skill is public and carries no project facts; per-project exceptions belong in the project's
  `.agents/rules/project.md`.

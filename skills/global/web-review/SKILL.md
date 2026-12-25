---
name: web-review
description: "Static code review of any website/web app: fluid layout and overflow, WCAG 2.2 AA, motion, contrast, Core Web Vitals, SEO/security, content restraint. Terse P0/P1/P2/Nit findings."
---

# Web review

Static code audit against a fixed offline rule sheet,
[references/guidelines.md](references/guidelines.md) (Vercel Web Interface Guidelines, WCAG 2.2 AA,
Core Web Vitals, SEO/security, frontend hygiene). Rendered/real-device/pixel checks: `web-visual-qa`.
Visual taste: `ui-design-taste`. Never review from memory.

## 1. Scope

1. Read `references/guidelines.md` once.
2. Targets: current diff, a named path/glob, or the whole site when asked ("check if this website is
   perfect"); include `index.html`, global CSS, shared JS/TS, `robots.txt`, `sitemap.xml`, manifest.
3. `rg -n` candidates (§3), then read only surrounding ranges.
4. No edits in Pass 1 unless fixes were asked for.

## 2. Seven pillars (= guidelines §1–§7)

1. Fluid layout & zero overflow (`minmax(0, 1fr)`, `min-width: 0`, `overflow-x: clip` never `hidden`, `env(safe-area-inset-*)`, `clamp()` in `rem`).
2. Accessibility & keyboard, WCAG 2.2 AA (one `<h1>`, skip link, `aria-label`, `:focus-visible` not under sticky bars, `44×44px` coarse targets, `200%` zoom).
3. Motion & touch (`prefers-reduced-motion: reduce`, `prefers-reduced-transparency`, compositor-only, no `box-shadow` animation, zero `transition: all`, no-JS reveal fallback, `touch-action: manipulation`, `cursor: pointer`, `overscroll-behavior: contain`).
4. Typography, colour & contrast (`color-scheme`, dynamic `theme-color`, token-only colours/fonts outside `:root`, `>= 4.5:1` / `>= 3.0:1` both themes incl. over local images, `tabular-nums`, `<= 2–3` families, no text `< 13px` above the fold).
5. Media & Core Web Vitals (explicit `width`/`height`, `loading="lazy"`, `fetchpriority="high"` LCP hero, video over GIF, `preconnect`, no layout thrashing, every internal asset exists).
6. SEO, metadata & security (title/description/canonical/OG/JSON-LD, `noindex, nofollow` previews, `rel="noopener noreferrer"`, no unsafe `innerHTML`, no secrets).
7. Content restraint (no fake telemetry/badges, eyebrow kickers, `01/02` prefixes, button walls, card cages; real data).

## 3. Fast `rg` sweeps

```bash
rg -n 'transition:\s*all|transition-all|user-scalable|maximum-scale|outline:\s*(none|0)\b|outline-(none|0)\b' <targets>
rg -n '<(div|span)[^>]*(on[Cc]lick|@click|on:click)|innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML|\beval\(|new\s+Function\(' <targets>
rg -n 'target=[\x27\x22]_blank[\x27\x22]' <targets> | rg -v 'noopener'
rg -n -U --pcre2 '<img\b(?!(?=[^>]*\bwidth\b)(?=[^>]*\bheight\b))[^>]*>' <targets>
rg -n '100vh|overflow-x:\s*hidden|margin(-inline|-left|-right)?:\s*-' <targets>
rg -n 'prefers-reduced-motion|color-scheme|theme-color|canonical|application/ld\+json' <targets>   # absence is the finding
rg -n -i '(api[_-]?key|secret|token|password)\s*[:=]\s*[\x27\x22][^\x27\x22]{8,}' <targets>
rg -n 'box-shadow.*transition|transition.*box-shadow|prefers-reduced-motion:\s*no-preference' <targets>   # shadow animation & no-JS reveal trap
```

Also check referenced files exist, preview/sample routes are `noindex` and absent from the sitemap,
one `<h1>` per page, literal colours/fonts outside `:root` token blocks, CSS specificity collisions,
and stale inline lint-ignore/waiver comments. `[\x27\x22]` = either quote, so patterns run unchanged in Bash and PowerShell
5.1. A hit is a lead, not a verdict.

## 4. Two passes

1. **Pass 1:** §2 + §3, findings grouped by file, most severe first; site-wide absences (no
   canonical, no reduced-motion block) reported once unless a page overrides.
2. **Fix** (only if asked or "make it perfect"): smallest edit per finding, files `<= 500` lines, no unrelated reformatting.
3. **Pass 2:** re-run sweeps, re-read fixed ranges; prefer a different provider / fresh
   `delegate_task` reviewer (`cross-delegate`) with Pass 1 findings + diff. One line per finding:
   `fixed`, `wontfix` (reason) or `still open`.
4. Hand rendered checks to `web-visual-qa`; say the review was code-only.

## 5. Output

Group by file, clickable `file:line`, issue → fix in a few words, no preamble.

- **P0:** breaks use, leaks data, ships secrets (unsafe `innerHTML`, hardcoded key, not keyboard-operable, broken core asset).
- **P1:** fails WCAG 2.2 AA or CWV, horizontal overflow, missing `prefers-reduced-motion`, `transition: all`, indexable preview route.
- **P2:** noticeable polish (dimension-less below-fold image, missing `tabular-nums`, weak copy, missing `theme-color`).
- **Nit:** taste or consistency.

```text
## src/Hero.tsx

P1 src/Hero.tsx:42 - icon button missing aria-label
P1 src/Hero.tsx:67 - transition: all → opacity, transform
P2 src/Hero.tsx:18 - <img> no width/height (CLS)
Nit src/Hero.tsx:5 - "..." → "…"

## src/Card.tsx

✓ pass
```

End with counts per severity, then `Code-only review; run web-visual-qa for rendered and real-device checks.`
Explain only non-obvious fixes. Cite a rule's source only when contested. Skip non-applicable rules
silently. Never call a page "perfect" from code alone. No project facts here; exceptions go in
`.agents/rules/project.md`.

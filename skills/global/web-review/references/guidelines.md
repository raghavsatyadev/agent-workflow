# Web review rule sheet

> Read when: running a `web-review` pass (read once, before reviewing).

Offline: [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) snapshot + WCAG 2.2 AA + CWV + SEO/security + hygiene. React-isms (`onClick`, `htmlFor`, `suppressHydrationWarning`) map to plain HTML/JS.

## 1. Fluid layout, zero overflow

- Root, `main`, sections, cards: `width: 100%; max-width: 100%`. No fixed `px` width over `320px` without a `min()`/`clamp()` cap.
- No negative inline margins (`margin-inline: -1rem`, `left: -Npx`) on `main`/`section`/wrappers. Break out with `width: 100%` or `100cqi`, not bare `100vw` (includes the classic Windows scrollbar; clipped by `overflow-x: clip`).
- Grid tracks `minmax(0, 1fr)` or `repeat(auto-fit, minmax(min(100%, 16rem), 1fr))`; bare `1fr` / `minmax(16rem, 1fr)` overflow below 16rem.
- Flex/grid children holding text, code, tables, media: `min-width: 0` (`min-w-0`) + `overflow-wrap: anywhere` for long tokens.
- Page root `overflow-x: clip`, not `hidden` (`hidden` makes a scroll container and breaks `position: sticky`). Fix the overflowing child; don't mask it.
- `<img>`/`<video>`/`<svg>`: `max-width: 100%; height: auto`. `<iframe>`: `max-width: 100%` + `aspect-ratio` or explicit height, never `height: auto` (collapses to `150px`). Wide `<table>`: `overflow-x: auto` wrapper.
- Full-bleed bars and fixed UI: `env(safe-area-inset-top|right|bottom|left)` with `viewport-fit=cover` in the viewport meta.
- Full-height mobile sections: `100dvh`/`svh`, not `100vh`.
- Fluid type `clamp(min, preferred, max)` with `rem + vw` preferred (`clamp(1rem, 0.5rem + 2vw, 3rem)`; bare `vw` ignores 200% zoom, WCAG 1.4.4), body floor `>= 1rem` (never `< 0.8125rem`), a max so headings fit 320px. Font sizes in `rem`, not `px`.
- Flex/grid/`aspect-ratio` over JS measurement. Header-height-dependent offsets use a CSS variable.

## 2. Accessibility and keyboard (WCAG 2.2 AA)

- Semantic HTML before ARIA (`<button>`, `<a>`, `<label>`, `<nav>`, `<main>`, `<table>`); one `<main>`, one `<h1>`, no skipped heading levels.
- Skip link to main as first focusable, visible on focus.
- `<button>` for actions, `<a href>` for navigation; never clickable `<div>`/`<span>`. Interactive elements support Enter/Space.
- Icon-only controls `aria-label`; decorative icons/SVGs `aria-hidden="true"`; images `alt` (`alt=""` if decorative).
- Forms: `<label>` or `aria-label` (labels clickable); `autocomplete`, correct `type`/`inputmode`, meaningful `name`; never block paste; `spellcheck="false"` on emails/codes/usernames; placeholders end with `…` and show an example; inline errors by the field, first error focused on submit; submit enabled until the request starts.
- Focus: visible on every interactive element (`:focus-visible`, `>= 2px`, `>= 3:1` vs adjacent colours); never `outline: none` without replacement; `:focus-within` for compound controls.
- Sticky headers/footers/cookie bars never cover focus (2.4.11): `scroll-padding-top`/`scroll-margin-top` (top) and `scroll-padding-bottom`/`scroll-margin-bottom` (bottom bars, switchers) = sticky height.
- `scroll-margin-top` on heading anchors; anchor targets native or `tabindex="-1"`.
- Async updates (toasts, validation, result counts) `aria-live="polite"`; urgent errors `role="alert"`.
- Dialogs: native `<dialog>` traps focus/inerts background only via `.showModal()`, not `<dialog open>`; custom `role="dialog"` + `aria-modal` needs its own trap. Labelled, focus in, trapped, `Esc` closes, focus returns to trigger.
- Targets `>= 24×24 CSS px` (2.5.8) and `>= 44×44px` under `@media (pointer: coarse)`, spaced so neighbours aren't hit.
- Never `user-scalable=no` / `maximum-scale=1`. Survive `200%` text zoom and `320px` reflow (1.4.10) without two-axis scrolling.
- Colour never the only signal (links, errors, charts); in-text links underlined or `>= 3:1` distinct.
- `@media (prefers-contrast: more)` strengthens borders/text; `forced-colors: active` keeps controls visible (no `background-image`-only icons).
- Media: captions/transcripts for meaningful audio/video; keyboard controls; autoplay motion `> 5s` can pause/stop/hide; decorative media hidden from AT.
- Drag, swipe, pinch, path gestures have tap/click + keyboard alternatives (2.5.7); nothing hover-only.
- `<html lang>`; brand names/code `translate="no"`; unique descriptive `<title>` (2.4.2).
- Destructive actions: confirm dialog or undo window.

## 3. Motion and touch

- `@media (prefers-reduced-motion: reduce)`: drop parallax, autoplay loops, smooth scroll, large translates; keep opacity/colour feedback.
- Animate only `transform`, `opacity`, `clip-path`; never `width/height/top/left/margin`. Interactive transitions `140–240ms` ease-out.
- **Never `transition: all` / `transition-all`**; list properties. Correct `transform-origin`; SVG transforms on a `<g>` with `transform-box: fill-box; transform-origin: center`.
- Animations interruptible, respond mid-flight; no idle bobbing loops.
- Pause loops/videos/canvas/rAF off-screen (`IntersectionObserver`) and on hidden tab (`visibilitychange`); muted decorative videos stop under reduced motion.
- Controls `touch-action: manipulation` (no double-tap delay); set `-webkit-tap-highlight-color` intentionally.
- `overscroll-behavior: contain` in modals, drawers, sheets, scroll panels; `overscroll-behavior: none` on `<html>` only inside `@media (pointer: fine)`.
- Dragging: no text selection, `inert`/`pointer-events: none` on the dragged element; every swipe/drag has tap + keyboard (arrow keys) fallback.
- Scroll handlers `{ passive: true }`; scroll-linked effects prefer CSS `animation-timeline` or rAF throttling.
- `autofocus` only for a single primary desktop input; not on mobile.
- Hover/active/focus states each more prominent than rest.

## 4. Typography, colour, contrast

- `<meta name="color-scheme" content="light dark">` + CSS `color-scheme` (`dark` on dark themes for scrollbars/inputs). Two `<meta name="theme-color">` tags with `media="(prefers-color-scheme: ...)"` matching the background; a manual toggle must also update `theme-color` and root `color-scheme` at runtime. Native `<select>` gets explicit `background-color` and `color`.
- Contrast in **both** themes: text `>= 4.5:1`; large text (`>= 24px`, or `>= 18.66px` bold) and UI borders/icons `>= 3:1`; includes placeholders, informative disabled text, text over images/gradients (measure rendered pixels).
- Theme persists, respects `prefers-color-scheme` first, no wrong-theme flash (set before first paint).
- `font-variant-numeric: tabular-nums` for numbers/prices/timers; `text-wrap: balance` headings, `text-wrap: pretty` paragraphs.
- Characters: `…` not `...`, curly quotes, `&nbsp;` in `10&nbsp;MB`, `⌘&nbsp;K`, brand names; loading states end with `…`.
- Max `2–3` families, `3` body size steps; no text `< 13px` (`0.8125rem`) above the fold; line length `45–75ch`; body line-height `1.4–1.7`.
- Web fonts: `font-display: swap`, preload only critical files, subset; metric-matched fallback (`size-adjust`) against CLS.
- Copy: active voice, second person, specific labels ("Save API key", not "Continue"), numerals for counts, errors state the fix. No filler ("seamless", "elevate", "reimagined"), no manifesto copy, no em-dash or spaced en-dash tells in generated copy; user-supplied text stays verbatim.
- `Intl.DateTimeFormat`/`Intl.NumberFormat`; language from `navigator.languages`, never IP.
- Visual taste belongs to `ui-design-taste` (when loaded it governs craft such as styled eyebrows, custom selects); WCAG contrast, a11y and semantics floors still apply.

## 5. Media, performance, Core Web Vitals

Targets (field p75): **LCP `<= 2.5s`**, **CLS `<= 0.1`**, **INP `<= 200ms`**.

- `<img>`/`<video>`/`<iframe>` have `width`+`height` (or `aspect-ratio`); reserve space for embeds, ads, late banners. Box ratio = intrinsic ratio, or `object-fit: cover|contain` (never stretched).
- Below-fold images/iframes `loading="lazy"` + `decoding="async"`; LCP hero eager with `fetchpriority="high"`, sized via `srcset`/`sizes`, AVIF/WebP.
- `<video autoplay muted loop playsinline poster="…">` (MP4 H.264 for Safari + WebM) over animated GIF; still `poster`; honour reduced motion.
- `<link rel="preconnect">` for CDN/font/asset origins (`crossorigin` for fonts); `rel="preload"` only for the LCP image and critical fonts; defer/`async` non-critical scripts; no render-blocking third-party scripts above the fold.
- INP: split tasks `> 50ms`, debounce input, cheap handlers, no sync layout in handlers; prefer uncontrolled inputs.
- No layout thrashing: don't interleave reads (`getBoundingClientRect`, `offsetHeight`, `scrollTop`) and writes in rAF/scroll/resize handlers; batch reads then writes; no layout reads in render.
- Lists `> 50` items: virtualize or `content-visibility: auto` + `contain-intrinsic-size`.
- Every internal `href`, `src`, `srcset`, `poster`, CSS `url()` exists on disk (case-sensitive on Linux); no `404`s, mixed content or console errors.
- Bundles: no unused large libraries or duplicate polyfills; long-lived cache headers on hashed assets.
- URL reflects state (filters, tabs, pagination, open panels); deep-linkable; real `<a>` links (Cmd/Ctrl-click).

## 6. SEO, metadata, security

- Indexable pages: unique `<title>` (`<= 60` chars), `<meta name="description">` (`<= 160`), absolute `<link rel="canonical">`, `<html lang>`, one `<h1>`, descriptive link text (no "click here").
- OG/Twitter: `og:title`, `og:description`, `og:url`, `og:type`, absolute `og:image` (`1200×630`) with matching `og:image:width`/`og:image:height`, `twitter:card="summary_large_image"`, image `alt`.
- JSON-LD (`<script type="application/ld+json">`) is valid JSON with a real `@type` (`Organization`, `WebSite`, `Article`, `SoftwareApplication`, `Product`) matching visible content.
- Preview/sample/staging/draft routes: `<meta name="robots" content="noindex, nofollow">`, out of `sitemap.xml`; `robots.txt` exists and doesn't block CSS/JS; `sitemap.xml` lists only canonical indexable URLs.
- Favicons/manifest (`icon`, `apple-touch-icon`, `manifest.webmanifest`).
- `target="_blank"` links carry `rel="noopener noreferrer"`.
- No `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval`/`new Function`/`dangerouslySetInnerHTML` fed by URL params, storage, untrusted JSON or user text; use `textContent` or a sanitizer.
- No hardcoded secrets (API keys, tokens, private URLs, `.env` values) in bundles, HTML or committed config; client keys scoped/public by design.
- Third-party scripts: SRI (`integrity` + `crossorigin`) for pinned CDN files, HTTPS only, a Content-Security-Policy where the host allows.
- Forms: CSRF protection + server-side validation (client validation is UX); `autocomplete="off"` only on non-auth fields.

## 7. Content and visual restraint

Defaults; `ui-design-taste` choices win (§4), WCAG/semantics floors never relax.

- Content/workspace formats (news, docs, dashboards, tools, resumes) open straight into content, no marketing hero. Hero-led pages: one composition, `<= 25` words of support copy, one primary action, no bottom KPI/spec strip.
- Sections start with the `<h1>`/`<h2>`: no `.eyebrow`/`.kicker`, ALL-CAPS pre-headings, or "Location · Batch · Status" lines above.
- No decorative non-interactive chips, badges, pills or category tags over headings, images or in cards; bordered/capsule shapes only for controls or real status cells in tables.
- No decorative numbering (`01`, `[ 01 / 04 ]`, Roman numerals) unless a real sequence; no fake telemetry ("LIVE" dots, "SCROLL" cues, rotated edge text, invented stats).
- No button walls: one primary CTA per section; segmented controls, tabs, radios, switches or `<select>` for mode/filter/size choices.
- No card-in-card; group with whitespace, `1px` dividers or surface tint.
- Real data: no lorem ipsum, "Your text here", stock testimonials, fake logos or `#` links in shipped pages; empty/loading/error states designed.
- Headings lead with benefits, not specs; headlines stay whole (no `<br><em>` italic splits); no fourth-wall design commentary.
- Text containers handle short, average and very long content (`truncate`, `line-clamp-*`, `overflow-wrap`); no collisions or clipped display words at any width.

## 8. Anti-pattern flags (always report)

`user-scalable=no` · `maximum-scale=1` · `transition: all` · `outline: none` without replacement · `<div onclick>` · `onpaste` + `preventDefault` · `<img>` without dimensions · icon button without `aria-label` · input without label · animated GIF instead of video · gesture-only action · `target="_blank"` without `rel` · unsanitized `innerHTML` · hardcoded secret · `100vh` hero on mobile · `overflow-x: hidden` on `html`/`body` to hide a real overflow · missing `prefers-reduced-motion` handling · hardcoded date/number formats · `autofocus` without justification · large `.map()` list without virtualization.

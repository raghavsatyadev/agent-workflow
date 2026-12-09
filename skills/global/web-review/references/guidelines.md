# Web review rule sheet

Offline reference for the `web-review` skill. Combines the Vercel Web Interface Guidelines
(snapshot of [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines)),
WCAG 2.2 AA, Core Web Vitals, SEO/security basics, and frontend-design hygiene checks. React-isms
(`onClick`, `htmlFor`, `suppressHydrationWarning`) map to their plain HTML/JS equivalents. No network fetch needed.

Severity hint: **P0** breaks use or leaks data, **P1** fails WCAG/CWV or is visibly broken, **P2**
polish a user would notice, **Nit** taste.

## 1. Fluid layout & zero-overflow geometry

- Page root, `main`, sections, cards: `width: 100%; max-width: 100%`. No fixed `px` widths wider than `320px` without a `min()`/`clamp()` cap.
- No negative inline margins (`margin-inline: -1rem`, `left: -Npx`) on `main`/`section`/wrappers that can widen the document; break out of a container with `width: 100%` or `100cqi`, not bare `100vw` (it includes the classic Windows scrollbar width and gets clipped by `overflow-x: clip`).
- Grid tracks: `minmax(0, 1fr)` or `repeat(auto-fit, minmax(min(100%, 16rem), 1fr))`. A bare `1fr` or `minmax(16rem, 1fr)` overflows below 16rem.
- Flex/grid children that hold text, code, tables, or media: `min-width: 0` (Tailwind `min-w-0`), plus `overflow-wrap: anywhere` for long tokens.
- Use `overflow-x: clip` (not `hidden`) on the page root so `position: sticky` keeps working; `hidden` creates a scroll container and breaks sticky. Fix the overflowing child rather than masking it.
- `<img>`, `<video>`, `<svg>`: `max-width: 100%; height: auto`. `<iframe>`: `max-width: 100%` plus `aspect-ratio` or an explicit height, never `height: auto` (it collapses to `150px`). Wide `<table>`: wrap in an `overflow-x: auto` container.
- Full-bleed bars and fixed UI use `env(safe-area-inset-top|right|bottom|left)`; viewport meta has `viewport-fit=cover` when insets are used.
- Use `100dvh`/`svh`, not `100vh`, for full-height sections on mobile.
- Fluid type: `clamp(min, preferred, max)`, with `rem + vw` in the preferred term (`clamp(1rem, 0.5rem + 2vw, 3rem)`; a bare `vw` ignores 200% text zoom, WCAG 1.4.4), a readable floor (body `>= 1rem`, never below `0.8125rem`) and a max so headings cannot overflow at 320px. Use `rem`, not `px`, for font sizes so 200% zoom and OS font scaling work.
- Prefer flex/grid/`aspect-ratio` over JS measurement for layout.
- Anchored/sticky offsets that depend on header height use a CSS variable, not a hardcoded number.

## 2. Accessibility & keyboard (WCAG 2.2 AA)

- Semantic HTML before ARIA (`<button>`, `<a>`, `<label>`, `<nav>`, `<main>`, `<table>`); one `<main>`, one `<h1>`, headings never skip levels.
- Skip link to main content as the first focusable element, visible on focus.
- `<button>` for actions, `<a href>` for navigation; never `<div>`/`<span>` with click handlers. Anything interactive also needs Enter/Space support.
- Icon-only controls need `aria-label`; decorative icons/SVGs `aria-hidden="true"`; images need `alt` (`alt=""` if decorative).
- Form controls need `<label>` or `aria-label`; labels are click targets; inputs carry `autocomplete`, correct `type`/`inputmode`, meaningful `name`; never block paste; `spellcheck="false"` on emails/codes/usernames; placeholders end with `…` and show an example; errors inline next to the field, first error focused on submit; submit stays enabled until the request starts.
- Focus: visible indicator on every interactive element (`:focus-visible`, `>= 2px`, `>= 3:1` against adjacent colours); never `outline: none` without a replacement; `:focus-within` for compound controls.
- Sticky headers/footers/cookie bars must not cover the focused element (WCAG 2.4.11): add `scroll-padding-top`/`scroll-margin-top` (top bars) and `scroll-padding-bottom`/`scroll-margin-bottom` (bottom bars, switchers) equal to the sticky height.
- `scroll-margin-top` on heading anchors; in-page anchor targets are focusable (`tabindex="-1"`) or native.
- Async updates (toasts, validation, search results count) use `aria-live="polite"`; urgent errors `role="alert"`.
- Dialogs: native `<dialog>` traps focus and makes the background inert only when opened with `.showModal()`, not `<dialog open>`; custom `role="dialog"` + `aria-modal` needs its own trap. Labelled, focus moves in, trapped, `Esc` closes, focus returns to the trigger.
- Touch targets `>= 24×24 CSS px` (WCAG 2.5.8 minimum) and `>= 44×44px` for `@media (pointer: coarse)`; tap targets spaced so neighbours are not hit.
- Never `user-scalable=no` or `maximum-scale=1`. Layout must survive `200%` text zoom and `320px` width reflow (1.4.10) with no two-axis scrolling.
- Colour is never the only signal (links, errors, charts); links inside text are underlined or `>= 3:1` distinct.
- `@media (prefers-contrast: more)` strengthens borders/text; `forced-colors: active` keeps controls visible (no `background-image`-only icons).
- Media: captions/transcripts for meaningful audio/video; controls keyboard-operable; autoplay motion `> 5s` has pause/stop/hide; decorative media hidden from AT.
- Drag, swipe, pinch, and path gestures need tap/click and keyboard alternatives (2.5.7); no content on hover only.
- `<html lang>` set; brand names/code wrapped `translate="no"`; page `<title>` unique and describes the view (2.4.2).
- Destructive actions need a confirm dialog or undo window.

## 3. Motion & touch craft

- Honour `@media (prefers-reduced-motion: reduce)`: disable parallax, autoplay loops, smooth scroll, large translates; keep opacity/colour feedback.
- Animate only `transform`, `opacity`, `clip-path` (compositor-friendly); never `width/height/top/left/margin`. Interactive transitions `140–240ms` ease-out.
- **Never `transition: all` / `transition-all`**; list properties explicitly. Set a correct `transform-origin`; SVG transforms on a `<g>` with `transform-box: fill-box; transform-origin: center`.
- Animations are interruptible and respond to input mid-flight; no idle bobbing loops.
- Pause or stop loops/videos/canvas/rAF when off-screen (`IntersectionObserver`) and when the tab is hidden (`visibilitychange`); muted decorative videos stop under reduced motion.
- `touch-action: manipulation` on controls (kills the double-tap delay); set `-webkit-tap-highlight-color` intentionally.
- `overscroll-behavior: contain` inside modals, drawers, sheets, scrollable panels. Page rubber-band suppression (`overscroll-behavior: none` on `<html>`) only inside `@media (pointer: fine)`.
- During drag: disable text selection, `inert`/`pointer-events: none` on the dragged element; every swipe/drag has a tap and keyboard fallback (arrow keys).
- Scroll handlers are passive (`{ passive: true }`); scroll-linked effects prefer CSS `animation-timeline` or an rAF-throttled handler.
- `autofocus` only for a single primary desktop input; avoid on mobile.
- Buttons/links have hover/active/focus states, each more prominent than rest.

## 4. Typography, colour & contrast

- `<meta name="color-scheme" content="light dark">` and CSS `color-scheme`; `color-scheme: dark` on dark themes (scrollbars, inputs). `<meta name="theme-color">` per scheme: two tags with `media="(prefers-color-scheme: ...)"` matching the page background. Those only track the OS preference, so a manual theme toggle must also update the `theme-color` content and the root `color-scheme` at runtime. Native `<select>` gets explicit `background-color` and `color`.
- Contrast in **both** themes: text `>= 4.5:1`; large text (`>= 24px`, or `>= 18.66px` bold) and UI component borders/icons `>= 3:1`; placeholder, disabled-but-informative, and text over images/gradients included. Measure rendered pixels for text over imagery.
- Theme choice persists and respects `prefers-color-scheme` first; no flash of wrong theme (set before first paint).
- `font-variant-numeric: tabular-nums` for numbers/prices/timers; `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs.
- Typographic characters: `…` not `...`, curly quotes, `&nbsp;` in `10&nbsp;MB`, `⌘&nbsp;K`, brand names; loading states end with `…`.
- At most `2–3` font families and `3` body size steps; zero text `< 13px` (`0.8125rem`) above the fold; line length `45–75ch`; body line-height `1.4–1.7`.
- Web fonts: `font-display: swap`, preload only critical files, subset; system fallback with matched metrics (`size-adjust`) to avoid CLS.
- Copy: active voice, second person, specific button labels ("Save API key", not "Continue"), numerals for counts, error messages state the fix. No filler ("seamless", "elevate", "reimagined"), no manifesto copy, no em-dash or spaced en-dash tells in generated copy; keep user-supplied text verbatim.
- Dates, numbers, currency via `Intl.DateTimeFormat`/`Intl.NumberFormat`; detect language from `navigator.languages`, never IP.
- Visual taste (palette, pairing, anti-slop) is owned by the `ui-design-taste` skill; do not duplicate it here. Precedence: when `ui-design-taste` is loaded it governs visual craft choices (styled eyebrows, custom selects, and similar); this sheet still enforces the WCAG contrast, accessibility, and semantics floors.

## 5. Media, performance & Core Web Vitals

Targets (75th percentile, field): **LCP `<= 2.5s`**, **CLS `<= 0.1`**, **INP `<= 200ms`**.

- `<img>`/`<video>`/`<iframe>` carry explicit `width` and `height` (or CSS `aspect-ratio`) to prevent CLS; reserve space for embeds, ads, late banners. The box ratio matches the intrinsic image ratio, or the image uses `object-fit: cover|contain` so it is never stretched.
- Below-fold images/iframes `loading="lazy"` + `decoding="async"`; the LCP hero is eager with `fetchpriority="high"` (never lazy), correctly sized with `srcset`/`sizes`, AVIF/WebP.
- Prefer compressed `<video autoplay muted loop playsinline poster="…">` (MP4 H.264 for Safari + WebM) over animated GIF; give a still `poster` and honour reduced motion.
- `<link rel="preconnect">` for CDN/font/asset origins (with `crossorigin` for fonts); `rel="preload"` only for the LCP image and critical fonts; defer/`async` non-critical scripts; no render-blocking third-party scripts above the fold.
- INP: split long tasks (`> 50ms`), debounce input handlers, keep handlers cheap, avoid synchronous layout in event handlers; prefer uncontrolled inputs.
- Zero layout thrashing: never interleave reads (`getBoundingClientRect`, `offsetHeight`, `scrollTop`) and writes inside rAF/scroll/resize handlers; batch reads then writes; no layout reads in render.
- Large lists `> 50` items: virtualize or `content-visibility: auto` with `contain-intrinsic-size`.
- Every internal `href`, `src`, `srcset`, `poster`, CSS `url()` resolves to a file that exists on disk (case-sensitive on Linux hosts); no `404`s, no mixed content, no console errors.
- Bundle hygiene: no unused large libraries, no duplicated polyfills, long-lived cache headers on hashed assets.
- URL reflects state (filters, tabs, pagination, open panels); deep-linkable; links are real `<a>` (Cmd/Ctrl-click works).

## 6. SEO, metadata & security

- Every indexable page: unique `<title>` (`<= 60` chars), `<meta name="description">` (`<= 160`), `<link rel="canonical">` absolute, `<html lang>`, one `<h1>`, descriptive link text (no "click here").
- OpenGraph + Twitter card: `og:title`, `og:description`, `og:url`, `og:type`, `og:image` (absolute URL, `1200×630`) with `og:image:width`/`og:image:height` matching the real file, `twitter:card="summary_large_image"`, image `alt`.
- JSON-LD in `<script type="application/ld+json">` parses as valid JSON, uses a real `@type` (`Organization`, `WebSite`, `Article`, `SoftwareApplication`, `Product`), and matches visible content.
- Preview, sample, staging, and draft routes: `<meta name="robots" content="noindex, nofollow">` and excluded from `sitemap.xml`; `robots.txt` present and does not block CSS/JS; `sitemap.xml` lists only canonical, indexable URLs.
- Favicons/manifest present (`icon`, `apple-touch-icon`, `manifest.webmanifest`).
- External links with `target="_blank"` carry `rel="noopener noreferrer"`.
- No `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval`/`new Function`/`dangerouslySetInnerHTML` fed by URL params, storage, JSON from untrusted origins, or user text; use `textContent` or a sanitizer.
- No hardcoded secrets (API keys, tokens, private URLs, `.env` values) in client bundles, HTML, or committed config; client-side keys must be scoped/public by design.
- Third-party scripts: Subresource Integrity (`integrity` + `crossorigin`) for pinned CDN files; HTTPS only; a Content-Security-Policy where the host allows it.
- Forms posting data: CSRF protection and server-side validation (client validation is UX, not security); `autocomplete="off"` only on non-auth fields.

## 7. Content & visual restraint

Frontend-design hygiene distilled from external Gemini frontend-design craft rules. Where `ui-design-taste` is loaded, its taste choices win over these defaults (see §4); WCAG and semantics floors never relax.

- Content/workspace formats (news, docs, dashboards, tools, resumes) open straight into live content with no marketing hero; hero-led pages: one composition, `<= 25` words of support copy, one primary action, no bottom KPI/spec strip.
- Sections start directly with the `<h1>`/`<h2>`: no `.eyebrow`/`.kicker` labels, ALL-CAPS pre-headings, or "Location · Batch · Status" lines above headings.
- No decorative, non-interactive chips, badges, pills, or category tags (rounded or square) over headings, images, or inside cards; bordered/capsule shapes are reserved for interactive controls or real status cells in data tables.
- No decorative numbering (`01`, `[ 01 / 04 ]`, Roman numerals) unless the steps are a real sequence; no fake telemetry ("LIVE" dots, "SCROLL" cues, rotated edge text, invented stats).
- No button walls: at most one primary CTA per content section; use segmented controls, tabs, radios, switches, or `<select>` for mode/filter/size choices instead of clusters of bordered buttons.
- No card-in-card cages; group with whitespace, `1px` dividers, or surface tint.
- Real data over placeholder copy: no lorem ipsum, "Your text here", stock testimonials, fake logos, or `#` links in shipped pages; empty/loading/error states designed, not broken.
- Headings lead with benefits, not raw specs; headlines stay whole (no `<br><em>` italic splits); no fourth-wall commentary about the design.
- Text containers handle short, average, and very long content (`truncate`, `line-clamp-*`, `overflow-wrap`); no text/visual collisions or clipped display words at any width.

## 8. Anti-pattern flags (always report)

`user-scalable=no` · `maximum-scale=1` · `transition: all` · `outline: none` without replacement · `<div onclick>` · `onpaste` + `preventDefault` · `<img>` without dimensions · icon button without `aria-label` · input without label · animated GIF instead of video · gesture-only action · `target="_blank"` without `rel` · unsanitized `innerHTML` · hardcoded secret · `100vh` hero on mobile · `overflow-x: hidden` on `html`/`body` to hide a real overflow · missing `prefers-reduced-motion` handling · hardcoded date/number formats · `autofocus` without justification · large `.map()` list without virtualization.

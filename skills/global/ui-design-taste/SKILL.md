---
name: ui-design-taste
description: "Platform-agnostic visual craft: design brief, OKLCH colour and contrast, Google Sans Flex axes, anti-slop layout, desktop ergonomics, critique. Use before designing any UI."
---

# UI Design Taste & Anti-Slop Craft

UI must look authored for its subject, not assembled from default templates. Applies to Compose (Android/iOS/Desktop), native and web. Material UI: also load `material3-expressive` (M3E shape/motion/components); Android/CMP: also `material3-expressive-android`. Project tokens in `.agents/rules/project.md` / `.agents/DESIGN.md` win. Sources: `pbakaus/impeccable`, `anthropics/skills`, `ibelick/ui-skills`, `rock3r/android-ux-skills`, `prathameshagrawal/design-anti-slop`, `LeoStehlik/no-slop-ui`, `agshinrajabov/no-slop-design`, `Nutlope/hallmark`, `Leonxlnx/taste-skill`, `emilkowalski/skills`, `flohoeller/affectui`, `nextlevelbuilder/ui-ux-pro-max-skill`.

## 1. 5-line Design Brief (record in `.agents/DESIGN.md` or `.agents/rules/project.md` before theme code)
1. **Domain, surface mode & persona:** classify the surface as *Persuade* (POV, real imagery), *Operate* (restraint, scanability, familiar affordances), *Read* (type/comprehension first), or *Experience* (artifact leads, chrome recedes) + a physical/editorial world (*darkroom & contact sheets*, *printed train timetable*), never "modern clean AI app".
2. **Focal metric/signature surface:** 1–2 bespoke domain visuals (chart, dial, proportional bar, tactile card art) + one hero motion per screen.
3. **Palette mood + canvas + geometry:** warm ivory light canvas + seed-tinted `dusk` dark canvas; 1 brand seed (5–10% of pixels) + 2–4 semantic container hues; derive radius family, spacing rhythm, and border weight from the brief (not only palette/fonts).
4. **Type character:** `Google Sans Flex` axis profile (§3).
5. **Signature focal detail & swap test:** one detail recognisable at a squint; run the plan past a neighbouring prompt in the same category—if it yields the same layout/palette, change at least one structural decision. **"The brief wins":** honour explicitly requested eras, fonts, or palettes even when they trip a slop warning.

## 2. OKLCH Colour & Contrast
- **90% calm chassis, 5–10% vivid chroma:** vivid only on the single primary CTA, active nav pill, identity badges.
- **Light canvas:** `L 0.975..0.988, C <= 0.016` (`C 0.006..0.016`), faintly seed-tinted; `surfaceContainerLow..High` `L 0.95 -> 0.91`. Ban `#E8FFF0` mint, `#E2FFFF`/`#F1FBFF` cyan.
- **Dark `dusk`/`deep`:** `L 0.13..0.16, C 0.015..0.035` in the seed hue; containers `0.10 -> 0.15 -> 0.18 -> 0.21 -> 0.25` (`surfaceContainerLowest` `~0.10`). `#000000` strictly opt-in (`isAmoled`).
- **Explicit `secondary`/`tertiary` seeds:** generator hue rotation makes swamp-olive next to indigo (`#1B1B1F` -> `#262F13`). Ban default AI cyan/teal (`155°..200°`), neon purple-blue gradients, 4-colour spark gradients, lavender-grey everywhere.
- **"1+1=3" hue shift:** shift stops `±10–20°` toward warmer/brighter neighbours as luminance rises (red -> warm pink, blue -> electric cyan) so overlapping translucent layers make a third hue; never chalky linear tint ramps; derive from the domain seed.
- **Utility tool icons:** one dominant launcher/taskbar/favicon hue per tool app (+20% recognition); multi-hue only for platform hubs.
- **Semantic multi-hue worlds:** 3–4 categories each get a tonal family at matching `OKLCH L` (±0.03), not 4 grey cards.
- **Hue-tinted secondary ink:** on coloured containers use `on*Container` at `0.78` alpha or an `18%` container lerp (80–85% ink / 15–20% container), never neutral `#888888`/`onSurfaceVariant`.
- **Contrast (WCAG):** `>= 4.5:1` body/labels, `>= 3.0:1` large text & UI controls, both themes; colour never the only signal. Brand seeds on dark: mix toward white until `>= 4.5:1` on `surface`.

## 3. Typography: `Google Sans Flex` everywhere
- Bundle `gflex_variable.ttf` (Compose) / variable CSS (web); pair `Google Sans Code` (or `JetBrains Mono` / `FontFamily.Monospace`) only for code, logs, hashes, IDs. Never bare `FontFamily.Default`/`Roboto`/`Segoe UI`/`Inter` at flat axes.
- Axes `opsz`, `wdth`, `wght`, `ROND`, `GRAD`, `slnt`; never fake width with `scaleX`/`TextGeometricTransform`.
  - Display/hero: `opsz 72..144`, `wght 650..750`, `ROND 60..100`, `wdth 108..120` expressive or `88..95` dense scoreboards.
  - Headline/title: `opsz 24..40`, `wght 600..650`, `ROND 40..75`. Body/label: `opsz 14..18`, `wdth 100`, `ROND 0..25`.
  - Dark mode: `GRAD -25` (light `0`) on body/label; no reflow.
- **Mandatory `tnum` / `tabular-nums`** on `display*`, `headline*`, `titleLarge`, `labelLarge` and every live number (prices, timers, scores, bytes, speeds, table columns).
- Display tracking `-0.02em..-0.03em` (never tighter than `-0.04em`); `ALL CAPS` only for `10–11sp` eyebrows at `+0.06em`.

## 4. Anti-Slop Layout & `>= 840dp` Ergonomics
- **Ban (first-wave + second-wave slop):** 3+ equal full-width cards (icon-circle + title + subtitle), rounded-square icon tile above every heading, nested cards, shadow + `1dp` border, `>= 24px` card shadow blur, grey shadows under pastel, full-bleed `HorizontalDivider`s (use `12–20dp` space or tonal steps), pill soups, `#1..#10` placeholder chips, blank frame-0 animations (render a pose at `progress = 0f`), mixed left-aligned and floating centred blocks in the same flow, `::before` status dots, emoji as UI icons, `font-mono` for non-code labels, `→` glued to CTA text, single-word italic/bold/recoloured accents inside a heading, and unrequested second-wave costumes (cream+terracotta, editorial serif + `"Vol. 01"`, terminal `[ ]`/`//` cosplay on non-dev tools, brutalist `2px` black + hot pink, paper/grain overlays on digital brands).
- **Separation ladder & nested geometry:** separate via `whitespace -> 3–5% surface lightness shift -> 1px border -> shadow` (in that order); enforce concentric radii (`innerRadius = outerRadius - padding`, `controls < cards < sheets`), one container width and one column gap below the hero; cap `backdrop-blur` (`12–24px`, max 1 layer—never glass over glass) and ban blur-heavy styles in high-density (`>= 7`) ops/admin UIs.
- **Dashboards, bento & photo cadence:** task-oriented sidebars (verbs over template inventory nouns like `Overview/Reports/Integrations`); KPI rows require target + time comparison + good/bad annotation (else collapse to one headline metric); charts require a question-title + units + source footer; bento grids require one anchor tile `>= 50%` with live content; never place two photo-led sections back-to-back (`<= 1/3` below-the-fold height); cap label/value spec tables at `<= 2` sections per page outside genuine datasheets.
- **Affordance & entry discipline:** never use toggle switches for non-instant Save forms (use checkboxes), tabs for sequential steps (use stepper), or dashed borders outside drop zones; enter scaled elements from `0.9..0.97` (never `scale(0)`); popovers/menus scale from trigger `transform-origin`, modals stay `center`.
- Mix primitives: open hero -> 2/3-up asymmetric Bento -> compact list / peek carousel -> floating toolbar.
- **One dominant CTA** in thumb reach; siblings (`Prev/Next`, `From photo`, `Cancel`) step down in size and chroma.
- **AI/smart work:** target-anchored luminous hue-shifted sweep on the active span/tile instead of spinners; distinct *listening / reasoning / ready* states; gate with `animationsEnabled()`, static fallback, pause off-screen, no particle shaders. Tactile utility tools keep deterministic controls + manual override, never chat-only UX.
- **Settings:** never 5+ mixed controls in one wrap-row; 2–3 tonal cards by mental model with single-hue icon badges and `(i)` hover/focus popovers.
- **Copy:** warm and contextual (*"92% on protected lanes"*), never *"Dashboard"*, *"Items (0)"*; normalise sibling labels (`5-hour` then `Weekly`); lock CTA verb to feedback (`Publish` -> `Published`); errors state what broke and the fix without apologising (`Oops`/`Sorry`).
- **Wide (`>= 840dp`), desktop, unfolded:** single column `<= 680dp` (never a badge stranded `1,100px` away on a `1280px` row); `ListDetailPaneScaffold` `38–42% / 58–62%` or 3–4 Bento columns; illustrated empty-detail state; non-scrolling `NavigationRail` `<= 7` items; desktop gaps `8dp/12dp` (mobile `16dp/24dp`).
- **Web taps:** `html { -webkit-tap-highlight-color: transparent; }` always (no blue tap box); every pressable has its own eased `:active` scale (`0.92..0.985`, transition on `scale`/`transform`); `:hover` styles only inside `@media (hover: hover)` so they never stick after a tap.
- **Desktop chrome:** window `1280x840` default, `900x620` min; borderless `AppWindowFrame` (`#C42B1C` close hover on Windows); hover `0.06f` on-surface fill, zero scale/shift; `2dp` primary focus ring; context menus, `Ctrl`/`Cmd` shortcuts, OS dialog button order.
- **Tray:** custom dark `TrayFlyoutWindow` (`8dp` radius, `36dp` items, `4dp` hover pills, `#2C2C2C`/`surfaceContainerHigh`, `1dp` border, dismiss on focus loss); Windows `uxtheme.dll` ordinal 135 `SetPreferredAppMode(1)` + `FlushMenuThemes()`; never AWT `PopupMenu`/white `HMENU`. Full spec: `material3-expressive/references/spatial-and-desktop.md`.
- **Web:** themed dropdowns (open upward near the bottom) instead of raw `<select>`; `scrollbar-gutter: stable`; full-screen lightboxes/modals push `history.pushState` and close on `popstate` so mobile hardware Back closes the overlay instead of leaving the page; never put thick single-side `border-left` on large-radius (`>= 16px`) cards (warps corners) or `999px` pill radius on multi-line containers; keep section titles consistently outside cards and avoid nested bordered cards inside bordered cards (use tonal fills or hairline dividers).

## 5. Unanchored 4-State Critique (before done)
1. Render **Dark, Light, `font_scale = 1.5` (200% still fits), Wide `>= 840dp`**, plus populated and empty states.
2. Judge with fresh eyes as if someone else wrote it: squint test (one focal point; marks survive blur/monochrome); calm ivory / rich `dusk` (no mint/cyan, `#000` pits, olive mud); every text `>= 4.5:1`; `48dp` targets, icon + label on nav/CTAs, active state beyond colour; no card-in-card, divider clutter, stranded rows, system-font monotony, blank heroes.
3. Fix the top 1–3 structural flaws before shipping.

## 6. References (load only when relevant)
- [colour-type-shape.md](references/colour-type-shape.md): relational colour, brand budget, semantic/dark/ambient colour, type pairing, multiscript, icons, depth.
- [layout-motion-a11y.md](references/layout-motion-a11y.md): grids, navigation, motion purpose, sound/haptics, accessibility, feedback, offline/empty.
- [ai-ux-and-conversation.md](references/ai-ux-and-conversation.md): AI trust/control, AI visual language, fairness, voice design.
- [process-and-review.md](references/process-and-review.md): problem framing, prototyping fidelity, staged heuristic review, state coverage.

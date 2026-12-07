---
name: ui-design-taste
description: Visual design taste, OKLCH colour harmony, expressive typography pairing, anti-AI-slop layout rules, adaptive desktop/mobile ergonomics, and unanchored visual critique. Use before designing, styling, or reviewing any mobile, desktop, or web UI.
---

# UI Design Taste & Anti-Slop Craft

Good UI looks authored for its specific subject matter, not assembled from default component templates. Apply these rules across Android/iOS (Compose Multiplatform), Desktop (Compose Desktop, native/web), and web dashboards. For Material-styled UI on any platform, pair this skill with the global `material3-expressive` skill (M3E system); on Android / Compose Multiplatform also load `material3-expressive-android` (Compose APIs).

## 1. Commit to a 5-Line Design Brief Before Writing UI

Before touching theme or screen code, decide (and record in `.agents/DESIGN.md` or `.agents/rules/project.md`):

1. **Subject & mood:** What physical or editorial world does this tool belong to? (e.g., *darkroom & contact sheets*, *printed train timetable*, *warm neighbourhood bakery*, *botanical trading floor* — never "modern clean AI app".)
2. **Surface atmosphere:** Warm ivory/stone light canvas (`OKLCH C <= 0.018`) + hue-tinted deep ink dark canvas (`OKLCH L 0.13..0.18`, never `#000000` pits inside cards, never cold neutral grey).
3. **Accent & semantic palette:** 1 primary brand seed (5–10% screen budget) + 2–4 semantic container hues for distinct categories/states so screens aren't monochrome.
4. **Typography (`Google Sans Flex` everywhere):** Use **`Google Sans Flex`** (`gflex_variable.ttf` in Compose, Google Fonts variable CSS on web) across every mobile, desktop, watch, TV, and web UI for a unified Material 3 Expressive voice — driving hierarchy via its 6 variable axes (`opsz`, `wdth`, `wght`, `ROND`, `GRAD`, `slnt`) rather than mixing disparate display fonts. Pair with **`Google Sans Code`** (or platform monospace) strictly for literal code, logcat, hashes, and terminal tokens.
5. **Signature surface:** 1–2 bespoke domain visuals per app (interactive chart, dial, custom card art, proportional bar, tactile control) rather than generic cards and text rows.

## 2. Colour Taste & OKLCH Harmony

- **90% calm chassis, 10% vivid chroma:** Keep `background` and base `surface` calm. High-chroma accents belong on the single primary action, active nav pill, and small identity badges — never splashed across full-screen light backgrounds. Brand colour keeps its power by being rare ([src 1](https://design.google/library/youtube-new-red-color), [src 2](https://design.google/library/staying-true-to-your-identity-material-branding)).
- **Tame auto-generated palettes (MaterialKolor / Theme Builder):**
  - Never ship hospital-mint (`#E8FFF0`) or ice-cyan (`#E2FFFF`, `#F1FBFF`) light backgrounds; clamp light neutral chroma low (`OKLCH L 0.97..0.985, C 0.005..0.018`) tinted faintly toward the seed hue.
  - Never leave `surfaceContainerLowestDark` at `#000000` unless an explicit AMOLED mode is toggled on; step dark containers smoothly (`L ~0.12 -> 0.15 -> 0.18 -> 0.22 -> 0.26`) in the seed's own hue (`deep` / `dusk`).
  - Audit auto-rotated `secondaryContainer` / `tertiaryContainer` hues: mathematical hue rotations often produce muddy swamp-olive next to indigo/violet. Override secondary/tertiary seeds by hand when they clash.
- **Ban generic AI palettes:** Avoid default cyan/teal-on-dark (`hue 155..200°`), neon purple-to-blue gradients, 4-color platform spark gradients, and washed-out lavender-grey everywhere unless the domain genuinely demands it.
- **Hue-shifted OKLCH luminance ("1 + 1 = 3" translucent layering):** Reject flat linear mathematical tint ramps (they look chalky). For active glows, translucent overlays, and card art, shift hues `±10–20°` toward warmer/brighter neighboring spectrums as luminance increases (e.g., red -> warm pink, blue -> electric cyan) so overlapping translucent layers ignite a third intermediate hue. Always derive stops from the app's own domain seed hue — never generic AI purple/cyan. ([src](https://design.google/library/google-ai-era-visual-identity))
- **Single dominant hue per tool app icon (+20% recognition):** Assign each standalone tool app one distinct dominant launcher/taskbar icon hue so apps separate cleanly; reserve multi-hue spectrums strictly for platform hubs.
- **Semantic multi-hue worlds:** When a screen shows 3–4 distinct modes, categories, or metrics (e.g., *Sun / Battery / Grid / Home*, or *Daily mix / Timed rush / Ear training*), give each card its own harmonized dark/light tonal family at matching perceived lightness (`OKLCH L` within ±0.03) instead of 4 identical grey cards.
- **Hue-tinted secondary ink & hard contrast floors:**
  - Secondary text on a coloured container must be hue-tinted toward that container's foreground — never raw neutral `#888888` grey.
  - Enforce WCAG contrast: `>= 4.5:1` for body/labels, `>= 3.0:1` for large display type and active controls, in both light and dark modes, and never let colour be the only signal ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/designers-guide-accessibility-research)).

## 3. Typography: `Google Sans Flex` Everywhere (Driven by Variable Axes)

- **Standardize on `Google Sans Flex` (`gflex_variable.ttf` / Google Fonts variable CSS) across all apps and web pages.** Never fall back to bare `FontFamily.Default` (`Roboto` / `Segoe UI` / `Inter` at flat axes), and don't scatter unrelated display fonts across projects — create contrast and domain personality through **`Google Sans Flex`'s variable axes**:
  - **Display & Hero numerals (`displayLarge..Small`):** `opsz 72..144`, `wght 650..750`, `ROND 60..100` (soft M3E terminals), `wdth 108..120` for expressive wide headlines or `wdth 88..95` for dense numeric scoreboards/prices. Never fake width with `TextGeometricTransform(scaleX = ...)`.
  - **Headlines & Section Titles (`headline*`, `titleLarge`):** `opsz 24..40`, `wght 600..650`, `ROND 40..75`.
  - **Body & Controls (`body*`, `label*`):** `opsz 14..18`, `wdth 100`, `ROND 0..25`.
  - **Dark-mode optical grade (`GRAD`):** Light text on dark surfaces blooms (halates); step `GRAD` to `-25` in dark mode (`0` in light mode) so perceived stroke weight matches without reflowing layout ([src 1](https://design.google/library/youtube-sans-font), [src 2](https://design.google/library/material-design-dark-theme)).
  - **Literal code / logs / IDs only:** Pair `Google Sans Code` (or `JetBrains Mono` / `FontFamily.Monospace`) for logcat, shell commands, model tags, and pairing codes.
- **Tabular numerals (`tnum`) everywhere numbers can change or align:** Prices, balances, percentages, timers, scores, byte sizes, transfer speeds, coordinates, and table columns must enable `tnum` ([src 1](https://design.google/library/spectral-new-screen-first-typeface), [src 2](https://design.google/library/open-source-custom-fonts-google)).
- **Tight display tracking, generous hierarchy:** Pull large display/headline tracking slightly tighter (`-0.02em` to `-0.03em`, never tighter than `-0.04em`). Never shout in `ALL CAPS` except tiny `10–11sp` eyebrow metadata with `+0.06em` tracking.

## 4. Spatial Composition & Anti-Slop Hard Bans

Adapted from `pbakaus/impeccable` (`craft-floor`), `anthropics/skills` (`frontend-design`), and `ibelick/ui-skills`:

- **NEVER stack 3+ uniform full-width cards vertically** (`Icon-in-circle + Bold Title + Subtitle` repeated down a scroll view). Vary visual weight: open canvas hero -> 2- or 3-up asymmetric Bento stat strip -> compact list or horizontal peek carousel -> floating pill toolbar.
- **NEVER nest elevated cards inside cards** (`Card` -> inner `Card` -> inner bordered box). Group sub-items with whitespace, subtle tonal fills (`surfaceContainerHigh` on `surfaceContainerLow`, zero shadow), or inline segmented rows.
- **NEVER ship "ghost cards" or muddy shadows:** Never combine a drop shadow with a `1dp` border, and never put grey elevation shadows under light pastel buttons or cards — use tonal surface steps instead.
- **NEVER slice screens with wireframe `HorizontalDivider`s** when 12–20dp of whitespace or a tonal container shift groups content cleaner ([src](https://design.google/library/evernote-ideas-action)).
- **NEVER ship placeholder UI (`#1..#10` chips, empty frame-0 animation boxes, plain monochrome rectangles as "card art"):**
  - Sample/preset pickers show real, human, domain-rich snippets.
  - Every Lottie/animated hero must render a meaningful static pose at `progress = 0f` (or a Compose `Canvas`/vector illustration) so static screenshots and reduced-motion users never see a blank box.
  - Virtual cards, tickets, bookshelves, and gauges use bespoke geometry (Guilloché arcs, scalloped cutouts, proportional bars, custom dot-matrix QR codes tinted to the theme).
- **Primary action dominance:** Exactly one button per view gets primary high-chroma fill and dominant size; secondary actions (`Prev/Next`, `From photo`, `Cancel`) step down in size and chroma so three giant pastel blocks never compete. Keep it big and within thumb reach ([src 1](https://design.google/library/expressive-material-design-google-research), [src 2](https://design.google/library/absolutely-fab-button)).
- **Target-anchored calm luminous processing (*listening / reasoning / ready*):** Replace generic mechanical loading spinners during AI/smart work with a lightweight luminous hue-shifted border or surface sweep anchored directly to the active text span, card, or tile (using the app's own seed hue). Strictly gate motion by `animationsEnabled()` (static tinted border/badge fallback when reduced motion is active; pause off-screen; never ship heavy continuous particle shaders). Give listening, thinking and ready visibly distinct states ([src 1](https://design.google/library/google-ai-era-visual-identity), [src 2](https://design.google/library/the-next-interface-gemini)).
- **Editorial restraint for tactile utility tools:** Use ambient intelligence only to remove friction — never replace deterministic controls/shortcuts or force chat-only UX on high-frequency tactile tools. Prefer intent-adaptive preset layouts and human-in-the-loop controls (proactive suggestions the user steers) over rigid form/spinner templates or runtime LLM-generated UI. Always keep a manual override ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/control-and-simplicity)).
- **Grouped settings & progressive disclosure (`(i)` popovers):** Never dump 5+ mixed switches and dropdowns into one flat horizontal wrap-row. Group settings into 2–3 scannable tonal cards by mental model (each with a single-hue domain icon badge) and tuck explanations into accessible `(i)` hover/focus frosted popovers rather than leaving cryptic labels or walls of helper text ([src](https://design.google/library/method-podcast-episode-4)).
- **Warm, human, contextual microcopy:** Prefer *"Up late? Ready when you are."* or *"92% on protected lanes"* over developer labels like *"Dashboard"*, *"Playground"*, *"Current status"*, or *"Items (0)"*. Normalize recurring status/window labels across sibling cards (e.g., always `5-hour` then `Weekly`) and never repeat the same fallback text on both label and value lines.

## 5. Desktop, Tablet & Unfolded (`>= 840dp`) Ergonomics

Desktop and unfolded apps are **not** stretched phone screens:

- **Cap single-column width (`<= 680–720dp`):** Never stretch a list row across a `1280px+` window with the title on the far left and a status badge stranded `1,100px` away on the far right. Either split into two panes or center/bound the column.
- **Canonical 2-pane & multi-column layouts:** At `>= 840dp`, promote list/feed screens to `ListDetail` (`38–42%` list + `58–62%` detail) and card boards to 3–4 masonry/Bento columns.
- **Never leave an unselected detail pane blank:** Render a calm, illustrated empty-selection state (*fanned cards / mascot + serif prompt + one-line hint*).
- **Desktop density & chrome:** Tighten padding (`8dp/12dp` gaps vs `16dp/24dp` mobile), keep primary navigation rails at `<= 7` items so the rail **never scrolls vertically** in the default window height (`840dp+`), and integrate custom borderless window captions cleanly with theme surfaces.
- **Pointer, keyboard & Windows 11 system tray:** Subtle row/button hover fills (`fastEffectsSpec`, never hover scale/layout jumps), right-click context menus, visible keyboard focus rings, `Ctrl`/`Cmd` shortcuts, OS-native dialog button order, and **custom Windows 11 Fluent/M3E Compose tray flyout menus** (`8dp` outer radius, `4dp` hover pills, leading icons, dark `#2C2C2C` / `surfaceContainerHigh` + `1dp` subtle border, auto-dismiss on focus loss — **never** Java AWT `Tray` `PopupMenu` or unstyled Win32 white `HMENU`). On web UIs, replace unstyled native `<select>` popups with themed custom dropdowns (opening upward near the viewport bottom) and set `scrollbar-gutter: stable` so opening menus never shifts layout sideways.

## 6. Unanchored Visual Critique Gate (Before Declaring Done)

Adapted from `ibelick/ui-skills` (`improve-ui`) and `rock3r/android-ux-skills`:

1. Render and visually inspect **four real states**: Dark, Light, `font_scale = 1.5`, and Wide/Desktop (`>= 840dp` where supported).
2. Critique the rendered image **unanchored** (pretend someone else wrote the code; never rationalize a flaw because the code is already written):
   - *Squint test:* Is there one unmistakable focal point, or 5 equal boxes fighting for attention? A mark or icon must also survive blur and monochrome ([src](https://design.google/library/google-logo-brand-gaja-sidrys-caple)).
   - *Colour check:* Are light surfaces calm ivory (not mint/cyan)? Are dark surfaces rich ink (not `#000` pits or muddy olive)? Is every text/badge `>= 4.5:1`?
   - *Accessibility check:* `48dp` targets, icon plus label on nav and primary CTAs, active state shown by more than colour, 200% text still fits ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/material-design-awards-2019)).
   - *Anti-slop check:* Any card-in-card nesting, divider clutter, stranded wide-screen rows, system-font monotony, or blank hero boxes?
3. Fix the top 1–3 structural visual flaws before finishing.

## 7. Google Design Library References (Load When Relevant)

Distilled from every article on [design.google/library](https://design.google/library), with the source cited beside each rule. The house rules above win on conflict.

- [`references/colour-type-shape.md`](references/colour-type-shape.md): relational colour, brand-colour budget, palette audits, semantic and dark/ambient colour, type roles, optical sizing, numerals, variable fonts, multiscript, icons, shape and depth.
- [`references/layout-motion-a11y.md`](references/layout-motion-a11y.md): grids and navigation, purposeful motion, sound and haptics, accessibility checks, feedback, offline and empty states.
- [`references/ai-ux-and-conversation.md`](references/ai-ux-and-conversation.md): need-first AI, trust/control/confidence, AI visual language (sparkle, gradients, generated layouts), fairness, voice and conversation design.
- [`references/process-and-review.md`](references/process-and-review.md): problem framing, field research and surveys, prototyping fidelity, staged design reviews, theming and handoff.

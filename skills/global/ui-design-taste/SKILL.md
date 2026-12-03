---
name: ui-design-taste
description: Visual design taste, OKLCH colour harmony, expressive typography pairing, anti-AI-slop layout rules, adaptive desktop/mobile ergonomics, and unanchored visual critique. Use before designing, styling, or reviewing any mobile, desktop, or web UI.
---

# UI Design Taste & Anti-Slop Craft

Good UI looks authored for its specific subject matter, not assembled from default component templates. Apply these rules across Android/iOS (Compose Multiplatform), Desktop (Compose Desktop, native/web), and web dashboards. In Compose projects, pair this skill with `material3-expressive`.

## 1. Commit to a 5-Line Design Brief Before Writing UI

Before touching theme or screen code, decide (and record in `.agents/DESIGN.md` or `.agents/rules/project.md`):

1. **Subject & mood:** What physical or editorial world does this tool belong to? (e.g., *darkroom & contact sheets*, *printed train timetable*, *warm neighbourhood bakery*, *botanical trading floor* — never "modern clean AI app".)
2. **Surface atmosphere:** Warm ivory/stone light canvas (`OKLCH C <= 0.018`) + hue-tinted deep ink dark canvas (`OKLCH L 0.13..0.18`, never `#000000` pits inside cards, never cold neutral grey).
3. **Accent & semantic palette:** 1 primary brand seed (5–10% screen budget) + 2–4 semantic container hues for distinct categories/states so screens aren't monochrome.
4. **Typeface voice:** 1 variable UI sans (`Google Sans Flex` or platform geometric sans) + 1 expressive display/serif voice (`Fraunces`, `Instrument Serif`, `Bricolage Grotesque`, `Big Shoulders Display`, etc.) + 1 tabular mono (`Geist Mono` / `Google Sans Code`).
5. **Signature surface:** 1–2 bespoke domain visuals per app (interactive chart, dial, custom card art, proportional bar, tactile control) rather than generic cards and text rows.

## 2. Colour Taste & OKLCH Harmony

- **90% calm chassis, 10% vivid chroma:** Keep `background` and base `surface` calm. High-chroma accents belong on the single primary action, active nav pill, and small identity badges — never splashed across full-screen light backgrounds.
- **Tame auto-generated palettes (MaterialKolor / Theme Builder):**
  - Never ship hospital-mint (`#E8FFF0`) or ice-cyan (`#E2FFFF`, `#F1FBFF`) light backgrounds; clamp light neutral chroma low (`OKLCH L 0.97..0.985, C 0.005..0.018`) tinted faintly toward the seed hue.
  - Never leave `surfaceContainerLowestDark` at `#000000` unless an explicit AMOLED mode is toggled on; step dark containers smoothly (`L ~0.12 -> 0.15 -> 0.18 -> 0.22 -> 0.26`) in the seed's own hue (`deep` / `dusk`).
  - Audit auto-rotated `secondaryContainer` / `tertiaryContainer` hues: mathematical hue rotations often produce muddy swamp-olive next to indigo/violet. Override secondary/tertiary seeds by hand when they clash.
- **Ban generic AI palettes:** Avoid default cyan/teal-on-dark (`hue 155..200°`), neon purple-to-blue gradients, and washed-out lavender-grey everywhere unless the domain genuinely demands it.
- **Semantic multi-hue worlds:** When a screen shows 3–4 distinct modes, categories, or metrics (e.g., *Sun / Battery / Grid / Home*, or *Daily mix / Timed rush / Ear training*), give each card its own harmonized dark/light tonal family at matching perceived lightness (`OKLCH L` within ±0.03) instead of 4 identical grey cards.
- **Hue-tinted secondary ink & hard contrast floors:**
  - Secondary text on a coloured container must be hue-tinted toward that container's foreground — never raw neutral `#888888` grey.
  - Enforce WCAG contrast: `>= 4.5:1` for body/labels, `>= 3.0:1` for large display type and active controls, in both light and dark modes.

## 3. Typography as Personality

- **Never rely on bare system defaults alone** (`FontFamily.Default` / plain `Roboto` / `Inter` at one weight) for every role. Pair a clean UI workhorse (`Google Sans Flex`) with an intentional display/editorial voice:
  - *Editorial, reading, learning, photography:* `Fraunces` or `Instrument Serif` (use italic sparingly for names, pull-quotes, or empty-state prompts).
  - *Finance, studio collaboration, data tools:* `Bricolage Grotesque` + `Instrument Serif` + `Geist Mono`.
  - *Travel, tickets, schedules, hardware utilities:* `Big Shoulders Display` or `Doto` (codes/timers) + `Google Sans Code`.
  - *Food, consumer lifestyle, playful habits:* rounded/ expressive display (`DynaPuff`, `Plus Jakarta Sans`, `Outfit`) + `Google Sans Flex`.
- **Variable font optical tuning:** On dark backgrounds, light text blooms (halates); step variable `GRAD` down (`-25` to `-50` on `Google Sans Flex`) so dark-mode strokes match light-mode perceived weight without reflowing layout.
- **Tabular numerals (`tnum`) everywhere numbers can change or align:** Prices, balances, percentages, timers, scores, byte sizes, transfer speeds, coordinates, and table columns must enable `tnum`.
- **Tight display tracking, generous hierarchy:** Pull large display/headline tracking slightly tighter (`-0.02em` to `-0.03em`, never tighter than `-0.04em`). Never shout in `ALL CAPS` except tiny `10–11sp` eyebrow metadata with `+0.06em` tracking.

## 4. Spatial Composition & Anti-Slop Hard Bans

Adapted from `pbakaus/impeccable` (`craft-floor`), `anthropics/skills` (`frontend-design`), and `ibelick/ui-skills`:

- **NEVER stack 3+ uniform full-width cards vertically** (`Icon-in-circle + Bold Title + Subtitle` repeated down a scroll view). Vary visual weight: open canvas hero -> 2- or 3-up asymmetric Bento stat strip -> compact list or horizontal peek carousel -> floating pill toolbar.
- **NEVER nest elevated cards inside cards** (`Card` -> inner `Card` -> inner bordered box). Group sub-items with whitespace, subtle tonal fills (`surfaceContainerHigh` on `surfaceContainerLow`, zero shadow), or inline segmented rows.
- **NEVER ship "ghost cards" or muddy shadows:** Never combine a drop shadow with a `1dp` border, and never put grey elevation shadows under light pastel buttons or cards — use tonal surface steps instead.
- **NEVER slice screens with wireframe `HorizontalDivider`s** when 12–20dp of whitespace or a tonal container shift groups content cleaner.
- **NEVER ship placeholder UI (`#1..#10` chips, empty frame-0 animation boxes, plain monochrome rectangles as "card art"):**
  - Sample/preset pickers show real, human, domain-rich snippets.
  - Every Lottie/animated hero must render a meaningful static pose at `progress = 0f` (or a Compose `Canvas`/vector illustration) so static screenshots and reduced-motion users never see a blank box.
  - Virtual cards, tickets, bookshelves, and gauges use bespoke geometry (Guilloché arcs, scalloped cutouts, proportional bars, custom dot-matrix QR codes tinted to the theme).
- **Primary action dominance:** Exactly one button per view gets primary high-chroma fill and dominant size; secondary actions (`Prev/Next`, `From photo`, `Cancel`) step down in size and chroma so three giant pastel blocks never compete.
- **Warm, human, contextual microcopy:** Prefer *"Up late? Ready when you are."* or *"92% on protected lanes"* over developer labels like *"Dashboard"*, *"Playground"*, *"Current status"*, or *"Items (0)"*.

## 5. Desktop, Tablet & Unfolded (`>= 840dp`) Ergonomics

Desktop and unfolded apps are **not** stretched phone screens:

- **Cap single-column width (`<= 680–720dp`):** Never stretch a list row across a `1280px+` window with the title on the far left and a status badge stranded `1,100px` away on the far right. Either split into two panes or center/bound the column.
- **Canonical 2-pane & multi-column layouts:** At `>= 840dp`, promote list/feed screens to `ListDetail` (`38–42%` list + `58–62%` detail) and card boards to 3–4 masonry/Bento columns.
- **Never leave an unselected detail pane blank:** Render a calm, illustrated empty-selection state (*fanned cards / mascot + serif prompt + one-line hint*).
- **Desktop density & chrome:** Tighten padding (`8dp/12dp` gaps vs `16dp/24dp` mobile), keep primary navigation rails at `<= 7` items so the rail **never scrolls vertically** in the default window height (`840dp+`), and integrate custom borderless window captions cleanly with theme surfaces.
- **Pointer & keyboard first-class:** Subtle row/button hover fills (`fastEffectsSpec`, never hover scale/layout jumps), right-click context menus, visible keyboard focus rings, `Ctrl`/`Cmd` shortcuts, and OS-native dialog button order.

## 6. Unanchored Visual Critique Gate (Before Declaring Done)

Adapted from `ibelick/ui-skills` (`improve-ui`) and `rock3r/android-ux-skills`:

1. Render and visually inspect **four real states**: Dark, Light, `font_scale = 1.5`, and Wide/Desktop (`>= 840dp` where supported).
2. Critique the rendered image **unanchored** (pretend someone else wrote the code; never rationalize a flaw because the code is already written):
   - *Squint test:* Is there one unmistakable focal point, or 5 equal boxes fighting for attention?
   - *Colour check:* Are light surfaces calm ivory (not mint/cyan)? Are dark surfaces rich ink (not `#000` pits or muddy olive)? Is every text/badge `>= 4.5:1`?
   - *Anti-slop check:* Any card-in-card nesting, divider clutter, stranded wide-screen rows, system-font monotony, or blank hero boxes?
3. Fix the top 1–3 structural visual flaws before finishing.

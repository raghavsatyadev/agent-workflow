# Spatial Composition, Anti-Slop & Desktop/Unfolded Reference

Platform-agnostic rules for layout rhythm, bespoke domain surfaces, and wide-screen (`>= 840dp`) / desktop / web UX. The Compose API mapping (`ListDetailPaneScaffold`, `SegmentedItemShape`, `HorizontalMultiBrowseCarousel`, `AppWindowFrame`, `TrayFlyoutWindow`, …) lives in `material3-expressive-android`.

---

## 1. Anti-Slop Rules (What Never to Ship)

1. **No "3 identical full-width cards" screens:** Never build a screen out of 3–5 full-width cards stacked vertically where every card starts with a round icon + bold title + subtitle. Mix **at least three spatial primitives**:
   - *Open hero directly on the background* (big tabular figure, display greeting, or interactive canvas — no bounding box).
   - *2-up or 3-up Bento stat tiles* (equal-weight tiles with `12dp` gaps and distinct semantic container tints).
   - *Horizontal peek carousel* (showing `15–25%` of the next card so scrollability is self-evident).
   - *Compact grouped list* (segmented items: `24dp` outer corners on first/last item, `4dp` inner corners with a `2dp` gap) instead of thin dividers.
2. **Never nest a card inside a card:** An outer elevated card must never contain inner cards or `1dp` bordered boxes. Use flat tonal pills (higher surface-container tone, no shadow) or clean typographic columns inside a container.
3. **Zero muddy shadows & zero "ghost cards":** Never combine a drop shadow with a border. Never shadow light pastel buttons or cards — M3 Expressive communicates hierarchy through **surface tone, shape morph, and scale**, not grey drop shadows.
4. **Action hierarchy (1 dominant CTA):** In transport bars, trade tickets, or action rows, only the primary action gets the `primary` / `primaryContainer` fill and largest footprint (e.g., centre `Play/Pause` squircle or `Scan QR` pill). Secondary siblings (`Prev/Next`, `From photo`, `Paste link`) step down in container chroma (`surfaceContainerHigh`) and height so three giant pastel blocks never fight.
5. **No dead top voids or wireframe dividers:** Never leave 20–30% blank whitespace above a small centred pill (`End Match`) or slice a screen with full-bleed dividers. Anchor secondary/destructive actions in the top app bar or overflow, and let the core domain value own the hero zone.
6. **No blank frame-0 animations or placeholder `#1..#10` chips:**
   - Many Lottie/vector animations start at `alpha = 0` on frame `0`, producing an empty box in static screenshots and reduced-motion mode. Verify progress `0` renders a complete illustration (or rest at `0.35..0.5` progress under reduced motion).
   - Sample/preset pickers show real prose/examples, never `#1`, `#2`, …, `#10`.

---

## 2. Signature Domain Surfaces & Expressive Identity

Every app in the `m3e.c5inco.dev` showcase earns its polish from **1–2 custom canvas or bespoke layout surfaces** tailored to its domain:

- **Proportional & multi-hue bars over text bullets:** Show route safety (`45% protected · 46% quiet`), budget splits, or storage breakdown as a rounded multi-segment bar with `2dp` gaps and rounded inner caps.
- **Physical & tactile metaphors:**
  - *Cards & wallets:* subtle Guilloché contour arcs, metallic chip geometry, and network marks; enforce `>= 4.5:1` contrast on card text — never a bare flat green/blue rectangle with tiny corner labels.
  - *Tickets & passes:* scalloped side cutouts, condensed route codes (`SFO -> HND`), curved flight/progress arcs.
  - *QR codes & scannables:* rounded dot/squircle modules tinted in the screen's high-contrast foreground on a themed card, not a raw black-on-white bitmap.
  - *Gauges, dials & heatmaps:* 24-hour circadian arcs, rule-of-thirds viewfinders, 365-day intensity grids, and sparklines with soft gradient area fills (accent at `~28%` fading to transparent).
- **Shape + colour per identity:** Assign each agent, ticker, collection, status, or category a deterministic `(expressive shape, container tone)` pair so users recognize items pre-attentively by silhouette as well as hue.
- **Contextual, human copy:** Greet gently when appropriate (*"Up late, Ada?"*, *"Running on sunshine"*), state plain reasons (*"The west end sits in the tree's shadow late in the day"*), and ban robotic headers (*"Playground"*, *"Dashboard"*, *"Module status"*).

---

## 3. Compact → Expanded, Unfolded, Tablet, Desktop & Web

Drive layout from the window size class across phone, foldable (`2152x2076` unfolded), tablet, desktop (`1280x840` default window), and browser viewports:

| Width class | Navigation | Content structure | Max single-column width |
| --- | --- | --- | --- |
| **Compact (`< 600dp`)** | Bottom navigation bar or floating M3E toolbar | Single pane (`16dp` horizontal padding, `12–16dp` vertical rhythm) | Fill width |
| **Medium (`600..839dp`)** | Collapsed navigation rail | 2-column Bento grid or bounded `640dp` column | `640dp` |
| **Expanded+ (`>= 840dp` / unfolded / desktop / web)** | Navigation rail or wide rail (`<= 7` items; **never** overflows `840dp` height) | Canonical list-detail (`38–42%` list, `58–62%` detail), supporting pane, or 3–4 column masonry/Bento | `680dp` (never stretch rows full-bleed) |

### Desktop & Web Craft

1. **Never strand trailing actions or badges across wide rows:** A row with its label at `x = 24dp` and its status pill at `x = 1240dp` breaks eye tracking. Put rows inside a `<= 680dp` pane, a structured multi-column table with right-aligned `"tnum"` columns, or the left pane of a list-detail split.
2. **Never show a blank detail pane:** When nothing is selected, render a centred empty-selection state (expressive shape or vector illustration + display title like *"Pick a stock"* / *"Pick a channel"* + 1-line hint).
3. **Rail item budget:** If an app has `> 7` destinations (e.g., 11 tools in a developer utility), group secondary tools under a segmented sub-tab inside the workspace or a collapsible grouped sidebar — **a primary rail must never scroll vertically at `840dp` window height**.
4. **Integrated window chrome:** On Windows/macOS desktop apps, prefer a borderless custom caption bar (drag region, app mark, compact search/context pill, hoverable minimize/maximize, `#C42B1C` close hover on Windows; traffic-light inset on macOS) seamless with the surface colour. Avoid `480x800` phone-sized desktop windows; default to `1280x840` (min `900x620`).
5. **Pointer, focus & keyboard:**
   - Every clickable row, chip, and icon button gets a hover state on the fast effects spring (`~6%` on-surface fill or subtle corner morph — **never** scale or shift layout on hover).
   - Text/log/item rows are selectable and expose a context menu (Copy, Open, Reveal, Delete).
   - Keyboard shortcuts (`Ctrl/Cmd+F` search, `Up/Down` list selection, `Esc` dismiss) and visible `2dp` primary-colour focus rings.
   - Respect OS dialog button order (`Primary` left / `Cancel` right on Windows; `Cancel` left / `Primary` right on macOS/Android/iOS).
6. **Windows 11 system tray right-click flyouts (never legacy menus):**
   - **Never** ship the toolkit's default tray popup (AWT `PopupMenu`) or un-themed Win32 `TrackPopupMenu`: both render stark `#F0F0F0` square Windows 95 menus that ignore dark mode.
   - Instead open an undecorated, transparent, always-on-top themed flyout anchored above the cursor (clamped to the work area, dismissed on focus loss or `Esc`) matching **Windows 11 `MenuFlyout` specs**:
     - Outer container: `8dp` corner radius, `4dp` internal padding, `1dp` subtle stroke (`outlineVariant` at `~45%` / `#3D3D3D` dark), dark `#2C2C2C` / `surfaceContainerHigh` fill, soft drop shadow.
     - Menu items: `36dp` height, `4dp` hover highlight radius (`~8%` on-surface), `16dp` leading rounded icon, `13sp` `Google Sans Flex` label, and a `1dp` inset divider (`8dp` horizontal padding) above `Quit`.
   - Also opt the process into dark OS menus (`uxtheme.dll` ordinal 135 `SetPreferredAppMode(AllowDark)` + `FlushMenuThemes()`) at startup.

# Spatial Composition, Anti-Slop & Desktop/Unfolded Reference

Rules for layout rhythm, bespoke domain surfaces, and wide-screen (`>= 840.dp`) / Compose Desktop UX.

---

## 1. Compose Anti-Slop Rules (What Never to Ship)

1. **No "3 identical full-width cards" screens:** Never build a screen out of 3–5 full-width `Card`s stacked in a `Column`/`LazyColumn` where every card starts with a `CircleShape` icon + bold title + subtitle. Mix **at least three spatial primitives**:
   - *Open hero directly on the background* (big tabular figure, serif greeting, or interactive canvas — no bounding box).
   - *2-up or 3-up Bento stat tiles* (`Row(horizontalArrangement = spacedBy(12.dp))` with `Modifier.weight(1f)` and distinct semantic container tints).
   - *Horizontal peek carousel* (`HorizontalMultiBrowseCarousel` or `LazyRow` showing `15–25%` of the next card so scrollability is self-evident).
   - *Compact grouped list* (`SegmentedItemShape`: `24.dp` outer corners on first/last item, `4.dp` inner corners with `2.dp` gap) instead of thin `HorizontalDivider`s.
2. **Never nest `Card` inside `Card`:** An outer `Card`/`ElevatedCard` must never contain inner `Card`s or `1.dp` bordered boxes. Use flat tonal pills (`Surface(color = surfaceContainerHigh, tonalElevation = 0.dp, shadowElevation = 0.dp)`) or clean typographic columns inside a container.
3. **Zero muddy shadows & zero "ghost cards":** Never combine `shadowElevation > 0.dp` with `border = BorderStroke(...)`. Never apply `shadowElevation` to light pastel buttons or cards — M3 Expressive communicates hierarchy through **surface tone, shape morph, and scale**, not grey drop shadows.
4. **Action hierarchy (1 dominant CTA):** In transport bars, trade tickets, or action rows, only the primary action gets `primary` / `primaryContainer` fill and largest footprint (e.g., center `Play/Pause` squircle or `Scan QR` pill). Secondary siblings (`Prev/Next`, `From photo`, `Paste link`) step down in container chroma (`surfaceContainerHigh`) and height so three giant pastel blocks never fight.
5. **No dead top voids or wireframe dividers:** Never leave 20–30% blank whitespace above a small centered pill (`End Match`) or slice a screen with full-bleed `HorizontalDivider`s. Anchor secondary/destructive actions in the top app bar or overflow, and let the core domain value own the hero zone.
6. **No blank frame-0 Lottie or placeholder `#1..#10` chips:**
   - Many Lottie animations start at `alpha = 0` on frame `0`, producing an empty box in static screenshots and reduced-motion mode. Verify `progress = 0f` renders a complete illustration (or rest at `progress = 0.35f..0.5f` when `animationsEnabled()` is false).
   - Sample/preset pickers show real prose/examples, never `#1`, `#2`, …, `#10`.

---

## 2. Signature Domain Surfaces & Expressive Identity

Every app in the `m3e.c5inco.dev` showcase earns its visual polish from **1–2 custom Compose `Canvas` or bespoke layout surfaces** tailored to its domain:

- **Proportional & multi-hue bars over text bullets:** Show route safety (`45% protected · 46% quiet`), budget splits, or storage breakdown as a rounded multi-segment horizontal bar with `2.dp` gaps and rounded inner caps.
- **Physical & tactile metaphors:**
  - *Cards & wallets:* Draw subtle `Canvas` Guilloché contour arcs, metallic chip geometry, and network marks; enforce contrast (`>= 4.5:1`) on card text — never ship a bare flat green/blue rectangle with tiny corner labels.
  - *Tickets & passes:* Scalloped side cutouts via custom `Shape`, condensed route codes (`SFO -> HND`), curved flight/progress arcs.
  - *QR codes & scannables:* Render QR modules as rounded dots/squircles tinted in the screen's high-contrast foreground/accent on a themed card rather than dropping a raw black-on-white bitmap.
  - *Gauges, dials & heatmaps:* 24-hour circadian arcs, interactive rule-of-thirds viewfinders, 365-day amber/emerald intensity grids, and sparklines with gradient area fills (`Brush.verticalGradient(accent.copy(alpha = 0.28f), Transparent)`).
- **Shape + colour per identity:** Assign each agent, ticker, collection, status, or category a deterministic pair of `(MaterialShapes.*, ContainerTone)` so users recognize items pre-attentively by silhouette as well as hue.
- **Contextual, human copy:** Greet gently when appropriate (*"Up late, Ada?"*, *"Running on sunshine"*), state plain reasons (*"The west end sits in the tree's shadow late in the day"*), and ban robotic headers (*"Playground"*, *"Dashboard"*, *"Module status"*).

---

## 3. Unfolded, Tablet & Compose Desktop (`jvmMain`) Architecture

Use `currentWindowAdaptiveInfo().windowSizeClass` across mobile, foldable (`2152x2076` unfolded), tablet, and Compose Desktop (`1280x840` default window):

| Width class | Navigation | Content structure | Max single-column width |
| --- | --- | --- | --- |
| **Compact (`< 600.dp`)** | Bottom `NavigationBar` or floating M3E `HorizontalFloatingToolbar` | Single pane (`16.dp` horizontal padding, `12–16.dp` vertical rhythm) | Fill width |
| **Medium (`600..839.dp`)** | Collapsed `NavigationRail` | 2-column Bento grid or bounded `640.dp` column | `640.dp` |
| **Expanded+ (`>= 840.dp` / Unfolded / Desktop)** | `NavigationRail` or `WideNavigationRail` (`<= 7` items; **never** overflows `840.dp` height!) | Canonical `ListDetailPaneScaffold` (`38–42%` list, `58–62%` detail), `SupportingPaneScaffold`, or 3–4 column Masonry/Bento | `680.dp` (never stretch rows full-bleed!) |

### Desktop-Specific Craft (`Compose Desktop` & Web Dashboards)

1. **Never strand trailing actions or badges across wide rows:** A row with its label at `x = 24.dp` and its status pill at `x = 1240.dp` breaks eye tracking. Put rows inside a `widthIn(max = 680.dp)` pane, a structured multi-column table with right-aligned `"tnum"` columns, or the left pane of a `ListDetail` split.
2. **Never show a blank detail pane:** When no item is selected in `ListDetailPaneScaffold`, render a centered empty-selection state (`MaterialShapes` or vector illustration + expressive serif/display title like *"Pick a stock"* / *"Pick a channel"* + 1-line hint).
3. **Rail item budget:** If an app has `> 7` destinations (e.g., 11 tools in a developer utility), group secondary tools under a segmented sub-tab inside the workspace or a collapsible grouped sidebar — **a primary `NavigationRail` must never vertically scroll at `840.dp` window height**.
4. **Integrated window chrome:** On Windows/macOS Compose Desktop, prefer a borderless custom caption bar (`AppWindowFrame` pattern: drag region, app mark, compact search/context pill, hoverable minimize/maximize, `#C42B1C` close hover on Windows; traffic-light inset on macOS) seamless with `colorScheme.surface`. Avoid `480x800` phone-sized desktop windows; default desktop windows to `1280x840` (`minWidth = 900.dp, minHeight = 620.dp`).
5. **Pointer, focus & keyboard:**
   - Every clickable list row, chip, and icon button on desktop gets a `hoverable` state animated via `fastEffectsSpec()` (`onSurface.copy(alpha = 0.06f)` fill or subtle corner morph — **never** scale or shift layout on hover).
   - Wrap text/log/item rows in `SelectionContainer` or `ContextMenuArea` (Copy, Open, Reveal, Delete).
   - Provide `onPreviewKeyEvent` shortcuts (`Ctrl/Cmd+F` search, `Up/Down` list selection, `Esc` dismiss) and visible `2.dp` `colorScheme.primary` focus rings for keyboard navigation.
   - Respect OS dialog button order when platform-specific (`Primary` left / `Cancel` right on Windows; `Cancel` left / `Primary` right on macOS/Android/iOS).
6. **Windows 11 System Tray Right-Click Flyouts (Never AWT `PopupMenu` / Raw Win32 `HMENU`):**
   - **NEVER** use Compose Desktop's default `androidx.compose.ui.window.Tray(menu = { ... })` AWT `PopupMenu` or un-themed Win32 `TrackPopupMenu`: both render stark `#F0F0F0` square Windows 95 menus that ignore dark mode and look broken on Windows 11.
   - Instead, handle right-click (`WM_CONTEXTMENU` / `MouseAdapter`) on the notification-area icon and open an undecorated, transparent, always-on-top **Compose `TrayFlyoutWindow`** anchored above the cursor (clamped to `GraphicsEnvironment.maximumWindowBounds`, auto-dismissing on `windowLostFocus` or `Esc`) matching **Windows 11 `MenuFlyout` specs**:
     - Outer container: `8.dp` corner radius (`OverlayCornerRadius`), `4.dp` internal padding, `1.dp` subtle stroke (`outlineVariant.copy(alpha = 0.45f)` / `#3D3D3D` dark), dark `#2C2C2C` / `surfaceContainerHigh` fill, soft drop shadow.
     - Menu items: `36.dp` height, `4.dp` hover highlight radius (`onSurface.copy(alpha = 0.08f)`), `16.dp` leading rounded icon, `13.sp` `Google Sans Flex` label, and `1.dp` inset divider (`8.dp` horizontal padding) above `Quit`.
   - Also invoke `uxtheme.dll` ordinal 135 `SetPreferredAppMode(1)` (`AllowDark`) + `FlushMenuThemes()` at startup on Windows so any OS-owned chrome honors dark mode.

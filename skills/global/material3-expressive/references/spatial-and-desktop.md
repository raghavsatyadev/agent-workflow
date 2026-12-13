> Read when: composing M3E screens from spatial primitives, building signature domain surfaces, or specifying wide/desktop panes, window chrome or tray flyouts.

# M3E Spatial Composition & Desktop Spec
Bans and core wide-screen rules: `ui-design-taste` §4. Compose API mapping: `material3-expressive-android`.

## 1. Spatial primitives (mix at least three)
- *Open hero* on the background (big tabular figure, display greeting, interactive canvas; no box).
- *2/3-up Bento tiles*: `12dp` gaps, distinct semantic container tints.
- *Peek carousel*: shows `15–25%` of the next card.
- *Segmented grouped list*: `24dp` outer / `4dp` inner corners, `2dp` gap.
- Inside a container: flat tonal pills (higher container tone, no shadow) or typographic columns, never inner cards or `1dp` boxes. Hierarchy via surface tone, shape morph and scale, not grey shadows.
- Dominant CTA owns `primary`/`primaryContainer` (centre `Play/Pause` squircle, `Scan QR` pill); siblings (`Prev/Next`, `From photo`, `Paste link`) drop to `surfaceContainerHigh` and shorter height.
- No dead top voids (20–30% blank above a small centred `End Match` pill): put secondary/destructive actions in the top bar/overflow; the domain value owns the hero.
- Lottie/vector frame `0` often `alpha = 0`: verify progress `0` renders a full illustration, or rest at `0.35..0.5` under reduced motion.

## 2. Signature domain surfaces
- Proportional multi-segment bars (`45% protected · 46% quiet`, budgets, storage) with `2dp` gaps and rounded inner caps instead of bullets.
- Cards/wallets: Guilloché arcs, chip geometry, network marks, `>= 4.5:1` text. Tickets: scalloped cutouts, route codes (`SFO -> HND`), progress arcs. QR: rounded dot/squircle modules tinted to the theme. Gauges/heatmaps: 24-hour arcs, rule-of-thirds viewfinders, 365-day grids, sparklines with accent area fill at `~28%` fading to transparent.
- Human copy: *"Up late, Ada?"*, *"Running on sunshine"*, plain reasons; never *"Playground"*, *"Module status"*.

## 3. Width classes (phone, foldable `2152x2076` unfolded, tablet, desktop, browser)
| Class | Navigation | Content | Max column |
| --- | --- | --- | --- |
| Compact `< 600dp` | bottom bar or floating toolbar | single pane, `16dp` horizontal padding, `12–16dp` vertical rhythm | fill |
| Medium `600..839dp` | collapsed rail | 2-column Bento or bounded column | `640dp` |
| Expanded `>= 840dp` | rail/wide rail `<= 7` items, never scrolls at `840dp` height | list-detail `38–42%`/`58–62%`, supporting pane, 3–4 column masonry | `680dp` |

- Wide rows: `<= 680dp` pane, multi-column table with right-aligned `"tnum"` columns, or left pane of a split. Empty detail: shape/vector + *"Pick a stock"* / *"Pick a channel"* + 1-line hint.
- `> 7` destinations (e.g. 11 dev tools): segmented sub-tabs or collapsible grouped sidebar.

## 4. Desktop & web craft
- Borderless caption: drag region, app mark, search/context pill, hoverable min/max, `#C42B1C` close hover (Windows), traffic-light inset (macOS). Default `1280x840`, min `900x620`; never `480x800` phone-sized windows.
- Hover on fast effects (`~6%` on-surface fill or subtle corner morph; never scale/shift). Selectable rows with context menu (Copy, Open, Reveal, Delete). Shortcuts `Ctrl/Cmd+F`, `Up/Down`, `Esc`; `2dp` primary focus ring. Dialog order: `Primary` left / `Cancel` right on Windows; `Cancel` left / `Primary` right on macOS/Android/iOS.
- **Windows 11 tray flyout (`MenuFlyout` spec):** never AWT `PopupMenu` or un-themed `TrackPopupMenu` (stark `#F0F0F0` square menus ignoring dark mode). Open an undecorated, transparent, always-on-top flyout above the cursor, clamped to the work area, dismissed on focus loss/`Esc`:
  - Container `8dp` radius, `4dp` padding, `1dp` stroke (`outlineVariant` `~45%` / `#3D3D3D` dark), `#2C2C2C`/`surfaceContainerHigh`, soft shadow.
  - Items `36dp` high, `4dp` hover radius (`~8%` on-surface), `16dp` leading rounded icon, `13sp` `Google Sans Flex` label, `1dp` inset divider (`8dp` padding) above `Quit`.
  - At startup: `uxtheme.dll` ordinal 135 `SetPreferredAppMode(AllowDark)` + `FlushMenuThemes()`.

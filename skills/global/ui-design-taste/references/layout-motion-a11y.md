> Read when: designing navigation/grids, motion purpose, sound or haptics, accessibility passes, feedback, offline or empty states.

# Layout, Motion & Accessibility Lessons
Source: Google Design Library articles (design.google/library, crawled 2026-12-07). `SKILL.md` wins on conflict; M3E motion roles live in `material3-expressive`.

## 1. Layout & Navigation
- dp/pt units, 8dp grid, 4dp type baseline; breakpoints by content (~75-character lines), not device. Constant gutters across breakpoints.
- Keep familiar placement of nav, back and primary actions; offer a calmer variant for dense/work tools. Too many CTAs = unfocused problem: trim scope first.
- 3–5 top-level destinations in a bar, rest in a drawer/"More"; never a horizontally scrolling nav bar; mirror layout for RTL.
- One adaptive framework reflowing across phone, tablet, desktop, TV; phone lists become grids or two panes. Watches: one glanceable task.
- Embed data in controls (price bars in a date picker); persistent selection tray while browsing; hover toolbar with "apply to all".
- "Point north": open on the single most important action. Never port layouts 1:1 between platforms (swipeable tabs on Android; long-press never hides essential menus).

## 2. Motion
- Every animation has a job (focus, cause/effect, spatial relationship); physical easing on curved arcs; start/end mirror the user's action direction; grow from the tap point (FAB becomes its surface).
- One surprise per sequence. Grid delete: slide neighbours into the gap + cross-fade. Animate changing numbers. Skeleton first, then content; showiest transitions for core actions; shared element (artwork, avatar) links screens.
- Respond instantly; ambient/glanceable surfaces may enter slowly (~2 s). Scale motion to device capability. Celebrate occasionally. Edge resistance and fling momentum; prototype with drag progress as the timeline.
- Long downloads: animated progress + time remaining, pause/cancel, offline-ready confirmation. Sensitive input (passwords, payments): low-key progress.

## 3. Sound & Haptics
- Each cue confirms, alerts or expresses brand; more frequent = quieter and shorter; silence is negative space. Small learnable sound family sharing a motif.
- Pair haptics with motion, subtle and consistent. Short notifications; alarms ramp gently; escalate urgency in steps with an on-screen explanation. Progressive cues help blind/low-vision users.

## 4. Accessibility
- Exceed contrast minimums; test dimmed and in direct sun. Targets `>= 48dp`; 200% text and both orientations without loss.
- Icon + label on nav and primary CTAs; active nav item with more than one cue. Run an accessibility scanner during design review.
- Run key journeys end to end with the screen reader; app audio must coexist with it. Bordered buttons, clear focus outlines, logical focus order.
- Cognitive accessibility: plain language, predictable flows, few steps to remember; honour OS reduced motion, colour scheme, contrast.
- Local formats for dates, numbers, currency, names; test low-end devices (480x800), slow networks, offline. Alt text states meaning, not just content. Curated accessible defaults plus user font/size/spacing choice.

## 5. Interaction & Feedback
- Act -> respond -> confirm with real system state; acknowledge every touch. One colour = one meaning; group related alerts.
- Every gesture has a visible alternative. Progressive disclosure for advanced options. Empty states explain and offer the first action.
- Data screens: headers state the takeaway, actionable insight over raw numbers, tone matched to stakes, personalised interpretation.
- Offline is normal: pin icon + label for offline-ready content, file size before download, queue actions, notify on completion.
- Wellbeing: no raw usage totals without context or shaming; healthy defaults (quiet hours, batched notifications). Shared devices: in-app PIN/pattern lock for sensitive content.

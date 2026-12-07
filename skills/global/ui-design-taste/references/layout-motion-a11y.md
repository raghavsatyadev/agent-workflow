# Layout, Motion, Sound & Accessibility Lessons (Google Design Library)

Platform-agnostic rules from [design.google/library](https://design.google/library) (crawled 2026-12-07), one cited source per rule. House rules in `SKILL.md` win on conflict. Compose/Material versions live in `material3-expressive/references/material-library-lessons.md`.

## 1. Layout & Navigation

- Use density-independent units (dp/pt) and an 8dp layout grid with a 4dp baseline for type; set breakpoints by content (line length around 75 characters), not by device. ([src 1](https://design.google/library/demystifying-density), [src 2](https://design.google/library/design-ios-android-and-back-again))
- Make the primary action bigger and put it within thumb reach; in Google's research users found it up to four times faster. Label actions instead of relying on icons alone. ([src](https://design.google/library/expressive-material-design-google-research))
- Expressive layouts must not break basic patterns: keep the familiar placement of navigation, back and primary actions, and offer a calmer variant for dense or work tools. ([src 1](https://design.google/library/expressive-material-design-google-research), [src 2](https://design.google/library/design-notes-material-3-expressive-liam-spradlin))
- Too many calls to action on one screen means the problem isn't focused yet; cut back to one primary action per view. ([src](https://design.google/library/reviewing-the-design-review))
- Navigation: 3–5 top-level destinations in a bar, more goes in a drawer or "More". Never use a horizontally scrolling nav bar. Mirror the whole layout for RTL. ([src](https://design.google/library/google-lookout-design-accessibility))
- Design one adaptive framework that reflows across phone, tablet, desktop and TV instead of separate layouts per device. ([src](https://design.google/library/google-home-ux-miche-alvarez))
- Phone lists should become grids or two panes on wide screens; don't just stretch them. ([src](https://design.google/library/material-design-awards-2015))
- Use whitespace and grouping instead of dividers; keep gutters constant across breakpoints so the rhythm survives. ([src 1](https://design.google/library/evernote-ideas-action), [src 2](https://design.google/library/reimagining-google-fonts))
- Put data inside controls (a value on a slider, a count on a chip) rather than in separate labels. ([src](https://design.google/library/material-design-awards-2017))
- Persistent selection: keep chosen items visible in a drawer or tray while the user keeps browsing; a hover toolbar with "apply to all" saves repeated work. ([src](https://design.google/library/reimagining-google-fonts))
- On watches and other small screens, cut to the one glanceable task; don't shrink the phone layout. ([src](https://design.google/library/hardware-and-software-can-work-together))
- Maps and wayfinding: keep north up by default and show the user's heading clearly. ([src](https://design.google/library/no-such-thing-offline))
- Never port a layout 1:1 between platforms. Respect each platform's navigation, back behaviour and conventions (tabs you can swipe on Android; long-press never hides essential menus). ([src](https://design.google/library/design-ios-android-and-back-again))

## 2. Motion

- Motion must have a job (guide focus, show cause and effect, show spatial relationships), and every animation should be justifiable by behaviour. Decoration comes last. ([src 1](https://design.google/library/making-motion-meaningful), [src 2](https://design.google/library/material-design-motion-sharon-harris))
- Use physical easing and curved arcs for movement; things accelerate and decelerate, they don't move linearly. ([src](https://design.google/library/making-motion-meaningful))
- Give each transition a clear start and end that matches the direction of the user's action (forward goes right/up, back goes left/down). ([src](https://design.google/library/gemini-ai-visual-design))
- Elements should grow from where they were tapped (container transform) and a floating action button should become the surface it opens. ([src 1](https://design.google/library/robinhood-investing-material), [src 2](https://design.google/library/absolutely-fab-button))
- Allow one surprise per sequence; choreograph the rest so the eye has one path. ([src](https://design.google/library/making-motion-meaningful))
- Deleting from a grid: slide the neighbours into the gap and cross-fade, so the reflow is easy to follow. ([src](https://design.google/library/making-motion-meaningful))
- Animate changing numbers (prices, counters) so users notice the change. ([src](https://design.google/library/robinhood-investing-material))
- Load the skeleton or layout first and fill in content after; keep the showiest transitions for core actions; use a shared element (artwork, avatar) to link screens. ([src](https://design.google/library/material-design-awards-2015))
- Respond to input instantly; ambient or glanceable surfaces can enter slowly (about 2 s) so they don't startle. ([src](https://design.google/library/transparent-screens))
- Scale motion to the device: subtler on large displays and wearables, never bouncing a whole TV screen. ([src](https://design.google/library/youtube-new-red-color))
- Celebrate occasionally, not every time; intermittent delight stays special. ([src](https://design.google/library/namaste-deadlines-asana-productivity))
- Give an assistant or voice UI distinct, learnable states (listening, thinking, speaking) with distinct motion for each. ([src 1](https://design.google/library/evolving-google-identity), [src 2](https://design.google/library/google-ai-era-visual-identity))
- Resistance at edges and momentum on fling make surfaces feel physical; drive prototypes by the input itself (drag progress as the timeline). ([src 1](https://design.google/library/viscosity-texture-dynamism-immersive), [src 2](https://design.google/library/tooling-up-prototyping))
- Long downloads need progress with time remaining and a pause/resume control. ([src](https://design.google/library/offline-design))
- During sensitive input (passwords, payments) use low-key progress, not loud animation. ([src](https://design.google/library/robinhood-investing-material))

## 3. Sound & Haptics

- Every sound and haptic needs a reason: confirm, alert, or express brand. The more often it plays, the quieter and shorter it should be. Silence is negative space. ([src 1](https://design.google/library/ux-sound-haptic-material-design), [src 2](https://design.google/library/google-pixel-sound-design-ux-conor-osullivan))
- Make sounds learnable: a small family that shares a motif, with distinct sounds for distinct meanings. ([src](https://design.google/library/ux-sound-haptic-material-design))
- Pair haptics with motion so a press feels like the thing it looks like; keep them subtle and consistent. ([src](https://design.google/library/ux-sound-haptic-material-design))
- Notifications should be short and pure; alarms ramp up gently instead of blasting. ([src](https://design.google/library/creating-consistency-one-pixel-at-a-time))
- Escalate urgency in steps and always pair an alert sound with an on-screen message that explains it. ([src](https://design.google/library/trusting-driverless-cars))
- Sound and haptic cues help blind and low-vision users; make them progressive (e.g. faster ticks when closer). ([src 1](https://design.google/library/ux-sound-haptic-material-design), [src 2](https://design.google/library/google-lookout-design-accessibility))

## 4. Accessibility

- Contrast: at least 4.5:1 for text and 3:1 for icons and large text, then go beyond the minimum where you can. Test dimmed and in direct sun. ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/expressive-material-design-google-research))
- Touch targets at least 48dp; support 200% text zoom and both orientations without losing content. ([src](https://design.google/library/designing-global-accessibility-part-iii))
- Pair icons with text labels on navigation and primary calls to action; show the active nav item with more than one cue (colour plus shape, weight or indicator). ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/material-design-awards-2019))
- Never rely on colour alone, and check with an accessibility scanner during design reviews, not after launch. ([src](https://design.google/library/designers-guide-accessibility-research))
- Run your key journeys end to end with the screen reader on. Make the screen reader coexist with app audio (duck it, don't fight it). ([src 1](https://design.google/library/designing-global-accessibility-part-2), [src 2](https://design.google/library/google-lookout-design-accessibility))
- Bordered buttons and clear focus outlines help low-vision users find targets; give keyboard users a logical focus order. ([src 1](https://design.google/library/google-lookout-design-accessibility), [src 2](https://design.google/library/material-design-eras))
- Design for cognitive accessibility as well: plain language, predictable patterns, fewer choices, and respect OS settings (reduced motion, contrast, text size) through media queries or platform APIs. ([src](https://design.google/library/io-2021-our-definitive-guide-design))
- Use local formats for dates, numbers, currency and names; test on low-end devices (480x800), slow networks and offline. ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/designing-global-accessibility-part-2))
- Alt text should say what an image means or feels like, not only what it shows. ([src](https://design.google/library/ambient-music-plays))
- Let users choose font, size and spacing; ship curated accessible defaults so nobody has to configure anything to get a usable app. ([src 1](https://design.google/library/lexend-readability), [src 2](https://design.google/library/material-design-ux-phil-cao))

## 5. Interaction & Feedback

- Each step follows act → respond → confirm. Feedback must show the real system state, not optimistic fiction; acknowledge every touch. ([src 1](https://design.google/library/user-friendly), [src 2](https://design.google/library/material-design-color-ayan-daniels))
- One colour means one thing across the product; group related alerts instead of firing them one by one. ([src](https://design.google/library/user-friendly))
- Every gesture needs a visible alternative (a button or menu item). ([src](https://design.google/library/no-such-thing-offline))
- Progressive disclosure: show the essentials and reveal advanced options on demand. ([src](https://design.google/library/method-podcast-episode-4))
- Empty states are onboarding: explain what goes here and offer the first action. ([src 1](https://design.google/library/design-notes-podcast-episode-2), [src 2](https://design.google/library/material-design-awards-2015))
- Data screens: plain-language headers that state the insight ("You slept 40 min more"), insight before raw numbers, and a tone that matches the stakes. ([src](https://design.google/library/the-goal-behind-the-goal))
- Offline is a normal state, not an error. Mark offline-ready content with a pin icon plus a label, show file size before download, queue actions and notify when they finish. ([src 1](https://design.google/library/offline-design), [src 2](https://design.google/library/making-youtube-go), [src 3](https://design.google/library/connectivity-culture-and-credit))
- Digital wellbeing: give context ("2 h today") instead of shaming, and pick healthy defaults (quiet hours, batched notifications). ([src](https://design.google/library/designing-for-digital-wellbeing))
- On shared devices (family tablets, smart displays) keep personal data behind a clear profile switch or voice match. ([src](https://design.google/library/device-specific-privacy))

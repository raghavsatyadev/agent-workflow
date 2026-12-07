# Material Lessons from the Google Design Library

Compose/Material 3 Expressive rules from the Material articles, research and award write-ups on [design.google/library](https://design.google/library) (crawled 2026-12-07). Each rule cites its source. Platform-agnostic versions live in `skills/global/ui-design-taste/references/`. On conflict, `SKILL.md` and the other references in this folder win.

## 1. What "expressive" means (research-backed)

- Expressive design uses colour, shape, size, motion and containment to make key actions stand out and to group related items. It isn't decoration. ([src 1](https://design.google/library/expressive-material-design-google-research), [src 2](https://design.google/library/design-notes-material-3-expressive-liam-spradlin))
- Make the primary action bigger, coloured and near the thumb (e.g. Send above the keyboard). In Google's studies users found it up to 4x faster. ([src](https://design.google/library/expressive-material-design-google-research))
- Larger buttons and high-contrast containment narrow age gaps and help users with motor or visual limits, so exceed `48.dp` / `4.5:1` rather than just meeting them. ([src](https://design.google/library/expressive-material-design-google-research))
- Don't break basic patterns: unstructured image grids in place of lists and icon-only actions without labels hurt usability. ([src](https://design.google/library/expressive-material-design-google-research))
- Expressive can be quiet or loud. Ship a basic and an expressive variant (plain `LinearProgressIndicator` vs wavy `LinearWavyProgressIndicator`) and pick per context; banking-type and work apps get the calm variant. ([src 1](https://design.google/library/design-notes-material-3-expressive-liam-spradlin), [src 2](https://design.google/library/expressive-material-design-google-research))
- Choose progress indicators that make waits feel shorter (wavy and determinate where possible). ([src](https://design.google/library/expressive-material-design-google-research))
- Test designs against emotional attributes (playful, friendly, modern) as well as usability; balance freshness with familiarity. ([src](https://design.google/library/expressive-material-design-google-research))

## 2. Theming, not forking

- Theme Material through `MaterialTheme(colorScheme, typography, shapes)` and change each axis once; don't fork components. Product systems should specialise a shared parent system. ([src 1](https://design.google/library/making-more-with-material), [src 2](https://design.google/library/adrian-secord-material-engineering-ai))
- Consistency doesn't mean uniformity: keep values like accessibility and contrast fixed, let colour, shape and type flex per product. ([src 1](https://design.google/library/making-material-you), [src 2](https://design.google/library/matias-duarte-material-design-ux))
- Let users choose how their app looks (dynamic colour, contrast level, theme); don't assume everyone sees colour the same way. ([src 1](https://design.google/library/making-material-you), [src 2](https://design.google/library/material-design-will-larche-ai), [src 3](https://design.google/library/matias-duarte-material-design-ux))
- Dynamic colour plus user-selected contrast (`ColorScheme` built with contrast level) keeps personalisation accessible via HCT tones. ([src 1](https://design.google/library/material-design-will-larche-ai), [src 2](https://design.google/library/sounds-good))
- Keep semantic colours (error, success, warning) separate from the dynamic scheme and harmonise them slightly toward the seed (MaterialColors `harmonize` / MaterialKolor) so they still read as their meaning. ([src](https://design.google/library/google-home-ux-miche-alvarez))
- Consistent colour, type and shape theming keeps identity as features grow. ([src 1](https://design.google/library/design-notes-bringing-material-design-life), [src 2](https://design.google/library/material-design-awards-2019))
- Brand within Material: brand primary on large containers, one brighter accent on the FAB or primary CTA, keep logos off interactive controls. ([src](https://design.google/library/staying-true-to-your-identity-material-branding))

## 3. Dark theme in Compose

- Base the dark scheme on dark grey M3 `surface` tones, not `Color.Black`, so photos pop and eyes rest; show elevation by lighter `surfaceContainer*` tones, not shadows. In glanceable contexts use fewer elevation layers. ([src](https://design.google/library/material-design-dark-theme))
- Desaturate brand colours for dark (use tone 80 primaries, not tone 40) and avoid pure white body text; use `onSurface`/`onSurfaceVariant`. ([src](https://design.google/library/material-design-dark-theme))
- Lower the `GRAD` axis in dark theme (house rule `GRAD −25`) because light text blooms on dark. ([src 1](https://design.google/library/youtube-sans-font), [src 2](https://design.google/library/material-design-dark-theme))
- Offer an optional true-black (`surface = Black`) mode for OLED and long sessions, behind a setting. ([src 1](https://design.google/library/material-design-awards-2019), [src 2](https://design.google/library/material-design-awards-2020))

## 4. Components

- FAB: one per screen for the single most important action. It lifts on press and settles, and transforms into the surface it opens (container transform). ([src 1](https://design.google/library/material-fab-bethany-fong), [src 2](https://design.google/library/absolutely-fab-button))
- Bottom sheets: rounded top corners plus a drag handle signal that they can be dragged up. ([src](https://design.google/library/material-design-awards-2019))
- Navigation bar: 3–5 destinations with icon plus label; show the active item with the indicator pill plus a filled icon, not colour alone. ([src 1](https://design.google/library/google-lookout-design-accessibility), [src 2](https://design.google/library/material-design-awards-2019))
- Lists: replace dividers with spacing and grouped containers; switch to grids or list-detail on expanded widths. ([src 1](https://design.google/library/evernote-ideas-action), [src 2](https://design.google/library/material-design-awards-2015))
- Put values in controls (`Slider` value label, chip counts) instead of separate captions. ([src](https://design.google/library/material-design-awards-2017))
- Make frequent tasks pleasant, not just functional; that's where Material's craft matters most. ([src](https://design.google/library/rich-fulcher-material-ux-system))

## 5. Motion

- Prefer continuous spatial transitions (shared elements, container transform) to page-to-page "doorway" jumps. ([src 1](https://design.google/library/rich-fulcher-material-ux-system), [src 2](https://design.google/library/robinhood-investing-material))
- Justify each animation by its effect (orientation, feedback, comprehension), show it with real product examples, and involve engineers early because motion is hard to retrofit. ([src](https://design.google/library/material-design-motion-sharon-harris))
- Animate changing numbers (`AnimatedContent` with a vertical slide on digits) and colour full surfaces for state changes. ([src](https://design.google/library/robinhood-investing-material))
- Load skeleton or layout first, then content; keep the showiest transitions for core actions. ([src](https://design.google/library/material-design-awards-2015))
- Components lift and settle in z-space on touch to show elevation and feedback. ([src](https://design.google/library/material-fab-bethany-fong))

## 6. Sound and haptics

- Pair haptics with motion (`HapticFeedbackType.Confirm` / `Reject` / `SegmentTick`) and keep frequent ones the lightest; every cue needs a reason. ([src](https://design.google/library/ux-sound-haptic-material-design))
- Make sound cues learnable (shared motif, distinct meanings) and use progressive cues for accessibility. ([src](https://design.google/library/ux-sound-haptic-material-design))

## 7. Award-winner patterns worth copying

- Typography-forward content apps: a mono accent font plus user-adjustable type size keeps focus on the task, and the type scale holds up across many languages (one winner shipped 19). ([src](https://design.google/library/material-design-awards-2019))
- Playful colours are fine when every pairing meets contrast; choreograph entry, raise the active carousel item in elevation and make state changes clear. ([src](https://design.google/library/material-design-awards-2019))
- Teaching apps: step-by-step tracing with small animations and haptics that confirm correct technique. ([src](https://design.google/library/material-design-awards-2019))
- Subtle read-state colour shifts, shared artwork transitions and phone-list to tablet-grid reflow. ([src](https://design.google/library/material-design-awards-2015))
- Subtle brand infusion (a gradient on the primary action) beats tinting everything. ([src](https://design.google/library/material-design-awards-2016))
- Neon brand palettes need algorithmic contrast checks across every tone. ([src](https://design.google/library/material-design-awards-2018))

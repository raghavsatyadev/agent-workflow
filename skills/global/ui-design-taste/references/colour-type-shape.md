# Colour, Type & Shape Lessons (Google Design Library)

Platform-agnostic rules distilled from every article on [design.google/library](https://design.google/library) (crawled 2026-12-07). Each rule cites its source article. House rules in `SKILL.md` win on conflict (e.g. `Google Sans Flex` everywhere); these rules refine them. Material-specific lessons live in [`material3-expressive/references/material-library-lessons.md`](../../material3-expressive/references/material-library-lessons.md); their Compose implementation is in the Android `material3-expressive-android` skill.

## 1. Colour

### Judge colour in relation, not in isolation
- Neighbouring colours push each other's hue, lightness and intensity apart; always judge a swatch next to its real neighbours, in context and in motion. ([src 1](https://design.google/library/color-theory-ruxandra-duru), [src 2](https://design.google/library/google-ai-era-visual-identity))
- Tune stimulation with three sliders: overall intensity, hue distance and light/dark contrast. Raising one means lowering another. ([src](https://design.google/library/color-theory-ruxandra-duru))
- Never put two vivid, contrasting hues at the same lightness side by side; they vibrate. Separate them in lightness or add a muted bridge colour between them. ([src](https://design.google/library/color-theory-ruxandra-duru))
- Relate palette colours by sharing a hue range, intensity or lightness band; finish a dominant scheme with a small touch of its complement (cool in warm, dark in light). ([src](https://design.google/library/color-theory-ruxandra-duru))
- The larger the area, the lower the intensity: big surfaces in full chroma overstimulate. Muted, mid-intensity "named" colours (terracotta, butter, sand, fog) feel comfortable. ([src 1](https://design.google/library/color-theory-ruxandra-duru), [src 2](https://design.google/library/beneath-the-surface-seed-studio))
- Touching colour segments blend optically and look duller; push saturation slightly where vivid colours meet. Check gradient midpoints for mud. ([src 1](https://design.google/library/evolving-google-identity), [src 2](https://design.google/library/google-ai-era-visual-identity))
- Gut-check a palette over several days; iterate if it irritates or bores you. ([src](https://design.google/library/color-theory-ruxandra-duru))

### Brand colour: rare, shifted, stepped
- Avoid pure RGB primaries (`#FF0000`) for brand colour: they look harsh, render inconsistently and cause burn-in. Shift them slightly (YouTube's cooler red). ([src](https://design.google/library/youtube-new-red-color))
- Keep default states monochrome and spend the brand colour only on signature moments (logo, key CTA, progress, completion). Colour keeps its power by being rare. ([src 1](https://design.google/library/youtube-new-red-color), [src 2](https://design.google/library/namaste-deadlines-asana-productivity), [src 3](https://design.google/library/first-edition))
- Make light, medium and dark steps of every brand hue; use the darker step on small elements so they reach `4.5:1`. Neon brand hues need algorithmic contrast checks. ([src 1](https://design.google/library/youtube-new-red-color), [src 2](https://design.google/library/material-design-awards-2018))
- Hierarchy recipe: darker, muted brand steps on supporting containers and the vivid accent only on the primary call to action (within the house 5–10% brand budget). ([src](https://design.google/library/staying-true-to-your-identity-material-branding))
- Content- or imagery-heavy products use a neutral, quiet UI and let the content supply the colour. ([src 1](https://design.google/library/staying-true-to-your-identity-material-branding), [src 2](https://design.google/library/airbnb-invites-you-in))
- Infuse brand subtly (a gradient on the primary action, logo echoes in small outlines) rather than tinting whole screens. ([src](https://design.google/library/material-design-awards-2016))
- When you remove colour variety, add playfulness back through motion. ([src](https://design.google/library/youtube-new-red-color))

### Palette hygiene
- Audit legacy palettes, including colours that only exist in code. Google Maps cut 700+ colours to 25 tones: fewer, bolder colours, transparency removed, details easier to tell apart. Start with one small merge to build confidence. ([src](https://design.google/library/exploring-color-google-maps))
- Align product palettes to the system/brand palette for recognition and cheap updates; a simplified base leaves room to layer timely data on top. ([src](https://design.google/library/exploring-color-google-maps))
- Build palettes on a tonal scale and pair tones by step distance so contrast is guaranteed (M3: 13 tones per palette, HCT colour space). ([src 1](https://design.google/library/sounds-good), [src 2](https://design.google/library/material-design-will-larche-ai))

### Semantic colour and state
- Reserve meaning-bearing colours (red = error/emergency/end call) and never reuse them for routine states; use an orange-red elsewhere. ([src 1](https://design.google/library/google-home-ux-miche-alvarez), [src 2](https://design.google/library/hardware-and-software-can-work-together))
- Under dynamic/user themes, let decorative colours follow the theme fully but keep semantic hues, shifted only slightly toward the theme so meaning survives. ([src](https://design.google/library/google-home-ux-miche-alvarez))
- Colour meaning varies by culture, which is one more reason to back every colour cue with shape, pattern, icon, text or haptics. ([src 1](https://design.google/library/designing-global-accessibility-part-iii), [src 2](https://design.google/library/youtube-new-red-color), [src 3](https://design.google/library/designers-guide-accessibility-research), [src 4](https://design.google/library/diverse-designs-multicultural))
- Full-surface colour shifts communicate state at a glance (portfolio up green, down red, market closed dusky grey). ([src](https://design.google/library/robinhood-investing-material))
- Mark read/visited items with a subtle colour or grey shift instead of extra icons or tints. ([src](https://design.google/library/material-design-awards-2015))
- Encode hierarchy with lightness: darker high-level drawers, lighter task lists, optional per-project colour coding. ([src](https://design.google/library/namaste-deadlines-asana-productivity))
- A soft gradient or scrim under a floating button protects legibility over content and can double as a brand motif. ([src](https://design.google/library/namaste-deadlines-asana-productivity))

### Dark, ambient and transparent surfaces
- Dark themes need recalibrated saturation and contrast, not inversion: dark (house rule: seed-tinted, never `#000`) backgrounds, desaturated brand colours, lighter surfaces for elevation, and desaturated, low-chroma icon tints over content-heavy screens so content leads. ([src 1](https://design.google/library/material-design-dark-theme), [src 2](https://design.google/library/io-2019-our-definitive-guide-design))
- Offer light, dark and (opt-in) true-black themes for long-session apps; dark theme is functional (low light, battery), so keep brand colour legible in it. ([src 1](https://design.google/library/material-design-awards-2019), [src 2](https://design.google/library/material-design-awards-2020))
- Ambient and in-car screens use a subdued palette plus a night mode; saturated colour feels in-your-face. ([src](https://design.google/library/trusting-driverless-cars))
- On additive/transparent displays black is transparent: use dark surfaces with bright content, avoid light cards (halation), default to neutral UI with near-white accent tints. ([src](https://design.google/library/transparent-screens))
- Check colours on real hardware under real light; screen mocks lie. ([src 1](https://design.google/library/hardware-and-software-can-work-together), [src 2](https://design.google/library/streamlining-the-process-material-guidelines))

### Emotion and culture
- Pick colours for the feeling you want (sky blue = hope, lemongrass = energy); heavy blacks, harsh greens and sharp angles read as stressed. Balance bold moments with calm ones. ([src 1](https://design.google/library/making-sense-color), [src 2](https://design.google/library/method-podcast-episode-7))
- Name colourways after materials or moods (snow, charcoal, "dreamy serenity") and carry them from hardware finish to UI. ([src 1](https://design.google/library/beneath-the-surface-seed-studio), [src 2](https://design.google/library/hardware-and-software-can-work-together))
- Western minimalism (muted colour, lots of white) can read as dull in sensory-rich markets; balance local density with clear hierarchy. ([src](https://design.google/library/connectivity-culture-and-credit))
- Wallpapers/backgrounds are a passive layer: express brand, leave room for the user, complement the icons on top, and make sure each one yields a harmonious dynamic theme. Offer minimal to maximal options. ([src 1](https://design.google/library/creating-consistency-one-pixel-at-a-time), [src 2](https://design.google/library/pixel-wallpaper-takes-flight))

## 2. Typography

### Roles and pairing
- Personality faces belong at display sizes; paired with a neutral body face they add warmth, used everywhere they overwhelm content. In this kit, get that personality from `Google Sans Flex` axes first; add a separate display face only when a brand requires it. ([src 1](https://design.google/library/youtube-sans-font), [src 2](https://design.google/library/a-new-take-on-old-style-typeface), [src 3](https://design.google/library/evernote-ideas-action))
- Only if a project overrides the house face: assign faces by role when you need several: sans for short UI text, mono for metadata/data, serif for long-form reading. Pair members of one superfamily so content and UI separate without clashing. ([src 1](https://design.google/library/first-edition), [src 2](https://design.google/library/android-developers-guide-better-typography))
- Well-crafted text serifs read well on screen; avoid caricatured "screen" type. Favour even colour, open counters and compact extenders for dense reading. ([src](https://design.google/library/spectral-new-screen-first-typeface))
- For code, a monospace must disambiguate `a/o`, `l/1/I`, `O/0` and operators at small sizes. Monospace as an editorial display voice is a brand-override choice only. ([src 1](https://design.google/library/google-sans-flex-font), [src 2](https://design.google/library/open-source-custom-fonts-google), [src 3](https://design.google/library/space-monos-retrofuturism-font), [src 4](https://design.google/library/designing-span-2017))
- Colour/isometric (COLRv1) and puffy display fonts suit short decorative text only; check platform support first. ([src 1](https://design.google/library/typeartures-nabla-an-isometric-colrv1-font), [src 2](https://design.google/library/sticking-around-dynapuff-typeface))

### Size, weight and optical tuning
- Display-style geometric faces fail small; body text needs a text cut or `opsz` with taller x-height, more spacing and softer terminals. Leave optical sizing on. ([src 1](https://design.google/library/google-sans-flex-font), [src 2](https://design.google/library/variable-fonts-are-here-to-stay), [src 3](https://design.google/library/a-new-take-on-old-style-typeface))
- Generous x-height and spacing improve continuous reading; tight tracking causes crowding for many readers. ([src 1](https://design.google/library/canada-calling-font), [src 2](https://design.google/library/lexend-readability))
- On emissive screens make weight steps clearly distinct (Light vs Regular vs Bold); slight weight changes vanish. Use slightly heavier italics. ([src](https://design.google/library/spectral-new-screen-first-typeface))
- Only if a project overrides the house face with a high-contrast serif: it looks lighter small, so raise body size (16→18sp). ([src](https://design.google/library/android-developers-guide-better-typography))
- Beyond the dark-mode `GRAD` rule in `SKILL.md` §3: use an overlay grade for text over photos and video, and avoid pure white small text on near-black (halation). ([src 1](https://design.google/library/youtube-sans-font), [src 2](https://design.google/library/material-design-dark-theme))
- Size glanceable/at-distance text by visual angle, not pixels, with bold weights and opened counters. ([src](https://design.google/library/transparent-screens))
- Derive line height and spacing from a type scale (4dp baseline), never ad hoc; allow extra line height for scripts with tall marks. ([src 1](https://design.google/library/material-design-ux-phil-cao), [src 2](https://design.google/library/design-ios-android-and-back-again), [src 3](https://design.google/library/the-modern-tiro-indic-collection-font))
- Check each weight's tone: bold weights can change a face's personality, and heavy weights blur complex scripts. ([src 1](https://design.google/library/scripting-cyrillic), [src 2](https://design.google/library/new-wave-indian-type-design))

### Numbers
- Complementing `tnum` in `SKILL.md` §3: keep proportional figures in running text, and use lining numerals for standalone stats (old-style only inside prose). ([src 1](https://design.google/library/spectral-new-screen-first-typeface), [src 2](https://design.google/library/open-source-custom-fonts-google), [src 3](https://design.google/library/android-developers-guide-better-typography), [src 4](https://design.google/library/variable-fonts-type))

### Variable fonts and delivery
- Prefer variable fonts: one file replaces a family (up to ~70% smaller) and adds width/weight/opsz control. Use named instances as presets; fine-tune only where hierarchy needs it. ([src 1](https://design.google/library/variable-fonts-are-here-to-stay), [src 2](https://design.google/library/variable-fonts-type), [src 3](https://design.google/library/youtube-sans-font))
- Use width axes to fit text into fixed areas (chips, stickers, headlines) instead of shrinking size. ([src 1](https://design.google/library/sticking-around-dynapuff-typeface), [src 2](https://design.google/library/anek-multiscript))
- Turn on contextual alternates so hand-drawn faces don't repeat mechanically and awkward pairs fix themselves. ([src 1](https://design.google/library/sticking-around-dynapuff-typeface), [src 2](https://design.google/library/youtube-sans-font))
- Web: serve WOFF2 only, subset with `unicode-range` (essential for CJK/Korean), and self-host when pixel-exact type matters. Render text as live text, never baked into images. ([src 1](https://design.google/library/hot-type-always-fresh), [src 2](https://design.google/library/web-fonts-win-an-emmy), [src 3](https://design.google/library/2018-design-google))
- Animate weight subtly with CSS transitions, not JS loops. ([src](https://design.google/library/variable-fonts-are-here-to-stay))
- Let users adjust type size, font and spacing within accessible bounds; readers need different settings. ([src 1](https://design.google/library/lexend-readability), [src 2](https://design.google/library/variable-fonts-type), [src 3](https://design.google/library/material-design-awards-2019))

### Multiscript and localisation
- Plan script coverage early: a brand face must cover every script and diacritic you ship (plus indigenous and African Latin orthographies). Use Unicode fonts only and a Noto fallback so nothing renders as tofu. ([src 1](https://design.google/library/google-sans-flex-font), [src 2](https://design.google/library/meet-questrial-African-languages-font), [src 3](https://design.google/library/open-source-custom-fonts-google), [src 4](https://design.google/library/canada-calling-font))
- For multilingual products pick a family designed across scripts (Mukta, Anek, Cairo) rather than matching another script to a Latin face; keep a shared voice but respect each script's logic. ([src 1](https://design.google/library/new-wave-indian-type-design), [src 2](https://design.google/library/anek-multiscript), [src 3](https://design.google/library/modernizing-arabic-typography-type-design), [src 4](https://design.google/library/type-detectives-give-life-brygada-en))
- Arabic needs full contextual shaping and correct tashkeel; Indic needs correct conjuncts; test with real text, not sample strings, and get native readers to review. ([src 1](https://design.google/library/modernizing-arabic-typography-type-design), [src 2](https://design.google/library/the-modern-tiro-indic-collection-font), [src 3](https://design.google/library/scripting-cyrillic), [src 4](https://design.google/library/guide-span-tokyo))
- Allow for different ascender/descender heights across scripts in fixed-height components. ([src](https://design.google/library/anek-multiscript))
- Use EmojiCompat (or equivalent) so new emoji never render as boxes on older OSes. ([src](https://design.google/library/io-2021-our-definitive-guide-design))

### Specimens and wireframes
- Judge fonts with your own content at real sizes, not lorem; in wireframes use redacted/scribble placeholder fonts so swapping to real copy is one style change. ([src 1](https://design.google/library/reimagining-google-fonts), [src 2](https://design.google/library/flow-and-redacted))

## 3. Shape, Icons & Depth

- Shape is a theme axis alongside colour and type: change it once, let every component inherit. ([src](https://design.google/library/making-more-with-material))
- Form follows feeling: rounded corners and soft forms read human and calm; asymmetry and size contrast communicate hierarchy. Pure minimalism can feel cold. ([src 1](https://design.google/library/minimal-meaningful), [src 2](https://design.google/library/leading-by-design), [src 3](https://design.google/library/the-goal-behind-the-goal))
- Echo a core brand shape (e.g. circle) in buttons and containers for continuity; build brand shapes from one grid and layer them for variety from few parts. ([src 1](https://design.google/library/gemini-ai-visual-design), [src 2](https://design.google/library/designing-span-2017))
- Squint test: a mark or icon must stay recognisable when blurred, at its smallest size, and as a monochrome silhouette (themed icons). ([src 1](https://design.google/library/google-logo-brand-gaja-sidrys-caple), [src 2](https://design.google/library/google-ai-era-visual-identity), [src 3](https://design.google/library/noto-3d-emoji-design))
- Icons/emoji: at most three essential details so they read at ~18px; expressive beats photorealistic; show full silhouettes when intent matters. ([src](https://design.google/library/noto-3d-emoji-design))
- Audit icon edge contrast on light and dark backgrounds; add rim highlights rather than washing out colour (including skin tones). ([src](https://design.google/library/noto-3d-emoji-design))
- Pick one icon style (rounded, sharp, outlined…) per product and keep it consistent; remove unneeded gender signifiers. ([src 1](https://design.google/library/making-more-with-material), [src 2](https://design.google/library/google-design-2019))
- Responsive identity: full logotype, compact mark for small spaces, and a dynamic state for interactive moments; optically correct geometric marks at small sizes. Keep logos off interactive controls. ([src 1](https://design.google/library/evolving-google-identity), [src 2](https://design.google/library/staying-true-to-your-identity-material-branding))
- Depth signals importance: nearer elements read as more important; use consistent elevation levels for shadow amount; where light shadows can't render, use dark rich shadows and overlap. ([src 1](https://design.google/library/material-design-color-ayan-daniels), [src 2](https://design.google/library/material-design-ux-phil-cao), [src 3](https://design.google/library/transparent-screens))
- Study elevation with physical paper or layered material before specifying it digitally. ([src 1](https://design.google/library/material-design-launch-2014), [src 2](https://design.google/library/california-designing-freedom), [src 3](https://design.google/library/this-wallpaper-is-no-wallflower-paperscapes))
- Rounded top corners on a bottom sheet signal it can be dragged up. ([src](https://design.google/library/material-design-awards-2019))
- Everyday objects are drawn differently across cultures (mug handles, chairs, sandwiches); don't assume one depiction is universal. ([src](https://design.google/library/inclusive-insights-open-global-dataset))

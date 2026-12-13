> Read when: choosing or auditing a palette, brand/semantic/dark colour, type pairing, multiscript type, icons or depth beyond `SKILL.md` §2–§3.

# Colour, Type & Shape Lessons
Source: Google Design Library articles (design.google/library, crawled 2026-12-07). `SKILL.md` wins on conflict. M3E-specific lessons: `../../material3-expressive/references/material-library-lessons.md`.

## 1. Colour
- **Judge in relation:** neighbours shift hue/lightness/intensity; check swatches beside real neighbours, in context and motion. Trade off three sliders (intensity, hue distance, light/dark contrast): raise one, lower another.
- Two vivid contrasting hues at equal lightness vibrate: separate in lightness or add a muted bridge. Relate colours by shared hue range, intensity or lightness band; finish a dominant scheme with a small complement touch.
- Larger area = lower intensity; muted "named" colours (terracotta, butter, sand, fog) feel comfortable. Touching segments blend duller: push saturation slightly where vivid colours meet; check gradient midpoints for mud.
- **Brand:** no pure RGB primaries (`#FF0000`; shift like YouTube's cooler red). Default states monochrome; brand only on signature moments (logo, key CTA, progress, completion). Light/medium/dark step per brand hue; darker step on small elements to reach `4.5:1`; neon hues need algorithmic contrast checks across every tone. Muted brand steps on supporting containers, vivid accent only on the primary CTA. Content-heavy products: neutral UI, content supplies colour. Infuse brand subtly (primary-action gradient, logo-echo outlines). Less colour variety -> add playfulness through motion.
- **Palette hygiene:** audit legacy palettes incl. code-only colours (Maps cut 700+ to 25 tones, removed transparency); align to the system palette; build on tonal scales and pair tones by step distance (M3: 13 tones per palette, HCT).
- **Semantic:** reserve meaning colours (red = error/end call), use orange-red for routine states; under dynamic themes decorative colours follow the theme, semantic hues shift only slightly. Back every colour cue with shape, pattern, icon, text or haptics (culture varies). Full-surface colour shifts show state (up green, down red, market closed dusky grey); subtle colour/grey shift for read/visited; lightness for hierarchy (darker drawers, lighter task lists); soft gradient/scrim under floating buttons.
- **Dark/ambient/transparent:** recalibrate, don't invert: seed-tinted dark (never `#000`), desaturated brand, lighter surfaces for elevation, low-chroma icon tints over content. Offer light, dark and opt-in true black for long sessions. Ambient/in-car: subdued palette + night mode. Additive displays: black is transparent, dark surfaces + bright content, no light cards (halation), near-white accent tints. Verify on real hardware under real light.
- **Emotion/culture:** pick colour for the intended feeling; heavy blacks, harsh greens, sharp angles read stressed. Minimalism can read dull in sensory-rich markets: keep local density with clear hierarchy. Wallpapers must yield harmonious dynamic themes and leave room for icons.

## 2. Typography
- Personality faces only at display sizes; get personality from `Google Sans Flex` axes first, add a display face only if a brand requires it. If a project overrides the house face: sans for short UI, mono for metadata/data, serif for long reading, from one superfamily.
- Code monospace must disambiguate `a/o`, `l/1/I`, `O/0` and operators at small sizes. COLRv1/puffy display fonts: short decorative text only, check platform support.
- Small text needs a text cut or `opsz` (taller x-height, more spacing); leave optical sizing on. Tight tracking crowds readers. Make weight steps clearly distinct on emissive screens; slightly heavier italics. High-contrast serif override: body 16→18sp.
- Text over photo/video: overlay grade; no pure white small text on near-black (halation). Glanceable text: size by visual angle, bold, open counters.
- Line height/spacing from a type scale on a 4dp baseline; extra line height for scripts with tall marks; heavy weights blur complex scripts.
- **Numbers:** besides `tnum`, proportional figures in running text, lining numerals for standalone stats (old-style only in prose).
- **Variable fonts:** one file replaces a family (up to ~70% smaller); named instances as presets; width axis to fit chips/headlines instead of shrinking; contextual alternates on. Web: WOFF2 only, `unicode-range` subsets (essential for CJK/Korean), self-host for pixel-exact, live text never baked into images; animate weight with CSS transitions, not JS loops. Let users adjust size/font/spacing within accessible bounds.
- **Multiscript:** brand face must cover every shipped script/diacritic (incl. African Latin orthographies); Unicode fonts + Noto fallback (no tofu); families designed across scripts (Mukta, Anek, Cairo); Arabic contextual shaping + tashkeel, Indic conjuncts, tested with real text and native readers; allow varying ascender/descender heights in fixed-height components; EmojiCompat so new emoji never box.
- Judge fonts with real content at real sizes; wireframes use redacted/scribble placeholder fonts.

## 3. Shape, Icons & Depth
- Shape is a theme axis: change once, all components inherit. Rounded/soft = human, calm; asymmetry and size contrast = hierarchy. Echo one core brand shape in buttons/containers, built from one grid.
- Squint test: marks/icons survive blur, smallest size, monochrome silhouette (themed icons). Icons/emoji: max three essential details to read at ~18px; check edge contrast on light and dark (rim highlights, don't wash out skin tones). One icon style per product; drop needless gender signifiers.
- Responsive identity: logotype, compact mark, dynamic state; optically correct small marks; logos off interactive controls.
- Depth signals importance; consistent elevation levels; where light shadows can't render use dark rich shadows and overlap. Rounded top corners on a bottom sheet signal drag-up. Everyday objects differ across cultures.

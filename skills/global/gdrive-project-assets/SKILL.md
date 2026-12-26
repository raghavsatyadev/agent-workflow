---
name: gdrive-project-assets
description: "Keep each project asset archive tidy: builds, logos, store icon, 2x-supersampled 1024x500 feature graphic, screenshots, videos, keystore. Use on new projects or releases."
---

# Project asset archive

Each app/UI project keeps `<ArchiveRoot>\<Project>\` (resolve `<ArchiveRoot>` from the workspace `AGENTS.md`):

```
<ArchiveRoot>\<Project>\
├── Builds/                        # latest signed release artifacts (*.apk, *.aab, *.msi, *.zip)
├── Icons/                         # custom app SVG icons (when applicable)
├── Logos/                         # no .psd needed
│   ├── logo.svg                   # vector logo with background (when vector source exists)
│   ├── logo_no_background.svg     # vector foreground mark
│   ├── 1024.png                   # 1024x1024 WITH background
│   ├── 1024_no_background.png     # 1024x1024 transparent
│   ├── ic_launcher-playstore.png  # 512x512 store icon (with background)
│   └── Feature_Graphic.png        # 1024x500 store banner
├── Screenshots/Dark/ and Light/
├── Videos/                        # final films only (voice-film-long-light.mp4, -dark.mp4); replace on re-render, drafts and old demos go to the Recycle Bin
└── Keystore/                      # <release-keystore>.jks (or root <release-keystore>.jks if already there)
```

## Logos

1. Derive from the app's real source art (`androidCMP/.../ic_launcher_*.xml`, `desktop/.../logo.svg`, `public/icon.svg`, or raster `ic_launcher-playstore.png` + `ic_launcher_foreground.webp`). Never invent or approximate a logo.
2. Export with-background (`1024.png`, `logo.svg`) and transparent (`1024_no_background.png`, `logo_no_background.svg`) variants plus `ic_launcher-playstore.png` (512×512).
3. Render SVGs with Playwright Chromium (`channel="chrome"` or `"msedge"`, `omit_background=True` for transparent PNGs).

## Feature graphic (`1024×500`, no PSD)

Editorial banner, never a flat rectangle or icon-on-white.

1. **Crisp:** render at 2× (`viewport=1024×500`, `device_scale_factor=2` → `2048×1000`), downsample with Pillow `Image.Resampling.LANCZOS` to `1024×500`, sharpen `ImageFilter.UnsharpMask(radius=0.75, percent=65, threshold=2)`, save optimized PNG.
2. **Frames:** phone/watch/desktop upright (zero CSS rotation/skew), pixel-aligned, ~30% larger, bleeding off the bottom/right edge so screenshot text stays legible.
3. Prefer lossless full-res PNG screenshots from the repo (`docs/screenshots/`, `docs/store/screenshots/`) over compressed web JPEGs.
4. **Layout:**
   - Canvas: brand-matched dark/tonal gradient, layered radial glows, subtle masked dot grid.
   - Left: real `1024.png` squircle icon (`74px`), uppercase category pill, bold `52px` title, 1–2 line plain value prop (`18.5px`), 3 feature pills (`13.5px`); nothing below `12px`.
   - Right, real dark-mode screenshots by form factor: phone → overlapping upright dual phones; watch → two circular bezels with clean crown separation; desktop + phone → upright window + overlapping foreground phone; desktop-only / IDE plugin → upright window bleeding off the right edge.
5. Open the rendered PNG and check: no clipped text, no overlap, crisp contrast.

## When to sync

New project; new logo, major UI refresh, new screenshots/videos, or a new signed release build. Never delete user files or old `.psd` archives; overwrite only outdated generated PNGs/banners.

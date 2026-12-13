---
name: gdrive-project-assets
description: Maintain neat, self-contained project asset archives under your workspace's external Projects archive folder (Builds, Logos with/without background, 512px store icon, crisp 2x-supersampled 1024x500 Feature Graphic, Icons, Dark/Light Screenshots, Demo Videos, Keystore; no PSDs). Use when creating a new project, shipping a release build, redesigning logos or Play Store feature graphics, or refreshing screenshots/videos.
---

# Google Drive Project Asset Archive

Every app/UI project maintains a clean, self-contained asset folder under `<ArchiveRoot>\<Project>\` (resolve `<ArchiveRoot>` from the workspace `AGENTS.md`):

```
<ArchiveRoot>\<Project>\
├── Builds/                        # Latest signed release artifacts (*.apk, *.aab, *.msi, *.zip)
├── Icons/                         # Custom app SVG icons (when applicable)
├── Logos/                         # Brand & store graphics (no .psd files needed)
│   ├── logo.svg                   # Full vector logo with background (when vector source exists)
│   ├── logo_no_background.svg     # Vector foreground mark without background
│   ├── 1024.png                   # 1024x1024 logo WITH background
│   ├── 1024_no_background.png     # 1024x1024 logo WITHOUT background (transparent PNG)
│   ├── ic_launcher-playstore.png  # 512x512 Play Store / app store icon (with background)
│   └── Feature Graphic.png        # 1024x500 store hero banner
├── Screenshots/
│   ├── Dark/                      # Dark-mode screenshots
│   └── Light/                     # Light-mode screenshots
├── Videos/                        # Demo recordings (demo-dark.mp4, demo-light.mp4, desktop/phone variants)
└── Keystore/                      # keystore_123456.jks (or root keystore_123456.jks if already there)
```

## Logo Generation Rules

1. Derive directly from the app's real source art (`androidCMP/.../ic_launcher_*.xml`, `desktop/.../logo.svg`, `public/icon.svg`, or raster `ic_launcher-playstore.png` + `ic_launcher_foreground.webp`). Never invent or approximate a different logo.
2. Always export **both** with-background (`1024.png`, `logo.svg`) and transparent without-background (`1024_no_background.png`, `logo_no_background.svg`) variants, plus `ic_launcher-playstore.png` (512×512).
3. Render SVGs via Playwright Chromium (`channel="chrome"` or `"msedge"`, `omit_background=True` for transparent PNGs) so gradients and strokes are razor-sharp.

## Feature Graphic Craft (`1024×500`, No PSD)

Play Store feature graphics must look like featured editorial banners — never flat single-color rectangles or plain icon-on-white clip-art:

1. **Exact size & crispness:** Render at **2× supersampling** (`viewport=1024×500`, `device_scale_factor=2` → `2048×1000` master), then downsample with Pillow `Image.Resampling.LANCZOS` to exact `1024×500` and apply a gentle optical sharpen (`ImageFilter.UnsharpMask(radius=0.75, percent=65, threshold=2)`). Save as optimized PNG.
2. **Upright, pixel-aligned device frames (zero CSS rotation/skew):** Keep phone, watch, and desktop frames upright and ~30% larger (bleeding cleanly off the bottom/right edge) so real UI text inside screenshots remains legible at 1024×500.
3. **Prefer lossless full-res PNG screenshots** from the project repo (`docs/screenshots/`, `docs/store/screenshots/`) over heavily compressed web JPEGs whenever available.
4. **Composition:**
   - **Canvas:** Brand-matched dark/tonal gradient with layered radial ambient glows and a subtle masked dot grid.
   - **Left column:** Real `1024.png` squircle app icon (`74px`) + uppercase category pill, bold `52px` display title, 1–2 line plain-English value prop (`18.5px`), and 3 concise feature pills (`13.5px`). No micro-text below `12px`.
   - **Right column:** Form-factor-matched showcase using real dark-mode app screenshots:
     - Phone apps: overlapping upright dual-phone showcase.
     - Watch apps: dual circular watch bezels with clean crown separation.
     - Desktop + Phone apps: upright desktop window + overlapping foreground phone frame.
     - Desktop-only apps / IDE plugins: upright desktop window bleeding cleanly to the right edge.
5. **Visual check:** Open rendered PNGs with `read_file` to verify zero text clipping, zero overlap, and crisp contrast before finishing.

## When to Sync

Update the project's Google Drive folder whenever:
- A new app/UI project is created.
- A project ships a new logo, major UI refresh, new screenshots/demo videos, or a new signed release build.
- Never delete existing user files or old `.psd` archives when syncing; overwrite only outdated generated PNGs/banners when refreshing them.

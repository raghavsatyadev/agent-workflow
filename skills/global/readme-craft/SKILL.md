---
name: readme-craft
description: "Write plain GitHub READMEs: uniform screenshot grids, no AI jargon or punctuation tells, clear download/permission notes, visual check. Use when writing or reviewing a README."
---

# README craft

Sources: [blader/humanizer](https://github.com/blader/humanizer), Wikipedia *Signs of AI writing* (`WP:AISIGNS`), [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`clarify` / `distill`), Paul Graham *Write Simply*, clean app READMEs (`LocalSend`, `Obtainium`, `Auxio`, `sindresorhus`).

## 1. Structure by audience

### Install section (shared rule)

- `## Install` is the **first main section** after the hero/description for dev tools and for apps with a desktop server, companion setup, local Ollama/MCP wiring or browser extension.
- Open with `### Install with an AI agent (recommended)` in a fenced `text` block: the user's agent clones the repo, runs a local security review, reports what it will change, and gets explicit approval before any script, installer or build command.
- Then `### Manual install`: **one** readable multiline copyable block (one command per line, not crammed with `;` / `&&`) that runs end-to-end. No unnecessary commands (CLI cheat sheets, test/lint scripts, repeated variants). Optional flags or teardown go in prose or collapsed `<details>`, never as conflicting lines in the box.
- Pure tap-to-install phone APKs: `## Install / How to Use` may follow `## What It Does`, with numbered steps naming **the exact file** (*"`arm64-v8a.apk` for almost all modern phones"*).

### A. Consumer mobile / desktop / watch / TV app

1. **Centred hero:** optional icon (`width="96"` or `"112"`), `# AppName`, **one plain sentence** (the job + key constraint such as offline/local), max 3-4 flat-square badges (Release, Platforms, License; not the teal `#0f766e` + neon-purple `#7c3aed` cliché; use botanical green `#1b6b46`, royal indigo `#3b4cca`, warm amber `#d97706`), direct `Download` link.
2. **Uniform screenshot strip** right below the hero (real UI within 3 seconds).
3. **Install** (rule above).
4. **What It Does:** concrete facts (formats, how it works, honest non-goals). No emoji marketing cards (`✨`, `🚀`, `🧠`, `⚡`), no adjective fluff.
5. **Privacy & Permissions** (if relevant): one blunt sentence on network/telemetry; one plain line per permission (*"Accessibility: reads the text box you tap so it can suggest fixes"*).
6. **For Developers:** collapse build-from-source, module layout and `docs/agent-settings.md` in `<details><summary>Build from source &amp; developer notes</summary>` near the bottom; only the multiline build command (no test/CI/lint).
7. **Credits, Support & License.**

### B. Developer tool / CLI / server / plugin / library

Title + one-sentence pitch + 2-3 badges (Marketplace/Release, Platforms, License) + optional screenshot/demo → **Install** (rule above) → What's Included / Usage → Credits, Support & License.

## 2. Anti-AI-jargon and punctuation

- **Banned words:** `seamless` / `seamlessly`, `robust`, `comprehensive`, `tailored`, `effortlessly`, `cutting-edge`, `state-of-the-art`, `empower`, `leverage`, `streamline`, `elevate`, `harness`, `delve`, `pivotal`, ` vibrant`, `intricate`, `boasts`, `cockpit`, `sanctuary`, `next-level`. Use facts (*"Plays MP3, FLAC, and WAV offline"*, not *"Offers robust offline audio capabilities"*).
- **Punctuation:** no em dashes (`—`) or en dashes (`–`) as prose glue (periods, commas, colons, parentheses; `-` in ranges like `2-5 seconds` is fine); no `→` in prose (write *"Settings > System > About"* or *"to"*, never `Settings → System → About`); no curly quotes (`“ ” ‘ ’`) or `…`; no emoji headers (`## ✨ Features`, `<strong>🧠 Smart AI</strong>`).
- **Patterns:** no negative parallelisms (*"Not just X, it's Y"*, *"No X, no Y, no Z — just W"*); no forced rule-of-three adjectives (*"fast, private, and reliable"*); no header echo (don't start `## Features` with *"AppName comes packed with features..."*); no trailing `-ing` filler (*"...ensuring a smooth experience for everyone"*).
- Run a quick Python check on every edited `README.md`: `0` em dashes (`\u2014`), `0` prose arrows (`\u2192`), `0` banned words.

## 3. Uniform screenshot grids (desktop and mobile GitHub)

Mixed sizes in one row (e.g. `1280x2856` phone, `420x937` JPEG, `1280x720` TV) break the layout.

1. **Never mix portrait and landscape in one table row** unless widths give the **exact same rendered height**: $$\text{width}_i \propto \frac{w_i}{h_i}$$ e.g. desktop `16:10` + phone `9:19.5` → `width="74%"` + `width="22%"`. Otherwise give landscape shots (TV, full-screen video, desktop windows) their own `<p align="center">` row.
2. **Normalize sources in `docs/screenshots/`:** one pixel size per phone set (`1080x2400` or `540x1200`) and per desktop set (`1280x840` / `2560x1680`); resize or re-capture outliers.
3. **Never set HTML `height="..."` on `<img>`:** GitHub mobile applies `max-width: 100%`, shrinking width but not a fixed height, which squishes images. Use **`width` only** inside `<p align="center">`: 3 phones `width="31%"`; 4 phones `width="23%"`; 3 round watches `width="28%"` (or `width="200"`); hero desktop `width="92%"` then 2 desktop shots at `width="45%"`.
4. **Dark/light pairs:** `<picture>` (never deprecated `#gh-dark-mode-only`), `width="..."` on the inner `<img>`.

## 4. Visual check

- Check real pixel size `(width x height)` of every referenced image (`0` missing paths, same aspect ratio within a row).
- Render or preview the README HTML: rows align at equal heights, nothing clipped or squished.

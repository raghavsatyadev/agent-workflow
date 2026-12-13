---
name: readme-craft
description: Write plain, human-readable GitHub README.md files with uniform screenshot grids, zero AI jargon or punctuation tells, clear download/permission explanations, and visual verification. Use whenever creating, updating, or reviewing a project README.
---

# README Craft & Anti-AI-Jargon Guide

Distilled from [blader/humanizer](https://github.com/blader/humanizer), Wikipedia's *Signs of AI writing* (`WP:AISIGNS`), [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`clarify` / `distill`), Paul Graham's *Write Simply*, and clean open-source app READMEs (`LocalSend`, `Obtainium`, `Auxio`, `sindresorhus`).

## 1. Audience-First Structure

Pick the template by who reads the repo first:

### A. Consumer Mobile / Desktop / Watch / TV App
1. **Centered Hero:** App icon (`width="96"` or `"112"`, optional) + `# AppName` + **1-sentence plain-English pitch** (what job it does + key constraint like offline/local) + 3-4 flat-square badges max (Release, Platforms, License; no teal `#0f766e` + neon-purple `#7c3aed` cliché pair, use botanical green `#1b6b46`, royal indigo `#3b4cca`, warm amber `#d97706`) + direct `Download` link.
2. **Uniform Screenshot Strip:** Right below the hero so visitors see the real UI within 3 seconds.
3. **Install (first main section when an AI agent prompt applies):** If the app has a desktop server, companion setup, local Ollama/MCP wiring, or browser extension, place `## Install` as the **first main section** right after the hero/description, starting with `### Install with an AI agent (recommended)` in a fenced `text` block, followed by `### Manual install`. For pure tap-to-install phone APKs, `## Install / How to Use` can sit after `## What It Does` with plain numbered steps telling non-developers **which exact file to download** (e.g. *"`arm64-v8a.apk` for almost all modern phones"*).
4. **What It Does:** Short, concrete facts (formats supported, how it works, honest non-goals). No emoji-stuffed marketing cards (`✨`, `🚀`, `🧠`, `⚡`) and no adjective fluff.
5. **Privacy & Permissions (when relevant):** One blunt sentence on network/telemetry, plus 1 plain line per permission (*"Accessibility: reads the text box you tap so it can suggest fixes"*).
6. **For Developers (`<details>`):** Collapse build-from-source commands, module layout, and `docs/agent-settings.md` inside `<details><summary>Build from source &amp; developer notes</summary>` near the bottom so normal users aren't hit with shell commands. Keep only the multiline build command (no test/CI/lint commands in the copy box).
7. **Credits, Support & License.**

### B. Developer Tool / CLI / Server / Plugin / Library
1. **Title + 1-sentence pitch** + 2-3 badges (Marketplace/Release, Platforms, License) + optional screenshot/demo.
2. **Install (first main section right after the repo description):** Start with `### Install with an AI agent (recommended)` in a fenced `text` block. It tells the user's agent to clone and run a local security review of the repo first, report what it will change, and get the user's explicit approval before running any script, installer, or build command.
3. **Manual install (multiline single-shot command box):** Right below the agent prompt inside `## Install`. Do not include unnecessary commands (CLI helper cheat sheets, test/lint scripts, or repeated variants) in the README. When manual CLI steps are still needed, combine them into **one** readable multiline copyable command block (one command per line, not cramped onto a single `;` / `&&` line) that runs end-to-end when copied. Mention optional flags or teardown commands in plain prose or collapsed `<details>`, never as extra conflicting lines inside the copy box.
4. **What's Included / Usage** -> **Credits, Support & License**.

---

## 2. Hard Anti-AI-Jargon & Punctuation Rules

Before saving any `README.md`, strip every LLM writing tell:

- **Zero banned AI buzzwords:** Never write `seamless` / `seamlessly`, `robust`, `comprehensive`, `tailored`, `effortlessly`, `cutting-edge`, `state-of-the-art`, `empower`, `leverage`, `streamline`, `elevate`, `harness`, `delve`, `pivotal`, ` vibrant`, `intricate`, `boasts`, `cockpit`, `sanctuary`, or `next-level`. Replace claims with concrete facts (*"Plays MP3, FLAC, and WAV offline"* instead of *"Offers robust offline audio capabilities"*).
- **Ban AI punctuation tells:**
  - **No em dashes (`—`) or en dashes (`–`) as prose glue** (use periods, commas, colons, or parentheses; hyphens `-` in ranges like `2-5 seconds` are fine).
  - **No Unicode arrows (`→`) in prose** (write *"Settings > System > About"* or *"to"*, never `Settings → System → About`).
  - **No curly quotes (`“ ” ‘ ’`) or ellipsis characters (`…`).**
  - **No decorative emoji headers** (`## ✨ Features`, `<strong>🧠 Smart AI</strong>`). Let clean words do the work.
- **Ban LLM sentence patterns:**
  - *No negative parallelisms:* Never write *"Not just X, it's Y"* or *"No X, no Y, no Z — just W"*. State what it does plainly.
  - *No forced Rule-of-Three adjective chains* (*"fast, private, and reliable"*).
  - *No section-header echo* (don't start `## Features` with *"AppName comes packed with features..."*).
  - *No trailing `-ing` filler clauses* (*"...ensuring a smooth experience for everyone"*).

Run a quick Python check on every edited `README.md` to confirm `0` em dashes (`\u2014`), `0` prose arrows (`\u2192`), and `0` banned buzzwords.

---

## 3. Uniform Screenshot Grids (GitHub Desktop & Mobile Safe)

Mismatched screenshot sizes (e.g. a `1280x2856` phone shot next to a `420x937` JPEG and a `1280x720` landscape TV shot in one Markdown table row) break GitHub's layout. Follow all four rules:

1. **Never mix portrait and landscape images in the same Markdown table row** unless their `width` percentages are calculated to produce the **exact same rendered height**:
   $$\text{width}_i \propto \frac{w_i}{h_i}$$
   - *Example (Desktop `16:10` next to Phone `9:19.5` at equal height):* Desktop `width="74%"` + Phone `width="22%"`.
   - Keep landscape screenshots (TV screens, full-screen video players, desktop windows) in their own `<p align="center">` row above or below the portrait phone row!
2. **Normalize source image dimensions in `docs/screenshots/`:** Every phone screenshot in a set should share the **same pixel dimensions / aspect ratio** (e.g. `1080x2400` or `540x1200`), and every desktop screenshot in a set should share the same window size (`1280x840` / `2560x1680`). Resize or re-capture outliers before committing.
3. **Never set HTML `height="..."` on responsive `<img>` tags:** GitHub applies `max-width: 100%` on mobile, which shrinks width while keeping a hardcoded `height` fixed, squishing screenshots vertically! Always size with **`width` only** inside `<p align="center">`:
   - 3 portrait phones: `width="31%"` each
   - 4 portrait phones: `width="23%"` each
   - 3 round watches: `width="28%"` (or `width="200"`) each
   - 1 hero desktop shot: `width="92%"`, followed by 2 side-by-side desktop shots at `width="45%"` each.
4. **Use `<picture>` for dark/light pairs** (never deprecated `#gh-dark-mode-only` hashes), putting `width="..."` on the inner `<img>`.

---

## 4. Visual Verification Gate

Never trust raw Markdown text alone:
- Verify the actual pixel dimensions `(width x height)` of every referenced image file on disk (`0` missing paths, identical aspect ratio within each row).
- Render or preview the `README.md` HTML (or check rendered layout) to confirm every row aligns cleanly with equal heights and zero clipped/squished screenshots.

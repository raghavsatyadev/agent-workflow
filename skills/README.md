# Skills (`skills/`)

| Group | Who gets it | How |
| --- | --- | --- |
| [`global/`](#global) | Every agent on this machine, in every project | `install.sh` symlinks each folder into `~/.agents/skills`, `~/.claude/skills` (Claude Code & T3 Code Claude), `~/.gemini/antigravity-cli/skills` (`agy` CLI), `~/.gemini/config/skills` (Antigravity), `~/.gemini/skills`, and T3 Code Antigravity `providers/antigravity/*/{config,antigravity-cli}/skills` |
| [`android/`](#android) | Android / Compose Multiplatform projects only | [`scripts/link-project.sh --profile android`](../scripts/link-project.sh) symlinks them per project; `--profile non-android` keeps (and removes) them out of other repos (see [rules/README.md](../rules/README.md)) |

Each skill is a folder with a `SKILL.md`. Skills are symlinks, so an edit here is live everywhere at once.

## Global

| Skill | What it does | Entry point | Installs |
| --- | --- | --- | --- |
| [ai-era-energy](global/ai-era-energy/SKILL.md) | Google's AI-era "energising gradient" look for Compose Multiplatform: rules, measured springs, how to bring it into an app, and a copy-in Kotlin + AGSL/SkSL kit | — | — |
| [appkit](global/appkit/SKILL.md) | Shared KMP/CMP modules & central catalog (`AppKit`), M3E Suite Consistency Contract, and mandatory publish workflow (`mavenLocal` + `master` + release tag) after any edit | — | — |
| [ats](global/ats/SKILL.md) | Scripted 0–100 ATS resume score + optional recruiter-grade review, verdict, and before/after rewrite plan | `/ats` or natural prompt | — |
| [build-install](global/build-install/SKILL.md) | Build all release/debug APKs and Desktop MSI/MSIX packages first, install on all connected Android phones (MIUI/HyperOS via `miui-install.sh`) and Windows, then smoke-test the first screen | `/build-install` | — |
| [circular-theme-reveal](global/circular-theme-reveal/SKILL.md) | 1000 ms soft-edged 3-leg circular light/dark theme reveal from the tapped toggle (Web View Transitions, Compose DstOut mask), video-verified | — | — |
| [computer-control](global/computer-control/SKILL.md) | Slash-command alias that points agents to `cua-driver` (`~/.cua-driver/skills/cua-driver/SKILL.md`) to drive native GUI apps and browsers | `/computer-control` | — |
| [concise-format](global/concise-format/SKILL.md) | Structured, scannable, ultra-concise agent replies (bold group headers + short bullets, no prose walls) enforced via `agent-workflow` hooks | — | `agent-workflow` plugin |
| [cross-delegate](global/cross-delegate/SKILL.md) | Multi-provider Plan → Implement → Review orchestration in T3 Code across Antigravity, Claude CLI, Codex, OpenCode, OpenClaw, and Ollama, with M3E settings & savings console ([README](global/cross-delegate/README.md)) | `cross-delegate-ui` (`server.mjs --open`) | `~/.agent-workflow/`, `~/.agents/cross-delegate.json`, `agent-workflow` plugin |
| [gdrive-project-assets](global/gdrive-project-assets/SKILL.md) | Standardized external project asset archives (`Builds/`, `Logos/` w/ & w/o bg + 512px icon + 2x-supersampled 1024×500 `Feature_Graphic.png`, `Icons/`, `Screenshots/Dark` & `Light`, `Videos/`, `Keystore/`, no PSDs) | — | — |
| [headless-emulator](global/headless-emulator/SKILL.md) | Android emulators with no window, viewed in a browser tab | `emu up/web/down/idle` (`emu shot` without AndroidWorld) | `~/.headless-emu/emu` |
| [material3-expressive](global/material3-expressive/SKILL.md) | Platform-agnostic Material 3 Expressive system: design brief, OKLCH colour & contrast, `Google Sans Flex` axes, expressive shapes, anti-slop/wide-desktop layouts, motion roles, container transforms, visual critique. Android/CMP repos pair it with `material3-expressive-android` | — | — |
| [local-model](global/local-model/SKILL.md) | Local Ollama model for verdicts on long output, search by meaning, file ranking, diff checks. Hooks run via the unified `agent-workflow` plugin ([README](global/local-model/README.md)) | `lm-ask`, `jgl`, `lm-rank`, `lm-diffcheck`, `lm-savings` | `~/.local-model/` |
| [project-demo-video](global/project-demo-video/SKILL.md) | Smooth 60 fps product demo films (light + dark) from screenshots or recordings with one short JSON: 3D orbit, portal and depth transitions, motion blur, seamless loop | — | — |
| [readme-craft](global/readme-craft/SKILL.md) | Plain, human-readable GitHub READMEs with zero AI jargon/tells, normalized uniform screenshot grids, and visual layout checks | — | — |
| [release-all](global/release-all/SKILL.md) | Merge and clean up branches/worktrees, smoke-test every app on an emulator, then bump, tag and publish GitHub releases, one project at a time | `/release-all` | — |
| [showcase-video](global/showcase-video/SKILL.md) | Cinematic 60 fps 3D glass desktop/app launch videos (1280×720 H.264 + 120 BPM beat & UI SFX) from screenshots + one `timeline.json`: WebGL2 shutter motion blur, macro shallow DoF, lifted cards, cursor clicks, diagonal glass theme sweep, and negative-space headlines + subtitles + finale pills | — | — |
| [testbench-e2e](global/testbench-e2e/SKILL.md) | Keep modular in-repo `.testbench/*.yaml` user journeys updated after every major change, run targeted `TestBench` E2E verification, and review videos/screenshots/logs on passing & failing runs (2 extra capture passes on recording defects) | `tb` (`uv run tb ...`) | — |
| [ui-design-taste](global/ui-design-taste/SKILL.md) | Visual design taste, OKLCH colour harmony, expressive typography pairing, anti-AI-slop rules, desktop/mobile adaptive ergonomics, and unanchored visual critique | — | — |
| [web-review](global/web-review/SKILL.md) | Offline website code review (HTML/CSS/JS/TS) across fluid zero-overflow layout, WCAG 2.2 AA, motion/touch, contrast, Core Web Vitals, SEO/security, and content restraint, with terse `P0`/`P1`/`P2`/`Nit` + `file:line` findings and a 2-pass fix/verify flow | — | — |
| [web-visual-qa](global/web-visual-qa/SKILL.md) | Rendered website QA: Playwright multi-viewport plus real mobile Chrome (`adb reverse`), viewport × font-scale × theme matrix, true overflow/sticky audit, pixel-contrast over imagery, runtime/interaction audit, optional Lighthouse gate | — | — |

A folder with its own `install.sh` also gets tool shims (one-line launchers that run the repo files)
in `~/.<tool>`. **Add one:** `skills/global/<name>/SKILL.md` (plus optional `install.sh`), then
`bash install.sh`.

## Android

| Skill | Use when |
| --- | --- |
| [android-device-test](android/android-device-test/SKILL.md) | Checking a change or reproducing a bug on a phone: Maestro/Mobly flows, ARTEMIS (+ 429 key rotation in `references/`), ADB and `scripts/dev.sh` |
| [android-visual-qa](android/android-visual-qa/SKILL.md) | Visual and motion QA on a headless emulator: 2x slow animation scales, AndroidWorld MCP audits, mid-swipe predictive back contact sheets, inset and TalkBack layout traps |
| [cmp-best-practices](android/cmp-best-practices/SKILL.md) | Writing or reviewing shared Kotlin / Compose Multiplatform code (including pure Android `navigation-compose:2.10.2` predictive back in `references/`) |
| [compose-screenshot-test](android/compose-screenshot-test/SKILL.md) | Rendering an ad-hoc `@Preview` via Android CLI, adding a `@PreviewTest`, or updating reference goldens |
| [hotswan](android/hotswan/SKILL.md) | Live Compose hot reload (`hotswan reload --json`) with state preserved and before/after visual diffs (one-time setup in `references/setup.md`) |
| [material3-expressive-android](android/material3-expressive-android/SKILL.md) | Compose / CMP implementation of global `material3-expressive`: `MaterialExpressiveTheme` + MaterialKolor overrides, `gflex_variable.ttf` + `FontVariation`, `MaterialShapes`, `AppMotion`, `SharedTransitionLayout` container transforms with `NavHost` predictive back parity, SplashScreen, `adb screenrecord` motion checks |

Links inside these skills (`../other-skill/`, `../../rules/x.md`) are written for the linked
project's `.agents/` layout, where skills and rules sit side by side. Global skills live elsewhere
(`~/.claude/skills/`), so refer to them by name (e.g. `material3-expressive`), never by relative link.

**Add one:** `skills/android/<name>/SKILL.md`, then re-run `scripts/link-project.sh` in each
project. App-specific facts go in `<project>/.agents/rules/project.md`, never here (this repo is
public).

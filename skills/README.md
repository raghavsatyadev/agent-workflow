# Skills (`skills/`)

| Group | Who gets it | How |
| --- | --- | --- |
| [`global/`](#global) | Every agent on this machine, in every project | `install.sh` symlinks each folder into `~/.agents/skills`, `~/.claude/skills`, `~/.gemini/skills`, and `~/.gemini/config/skills` |
| [`android/`](#android) | Android / Compose Multiplatform projects only | [`scripts/link-project.sh`](../scripts/link-project.sh) symlinks them per project (see [rules/README.md](../rules/README.md)) |

Each skill is a folder with a `SKILL.md`. Skills are symlinks, so an edit here is live everywhere at once.

## Global

| Skill | What it does | Entry point | Installs |
| --- | --- | --- | --- |
| [agent-routing](global/agent-routing/SKILL.md) | Routes subtasks to local Ollama first, then cheaper own-family subagents (or hands off to `cross-delegate` for interactive T3 Code cross-provider work) | — | — |
| [ats](global/ats/SKILL.md) | Scripted 0–100 ATS resume score + optional recruiter-grade review, verdict, and before/after rewrite plan | `/ats` or natural prompt | — |
| [cross-delegate](global/cross-delegate/SKILL.md) | Bidirectional Planner → Implementer → Reviewer workflow in T3 Code across official Antigravity and Claude Code CLI providers, with shared settings UI ([README](global/cross-delegate/README.md)) | `cross-delegate-ui` | `~/.cross-delegate/`, `~/.agents/cross-delegate.json`, `cross-delegate` plugin |
| [headless-emulator](global/headless-emulator/SKILL.md) | Android emulators with no window, viewed in a browser tab | `emu up/shot/web/down/idle` | `~/.headless-emu/emu` |
| [local-model](global/local-model/SKILL.md) | Local Ollama model for verdicts on long output, search by meaning, file ranking, diff checks. Also ships the `token-saver` plugin for Claude Code + Antigravity ([README](global/local-model/README.md)) | `lm-ask`, `jgl`, `lm-rank`, `lm-diffcheck`, `lm-savings` | `~/.local-model/`, `token-saver` plugin |
| [readme-craft](global/readme-craft/SKILL.md) | Plain, human-readable GitHub READMEs with zero AI jargon/tells, normalized uniform screenshot grids, and visual layout checks | — | — |
| [ui-design-taste](global/ui-design-taste/SKILL.md) | Visual design taste, OKLCH colour harmony, expressive typography pairing, anti-AI-slop rules, desktop/mobile adaptive ergonomics, and unanchored visual critique | — | — |

A folder with its own `install.sh` also gets tool shims (one-line launchers that run the repo files)
in `~/.<tool>`. **Add one:** `skills/global/<name>/SKILL.md` (plus optional `install.sh`), then
`bash install.sh`.

## Android

| Skill | Use when |
| --- | --- |
| [android-device-test](android/android-device-test/SKILL.md) | Checking a change or reproducing a bug on a phone: Maestro/Mobly flows, ARTEMIS (+ 429 key rotation in `references/`), ADB and `scripts/dev.sh` |
| [cmp-best-practices](android/cmp-best-practices/SKILL.md) | Writing or reviewing shared Kotlin / Compose Multiplatform code |
| [compose-screenshot-test](android/compose-screenshot-test/SKILL.md) | Rendering an ad-hoc `@Preview` via Android CLI, adding a `@PreviewTest`, or updating reference goldens |
| [fix-issue](android/fix-issue/SKILL.md) | Given a GitHub issue: repro on device, fix, verify, commit or PR |
| [hotswan](android/hotswan/SKILL.md) | Live Compose hot reload (`hotswan reload --json`) with state preserved and before/after visual diffs on running debug apps |
| [hotswan-setup](android/hotswan-setup/SKILL.md) | Install the `hotswan` CLI and opt a Jetpack Compose / CMP project into the HotSwan Gradle plugin (`debugOnly = true`) |
| [material3-expressive](android/material3-expressive/SKILL.md) | Material 3 Expressive design taste, OKLCH colour & MaterialKolor overrides, variable typography pairing, anti-slop Bento/desktop layouts, motion roles, container transforms, and visual critique |
| [project-onboarding-setup](android/project-onboarding-setup/SKILL.md) | Setting up a developer machine, or a tool is missing |
| [workspace-cleanup](android/workspace-cleanup/SKILL.md) | Deciding where agent files go (`tmp/` vs `memory/`) or cleaning them |

Links inside these skills (`../other-skill/`, `../../rules/x.md`) are written for the linked
project's `.agents/` layout, where skills and rules sit side by side.

**Add one:** `skills/android/<name>/SKILL.md`, then re-run `scripts/link-project.sh` in each
project. App-specific facts go in `<project>/.agents/rules/project.md`, never here (this repo is
public).

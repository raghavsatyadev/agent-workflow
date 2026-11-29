# agent-workflow

Everything that makes up my AI coding setup, in one place: skills, hooks, local tools, plugins,
and global agent rules — generalized for **both Claude Code and Gemini / Antigravity**. This repo
is the **single source of truth**: edit things here, commit, and run the installer. Everything
installed outside this repo is a symlink back here, so every edit is live across all agents and
projects at once.

```bash
git clone https://github.com/raghavsatyadev/agent-workflow.git
cd agent-workflow
bash install.sh             # everything; safe to re-run after every pull
bash install.sh --no-tools  # links and config only
bash install.sh --config    # also replace differing global CLAUDE.md / GEMINI.md (keeps backup)
```

On Windows, enable **Developer Mode** (`ms-settings:developers`) and run from Git Bash
(`"C:/Program Files/Git/bin/bash.exe" install.sh`), not WSL's `bash`. That enables native file and
directory symlinks with zero copies and no admin prompts. Restart Claude Code and Antigravity
afterwards.

## Contents

| Folder | What's in it | Installed (symlinks) |
| --- | --- | --- |
| [`skills/`](skills/README.md) | `global/` (`local-model`, `code-graph`, `headless-emulator`, `agent-routing`, `ats`) and `android/` (Android/CMP project kit) | `global/` → `~/.agents/skills`, `~/.claude/skills`, `~/.gemini/skills`, `~/.gemini/config/skills`. `android/` → per project via `scripts/link-project.sh` |
| [`rules/`](rules/README.md) | Shared Android/CMP project rules (`build-and-format`, `branch-pr-policy`, `artemis-mobile-testing`, `parallel-agents`), `agent-kit.env` keys | Per project, alongside `skills/android` |
| [`plugins/`](plugins/README.md) | Cross-agent plugins: `plan-keeper` (and `token-saver` in `skills/global/local-model`) | Claude Code local marketplaces + Antigravity symlinks in `~/.gemini/config/plugins/` |
| [`config/`](config/README.md) | Shared `global-rules.md`, Claude addendum/settings, global git ignore | `~/.gemini/GEMINI.md` (symlink), `~/.claude/CLAUDE.md` (`@import`), `~/.claude/settings.json`, git `core.excludesFile` |
| [`scripts/`](scripts/README.md) | `link-project.sh` and installer helpers (`lib.sh`, `shim.sh`) | — |
| [`third-party/`](third-party/README.md) | Third-party code copied as used ([THIRD_PARTY.md](THIRD_PARTY.md)) | Linked (Claude Code only) |

Each folder's README is its index: one line per skill, rule, plugin, or file.

## Routing policy (ToS compliance)

Each agent routes **only within its own model family plus local Ollama models** (see
[`agent-routing`](skills/global/agent-routing/SKILL.md)):
- **Claude Code:** local Ollama (`lm-ask` / `qwen3.6:35b-a3b`) → Haiku → Sonnet / Opus.
- **Gemini / Antigravity:** local Ollama (`lm-ask` / `qwen3.6:35b-a3b`) → `flash_lite` / `flash` → `pro` / `inherit`.
- Never cross-route between Claude and Gemini/Antigravity or invoke `agy -p` / `claude -p` headlessly from another agent, hook, or script.

## MCP servers

| Server | Where | Notes |
| --- | --- | --- |
| `artemis` | its own project ([google/artemis](https://github.com/google/artemis)) | Registered for Antigravity and Android projects; not copied here |

## Not in this repo

- Ollama models: `nimble` (Bespoke-Nimble-9B LoRA fused into Qwen3.5-9B, Apache-2.0), `qwen3.6:35b-a3b`.
  Pull or build them with Ollama; see `skills/global/local-model/SKILL.md`.
- Anything personal or machine-specific: credentials, `usage.log` and other logs, session history,
  hook state, `~/.agent-local/` resume config.

## Changing things

- **Edit a skill or rule:** edit it under `skills/` or `rules/`, commit. Live at once everywhere via symlinks.
- **Edit a tool** (`lm-*`, `gq`, `emu`): edit it under `skills/global/<skill>/`. Live at once through the one-line shims in `~/.<tool>`. Re-run `bash install.sh` only when adding or renaming a tool file.
- **Add a global skill:** create `skills/global/<name>/SKILL.md` (plus optional `install.sh`), then run `bash install.sh`.
- **Project kit:** edit `skills/android` or `rules/android`; linked projects see edits immediately. After adding/renaming a shared skill or rule, re-run `scripts/link-project.sh <project>` per project. App-specific facts go in `<project>/.agents/rules/project.md`, never here (this repo is public).
- **Update plugins (`plan-keeper`, `token-saver`):** Antigravity sees edits immediately (symlinked into `~/.gemini/config/plugins/`). For Claude Code, bump `version` in `.claude-plugin/{plugin,marketplace}.json` and re-run `bash install.sh`.
- Never commit keys, tokens, `.env` files, or logs; `.gitignore` blocks the usual names.

## Support

<div align="center">

<a href="https://raghavsatyadev.github.io/donate/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raghavsatyadev.github.io/donate/card-dark.png">
    <img src="https://raghavsatyadev.github.io/donate/card-light.png" width="720" alt="Support my work: scan the QR or copy the UPI ID satyadev@goaxb">
  </picture>
</a>

</div>

```text
satyadev@goaxb
```

<div align="center">

Outside India:

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor_on-GitHub-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/raghavsatyadev)

</div>

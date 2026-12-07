# agent-workflow

Shared AI coding setup for **Claude Code** and **Gemini / Antigravity**: skills, hooks, local Ollama helpers, plugins, global rules, and a browser console for multi-provider routing and quota tracking.

This repository is the single source of truth. Edit files here, commit, and run the installer. Everything installed outside this repository is a symlink back here, so edits go live across every agent and project right away.

## Settings Console

Run `node ~/.agent-workflow/server.mjs --open` to configure interactive Plan, Implement, and Review pipelines, quota guardrails, local Ollama models, and savings analytics. The server binds to `0.0.0.0:47831`, so it is also reachable from phones on your local Wi-Fi (restricted to loopback and RFC1918 LAN clients).

<p align="center">
  <img src="docs/screenshots/console-pipelines.png" width="48%" alt="Agent Workflow Pipelines tab showing Antigravity to Claude CLI routing across Plan, Implement, and Review stages" />
  <img src="docs/screenshots/console-settings.png" width="48%" alt="Agent Workflow Settings tab showing Workflow and Review toggles, Quota and Health thresholds, and Local Decision Model settings" />
</p>

<p align="center">
  <img src="docs/screenshots/console-analytics.png" width="96%" alt="Agent Workflow Savings and Limits tab showing 7-day token activity, 5-hour and weekly quota bars for Antigravity and Claude CLI, and model breakdown" />
</p>

## Install

```bash
git clone https://github.com/raghavsatyadev/agent-workflow.git
cd agent-workflow
bash install.sh             # full setup; safe to re-run after every pull
bash install.sh --no-tools  # links and config only
bash install.sh --config    # also replace differing global CLAUDE.md / GEMINI.md (keeps backup)
```

On Windows, turn on **Developer Mode** (`ms-settings:developers`) and run from Git Bash (`"C:/Program Files/Git/bin/bash.exe" install.sh`), not WSL `bash`. That creates native file and folder symlinks without copies or admin prompts. Restart Claude Code and Antigravity afterwards.

## Contents

| Folder | What is inside | Where it links |
| --- | --- | --- |
| [`skills/`](skills/README.md) | `global/` (`ats`, `cross-delegate`, `headless-emulator`, `local-model`, `readme-craft`, `ui-design-taste`) and `android/` (Android and Compose Multiplatform project kit) | `global/` links into `~/.agents/skills`, `~/.claude/skills`, `~/.gemini/skills`, and `~/.gemini/config/skills`. `android/` links per project via `scripts/link-project.sh` |
| [`rules/`](rules/README.md) | Shared Android and Compose Multiplatform rules (`build-and-format`, `branch-pr-policy`, `android-ui-automation`, `artemis-mobile-testing`, `parallel-agents`) | Linked per project alongside `skills/android` |
| [`plugins/`](plugins/README.md) | Cross-agent plugins: `plan-keeper` (plus `token-saver` in `skills/global/local-model` and `cross-delegate` in `skills/global/cross-delegate`) | Claude Code local marketplace and Antigravity symlinks in `~/.gemini/config/plugins/` |
| [`config/`](config/README.md) | Shared `global-rules.md`, Claude settings, global git ignore | `~/.gemini/GEMINI.md`, `~/.claude/CLAUDE.md`, `~/.claude/settings.json`, git `core.excludesFile` |
| [`scripts/`](scripts/README.md) | `link-project.sh` and installer helpers (`lib.sh`, `shim.sh`) | Used by `install.sh` and project linking |
| [`third-party/`](third-party/README.md) | Third-party code copied as used ([THIRD_PARTY.md](THIRD_PARTY.md)) | Linked into Claude Code |

Each folder has its own short `README.md` indexing every skill, rule, plugin, or script.

## Routing Policy

Routine subtasks go to local Ollama (`local-model`) or cheaper same-family subagents. Interactive T3 Code Planner, Implementer, and Reviewer workflows across providers are handled by [`cross-delegate`](skills/global/cross-delegate/SKILL.md) (Antigravity, Claude CLI, ChatGPT/Codex, OpenCode, OpenClaw, and Ollama) using `~/.agents/cross-delegate.json`:

- **Claude Code:** local Ollama (`lm-ask` or `qwen3.6:35b-a3b`), then Haiku, then Sonnet or Opus; or `delegate_task` to Antigravity Gemini models in T3 Code.
- **Gemini / Antigravity:** local Ollama (`lm-ask` or `qwen3.6:35b-a3b`), then `flash_lite` or `flash`, then `pro` or `inherit`; or `delegate_task` to Claude Code CLI in T3 Code.
- Never extract or proxy consumer OAuth tokens or run unattended headless `agy -p` / `claude -p` loops from hooks or scripts.

## Not Stored Here

- Local Ollama models (`nimble` and `qwen3.6:35b-a3b`). Pull or build them with Ollama; see [`skills/global/local-model/SKILL.md`](skills/global/local-model/SKILL.md).
- External MCP servers such as [google/artemis](https://github.com/google/artemis) or AndroidWorld.
- Personal credentials, logs, session history, hook state, or `~/.agent-local/` files.

## Common Tasks

- **Edit a skill or rule:** change the file under `skills/` or `rules/` and commit. Symlinked sessions pick it up immediately.
- **Open the settings console:** run `node ~/.agent-workflow/server.mjs --open` (local and LAN access on port `47831`).
- **Add a global skill:** create `skills/global/<name>/SKILL.md` (plus an optional `install.sh`) and run `bash install.sh`.
- **Link an Android or Compose Multiplatform project:** run `bash scripts/link-project.sh <project-dir> --replace`. Project-specific notes belong in `<project>/.agents/rules/project.md`, never in this public repo.
- **Update plugins (`plan-keeper`, `token-saver`):** Antigravity sees edits immediately. For Claude Code, bump `version` in `.claude-plugin/{plugin,marketplace}.json` and re-run `bash install.sh`.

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

## License

Licensed under the [MIT License](LICENSE).

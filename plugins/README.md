# Plugins (`plugins/`)

Cross-agent plugins kept in this repo, supporting **both Claude Code and Antigravity**.
`install.sh` registers each as a local Claude Code marketplace **and** symlinks it directly into
`~/.gemini/config/plugins/` for Antigravity.

| Plugin | What it does | Claude Code | Antigravity |
| --- | --- | --- | --- |
| [plan-keeper](plan-keeper/README.md) | Keeps a shared `.agents/PLAN.md`, `.agents/DECISIONS.md`, and `.agents/HISTORY.md` per project across all agents (auto-migrates legacy `.claude/` plans) | Marketplace `raghav-plugins` (includes Claude 5h quota handoff) | Symlinked `~/.gemini/config/plugins/plan-keeper` (`plugin.json` + root `hooks.json` + `agy-plan-hook.mjs`) |
| `token-saver` | Local-model hooks (`lm-on`, `tool-guard`, `lm-loop`) and savings reports. Lives in [`skills/global/local-model`](../skills/global/local-model/README.md) | Marketplace `token-saver` (also `lm-gate`, `lm-route`, `session-size`, `/tool-savings`) | Symlinked `~/.gemini/config/plugins/token-saver` (`plugin.json` + root `hooks.json` + `agy-hook.mjs`, CLI `lm-savings`) |
| `cross-delegate` | Bidirectional T3 Code cross-provider Planner → Implementer → Reviewer workflow and settings UI (`~/.agents/cross-delegate.json`). Lives in [`skills/global/cross-delegate`](../skills/global/cross-delegate/README.md) | Marketplace `cross-delegate` (`/cross-delegate-settings` command + skill) | Symlinked `~/.gemini/config/plugins/cross-delegate` (`plugin.json` + optional `sidecars/cross-delegate-settings/sidecar.json`) |

`plan-keeper/plugins/plan-keeper/` is nested so the outer folder acts as Claude's marketplace
(`.claude-plugin/marketplace.json`) while the inner folder is the plugin itself (containing both
`.claude-plugin/plugin.json` + `hooks/hooks.json` for Claude and root `plugin.json` + `hooks.json`
for Antigravity). Always edit inside the inner folder.

Official Claude Code plugins enabled by the installer (not copied): `commit-commands`,
`code-review`, `kotlin-lsp` from `claude-plugins-official`, and `android-cli` from
`android-cli-plugin`.

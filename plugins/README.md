# Plugins

The repo ships one unified plugin in [`agent-workflow/`](agent-workflow/) combining:
- **Cross-Delegate:** Multi-provider Plan, Implement, and Review orchestration plus the local Material 3 Expressive settings and savings console (`~/.agent-workflow/server.mjs`).
- **Plan-Keeper:** Shared `.agents/PLAN.md`, `.agents/DECISIONS.md`, and `.agents/HISTORY.md` hooks plus 5-hour quota handoff (`scripts/`).
- **Token-Saver:** Local Ollama output compression (`lm-gate`), tool guard, search steering, session-size warnings, and `/tool-savings` (`hooks/register.js`).
- **Service Auto-Start (`scripts/start-services.mjs`):** On `SessionStart`, reads `START_SERVICES` from `<project>/agent-kit.env` (or auto-detects `androidworld` for Android projects) and launches headless `AndroidWorld --mcp` and/or Google Chrome's main profile (for `cua-driver`) in the background when not already running on Windows, macOS, or Linux.
- **AndroidWorld Guard (`scripts/androidworld-guard.mjs`):** `PreToolUse` check that verifies the AndroidWorld MCP server is running before any `androidworld` MCP tool call proceeds, attempting auto-start via `start-services.mjs` first.
- **Response Format Hook (`scripts/response-format-hook.mjs`):** Reminds agents to follow the `concise-format` style (bold headers + short bullets, no long prose walls) and checks replies on `Stop` unless the user asks for long-form prose.
- **Slash Commands (`commands/*.md`):** `/agent-workflow-settings`, `/answer-pending-questions`, `/clean-up-plan`, `/git-clean-gone`, `/git-commit`, `/git-push-master`, `/import-old-plan-docs`, `/quick-review`, and `/show-or-update-plan`.
- **Antigravity Trampolines:** `scripts/agy-local-model-hook.mjs`, `scripts/agy-plan-hook.mjs`, and `scripts/agy-console-sidecar.mjs` keep `hooks.json` and sidecar launches working reliably across symlinks.

## Installation

Run `bash install.sh` from the repo root:
- **Claude Code & T3 Code Claude:** Installs `agent-workflow@agent-workflow` from `plugins/agent-workflow/` and writes shims to `~/.plan-keeper`, `~/.local-model`, and `~/.agent-workflow`.
- **Antigravity & T3 Code Antigravity:** Symlinks `plugins/agent-workflow/` into `~/.gemini/config/plugins/agent-workflow` and any T3 Code Antigravity `providers/antigravity/*/config/plugins/agent-workflow` directories across Windows, macOS, and Linux (hooks + Agent Workflow sidecar web UI).

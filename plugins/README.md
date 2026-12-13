# Plugins

The repo ships one unified plugin in [`agent-workflow/`](agent-workflow/) combining:
- **Cross-Delegate:** Multi-provider Plan, Implement, and Review orchestration plus the local Material 3 Expressive settings and savings console (`~/.agent-workflow/server.mjs`).
- **Plan-Keeper:** Shared `.agents/PLAN.md`, `.agents/DECISIONS.md`, and `.agents/HISTORY.md` hooks plus 5-hour and weekly quota handoff (`scripts/`).
- **Token-Saver:** Local Ollama output compression (`lm-gate`), tool guard, search steering, session-size warnings, and `/tool-savings` (`hooks/register.js`).
- **Service Auto-Start (`scripts/start-services.mjs`):** On `SessionStart`, reads `START_SERVICES` from `<project>/agent-kit.env` (or auto-detects `androidworld` for Android projects) and launches headless `AndroidWorld --mcp` and/or Google Chrome's main profile (for `cua-driver`) in the background when not already running on Windows, macOS, or Linux.

## Installation

Run `bash install.sh` from the repo root:
- **Claude Code & T3 Code Claude:** Installs `agent-workflow@agent-workflow` from `plugins/agent-workflow/` and writes shims to `~/.plan-keeper`, `~/.local-model`, and `~/.agent-workflow`.
- **Antigravity & T3 Code Antigravity:** Symlinks `plugins/agent-workflow/` into `~/.gemini/config/plugins/agent-workflow` and any T3 Code Antigravity `providers/antigravity/*/config/plugins/agent-workflow` directories across Windows, macOS, and Linux (hooks + Agent Workflow sidecar web UI).

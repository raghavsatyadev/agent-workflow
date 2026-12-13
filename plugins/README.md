# Plugins

The repo ships one unified plugin in [`agent-workflow/`](agent-workflow/) combining:
- **Cross-Delegate:** Multi-provider Plan → Implement → Review orchestration and the local Material 3 Expressive settings & savings console (`~/.agent-workflow/server.mjs`).
- **Plan-Keeper:** Shared `.agents/PLAN.md`, `.agents/DECISIONS.md`, and `.agents/HISTORY.md` hooks plus 5-hour quota handoff (`scripts/`).
- **Token-Saver:** Local Ollama output compression (`lm-gate`), tool guard, search steering, session-size warnings, and `/tool-savings` (`hooks/register.js`).
- **Service Auto-Start (`scripts/start-services.mjs`):** On `SessionStart`, reads `START_SERVICES` from `<project>/agent-kit.env` (or auto-detects `androidworld` for Android projects) and launches headless `AndroidWorld --mcp` and/or Google Chrome's main profile (for `cua-driver`) in the background when not already running.

## Installation

Run `bash install.sh` from the repo root:
- **Claude Code:** Installs `agent-workflow@agent-workflow` from `plugins/agent-workflow/`.
- **Antigravity & T3 Code Antigravity:** Symlinks `plugins/agent-workflow/` → `~/.gemini/config/plugins/agent-workflow` and `~/.t3/userdata/providers/antigravity/*/config/plugins/agent-workflow` (hooks + Agent Workflow sidecar web UI).

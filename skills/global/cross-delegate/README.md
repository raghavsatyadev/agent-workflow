# cross-delegate

Planner → Implementer → Reviewer orchestration for T3 Code across official providers (Claude CLI, Antigravity, Codex, OpenCode, OpenClaw, local Ollama).

- **Lead (planner + reviewer):** the model the T3 thread started with.
- **Implementer:** routed by tier (`easy` / `medium` / `hard`) through `delegate_task`; agents keep native skills, MCP servers, browser and device tools.
- **Config:** `~/.agents/cross-delegate.json` (defaults in [`defaults.json`](defaults.json)). Agent instructions: [`SKILL.md`](SKILL.md).

## Settings UI

- Any host: `node ~/.agent-workflow/server.mjs --open`
- Antigravity 2.0: plugin sidecar `plugins/agent-workflow/sidecars/agent-workflow-console/sidecar.json` serves the same UI.
- Claude Code: `/agent-workflow-settings`.

Binds `0.0.0.0` by default (override with `CROSS_DELEGATE_HOST`) so phones on the same Wi-Fi can open the printed LAN URLs; non-loopback/non-RFC1918 peers or public Host headers get 403. Phone layout (<=768px) is in `ui-mobile.css`, desktop in `ui.css`.

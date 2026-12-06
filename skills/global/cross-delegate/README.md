# cross-delegate

Bidirectional **Planner → Implementer → Reviewer** orchestration for **T3 Code** across the
official **Antigravity** and **Claude Code CLI** providers.

- **Lead (Planner + Reviewer):** whatever model you started the thread with in T3 Code's dropdown.
- **Implementer:** routed by task complexity (`easy` / `medium` / `hard`) to the opposite official
  provider via T3 Code `delegate_task` (`claudeAgent` ↔ `antigravity`), keeping every agent's native
  skills, MCP servers, browser use, and computer/device tools intact.
- **Shared config:** `~/.agents/cross-delegate.json` (defaults in [`defaults.json`](defaults.json)).

## Settings UI

- **Anywhere (T3 Code / browser):**
  ```bash
  node ~/.agent-workflow/server.mjs --open
  ```
- **Antigravity 2.0 App:** exposed as an optional plugin sidecar (`sidecars/cross-delegate-settings/sidecar.json`)
  serving the same UI.
- **Claude Code:** run `/cross-delegate-settings` (or the command above) to open the local settings UI in your browser.

The console binds to `0.0.0.0` by default (override with `CROSS_DELEGATE_HOST`), so it is reachable from phones on the same Wi-Fi at the LAN URLs printed on startup. Requests from non-loopback/non-RFC1918 peers or public Host headers get a 403. `ui-mobile.css` holds the phone layout (<=768px); desktop styles live in `ui.css`.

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
  bash ~/.cross-delegate/cross-delegate-ui --open
  ```
- **Antigravity 2.0 App:** exposed as an optional plugin sidecar (`sidecars/cross-delegate-settings/sidecar.json`)
  serving the same UI.
- **Claude Code CLI:** plugin `userConfig` in `.claude-plugin/plugin.json` (accessible via `/plugin`),
  merged automatically by [`config.mjs`](config.mjs).

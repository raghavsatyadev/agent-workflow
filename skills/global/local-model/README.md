# local-model / token-saver

The `local-model` skill and the **`token-saver`** plugin (for **both Claude Code and Antigravity**)
live in this single folder. `SKILL.md` is what agents load; this file is for humans.

- **Skill:** `SKILL.md` (symlinked by `install.sh` into `~/.agents/skills`, `~/.gemini/skills`, and
  `~/.gemini/config/skills`; Claude Code loads it via the plugin).
- **Antigravity plugin:** root `plugin.json`, root `hooks.json`, and `agy-hook.mjs` — symlinked into
  `~/.gemini/config/plugins/token-saver`. Runs `lm-on` at `SessionStart`, and `tool-guard` + `lm-loop`
  on `PreToolUse` / `PostToolUse` (reusing the exact same logic and state as Claude Code).
- **Claude Code plugin:** `.claude-plugin/plugin.json`, `hooks/hooks.json`, and `/tool-savings` mod
  (`hooks/register.js`). This folder is also its own Claude marketplace (`.claude-plugin/marketplace.json`).
  After changing `SKILL.md`, `hooks/hooks.json`, or `hooks/register.js`, bump `version` in both
  `.claude-plugin/` files and re-run `install.sh`.
- **Shims:** `install.sh` writes one-line shims in `~/.local-model/`, so script edits apply at once.

No MCP server: every tool is a shell command printing one short line, costing zero context until used.

## Tools (all agents)

| Tool | Calls model | What it does |
| --- | --- | --- |
| `lm-ask` | yes | yes/no or pick-one verdict about text on stdin |
| `jgl` (+ `jg-local-proxy.mjs`) | yes | `jg` (jevgrep) with snippets judged by the main backend |
| `lm-rank` | yes | ranks `rg` hits or whole files against a task |
| `lm-diffcheck` | yes | runs `.agents/diff-checks.txt` yes/no rules over a branch diff |
| `lm-savings` | no | prints token-savings table from `~/.local-model/usage.log` (CLI sibling of Claude's `/tool-savings`) |
| `lm-on` / `lm-off` | no | starts Ollama, warms the model, starts `jgl` proxy / unloads (`lm-off --disable` / `lm-on --enable` / `--status` toggle globally across all sessions via `~/.local-model/disabled`) |
| `lm-backend` | no | prints or sets the main backend (`local` \| `jev`) |
| `local-model.sh`, `lm-client.mjs` | client | bash and Node clients for `/v1/systemone` |

## Hooks

| Hook | Claude Code | Antigravity | Calls model |
| --- | --- | --- | --- |
| `lm-on` | `SessionStart` | `SessionStart` (via `agy-hook.mjs`) | no |
| `lm-off --own` | `SessionEnd` | *(Ollama `keep_alive` auto-unloads)* | no |
| `tool-guard.mjs` (+ `shell-parse.mjs`, `search-steer.mjs`) | `Pre/PostToolUse` | `Pre/PostToolUse` (via `agy-hook.mjs`) | no |
| `lm-loop.mjs` | `Pre/PostToolUse`, `PostToolUseFailure` | `Pre/PostToolUse` (via `agy-hook.mjs`) | yes (with edits between failures) |
| `lm-gate.mjs` (+ `lm-compress.mjs`) | `PostToolUse` Bash | *(not supported by Antigravity PostToolUse)* | yes |
| `lm-route.mjs` | `UserPromptSubmit` | — | yes |
| `session-size.mjs` | `UserPromptSubmit` | — | no |
| `lm-diffcheck.mjs --hook` | `UserPromptExpansion` (`/code-review` …) | *(run `lm-diffcheck` via CLI)* | yes |

## Backends

| Backend | Where | Cost | Reads |
| --- | --- | --- | --- |
| Nimble | Ollama on this PC (`LOCAL_MODEL_URL`, default `127.0.0.1:11434`) | free | last ~6K tokens |
| Tev1 | Ollama (`LOCAL_MODEL_NAME=tev1:4b` or `tev1:0.8b`, `LOCAL_MODEL_MAX_BYTES=3600`) | free | last ~1.5K tokens |
| Laya | pip server (`LOCAL_MODEL_URL=http://127.0.0.1:8000`, `LOCAL_MODEL_NAME=laya`) | free | last ~400 tokens |
| Jev | TypeSafe hosted (`api.typesafe.ai`) | paid per input token | last ~28K tokens |

Main backend: `LM_BACKEND`, else `~/.local-model/backend` (`lm-backend local|jev`), else `local`.
- **local** (default): `lm-ask` uses Jev only when a key is set and input exceeds `LOCAL_MODEL_MAX_BYTES` or local is unreachable. `lm-rank`, `lm-diffcheck`, and `jgl` stay local.
- **jev**: tools ask Jev first and fall back to local on failure.
- **Hooks always stay local** so they never cost money.
- Key: `JEV_API_KEY`, else `~/.config/typesafe/api_key`. Spend logged in `~/.config/typesafe/usage.log`.

## Self-tests

```bash
node skills/global/local-model/test/lm-gate.test.mjs
node skills/global/local-model/test/tool-guard.test.mjs
node skills/global/local-model/test/session-size.test.mjs
```

## Settings

`LM_BACKEND` (`local` \| `jev`), `LOCAL_MODEL_URL`, `LOCAL_MODEL_NAME`, `LOCAL_MODEL_MAX_BYTES`,
`LOCAL_MODEL_KEEP_ALIVE` (`10m`), `LOCAL_MODEL_TIMEOUT` (`30` s), `LOCAL_MODEL_HOOKS=0` (all off; or `~/.local-model/disabled` via `lm-off --disable` / `lm-on --enable` for all sessions),
`LOCAL_MODEL_GATE=0`, `LOCAL_MODEL_GATE_LINES` (`200`), `LOCAL_MODEL_COMPRESS=0`,
`LOCAL_MODEL_COMPRESS_KB` (`8`), `LOCAL_MODEL_COMPRESS_BUDGET` (`6000`), `LOCAL_MODEL_LOOP=0`,
`LOCAL_MODEL_LOOP_MAX` (`3`), `LOCAL_MODEL_ENFORCE=0` (`LM_ENFORCE=0` per command),
`LOCAL_MODEL_ENFORCE_LINES` (`30`), `LOCAL_MODEL_ENFORCE_SEARCHES` (`3`), `LOCAL_MODEL_ENFORCE_LOGS`,
`LOCAL_MODEL_ROUTE=0`, `LOCAL_MODEL_SESSION=0`, `LM_DIFFCHECK_MIN` (`0.7`), `JEV_API_KEY`, `JEV_URL`,
`JEV_MODEL` (`jev-latest`), `JEV_MAX_BYTES` (`100000`).

## Usage log

Tab-separated rows in `~/.local-model/usage.log`: time, tool, ms, bytes in, result, cwd, detail
(`LOCAL_MODEL_USAGE_LOG=0` disables). View with `/tool-savings [days|today|all]` in Claude Code or
`bash ~/.local-model/lm-savings [days|today|all]` in any agent/shell.

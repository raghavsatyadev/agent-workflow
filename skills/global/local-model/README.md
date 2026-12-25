# local-model

Shell tools and hooks that answer with a local model so agents skip long reads. `SKILL.md` is what agents load; this file is for humans.

- **Skill:** `install.sh` symlinks `SKILL.md` into `~/.agents/skills`, `~/.claude/skills` (Claude Code & T3 Code Claude), `~/.gemini/antigravity-cli/skills` (`agy` CLI), `~/.gemini/config/skills` (Antigravity), `~/.gemini/skills`, and T3 Code Antigravity skill dirs.
- **Hooks:** wired by the unified `plugins/agent-workflow` plugin (`hooks/hooks.json` for Claude Code, root `hooks.json` calling trampoline `scripts/agy-local-model-hook.mjs` -> `agy-hook.mjs` for Antigravity, same logic and state). `/tool-savings` mod: `plugins/agent-workflow/hooks/register.js`. `install.sh` links the plugin into `~/.gemini/config/plugins/` and `~/.t3/userdata/providers/antigravity/*/config/plugins/`. After changing `SKILL.md`, `hooks/hooks.json` or `hooks/register.js`, bump `version` in both `plugins/agent-workflow/.claude-plugin/` files and re-run `install.sh`.
- **Shims:** `install.sh` writes one-line shims in `~/.local-model/`, so script edits apply at once.

No MCP server: each tool is a shell command printing one short line, zero context until used.

## Tools

| Tool | Model | What it does |
| --- | --- | --- |
| `lm-ask` | yes | yes/no or pick-one verdict on stdin text |
| `jgl` (+ `jg-local-proxy.mjs`) | yes | `jg` (jevgrep) with snippets judged by the main backend |
| `lm-rank` | yes | ranks `rg` hits or files against a task |
| `lm-diffcheck` | yes | `.agents/diff-checks.txt` yes/no rules over a branch diff |
| `lm-savings` | no | token-savings table from `~/.local-model/usage.log` (CLI twin of `/tool-savings`) |
| `lm-on` / `lm-off` | no | start Ollama, warm model, start `jgl` proxy / unload; `--disable` / `--enable` / `--status` toggle all sessions via `~/.local-model/disabled` |
| `lm-backend` | no | print or set main backend (`local` \| `jev`) |
| `local-model.sh`, `lm-client.mjs` | client | bash and Node clients for `/v1/systemone` |

## Hooks

| Hook | Claude Code | Antigravity | Model |
| --- | --- | --- | --- |
| `lm-on` | `SessionStart` | `SessionStart` (`agy-local-model-hook.mjs` -> `agy-hook.mjs`) | no |
| `lm-off --own` | `SessionEnd` | Ollama `keep_alive` unloads | no |
| `tool-guard.mjs` (+ `shell-parse.mjs`, `search-steer.mjs`) | `Pre/PostToolUse` | `Pre/PostToolUse` | no |
| `lm-loop.mjs` | `Pre/PostToolUse`, `PostToolUseFailure` | `Pre/PostToolUse` | yes (edits between failures) |
| `lm-gate.mjs` (+ `lm-compress.mjs`) | `PostToolUse` Bash | not supported | yes |
| `lm-route.mjs` | `UserPromptSubmit` | — | yes |
| `session-size.mjs` | `UserPromptSubmit` | — | no |
| `lm-diffcheck.mjs --hook` | `UserPromptExpansion` (`/code-review` …) | run `lm-diffcheck` | yes |

## Backends

| Backend | Where | Cost | Reads |
| --- | --- | --- | --- |
| Nimble | Ollama (`LOCAL_MODEL_URL`, default `127.0.0.1:11434`) | free | last ~6K tokens |
| Tev1 | Ollama (`LOCAL_MODEL_NAME=tev1:4b` or `tev1:0.8b`, `LOCAL_MODEL_MAX_BYTES=3600`) | free | last ~1.5K tokens |
| Laya | pip server (`LOCAL_MODEL_URL=http://127.0.0.1:8000`, `LOCAL_MODEL_NAME=laya`) | free | last ~400 tokens |
| Gemini Decisions | Google (`GEMINI_DECISIONS_URL`, `gemini-decision-2`) | Google API key | up to ~800 KB |
| Jev | TypeSafe hosted (`api.typesafe.ai`) | paid per input token | last ~28K tokens |

Main backend: `LM_BACKEND`, else `~/.local-model/backend` (`lm-backend local|jev`), else `local`.
- **local:** uses Ollama first for inputs up to `GEMINI_OVERFLOW_BYTES` (default `LOCAL_MODEL_MAX_BYTES` = 16 KB). When a Gemini key exists (`GEMINI_API_KEY` or `~/.config/google/gemini_api_key`), inputs over 16 KB go to Gemini Decisions first (falling back to local), and smaller inputs fall back to Gemini if Ollama fails. `lm-ask`, `lm-rank`, `lm-diffcheck`, and `jgl` all follow this rule; set `GEMINI_DECISIONS=0` to keep them strictly local. `lm-ask` also overflows to Jev if a TypeSafe key is set and input exceeds `LOCAL_MODEL_MAX_BYTES` or local is unreachable.
- **jev:** tools ask Jev first, then fall back to local (and Gemini if a key is set and `GEMINI_DECISIONS!=0`).
- **Hooks stay local** (no cloud calls).
- Keys: `GEMINI_API_KEY` or `~/.config/google/gemini_api_key` (disable with `GEMINI_DECISIONS=0`); `JEV_API_KEY` or `~/.config/typesafe/api_key`. Spend log: `~/.config/typesafe/usage.log`.

## Self-tests

```bash
node skills/global/local-model/test/lm-gate.test.mjs
node skills/global/local-model/test/tool-guard.test.mjs
node skills/global/local-model/test/session-size.test.mjs
```

## Settings

`LM_BACKEND` (`local` \| `jev`), `LOCAL_MODEL_URL`, `LOCAL_MODEL_NAME`, `LOCAL_MODEL_MAX_BYTES`, `LOCAL_MODEL_KEEP_ALIVE` (`10m`), `LOCAL_MODEL_TIMEOUT` (`30` s), `LOCAL_MODEL_HOOKS=0` (all off; or `lm-off --disable`), `LOCAL_MODEL_GATE=0`, `LOCAL_MODEL_GATE_LINES` (`200`), `LOCAL_MODEL_COMPRESS=0`, `LOCAL_MODEL_COMPRESS_KB` (`8`), `LOCAL_MODEL_COMPRESS_BUDGET` (`6000`), `LOCAL_MODEL_LOOP=0`, `LOCAL_MODEL_LOOP_MAX` (`3`), `LOCAL_MODEL_ENFORCE=0` (`LM_ENFORCE=0` per command), `LOCAL_MODEL_ENFORCE_LINES` (`30`), `LOCAL_MODEL_ENFORCE_SEARCHES` (`3`), `LOCAL_MODEL_ENFORCE_LOGS`, `LOCAL_MODEL_ROUTE=0`, `LOCAL_MODEL_SESSION=0`, `LM_DIFFCHECK_MIN` (`0.7`), `JEV_API_KEY`, `JEV_URL`, `JEV_MODEL` (`jev-latest`), `JEV_MAX_BYTES` (`100000`).

Usage log: tab-separated rows in `~/.local-model/usage.log` (time, tool, ms, bytes in, result, cwd, detail; `LOCAL_MODEL_USAGE_LOG=0` disables). View: `/tool-savings [days|today|all]` or `bash ~/.local-model/lm-savings [days|today|all]`.

---
name: agent-routing
description: >-
  Pick the cheapest model (local Ollama first, then own-family subagents, or
  interactive T3 Code cross-provider delegation via cross-delegate) before
  delegating subtasks. Use before spawning any subagent or delegating work.
---

# Agent routing: local models first, then own model family

Goal: minimize frontier model usage by sending tiny jobs to local Ollama models first, then cheaper
subagents inside **your own provider's model family**, escalating only when the lower tier fails or
the task clearly needs deeper judgment.

**Cross-provider & ToS boundary:**
- For routine subagents, stay within **local Ollama + your own provider's model family**.
- For cross-provider **Planner → Implementer → Reviewer** work in **interactive T3 Code** sessions, use the `cross-delegate` skill (`delegate_task` across the official `antigravity` and `claudeAgent` providers, configured in `~/.agents/cross-delegate.json`).
- **Never** extract/proxy consumer OAuth tokens or run unattended headless `agy -p` / `claude -p` loops from hooks or background scripts.

| Work | Tier 0 (Local Ollama) | Tier 1 (Cheap subagent) | Tier 2 (Lead / heavy subagent) |
| --- | --- | --- | --- |
| yes/no, pick-one, "did it pass", short rewording, small commit message | `lm-ask` (`nimble`) or `qwen3.6:35b-a3b` | — | — |
| search, reading docs or long files, small edits to named files | — | Claude: `haiku` · Gemini: `flash_lite` / `flash` | — |
| plan, design, implementation needing judgment, review, tricky debugging | — | — | Claude: `sonnet` / `opus` · Gemini: `pro` / `inherit` |

## Tier 0 — Local Ollama (shared by both agents, free)

For: yes/no and pick-one verdicts, classifying, "did this pass", short summaries or rewording,
commit messages from small diffs, template filling, simple regex/shell one-liners.

- **Verdicts on logs/files:** `~/.local-model/lm-ask yesno|choice ...` (skill `local-model`, decision model `nimble`).
- **Short generation:** Qwen 3.6 35B-A3B (`num_ctx` 8192 keeps it mostly on GPU):
  ```bash
  python -c "import json,sys,urllib.request as u;r=u.urlopen(u.Request('http://127.0.0.1:11434/api/generate',json.dumps({'model':'qwen3.6:35b-a3b','prompt':sys.argv[1],'stream':False,'think':False,'keep_alive':'5m','options':{'num_ctx':8192}}).encode()));print(json.load(r)['response'])" "..."
  ```
- Verify output before using it; never send secrets. Unload when done (`ollama stop qwen3.6:35b-a3b`) so GPU VRAM stays free for `nimble`.

## Tier 1 — Cheap subagents (within your own family)

For codebase search, reading docs or long files and summarizing back, and small edits to named files from a clear spec. Treat claims as leads, not proof — the lead reviews the diff and runs checks.

- **Claude Code:** Haiku (`CLAUDE_CODE_SUBAGENT_MODEL=haiku`). **Always end every Haiku subagent prompt with:** `"Do not call the advisor tool."` (subagents inherit `advisorModel`, and hooks cannot block server-side advisor calls).
- **Gemini / Antigravity:** `invoke_subagent` with `Model: "flash_lite"` (trivial/high-volume lookups) or `Model: "flash"` (standard search/reading/simple edits).

## Tier 2 — Lead & capable subagents (within your own family)

For planning, architecture, implementation needing judgment, code review, and tricky debugging.

- **Claude Code:** Main session on Opus (`model: "opus"`, `advisorModel: "opus"`). Spawn `model: "sonnet"` subagents for judgment-heavy implementation; use `model: "opus"` subagents only when Sonnet and the advisor aren't enough.
- **Gemini / Antigravity:** Main session leads; spawn `invoke_subagent` with `Model: "pro"` or `"inherit"` for complex delegated work.

## Log

- 2026-12-07: Allowed interactive T3 Code cross-provider delegation via `cross-delegate` skill (official ACP/CLI harnesses); kept ban on OAuth proxying and unattended headless `agy -p`/`claude -p` loops.
- 2026-11-29: Generalized for both Claude and Gemini/Antigravity — strict own-family routing + local Ollama only; no cross-provider routing (ToS).
- 2026-11-28: Removed headless `agy -p` from routing and plan-keeper (account-ban risk).
- 2026-10-29: Evaluated LFM2.5-24B-A2B vs `qwen3.6:35b-a3b` — kept Qwen (`num_ctx` 8192, Python instead of `jq`). Report: `~/.local-model/lfm25-24b-eval-2026-10-29.md`.

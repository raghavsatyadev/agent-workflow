---
name: cross-delegate
description: "Plan -> Implement -> Review across Claude CLI, Antigravity, Codex, OpenCode, OpenClaw and Ollama via T3 Code delegate_task, with tier routing, quota pacing and a settings console."
---

# Cross-Delegate (interactive T3 Code)

Plan → Implement → Review → Verify through T3 Code `delegate_task`; each child keeps its native skills, MCP servers, browser and device tools. Interactive sessions only: never extract/proxy consumer OAuth tokens or run unattended `agy -p` / `claude -p` loops from hooks or scripts.

## 1. Settings

- Effective config (`~/.agents/cross-delegate.json`, else `defaults.json`): `node ~/.agent-workflow/config.mjs get`
- Settings UI (browser or T3 preview): `node ~/.agent-workflow/server.mjs --open`
- `enabled: false` → stay in your own family (§6) unless the user asks for a one-off cross-provider delegate.

## 2. Lead and routing

1. Call `orchestrator_capabilities` once per thread before the first `delegate_task`.
2. Lead (planner + reviewer) = the thread's model (`inheritedProviderInstanceId` + `inheritedModel`); never switch away.
3. Use the `rules[]` entry with `leadProvider === inheritedProviderInstanceId`:
   - `tiers.easy|medium|hard`: each has `mode` (default `"custom"`), `provider`, `model`, `options`. Provider IDs: `claudeAgent`, `antigravity`, `codex`, `opencode`, `openclaw`, `ollama`, or a custom one from the config.
   - `plan` / `review`: `{mode:"auto"}` (default) = the lead thread model does it; `{mode:"custom", provider, model, options}` = run that stage via `delegate_task` (`role: "plan"`/`"review"`) with that target.
4. Never route to Antigravity's bundled Claude models when `claudeAgent` (Claude CLI) is the intended target.

## 3. Complexity tier

| Tier | When | `antigravity` lead default | `claudeAgent` lead default |
| --- | --- | --- | --- |
| trivial | yes/no verdict, tiny lookup, 1-line edit | `lm-ask` or own cheap subagent; never cross-delegate | same |
| easy | clear spec, mechanical, 1–2 files | `claudeAgent` · `claude-haiku-5-5` | `antigravity` · `gemini-helium` low |
| medium | standard feature, multi-file | `claudeAgent` · `claude-sonnet-5-6` | `antigravity` · `gemini-helium` high |
| hard | architecture, tricky debugging, deep refactor | `claudeAgent` · `claude-opus-5-6` | `antigravity` · `gemini-4-neon` high |

`ollama` tiers run through the `local-model` tooling. Others: pass `{ providerInstanceId: tier.provider, model: tier.model, options: tier.options }` to `delegate_task`, checked against `orchestrator_capabilities`. The settings UI syncs the local decision model (`lm-ask`, `jgl`, `lm-rank`, `lm-diffcheck`, hooks) to `~/.local-model/{backend,model}`.

## 4. Quota and model health (before every delegate)

```bash
node ~/.agent-workflow/quota.mjs check <leadProvider> <targetProvider> <targetModel>
node ~/.agent-workflow/quota.mjs ok|fail <provider> <model> [reason]      # after success / fail, hang, 429
node ~/.agent-workflow/quota.mjs record <provider> <remainingPct> [resetsAt]
```

- Local data only, newest reading per provider: T3 caches (`~/.t3/caches/*.json`), `agy usage --json`, `~/.claude/quota.env`, Codex session logs. Claude: zero network calls, zero credential access. Stale readings carry `stale: true`; an expired stale window gives `remainingPct: null`, never a fake `100`.
- `quota.providerPlans`: `windowed` (5-hour / 7-day), `none` (no 5h window), `unlimited` (local GPU such as Ollama; never warns).

On a non-ok `status` from `check`, ask with the host's native question UI (`ask_question` in Antigravity/T3, `AskUserQuestion` in Claude Code, native prompt in OpenCode/OpenClaw):

- **`implementer_low`** (implementer `<= minRemainingPct`, default `10%`, while lead or another healthy/unlimited provider is free): 1) switch to a listed `alternatives` entry (incl. Ollama if online), 2) implement with `leadProvider`, 3) pause and save to `.agents/PLAN.md` (`plan-keeper`), 4) continue anyway. No choice → pause and update PLAN.md.
- **`both_low`** (lead and implementer `<= minRemainingPct`): tell the user (remaining %, reset times), update `.agents/PLAN.md` via `plan-keeper` at once, then offer **(Recommended) pause until reset**, **switch to unlimited/healthy provider**, **continue anyway**. If they insist, continue.
- **`model_unresponsive`** (consecutive failures/timeouts `>= maxConsecutiveFailures`, default `2`): offer switch model/provider, retry once, or pause and update PLAN.md.

## 5. Workflow

1. **Plan (lead or `rule.plan`):** inspect files with `rg` and line ranges; ask only material questions; write a brief with exact files, contracts, edge cases, constraints, acceptance checks. Honour `skipUnitTests: true` (no new unit tests unless the user asked).
2. **Implement:** `delegate_task` with `role: "implementation"`, `isolation` = `defaultIsolation` (`"shared"` sequential in this checkout, `"worktree"` parallel/isolated), `target` from the tier, and a self-contained `task` (child has no chat history; tell it to use native skills/MCP/browser/device tools for verification). Wait for T3 to wake you; never poll `task_status`. Then log: `node ~/.agent-workflow/stats.mjs log <leadProvider> <targetProvider> <tier> <model>` plus `quota.mjs ok|fail`.
3. **Review (`autoReview: true`; lead or `rule.review`):** read the real `git diff` and worker output. Fix small nits yourself. Substantive defects → a **new** `delegate_task` with findings and file:line refs (never `t3_thread_send`). `councilReview: true` → optionally one extra `role: "review"` delegate on the opposite provider.
4. **Verify (lead):** build, smoke test, browser preview or device check before declaring done.

## 6. Fallback: local Ollama and same-family subagents

For `enabled: false`, outside T3 Code, or trivial read-only lookups:
- **Local (`local-model`):** `lm-ask` / `lm-rank` / `lm-diffcheck` (`~/.local-model/model`) for log verdicts, ranking, diff checks. `bash ~/.local-model/lm-off --disable` / `lm-on --enable` pauses or resumes local-model hooks in every session. For fast local generative work (coding, extraction, JobFinder) on 16 GB VRAM, use `~/.local-model/lm-llama start [ista-iq3-xxs|ollama-qwen4]` (`http://127.0.0.1:8080/v1`, `~127–159 tok/s`, auto-frees VRAM) and `~/.local-model/lm-llama stop` when done to restore `nimble:latest`.
- **Claude Code:** `haiku` for search, reading, small edits; end Haiku prompts with `"Do not call the advisor tool."` (subagents inherit `advisorModel`).
- **Antigravity:** `invoke_subagent` with `flash_lite` / `flash` for lookups, `pro` / `inherit` for deeper work.

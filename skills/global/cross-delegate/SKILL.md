---
name: cross-delegate
description: >-
  Multi-provider Plan -> Implement -> Review orchestration for T3 Code using
  delegate_task across Antigravity, Claude CLI, ChatGPT/Codex, OpenCode,
  OpenClaw, and local Ollama. Routes each stage and complexity tier
  (Easy/Medium/Hard) via ~/.agents/cross-delegate.json with live 5-hour/weekly
  quota pacing, model-health guardrails, local-model settings, and an M3E
  settings & savings console. Use for cross-model delegation, plan-and-delegate,
  quota/model routing, or opening cross-delegate settings.
---

# Cross-Delegate (T3 Code Interactive Orchestration)

Bidirectional **Plan → Implement → Review → Verify** workflow for **interactive T3 Code** sessions.
Combines structured planning/verification discipline with T3 Code's `delegate_task`, while preserving
each provider's native skills, MCP servers, browser use, and computer/device tools.

**Strict scope:** Only use cross-provider delegation through T3 Code's `delegate_task` in an
interactive user session. Never extract/proxy consumer OAuth tokens or run unattended headless
`agy -p` / `claude -p` loops from hooks or background scripts.

## 1. Load Settings First

Read the effective config (falls back to `defaults.json` if `~/.agents/cross-delegate.json` is absent):

```bash
node ~/.agent-workflow/config.mjs get
```

If `enabled` is `false`, stay within your own model family (see Section 6 below) unless the user
explicitly asks for a one-off cross-provider delegate.

To open the visual settings UI (works in browser or T3 Code preview):

```bash
node ~/.agent-workflow/server.mjs --open
```

## 2. Determine Lead & Dynamic Routing Rule

1. Call `orchestrator_capabilities` once per thread before your first `delegate_task`.
2. **Lead (Planner + Reviewer)** = whatever model the user started the thread with
   (`inheritedProviderInstanceId` + `inheritedModel`). Never switch away from it.
3. Find the matching entry in `rules[]` where `rule.leadProvider === inheritedProviderInstanceId`.
   Each rule defines `tiers.easy`, `tiers.medium`, and `tiers.hard`, and **each tier specifies its own
   `provider`, `model`, and `options`** (supporting `claudeAgent`, `antigravity`, `codex`, `opencode`,
   `openclaw`, `ollama`, or any custom provider/model configured in `~/.agents/cross-delegate.json`).
   Never route to Antigravity's bundled Claude models when `claudeAgent` is the intended Claude CLI target.

## 3. Pick Complexity Tier

The lead model classifies task complexity (`trivial` / `easy` / `medium` / `hard`). Local decision
model settings (`local-model` / `token-saver` backend & Ollama model for `lm-ask`, `jgl`, `lm-rank`,
`lm-diffcheck`, and hooks) are synced with `~/.local-model/{backend,model}` from the settings UI.

| Tier | When to use | Default (`antigravity` lead) | Default (`claudeAgent` lead) |
| --- | --- | --- | --- |
| **trivial** | Yes/no verdict, tiny lookup, 1-line edit | Local Ollama (`lm-ask`) or own cheap subagent — do not cross-delegate | Local Ollama (`lm-ask`) or own cheap subagent — do not cross-delegate |
| **easy** | Clear spec, mechanical change, 1–2 files | `rules[lead].tiers.easy` (default `claudeAgent` · `claude-haiku-5-5`) | `rules[lead].tiers.easy` (default `antigravity` · `gemini-4-hydrogen` low) |
| **medium** | Standard feature, multi-file edit, moderate logic | `rules[lead].tiers.medium` (default `claudeAgent` · `claude-sonnet-5-5`) | `rules[lead].tiers.medium` (default `antigravity` · `gemini-4-hydrogen` high) |
| **hard** | Complex architecture, tricky debugging, deep refactor | `rules[lead].tiers.hard` (default `claudeAgent` · `claude-opus-5-5`) | `rules[lead].tiers.hard` (default `antigravity` · `gemini-4-neon` high) |

If a tier targets `ollama`, run it via the local Ollama endpoint/tooling (`local-model` skill);
for T3 Code providers (`claudeAgent`, `antigravity`, `codex`, `opencode`, etc.), pass `{ providerInstanceId: tier.provider, model: tier.model, options: tier.options }` to `delegate_task` (verified against `orchestrator_capabilities`).

## 4. Quota & Model-Health Check (Before Every Delegate)

Run the quota & health check before delegating:

```bash
node ~/.agent-workflow/quota.mjs check <leadProvider> <targetProvider> <targetModel>
```

**Quota sources:** `quota.mjs` reads only local data and keeps the newest reading per provider: T3 Code's
provider caches (`~/.t3/caches/*.json`), the official `agy usage --json` CLI, `~/.claude/quota.env` and Codex
session logs. Claude needs zero network calls and zero credential access. A stale reading is flagged
(`stale: true`) and an expired stale window reports `remainingPct: null`, never a fake `100`.

**Plan types:** respect `quota.providerPlans` in `~/.agents/cross-delegate.json` — `windowed` (e.g.
5-hour / 7-day rolling limits), `none` (no 5h window), and `unlimited` (local GPU like Ollama —
never triggers quota warnings). Whenever a delegate succeeds or fails/hangs/returns 429, record it:
`node ~/.agent-workflow/quota.mjs ok|fail <provider> <model> [reason]` (and `record <provider> <remainingPct> [resetsAt]` when a provider reports remaining quota).

**Always present choices using your host's native questions UI** (`ask_question` in Antigravity/T3 Code,
`AskUserQuestion` in Claude Code, or the native interactive prompt UI in OpenCode / OpenClaw):

1. **`status: "implementer_low"`** (implementer remaining `<= minRemainingPct`, default `10%`, while lead or another healthy/unlimited provider is available):
   - Ask the user via native questions UI to pick:
     1. Switch implementer to a healthy/unlimited alternative (list `alternatives`, including local Ollama if online)
     2. Implement directly using the Planner/Reviewer's own provider (`leadProvider`)
     3. Pause all work and save progress to `.agents/PLAN.md` (`plan-keeper`)
     4. Continue anyway with the current implementer
   - If the user skips or does not choose a provider, **pause all work** and update `.agents/PLAN.md` via `plan-keeper`.
2. **`status: "both_low"`** (both lead and implementer remaining `<= minRemainingPct`):
   - Intimate the user (include remaining % and reset times if known) and **update `.agents/PLAN.md` via `plan-keeper` immediately** so progress is safe.
   - Ask via native questions UI: **(Recommended) Pause all work until reset**, **Switch to an unlimited/healthy provider (e.g. Ollama)**, or **Continue anyway**.
   - **If the user insists on continuing, allow them.**
3. **`status: "model_unresponsive"`** (consecutive failures/timeouts `>= maxConsecutiveFailures`, default `2`):
   - Intimate the user via native questions UI to **switch to another model/provider**, **retry once more**, or **pause & update `.agents/PLAN.md`**.

## 5. Workflow (Plan → Implement → Review → Verify)

1. **Plan (Lead):**
   - Inspect relevant files/symbols first (`rg`, targeted line ranges).
   - Clarify only material ambiguities; otherwise write a crisp implementation brief: exact files,
     contracts, edge cases, constraints, and acceptance checks.
   - Respect `skipUnitTests: true` (do not instruct the worker to add new unit tests unless the user asked).
2. **Implement (Opposite Provider via `delegate_task`):**
   - Call `delegate_task` with:
     - `role: "implementation"`
     - `isolation`: config `defaultIsolation` (`"shared"` for sequential work in the current checkout; `"worktree"` for parallel or isolated branches)
     - `target`: `{ providerInstanceId, model, options }` from the chosen tier
     - `task`: self-contained brief (child has no parent chat history). Include file paths, constraints,
       and note that the child should use its native skills, MCP servers, browser/device tools if verification requires them.
   - Let T3 Code wake you when the child finishes; never poll `task_status`.
   - Record the completed run for the Savings & Limits dashboard:
     `node ~/.agent-workflow/stats.mjs log <leadProvider> <targetProvider> <tier> <model>`
     (and `node ~/.agent-workflow/quota.mjs ok <targetProvider> <model>` on success, or `fail` on timeout/429).
3. **Review (Lead, when `autoReview: true`):**
   - Inspect the real diff (`git diff`) and any command/verification output from the worker.
   - Fix small nits directly yourself (never spin up a delegate for minor tweaks).
   - For substantive defects, launch a **new** `delegate_task` with concrete findings and file/line
     references (never `t3_thread_send`).
   - If `councilReview: true`, optionally run one extra `role: "review"` delegate on the opposite
     provider for a second opinion before finalizing.
4. **Verify (Lead):**
   - Run the appropriate build, smoke test, browser preview, or device check before declaring done.

## 6. Fallback: Local Ollama & Native Same-Family Subagents

When `enabled: false`, running outside T3 Code, or delegating trivial read-only lookups:
- **Local Ollama (`local-model`):** Send log verdicts, search ranking, and diff checks to `lm-ask` / `lm-rank` / `lm-diffcheck` (`~/.local-model/model`). Use `bash ~/.local-model/lm-off --disable` / `lm-on --enable` to pause or resume `lm-on` and local-model hooks globally across all sessions. For short local generation (`qwen4`), unload afterward (`ollama stop qwen4`) so GPU VRAM stays free for the decision model.
- **Same-family subagents:** On Claude Code, use `haiku` for search/reading/small edits and end Haiku prompts with `"Do not call the advisor tool."` (subagents inherit `advisorModel`). On Antigravity, use `invoke_subagent` with `flash_lite` / `flash` for lightweight lookups and `pro` / `inherit` for deeper work.

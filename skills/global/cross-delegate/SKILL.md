---
name: cross-delegate
description: >-
  Bidirectional Planner -> Implementer -> Reviewer workflow in T3 Code using
  delegate_task across official Antigravity and Claude Code CLI providers. The
  lead model is whatever the user selected in T3 Code's dropdown; implementation
  is routed by complexity tier (easy/medium/hard) to the opposite provider via
  ~/.agents/cross-delegate.json. Use when the user asks for cross-model
  delegation, plan-and-delegate, or to open/change cross-delegate settings.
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
node ~/.cross-delegate/config.mjs get
```

If `enabled` is `false`, stay within your own model family (`agent-routing` skill) unless the user
explicitly asks for a one-off cross-provider delegate.

To open the visual settings UI (works in browser or T3 Code preview):

```bash
node ~/.cross-delegate/server.mjs --open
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

| Tier | When to use | Default (`antigravity` lead) | Default (`claudeAgent` lead) |
| --- | --- | --- | --- |
| **trivial** | Yes/no verdict, tiny lookup, 1-line edit | Local Ollama (`lm-ask`) or own cheap subagent — do not cross-delegate | Local Ollama (`lm-ask`) or own cheap subagent — do not cross-delegate |
| **easy** | Clear spec, mechanical change, 1–2 files | `rules[lead].tiers.easy` (default `claudeAgent` · `claude-haiku-5-5`) | `rules[lead].tiers.easy` (default `antigravity` · `gemini-4-hydrogen` low) |
| **medium** | Standard feature, multi-file edit, moderate logic | `rules[lead].tiers.medium` (default `claudeAgent` · `claude-sonnet-5-5`) | `rules[lead].tiers.medium` (default `antigravity` · `gemini-4-hydrogen` high) |
| **hard** | Complex architecture, tricky debugging, deep refactor | `rules[lead].tiers.hard` (default `claudeAgent` · `claude-opus-5-5`) | `rules[lead].tiers.hard` (default `antigravity` · `gemini-4-neon` high) |

If a tier targets `ollama`, run it via the local Ollama endpoint/tooling (`local-model` skill);
for T3 Code providers (`claudeAgent`, `antigravity`, `codex`, `opencode`, etc.), pass `{ providerInstanceId: tier.provider, model: tier.model, options: tier.options }` to `delegate_task` (verified against `orchestrator_capabilities`).

## 4. Workflow (Plan → Implement → Review → Verify)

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
3. **Review (Lead, when `autoReview: true`):**
   - Inspect the real diff (`git diff`) and any command/verification output from the worker.
   - Fix small nits directly yourself (never spin up a delegate for minor tweaks).
   - For substantive defects, launch a **new** `delegate_task` with concrete findings and file/line
     references (never `t3_thread_send`).
   - If `councilReview: true`, optionally run one extra `role: "review"` delegate on the opposite
     provider for a second opinion before finalizing.
4. **Verify (Lead):**
   - Run the appropriate build, smoke test, browser preview, or device check before declaring done.

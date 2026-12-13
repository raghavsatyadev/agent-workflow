---
name: plan-writing-rules
description: "Rules for .agents/PLAN.md (shared by all agents) in plan-keeper. Use when creating, updating, pruning or merging plan items, or when a plan-keeper hook asks."
user-invocable: false
---

# plan-writing-rules

`.agents/PLAN.md` (with `DECISIONS.md` and `HISTORY.md` beside it; never in `.claude/`) is the single source of truth for in-flight work across agents. It survives `/clear`, compaction and new sessions, and hooks re-inject it at every session start, so **keep it short**.

## When to write

1. **Before** a multi-step request: add it (merge into a related item). Skip for quick questions and one-line fixes.
2. **Before stopping** (done or interrupted): record where things stand so a fresh session can resume.
3. When a hook asks: one edit, then stop.

Each update is a **single edit**; don't re-read the file if it's in context.

## Rules

- **Delete finished items** (don't tick). Put a one-line entry at the top of **Log** (keep the latest 5; each `<= 120` chars) and append it to `HISTORY.md`.
- **Merge** duplicates and related items; fold sub-steps into the parent once one or two remain.
- **Now:** active work, max 3 items, each with the exact next action and file/symbol, e.g. `Add retry to SyncWorker.doWork() — tests not written yet`.
- **Next:** queue in priority order. **Blocked / Questions:** waiting on the user or something external.
- **Notes:** only durable decisions and gotchas a fresh session would get wrong, max 8 lines.
- Whole file **under ~60 lines** (session-start hook warns above 60); terse fragments, no prose.
- Template sections only; no "Resume" / "Context" / "Status". Resume state (next action, files, what's uncommitted or broken) goes in the Now item.
- Don't repeat what git, code or `HISTORY.md` records. Never paste code, logs or diffs; reference the path.
- Independent workstreams: prefix a short tag, e.g. `[auth]`, `[ui]`.

## `HISTORY.md`

- One line per finished item or session: `- YYYY-MM-DD <what changed> (<commit>)`, max ~200 chars, newest at the bottom.
- Shell-append only: `printf '%s\n' '- ...' >> .agents/HISTORY.md`. **Never read it** to add a line or during a handoff (not loaded at session start; reading costs tokens).
- No narration, plans or next steps. The session-start hook keeps the newest 100 lines and moves older ones to `.history-archive.md` once it passes 150.

## `DECISIONS.md` (waiting on the user)

- Each question on its own line starting `DECIDE: `, **self-contained** (a future session sees only that line): feature/file, what prompted it, the options.
- Stored beside `PLAN.md` as `- YYYY-MM-DD: question -- context: <feature/file, what prompted it, options>`.
- Open questions only: no answers, notes or history. Delete the line once settled; don't copy it into `PLAN.md` Blocked (that's for external blockers).

## Template

```markdown
# Plan
Goal: <one line>

## Now
- 

## Next
- 

## Blocked / Questions
- 

## Notes
- 

## Log
- 
```

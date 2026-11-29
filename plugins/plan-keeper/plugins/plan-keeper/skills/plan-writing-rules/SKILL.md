---
name: plan-writing-rules
description: Rules for PLAN.md (.agents/PLAN.md or existing .claude/PLAN.md) in plan-keeper. Use when creating, updating, pruning or merging plan items, or when a plan-keeper hook asks.
user-invocable: false
---

# plan-writing-rules

`PLAN.md` in the project's plan folder (`.agents/PLAN.md`, or `.claude/PLAN.md` if already present)
is the single source of truth for what's in flight across Claude Code and Antigravity. It survives
`/clear`, compaction, and new sessions. Hooks re-inject it at session start, so **keep it short** —
every line costs tokens in every future session.

## When to write

1. **Before starting** a multi-step request: add it to the plan, merging it into an existing item if related. Skip this for quick questions and one-line fixes.
2. **Before stopping**, whether the task is done or interrupted mid-task: record where things stand so a fresh session can resume.
3. When a hook asks for it: do one edit, then stop.

Make each update a **single edit**. Don't re-read the file if it's already in context.

## Rules

- **Delete finished items.** Don't tick them off. Replace each finished item with a one-line entry at the top of **Log**, and keep only the latest 5 Log lines (move dropped Log lines to `HISTORY.md` if worth keeping).
- **Merge** duplicates and related items into one line. Fold sub-steps into their parent once only one or two remain.
- **Now** holds what's actively in progress (at most 3 items). Include the exact next action and the file or symbol it touches, e.g. `Add retry to SyncWorker.doWork() — tests not written yet`.
- **Next** holds queued items in priority order.
- **Blocked / Questions** holds items waiting on the user or something external.
- **Notes** holds only durable decisions and gotchas a fresh session would get wrong (at most 8 lines). No narration.
- Keep the whole file **under ~60 lines**. Write terse fragments, not prose.
- Several independent workstreams are fine: prefix items with a short tag, e.g. `[auth]`, `[ui]`.
- Never paste code, logs or diffs into the plan. Reference the path instead.

## Decisions waiting on the user (`DECISIONS.md`)

- When you need the user's decision, put each one on its own line starting with `DECIDE: `.
- Write every question **self-contained**: a future session sees only that line. Name the feature or file it concerns, what prompted it, and the options.
- Unsettled questions go into `DECISIONS.md` (beside `PLAN.md`) as `- YYYY-MM-DD: question -- context: <feature/file, what prompted it, options>`.
- Once the user settles one, delete its line. Don't keep answered items or copy them into `PLAN.md`'s Blocked section (Blocked is for external blockers).

## Template (when creating the file)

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

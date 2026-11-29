---
name: plan-writing-rules
description: Rules for .agents/PLAN.md (shared across Claude Code, Antigravity, Codex, Cursor) in plan-keeper. Use when creating, updating, pruning or merging plan items, or when a plan-keeper hook asks.
user-invocable: false
---

# plan-writing-rules

`.agents/PLAN.md` (with `.agents/DECISIONS.md` and `.agents/HISTORY.md` beside it — never in `.claude/`)
is the single source of truth for what's in flight across all coding agents (Claude Code, Gemini /
Antigravity, Codex, Cursor). It survives `/clear`, compaction, and new sessions. Hooks re-inject it
at session start, so **keep it short** — every line costs tokens in every future session.

## When to write

1. **Before starting** a multi-step request: add it to the plan, merging it into an existing item if related. Skip this for quick questions and one-line fixes.
2. **Before stopping**, whether the task is done or interrupted mid-task: record where things stand so a fresh session can resume.
3. When a hook asks for it: do one edit, then stop.

Make each update a **single edit**. Don't re-read the file if it's already in context.

## Rules

- **Delete finished items.** Don't tick them off. Replace each finished item with a one-line entry at the top of **Log**, and keep only the latest 5 Log lines. Also append it to `HISTORY.md` (see below).
- **Merge** duplicates and related items into one line. Fold sub-steps into their parent once only one or two remain.
- **Now** holds what's actively in progress (at most 3 items). Include the exact next action and the file or symbol it touches, e.g. `Add retry to SyncWorker.doWork() — tests not written yet`.
- **Next** holds queued items in priority order.
- **Blocked / Questions** holds items waiting on the user or something external.
- **Notes** holds only durable decisions and gotchas a fresh session would get wrong (at most 8 lines). No narration.
- Keep the whole file **under ~60 lines** (the session-start hook warns above 60). Write terse fragments, not prose.
- Use only the template's sections. No extra "Resume", "Context" or "Status" sections: resume state goes into the Now item itself (state, exact next action, files, what is uncommitted or broken).
- Don't repeat in the plan what git, the code or `HISTORY.md` already records.
- Several independent workstreams are fine: prefix items with a short tag, e.g. `[auth]`, `[ui]`.
- Never paste code, logs or diffs into the plan. Reference the path instead.

## History (`HISTORY.md`)

- One line per finished item or working session: `- YYYY-MM-DD <what changed> (<commit>)`, at most ~200 characters. Newest at the bottom.
- Append with a shell append (`printf '%s\n' '- ...' >> .agents/HISTORY.md`). **Never read it** to add a line, and never during a handoff: it is never loaded at session start and only costs tokens when read.
- No narration, plans or next steps (those belong in `PLAN.md`). The session-start hook keeps the newest 100 lines and moves older ones to `.history-archive.md` once it passes 150.

## Decisions waiting on the user (`DECISIONS.md`)

- When you need the user's decision, put each one on its own line starting with `DECIDE: `.
- Write every question **self-contained**: a future session sees only that line. Name the feature or file it concerns, what prompted it, and the options.
- Unsettled questions go into `DECISIONS.md` (beside `PLAN.md`) as `- YYYY-MM-DD: question -- context: <feature/file, what prompted it, options>`.
- Only open questions live here: no answers, notes or history. Once the user settles one, delete its line. Don't keep answered items or copy them into `PLAN.md`'s Blocked section (Blocked is for external blockers).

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

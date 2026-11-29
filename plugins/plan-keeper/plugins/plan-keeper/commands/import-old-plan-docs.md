---
description: Migrate old plan/progress/todo docs into PLAN.md (plan-keeper format)
argument-hint: "[optional: extra file or folder to include]"
disable-model-invocation: true
---

Migrate this project's existing plan and progress docs into `.agents/PLAN.md` (or existing `.claude/PLAN.md`), following the `plan-writing-rules` skill.

1. **Find sources.** Look in the project root and its top two levels for: `task_plan.md`, `progress.md`, `findings.md`, `PLAN.md`, `PROGRESS.md`, `TODO.md`, `TASKS.md`, `HANDOFF.md`, `NEXT_STEPS.md`, `.planning/`, `memory/PLAN.md`, `memory/PROGRESS.md`, `docs/*plan*.md`, `docs/*progress*.md`, plus anything given in $ARGUMENTS. Ignore `node_modules`, `build`, `.git`, `.gradle` and the active `.agents/PLAN.md` / `.claude/PLAN.md`. List what you found and stop if nothing is found.
2. **Merge into the new format.** If the active `PLAN.md` already exists, merge into it.
   - Unfinished items go to **Now** (at most 3) or **Next**.
   - Finished items are dropped (only the latest 5 go into **Log** as one line each).
   - Blockers and open questions go to **Blocked / Questions**.
   - Durable decisions, gotchas and key findings go to **Notes** (at most 8 lines). Leave long research in the archive and reference its path.
   - Merge duplicates and related items; tag separate workstreams, e.g. `[auth]`. Keep under ~60 lines.
3. **Archive the originals.** Don't delete them. Move each source into `plan-archive/<YYYY-MM-DD>/` inside the plan folder, keeping its relative path, and note where they went. Leave files also used for something else in place and say so.
4. **Report** the files migrated, counts of items kept/dropped/archived, and anything ambiguous.

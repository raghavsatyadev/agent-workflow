---
description: Compact PLAN.md by deleting done items, merging related ones and trimming the Log
disable-model-invocation: true
---

Rewrite `PLAN.md` (`.agents/PLAN.md`, else `.claude/PLAN.md`) per the `plan-writing-rules` skill:

1. Delete finished items. Check the code or git status if unsure, and log each as one line.
2. Merge duplicate and related items, using tags for separate workstreams.
3. Trim Notes to durable facts only, and keep the Log to the latest 5 lines (move dropped Log lines to `HISTORY.md` if worth keeping).
4. Keep the file under ~60 lines.

Write it in a single edit, then report how many lines were removed.

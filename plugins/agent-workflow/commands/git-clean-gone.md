---
description: List and safely prune local branches whose remote tracking branch is [gone]
disable-model-invocation: true
---

Clean up stale local branches marked `[gone]` without risking unmerged or archive branches.

- Detect shell first (PowerShell on Windows vs Bash); do not paste bash pipelines into PowerShell.
- Run `git fetch --prune origin` and `git branch -vv` plus `git worktree list`.
- Filter to branches marked `[gone]`. **Always skip** `master`, `main`, `xml`, `jetpack-compose`, and any long-lived named branch (e.g. `migration-*`).
- For each safe candidate:
  - Report it first if it has unmerged commits (`git branch -d` fails) — never run `git branch -D` without user approval.
  - Remove its linked worktree only if clean (`git worktree remove <path>` without `--force`).
  - Delete with `git branch -d <branch>`.
- If none qualify, reply in one line that no cleanup was needed.

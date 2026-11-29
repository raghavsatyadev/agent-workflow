---
name: workspace-cleanup
description: Where agent files go (tmp/ vs memory/ vs .agents/) and how to clean them. Read before generating reports/research/scratch files or deleting anything in tmp/ or memory/.
---

# Workspace cleanup

All agent output folders live at the repo root and are gitignored.

| Folder | Holds | Lifetime |
| --- | --- | --- |
| `tmp/` | **all** generated reports, research notes, audits, handoffs, screenshots, recordings, UI dumps, logcat, PR bodies, scratch scripts, `dev.sh` `artifacts/` | disposable (may be deleted at any time) |
| `memory/` | `last-serial`, `devices/<serial>/` (`device.env`, `coords.tsv`), ARTEMIS keys (`artemis.env`, `artemis-keys.md`) | project lifetime |
| `.agents/` | `PLAN.md`, `DECISIONS.md`, `HISTORY.md`, `plan-archive/` (plus project rules/flows/skills) | shared across agents |

## Strict rules

- **Never generate reports, research, audits, or scratch files in the project root or main code folders** — always put them in `tmp/`.
- **Gitignore `/tmp/` on the very first go** before creating anything in `tmp/` (`link-project.sh` adds `/tmp/` automatically).
- **Never put anything the project or code needs to keep inside `tmp/`** — treat `tmp/` as volatile and deletable at any time.
- **No media, reports, or full logs in `memory/`.**
- **Agent-internal files** (worktrees, caches, local settings, symlinks) inside gitignored `.claude/` or `.gemini/` are fine — don't block them.

## Cleanup (only when the user asks)

No end-of-task cleanup, no scheduled jobs.

- "Clean tmp": `rm -rf tmp/*` (keep `tmp/.ci-ok` if a PR still needs it).
- "Reset device memory": delete only `memory/devices/` and `memory/last-serial`. Never wipe all of
  `memory/` — it may hold the only copy of the ARTEMIS keys
  ([artemis-key-rotation](../android-device-test/references/artemis-key-rotation.md)). Delete other
  files there only when the user names them.

# plan-keeper

`plan-keeper` keeps a short, shared **`PLAN.md`** in each project — working seamlessly across
**both Claude Code and Antigravity** (switching agents in the same repo resumes the exact same plan):

- **Shared location (1.9.0):** always uses `.agents/PLAN.md` (with `.agents/DECISIONS.md`,
  `.agents/HISTORY.md`, and `.agents/plan-archive/` beside it) so every coding agent (Claude Code,
  Gemini / Antigravity, Codex, Cursor) shares the exact same files. Legacy `.claude/` plan files
  are auto-migrated into `.agents/` on first hook run without overwriting existing `.agents/` files.
- **Before work:** prompts the agent to add or merge multi-step requests into `PLAN.md`.
- **After a turn that changed files:** if `PLAN.md` wasn't updated, the `Stop` hook triggers one
  short edit to delete finished items, merge related ones, and keep `Log` trimmed to the latest 5 lines.
- **New session, `/clear`, or compaction:** `SessionStart` re-injects `PLAN.md` and pending
  `DECISIONS.md` items automatically.
- **Stays small (1.8.1):** `SessionStart` warns when `PLAN.md` passes 60 lines (compact it first),
  and moves `HISTORY.md` lines beyond the newest 100 into `.history-archive.md` once it passes 150.
  `HISTORY.md` is append-only, one line per finished item, never read during a handoff.

### Decisions waiting on you (`DECISIONS.md`)

1. Write decisions needed from the user on their own line starting with `DECIDE: ` (self-contained:
   feature/file, context, options).
2. In Claude Code, the `Stop` hook also picks up trailing `?` questions (plus an optional async local
   Ollama classifier via `PLAN_KEEPER_OLLAMA_MODEL`, e.g. `nimble:latest`, which only runs when the
   model is already loaded unless `PLAN_KEEPER_OLLAMA_LOAD=1`).
3. Unanswered questions move to `DECISIONS.md` and are surfaced once at the start of every new
   session until settled and deleted.

### Install (Claude Code + Antigravity)

Run `bash install.sh` from the `agent-workflow` repo root:
- **Antigravity:** symlinks `plugins/plan-keeper/plugins/plan-keeper/` → `~/.gemini/config/plugins/plan-keeper`.
  Uses native root `plugin.json`, root `hooks.json`, and cross-platform `scripts/agy-plan-hook.mjs`
  (`SessionStart`, `PreInvocation`, `Stop`). Edits here are live on next restart.
- **Claude Code:** registers local marketplace `raghav-plugins` and installs `plan-keeper@raghav-plugins`.
  After editing plugin files, bump `version` in both `.claude-plugin/{plugin,marketplace}.json` and
  re-run `bash install.sh` (or `claude plugin marketplace update raghav-plugins && claude plugin update plan-keeper@raghav-plugins`).

*(Claude Code on Windows without Git Bash: swap `hooks/hooks.powershell.json` into `hooks/hooks.json`.)*

### Commands (Claude Code) & Skill (Both Agents)

- Skill `plan-writing-rules`: loaded by both Claude Code and Antigravity (rules, pruning, template).
- `/plan-keeper:show-or-update-plan [what to add/change]`
- `/plan-keeper:import-old-plan-docs [extra path]`
- `/plan-keeper:answer-pending-questions [answers]`
- `/plan-keeper:clean-up-plan`

### Files

```text
.claude-plugin/marketplace.json          Claude marketplace manifest
plugins/plan-keeper/
  plugin.json                            Antigravity native plugin manifest
  hooks.json                             Antigravity native hooks (SessionStart, PreInvocation, Stop)
  .claude-plugin/plugin.json             Claude plugin manifest
  hooks/hooks.json                       Claude bash hooks (default)
  hooks/hooks.powershell.json            Claude PowerShell alternative
  scripts/agy-plan-hook.mjs              Antigravity Node hook dispatcher (cross-platform)
  scripts/plan-hook.sh | plan-hook.ps1   Claude hook dispatchers
  scripts/quota-hook.sh | .ps1           Claude-only 5h quota handoff hooks
  scripts/quota-statusline.sh | .ps1     Claude-only statusLine usage writer
  skills/plan-writing-rules/SKILL.md     Shared plan rules & template
  commands/*.md                          Claude slash commands
```

`config/git/ignore` (installed as git's global `core.excludesFile`) ignores `PLAN.md`, `DECISIONS.md`,
`HISTORY.md`, `.history-archive.md`, `plan-archive/`, `.PLAN.md.bak`, `.last-ask`, `.turn`, and `.turn-start` across all repos.

## Quota handoff (Claude Code only)

When Claude's 5-hour plan limit passes 90% (`PLAN_KEEPER_QUOTA_HANDOFF`) and 95%
(`PLAN_KEEPER_QUOTA_FINAL`), each working session is told once to write its handoff into `PLAN.md`
and wind down cleanly. After 95% plus 15 tool calls (`PLAN_KEEPER_QUOTA_BACKSTOP`), the turn ends
once (`continue: false`).

Quota sources in order:
1. `~/.claude/quota.env` written by `scripts/quota-statusline.sh` (`statusLine` in `~/.claude/settings.json`).
2. Fallback every 5 minutes via `/api/oauth/usage` with an unexpired CLI token (never refreshed).
3. Desktop app fallback every 10 minutes via `get_usage` + `quota-hook.sh save <percentUsed> <resetsAt>`.

Env: `PLAN_KEEPER_QUOTA=0` (off), `PLAN_KEEPER_QUOTA_HANDOFF` (90), `PLAN_KEEPER_QUOTA_FINAL` (95),
`PLAN_KEEPER_QUOTA_BACKSTOP` (15). Markers live in `~/.claude/quota-handoff/`.

# AGENTS.md: agent-workflow

Shared agent kit for Claude Code and Gemini / Antigravity. Installed files outside this repo are symlinks back here, so **edits go live for every agent and linked project immediately**.

## Layout
- `config/global-rules.md` — loaded in every session (keep short, one bullet per rule, project-agnostic).
- `config/claude/` & `config/git/ignore` — Claude addendum/settings and global git excludes.
- `skills/global/<name>/` — global skills linked into all harnesses via `bash install.sh`.
- `skills/android/`, `rules/android/` — per-project kit linked via `bash scripts/link-project.sh <project> [--profile auto|android|non-android] [--check|--replace]`.
- `plugins/agent-workflow/` — cross-agent plugin (keep Claude `.claude-plugin/` + `hooks/hooks.json` and Antigravity `plugin.json` + `hooks.json` + `agy-*.mjs` in step; bump `version` in `.claude-plugin/plugin.json` and `marketplace.json` before re-running `install.sh`).
- `scripts/` & `third-party/` — installer helpers and third-party credits (`THIRD_PARTY.md`).

Update the folder `README.md` (and root `README.md` table when applicable) whenever adding, renaming, or removing a skill, rule, or plugin.

## Rules
- **Public & generic:** No machine-specific paths, device serials, phone models, app IDs, secrets, logs, or company references. Machine/project facts belong in `~/.agent-local/`, workspace `AGENTS.md`, or `<project>/agent-kit.env`.
- **Android links:** Relative links inside `skills/android/` target the linked project's `.agents/` layout; reference global skills by name only. Add retired paths to `retire_old` in `link-project.sh`.
- **No cross-provider CLI calls** (`agy -p`, `claude -p`).

## Verify & Git
- Check only what you changed: `bash -n <script>` (Git Bash, LF endings), `node skills/global/local-model/test/<name>.test.mjs`, `link-project.sh --check`, and re-read edited `SKILL.md` front matter.
- Run `bash install.sh --no-tools` when adding or renaming a skill, tool shim, or plugin.
- Default branch `master`; commit only the paths you changed (`type(scope): summary`).

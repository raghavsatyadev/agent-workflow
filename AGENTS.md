# AGENTS.md: agent-workflow

Shared agent kit for Claude Code and Gemini / Antigravity. Installed files are symlinks back here: **edits go live for every agent and linked project immediately**.

## Layout
- `config/global-rules.md`: every session; short, one bullet per rule, project-agnostic. `config/claude/`, `config/git/ignore`: Claude addendum/settings, global git excludes.
- `skills/global/<name>/`: linked into all harnesses by `bash install.sh`.
- `skills/android/`, `rules/android/`: per-project kit via `bash scripts/link-project.sh <project> [--profile auto|android|non-android] [--check|--replace]`.
- `plugins/agent-workflow/`: keep Claude `.claude-plugin/` + `hooks/hooks.json` and Antigravity `plugin.json` + `hooks.json` + `agy-*.mjs` in step; bump `version` in `.claude-plugin/plugin.json` and `marketplace.json` before `install.sh`.
- `scripts/`, `third-party/` (`THIRD_PARTY.md`). Adding/renaming/removing a skill, rule or plugin: update that folder's `README.md` and the root table.

## Rules
- **Public & generic:** no machine paths, serials, phone models, app IDs, secrets, logs or company names; those go in `~/.agent-local/`, workspace `AGENTS.md` or `<project>/agent-kit.env`.
- **Android links** target the linked project's `.agents/` layout; name global skills, don't link them. Retired paths go in `retire_old` (`link-project.sh`).
- Skill bodies stay lean: long detail in `references/*.md` opening with `> Read when: ...`.
- No cross-provider CLI calls (`agy -p`, `claude -p`).

## Verify & Git
- Check what you changed: `bash -n <script>` (Git Bash, LF), `node skills/global/local-model/test/<name>.test.mjs`, `link-project.sh --check`, edited `SKILL.md` front matter.
- `bash install.sh --no-tools` after adding/renaming a skill, shim or plugin.
- Default branch `master`; commit only your paths (`type(scope): summary`).

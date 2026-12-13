# AGENTS.md: agent-workflow

How to work on this repo. It is the shared agent kit for Claude Code and Gemini / Antigravity:
global rules, skills, hooks, local-model tools and plugins. Everything installed outside the repo
is a symlink back here, so **an edit here is live for every agent and every linked project at once**.
Break something here and you break every session on the machine.

## Layout

| Path | What | Reaches users through |
| --- | --- | --- |
| `config/global-rules.md` | Rules every agent loads in every project | Symlink `~/.gemini/GEMINI.md`; `@import` in `~/.claude/CLAUDE.md` |
| `config/claude/` | Claude-only addendum (`CLAUDE.md`) and `settings.base.json` | `@import` / merged into `~/.claude/settings.json` |
| `config/git/ignore` | Global git excludes (plans, hook state) | git `core.excludesFile` |
| `skills/global/<name>/` | Skills for every project (`local-model`, `headless-emulator`, `cross-delegate`, `ats`, `material3-expressive`, ...) | `install.sh` links into `~/.agents/skills`, `~/.claude/skills`, `~/.gemini/skills`, `~/.gemini/config/skills`, and T3 Code Antigravity provider `config/skills` |
| `skills/android/`, `rules/android/` | Android / CMP project kit (incl. `material3-expressive-android`) | `scripts/link-project.sh --profile android` per project; `--profile non-android` links only the shared rules |
| `plugins/agent-workflow/` | Unified cross-agent plugin (Cross-Delegate + Plan-Keeper + Token-Saver + service auto-start hooks) | Claude marketplace `agent-workflow` + `~/.gemini/config/plugins/agent-workflow` and T3 Antigravity `config/plugins/agent-workflow` symlinks |
| `skills/global/local-model/` | Tools (`lm-*`, `jgl`) and the `token-saver` plugin | Shims in `~/.local-model/`, plugin links |
| `scripts/` | `link-project.sh`, installer helpers `lib.sh`, `shim.sh` | — |
| `third-party/` | Copied third-party code, credited in `THIRD_PARTY.md` | Claude only |

Each folder's `README.md` is its index (one line per skill, rule, plugin or file). When you add,
rename or remove something, update that README and the root `README.md` table in the same commit.

## How projects use the kit

- `bash scripts/link-project.sh <project> [--profile auto|android|non-android] [--check|--replace|--init-entry]`
  makes relative symlinks in `<project>/.agents/{skills,rules}/` and `<project>/.claude/skills/`, prunes
  dead links, retires old kit files, and writes a managed `.gitignore` block (`/.agents/`, `/.claude/`,
  `/.gemini/`, `/tmp/`). `android` links the full kit; `non-android` links only `branch-pr-policy` and
  `parallel-agents` and retires every Android skill/rule link. `auto` (default, or `PROJECT_PROFILE` in
  `agent-kit.env`) picks `android` when `agent-kit.env` sets `APP_MODULE`/`APPLICATION_ID`/`ANDROID_SKILLS`
  or a tracked Gradle file applies a `com.android.*` plugin.
- Per-project values come from `<project>/agent-kit.env` (`APP_MODULE`, `APP_VARIANT`,
  `APPLICATION_ID`, `BASE_BRANCH`, `GIT_FLOW`, `GRADLE_DIR`, `FORMAT_CHECK`, `ANDROID_SKILLS`,
  `PROJECT_PROFILE`, `START_SERVICES`).
  Skills and rules must read these instead of hard-coding an app. `START_SERVICES` is a
  space-separated list (`androidworld`, `chrome`, or `none`) read by `SessionStart` hooks.
- Project facts live in the project (`AGENTS.md`, tracked `.agents/rules/project.md`, `.agents/flows/`).
- Links inside `skills/android` (`../other-skill/`, `../../rules/x.md`) are written for the linked
  project's `.agents/` layout, not for this repo's layout.
- Renaming or deleting a shared skill/rule: add the old path to the `retire_old` list in
  `link-project.sh`, then re-run the script in each linked project (ask the user first).

## Keep it generic (this repo is public)

- No machine-specific notes in `config/global-rules.md` or any skill: no device serials, local
  paths, phone models, project names or app IDs. Those belong in `~/.claude/CLAUDE.md` below the
  `@import` lines, `~/.agent-local/`, the workspace `AGENTS.md`, or the project's own files.
- No secrets, keys, tokens, logs or `usage.log`; `.gitignore` blocks the usual names, don't rely on it.
- `global-rules.md` is loaded into every session: keep it short, one bullet per rule, and only rules
  that apply to every project. Android-only guidance goes in `rules/android/` or a skill.
- Both agents must keep working: a hook or plugin change needs its Claude form
  (`.claude-plugin/`, `hooks/hooks.json`) and its Antigravity form (root `plugin.json`, `hooks.json`,
  `agy-*.mjs`) kept in step. Never add cross-provider calls (`agy -p`, `claude -p`).
- No company references in files or commits.

## Testing a change

No Gradle here. Check only what you touched:
- Shell scripts: `bash -n <file>`; run from Git Bash on Windows (not WSL). Keep LF endings
  (`.gitattributes` forces `eol=lf`).
- local-model tools and hooks: `node skills/global/local-model/test/<name>.test.mjs` for
  `lm-gate`, `tool-guard`, `session-size` (exit 0 = pass). Keep existing tests passing.
- `link-project.sh`: run `--check` against a linked project first; it changes nothing. A real run
  only touches symlinks and the managed `.gitignore` block.
- `install.sh`: safe to re-run (`--no-tools` for links only). Replaced files go to
  `~/.agents/backup-<date>/`. Re-run only when adding or renaming a skill, tool file or plugin.
- Claude plugins: bump `version` in both `.claude-plugin/plugin.json` and `marketplace.json`, then
  re-run `install.sh`. Antigravity picks up plugin edits at once.
- Skills: re-read the `SKILL.md` front matter (`name`, `description`) after editing; the
  description is what makes an agent load it.

## Git

- Default branch `main`. Commit messages are short and imperative, usually
  `type(scope): what` (`docs(skills): ...`, `feat(rules): ...`, `chore(cleanup): ...`).
- Ask before pushing unless the user said to push.
- `.agents/`, `.claude/`, `.gemini/`, `tmp/` are gitignored here, so this file is the only tracked
  place for notes about working on the kit.
- Other sessions often leave uncommitted edits in this repo; commit only the paths you changed.

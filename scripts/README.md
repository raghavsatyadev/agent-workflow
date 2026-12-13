# Scripts (`scripts/`)

| Script | Run by | What it does |
| --- | --- | --- |
| [link-project.sh](link-project.sh) | you, per project | Symlinks the [project kit](../rules/README.md) into a project's `.agents/` and `.claude/skills/` by profile (`android`: full Android kit; `non-android`: shared rules only, retires Android skills/rules; `auto`: detect from `agent-kit.env` / Gradle), prunes dead/obsolete links, updates `.gitignore`, and installs the worktree hook: `<dir> [--profile auto|android|non-android] [--replace] [--check] [--init-entry]` |
| [install-worktree-hook.sh](install-worktree-hook.sh) | `link-project.sh` | Installs a `post-checkout` git hook stub calling [hooks/link-agent-files.sh](hooks/link-agent-files.sh) so new `git worktree add` checkouts inherit symlinked agent files |
| [lib.sh](lib.sh) | `install.sh`, `link-project.sh` | Portable helpers for Windows, macOS, and Linux: canonical/relative paths, symlinks, backups, `@import` management, settings merge, git excludes |
| [shim.sh](shim.sh) | `skills/global/*/install.sh` | Writes one-line launchers for repo tools in `~/.<tool>` folders instead of copies, plus `trash_path` safe removal |

The global installer is [`install.sh`](../install.sh) at the repo root.

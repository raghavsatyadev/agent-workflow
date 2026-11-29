# Scripts (`scripts/`)

| Script | Run by | What it does |
| --- | --- | --- |
| [link-project.sh](link-project.sh) | you, per project | Symlinks the [Android project kit](../rules/README.md) into a project's `.agents/` and `.claude/skills/`, prunes dead/obsolete links, and ignores `/.agents/`, `/.claude/`, `/.gemini/`: `<dir> [--replace] [--check] [--init-entry]` |
| [lib.sh](lib.sh) | `install.sh` | Helpers: cross-platform file & directory symlinks, backups, `@import` management, settings merge, git excludes |
| [shim.sh](shim.sh) | `skills/global/*/install.sh` | Writes one-line launchers for repo tools in `~/.<tool>` folders instead of copies |

The global installer is [`install.sh`](../install.sh) at the repo root.

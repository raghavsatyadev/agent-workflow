# Global config (`config/`)

Agent-wide rules and settings shared by Claude Code and Gemini / Antigravity. `install.sh` links
everything back to this folder (zero copies); `--config` replaces differing local files after
backing them up to `~/.agents/backup-<date>/`.

| File | Installed to | How |
| --- | --- | --- |
| [global-rules.md](global-rules.md) | `~/.gemini/GEMINI.md` and `~/.claude/CLAUDE.md` | Symlinked directly to `~/.gemini/GEMINI.md`; `@import`ed by `~/.claude/CLAUDE.md` |
| [claude/CLAUDE.md](claude/CLAUDE.md) | `~/.claude/CLAUDE.md` | Second `@import` line for Claude-only notes (Haiku advisor rule) |
| [claude/settings.base.json](claude/settings.base.json) | `~/.claude/settings.json` | Merged (model, effort, output style, env, plugins, marketplaces; existing local keys win) |
| [git/ignore](git/ignore) | Git `core.excludesFile` | Keeps `PLAN.md`, `DECISIONS.md`, `HISTORY.md`, `plan-archive/`, and hook state files out of every repo |

Machine-specific notes (preferred phone model, local paths) belong below the `@import` lines in
`~/.claude/CLAUDE.md` or in `~/.agent-local/`, never here.

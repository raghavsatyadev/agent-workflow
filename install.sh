#!/usr/bin/env bash
# Installs agent-workflow on this PC for both Claude Code and Gemini / Antigravity.
# Safe to re-run after every pull. Main copy stays in this repo; everything else is symlinked.
#
#   skills/global/*                 symlinked into ~/.agents/skills, ~/.claude/skills (non-plugin),
#                                   ~/.gemini/skills (Gemini CLI) and ~/.gemini/config/skills (Antigravity)
#   third-party/prompt-cache-control symlinked into ~/.claude/skills (Claude Code mod)
#   skills/global/*/install.sh      tool shims in ~/.local-model, ~/.headless-emu; Claude token-saver plugin
#   plugins/plan-keeper             Claude Code marketplace "raghav-plugins" + Antigravity symlink ~/.gemini/config/plugins/plan-keeper
#   skills/global/local-model       Claude Code plugin "token-saver" + Antigravity symlink ~/.gemini/config/plugins/token-saver
#   skills/global/cross-delegate    Claude Code plugin "cross-delegate" + Antigravity symlink ~/.gemini/config/plugins/cross-delegate
#   config/global-rules.md          symlinked to ~/.gemini/GEMINI.md; @imported by ~/.claude/CLAUDE.md (+ config/claude/CLAUDE.md)
#   config/claude/settings.base.json merged into ~/.claude/settings.json (your values win)
#   config/git/ignore               git core.excludesFile (plans, hook state)
#
# Android project kit (skills/android, rules/android) is linked per project with:
#   bash scripts/link-project.sh <project-dir> [--replace] [--check]
#
# Replaced real files/folders are moved to ~/.agents/backup-<date>/, never deleted.
# Usage: bash install.sh [--config] [--no-tools]
# Windows: run from Git Bash ("C:/Program Files/Git/bin/bash.exe" install.sh) with Developer Mode ON.
set -eu
REPO="$(cd "$(dirname "$0")" && pwd)"
. "$REPO/scripts/lib.sh"
FORCE_CONFIG=0 TOOLS=1
for a in "$@"; do
  case "$a" in
    --config) FORCE_CONFIG=1 ;;
    --no-tools) TOOLS=0 ;;
    *) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
  esac
done
BACKUP="$HOME/.agents/backup-$(date +%Y-%m-%d)"
export REPO BACKUP FORCE_CONFIG

echo "Skills"
skill_roots=(
  "$HOME/.agents/skills"
  "$HOME/.claude/skills"
  "$HOME/.gemini/skills"
  "$HOME/.gemini/config/skills"
)
count=0
for d in "$REPO"/skills/global/*/; do
  [ -f "$d/SKILL.md" ] || continue
  s="$(basename "$d")"
  count=$((count + 1))
  for t in "${skill_roots[@]}"; do
    # Claude Code loads local-model's skill through its token-saver plugin; a link too would list it twice.
    [ -f "$d/.claude-plugin/plugin.json" ] && [ "$t" = "$HOME/.claude/skills" ] && continue
    link_dir "${d%/}" "$t/$s"
  done
done
link_dir "$REPO/third-party/prompt-cache-control" "$HOME/.claude/skills/prompt-cache-control"

# Prune dead links (including legacy ~/.gemini/antigravity/skills) and move stale per-project copies out of global Antigravity skills.
for t in "${skill_roots[@]}" "$HOME/.gemini/antigravity/skills"; do
  prune_dead_links "$t"
done
for project_only in cmp-best-practices material3-expressive; do
  stale="$HOME/.gemini/config/skills/$project_only"
  if [ -d "$stale" ] && [ ! -L "$stale" ]; then
    backup_entry "$stale" "gemini-config-skills"
    echo "  moved stale global copy $project_only to backup (belongs per project)"
  fi
done
echo "  linked $count global skills across Claude, Antigravity, Gemini CLI, and ~/.agents"

if [ "$TOOLS" = 1 ]; then
  echo "Tools"
  for i in "$REPO"/skills/global/*/install.sh; do bash "$i" | sed 's/^/  /'; done
fi

echo "Config"
merge_settings "$REPO/config/claude/settings.base.json" "$HOME/.claude/settings.json" && echo "  merged ~/.claude/settings.json"
import_md_list "$HOME/.claude/CLAUDE.md" "$(fwdpath "$REPO/config/global-rules.md")" "$(fwdpath "$REPO/config/claude/CLAUDE.md")"
link_file "$REPO/config/global-rules.md" "$HOME/.gemini/GEMINI.md"
# Clean obsolete ~/.gemini/rules junction if it pointed to deleted config/gemini/rules
if [ -L "$HOME/.gemini/rules" ] && [ ! -e "$HOME/.gemini/rules" ]; then
  unlink_entry "$HOME/.gemini/rules"
  echo "  removed obsolete dead link ~/.gemini/rules"
fi
git_excludes "$REPO/config/git/ignore"

echo "Antigravity plugins"
link_dir "$REPO/plugins/plan-keeper/plugins/plan-keeper" "$HOME/.gemini/config/plugins/plan-keeper"
link_dir "$REPO/skills/global/local-model" "$HOME/.gemini/config/plugins/token-saver"
link_dir "$REPO/skills/global/cross-delegate" "$HOME/.gemini/config/plugins/cross-delegate"
echo "  symlinked plan-keeper, token-saver, and cross-delegate into ~/.gemini/config/plugins/"

if [ "${AW_NO_CLI:-0}" != 1 ] && command -v claude >/dev/null 2>&1; then
  echo "Claude Code plugins"
  claude plugin marketplace list 2>/dev/null | grep -q raghav-plugins ||
    claude plugin marketplace add "$(winpath "$REPO/plugins/plan-keeper")" >/dev/null 2>&1 || true
  claude plugin marketplace update raghav-plugins >/dev/null 2>&1 || true
  for p in commit-commands@claude-plugins-official code-review@claude-plugins-official \
    kotlin-lsp@claude-plugins-official plan-keeper@raghav-plugins; do
    claude plugin install "$p" >/dev/null 2>&1 || true
    claude plugin update "$p" >/dev/null 2>&1 || true
    echo "  $p"
  done
fi
[ "${MOVED:-0}" = 1 ] && echo "Moved replaced files/folders to $BACKUP"
echo "Done. Restart Claude Code and Antigravity so they load the changes."

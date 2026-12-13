#!/usr/bin/env bash
# Installs agent-workflow on this PC for both Claude Code and Gemini / Antigravity.
# Safe to re-run after every pull. Main copy stays in this repo; everything else is symlinked.
#
#   skills/global/*                 symlinked into ~/.agents/skills, ~/.claude/skills (non-plugin),
#                                   ~/.gemini/skills (Gemini CLI), ~/.gemini/config/skills (Antigravity),
#                                   and T3 Code Antigravity provider dirs
#                                   (~/.t3/userdata/providers/antigravity/*/config/skills) when present
#   third-party/prompt-cache-control symlinked into ~/.claude/skills (Claude Code mod)
#   skills/global/*/install.sh      tool shims in ~/.local-model, ~/.headless-emu, ~/.agent-workflow
#   plugins/agent-workflow          unified Claude Code plugin "agent-workflow@agent-workflow" + Antigravity symlinks
#                                   ~/.gemini/config/plugins/agent-workflow and T3 Code Antigravity provider dirs
#                                   (~/.t3/userdata/providers/antigravity/*/config/plugins/agent-workflow) when present
#   config/global-rules.md          symlinked to ~/.gemini/GEMINI.md; @imported by ~/.claude/CLAUDE.md (+ config/claude/CLAUDE.md)
#   config/claude/settings.base.json merged into ~/.claude/settings.json (your values win)
#   config/git/ignore               git core.excludesFile (plans, hook state)
#
# Per-project kit (skills/android, rules/android) is linked per project with a profile:
#   bash scripts/link-project.sh <project-dir> [--profile auto|android|non-android] [--replace] [--check]
# (android = Android skills incl. material3-expressive-android; non-android = shared rules only).
# material3-expressive itself is global (skills/global) and installed here.
#
# Replaced real files/folders are moved to ~/.agents/backup-<date>/, never deleted.
# Usage: bash install.sh [--config] [--no-tools]
# Windows: run from Git Bash ("C:/Program Files/Git/bin/bash.exe" install.sh) with Developer Mode ON.
set -eu
REPO="$(cd "$(dirname "$0")" && pwd)"
. "$REPO/scripts/lib.sh"
aw_worktree_guard "$REPO" || exit 1
FORCE_CONFIG=0 TOOLS=1
for a in "$@"; do
  case "$a" in
    --config) FORCE_CONFIG=1 ;;
    --no-tools) TOOLS=0 ;;
    *) awk 'NR>1 && /^#/ {sub(/^# ?/, ""); print; next} NR>1 {exit}' "$0"; exit 2 ;;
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
# T3 Code Antigravity provider homes (Windows/macOS/Linux): add each config/skills dir unless it resolves to an existing root.
while IFS= read -r t3_cfg; do
  [ -n "$t3_cfg" ] || continue
  t3="$t3_cfg/skills"
  t3_c="$(canon_path "$t3" 2>/dev/null || true)"
  [ -n "$t3_c" ] || continue
  dup=0
  for r in "${skill_roots[@]}"; do
    r_c="$(canon_path "$r" 2>/dev/null || true)"
    [ -n "$r_c" ] && [ "$t3_c" = "$r_c" ] && dup=1
  done
  [ "$dup" = 1 ] || skill_roots+=("$t3")
done <<EOF
$(t3_antigravity_configs)
EOF
count=0
HAS_CUA=0
[ -f "$HOME/.cua-driver/skills/cua-driver/SKILL.md" ] && HAS_CUA=1
for d in "$REPO"/skills/global/*/; do
  [ -f "$d/SKILL.md" ] || continue
  s="$(basename "$d")"
  # computer-control is only an alias for cua-driver: skip it when the real skill is installed,
  # so agents don't load two near-identical descriptions every turn.
  if [ "$s" = computer-control ] && [ "$HAS_CUA" = 1 ]; then
    for t in "${skill_roots[@]}"; do
      if [ -L "$t/computer-control" ]; then unlink_entry "$t/computer-control"; fi
    done
    continue
  fi
  count=$((count + 1))
  for t in "${skill_roots[@]}"; do
    link_dir "${d%/}" "$t/$s"
  done
done
link_dir "$REPO/third-party/prompt-cache-control" "$HOME/.claude/skills/prompt-cache-control"
if [ "$HAS_CUA" = 1 ]; then
  for t in "${skill_roots[@]}"; do
    link_dir "$HOME/.cua-driver/skills/cua-driver" "$t/cua-driver"
  done
fi

# Prune dead links (including legacy ~/.gemini/antigravity/skills) and move stale per-project copies out of global Antigravity skills.
for t in "${skill_roots[@]}" "$HOME/.gemini/antigravity/skills"; do
  prune_dead_links "$t"
done
for project_only in cmp-best-practices material3-expressive-android; do
  stale="$HOME/.gemini/config/skills/$project_only"
  if [ -d "$stale" ] && [ ! -L "$stale" ]; then
    backup_entry "$stale" "gemini-config-skills"
    echo "  moved stale global copy $project_only to backup (belongs per project)"
  fi
done
# Skill sanity check (warnings only): BOM, long frontmatter description, oversized SKILL.md.
while IFS= read -r sk; do
  [ -n "$sk" ] || continue
  rel_sk="${sk#"$REPO"/}"
  if [ "$(head -c 3 "$sk" | od -An -tx1 | tr -d ' \n')" = efbbbf ]; then echo "  WARN $rel_sk starts with a UTF-8 BOM"; fi
  dlen="$(awk 'NR==1 && !/^---/{exit} NR>1 && /^---/{exit} /^description:/{sub(/^description:[[:space:]]*/,""); sub(/\r$/,""); printf "%s", $0; exit}' "$sk" | wc -c | tr -d ' ')"
  if [ "${dlen:-0}" -gt 240 ]; then echo "  WARN $rel_sk description is $dlen bytes (> 240)"; fi
  size="$(wc -c < "$sk" | tr -d ' ')"
  if [ "${size:-0}" -gt 9000 ]; then echo "  WARN $rel_sk is $size bytes (> 9000)"; fi
done <<EOF
$(find "$REPO/skills" "$REPO/plugins" -name SKILL.md -type f 2>/dev/null)
EOF
echo "  linked $count global skills across Claude, Antigravity, Gemini CLI, T3 Antigravity, and ~/.agents"

if [ "$TOOLS" = 1 ]; then
  echo "Tools"
  for i in "$REPO"/skills/global/*/install.sh; do AW_UNIFIED_PLUGIN=1 bash "$i" | sed 's/^/  /'; done
  bash "$REPO/plugins/agent-workflow/install.sh" | sed 's/^/  /'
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
plugin_roots=("$HOME/.gemini/config/plugins")
while IFS= read -r t3_cfg; do
  [ -n "$t3_cfg" ] || continue
  t3_plugins="$t3_cfg/plugins"
  t3_c="$(canon_path "$t3_plugins" 2>/dev/null || true)"
  [ -n "$t3_c" ] || continue
  dup=0
  for r in "${plugin_roots[@]}"; do
    r_c="$(canon_path "$r" 2>/dev/null || true)"
    [ -n "$r_c" ] && [ "$t3_c" = "$r_c" ] && dup=1
  done
  [ "$dup" = 1 ] || plugin_roots+=("$t3_plugins")
done <<EOF
$(t3_antigravity_configs)
EOF
for pr in "${plugin_roots[@]}"; do
  for legacy in plan-keeper token-saver cross-delegate; do
    [ -L "$pr/$legacy" ] && unlink_entry "$pr/$legacy"
  done
  link_dir "$REPO/plugins/agent-workflow" "$pr/agent-workflow"
done
echo "  symlinked unified agent-workflow plugin across Antigravity and T3 Antigravity (${#plugin_roots[@]} roots)"

if [ "${AW_NO_CLI:-0}" != 1 ] && command -v claude >/dev/null 2>&1; then
  echo "Claude Code plugins"
  for p in commit-commands@claude-plugins-official code-review@claude-plugins-official \
    kotlin-lsp@claude-plugins-official; do
    claude plugin install "$p" >/dev/null 2>&1 || true
    claude plugin update "$p" >/dev/null 2>&1 || true
    echo "  $p"
  done
fi
[ "${MOVED:-0}" = 1 ] && echo "Moved replaced files/folders to $BACKUP"
echo "Done. Restart Claude Code and Antigravity so they load the changes."

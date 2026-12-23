#!/usr/bin/env bash
# Installs agent-workflow on this PC for Claude Code, Antigravity (IDE & agy CLI), and T3 Code (Claude & Antigravity).
# Safe to re-run after every pull. Main copy stays in this repo; everything else is symlinked.
#
#   skills/global/*                 symlinked into ~/.agents/skills, ~/.claude/skills (Claude Code & T3 Claude),
#                                   ~/.gemini/antigravity-cli/skills (agy CLI), ~/.gemini/config/skills (Antigravity),
#                                   ~/.gemini/skills, and T3 Code provider skill dirs when present
#   third-party/prompt-cache-control symlinked into ~/.claude/skills (Claude Code & T3 Claude mod)
#   skills/global/*/install.sh      tool shims in ~/.local-model, ~/.headless-emu, ~/.agent-workflow
#   plugins/agent-workflow          unified Claude Code plugin "agent-workflow@agent-workflow" (Claude Code & T3 Claude)
#                                   + Antigravity symlinks in ~/.gemini/config/plugins/agent-workflow and T3 Code
#                                   (~/.t3/userdata/providers/antigravity/*/config/plugins/agent-workflow) when present
#   config/global-rules.md          symlinked to ~/.gemini/GEMINI.md (+ synced to T3 Antigravity GEMINI.md);
#                                   @imported by ~/.claude/CLAUDE.md (+ config/claude/CLAUDE.md)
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
failures=()

echo "Skills"
add_unique_root() {
  local cand="$1" cand_c r r_c
  [ -n "$cand" ] || return 0
  cand_c="$(canon_path "$cand" 2>/dev/null || true)"
  [ -n "$cand_c" ] || return 0
  for r in "${skill_roots[@]}"; do
    r_c="$(canon_path "$r" 2>/dev/null || true)"
    [ -n "$r_c" ] && [ "$cand_c" = "$r_c" ] && return 0
  done
  skill_roots+=("$cand")
}

skill_roots=(
  "$HOME/.agents/skills"
  "$HOME/.claude/skills"
  "$HOME/.gemini/antigravity-cli/skills"
  "$HOME/.gemini/config/skills"
  "$HOME/.gemini/skills"
)
# T3 Code Antigravity (config/skills + antigravity-cli/skills) & isolated T3 Claude provider homes:
while IFS= read -r t3_ag; do
  [ -n "$t3_ag" ] || continue
  [ -d "$t3_ag/config" ] && add_unique_root "$t3_ag/config/skills"
  [ -d "$t3_ag/antigravity-cli" ] && add_unique_root "$t3_ag/antigravity-cli/skills"
done <<EOF
$(t3_antigravity_homes)
EOF
while IFS= read -r t3_cl; do
  [ -n "$t3_cl" ] || continue
  add_unique_root "$t3_cl/skills"
done <<EOF
$(t3_claude_homes)
EOF
count=0
HAS_CUA=0
[ -f "$HOME/.cua-driver/skills/cua-driver/SKILL.md" ] && HAS_CUA=1
for d in "$REPO"/skills/global/*/; do
  [ -f "$d/SKILL.md" ] || continue
  s="$(basename "$d")"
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
  for gdir in "$HOME/.gemini/config/skills" "$HOME/.gemini/antigravity-cli/skills"; do
    stale="$gdir/$project_only"
    if [ -d "$stale" ] && [ ! -L "$stale" ]; then
      backup_entry "$stale" "gemini-skills"
      echo "  moved stale global copy $project_only to backup (belongs per project)"
    fi
  done
done
# Move duplicate real copies of on-demand Android CLI skills out of global agy CLI skills when archived in ~/.android-skills-ondemand.
if [ -d "$HOME/.android-skills-ondemand" ] && [ -d "$HOME/.gemini/antigravity-cli/skills" ]; then
  for od_skill in "$HOME/.android-skills-ondemand"/*/; do
    [ -d "$od_skill" ] || continue
    od_name="$(basename "$od_skill")"
    [ "$od_name" = "android-cli" ] && continue
    stale="$HOME/.gemini/antigravity-cli/skills/$od_name"
    if [ -d "$stale" ] && [ ! -L "$stale" ]; then
      backup_entry "$stale" "agy-cli-ondemand-android-skills"
      echo "  moved duplicate global agy CLI Android skill $od_name to backup (lives in ~/.android-skills-ondemand)"
    fi
  done
fi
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
echo "  linked $count global skills across Claude Code, T3 Claude, Antigravity, agy CLI, T3 Antigravity, and ~/.agents"

if [ "$TOOLS" = 1 ]; then
  echo "Tools"
  for i in "$REPO"/skills/global/*/install.sh; do
    set +e
    AW_UNIFIED_PLUGIN=1 bash "$i" 2>&1 | sed 's/^/  /'
    rc="${PIPESTATUS[0]}"
    set -e
    [ "$rc" -eq 0 ] || failures+=("${i#"$REPO"/} (exit $rc)")
  done
  set +e
  bash "$REPO/plugins/agent-workflow/install.sh" 2>&1 | sed 's/^/  /'
  rc="${PIPESTATUS[0]}"
  set -e
  [ "$rc" -eq 0 ] || failures+=("plugins/agent-workflow/install.sh (exit $rc)")
fi

echo "Config"
if merge_settings "$REPO/config/claude/settings.base.json" "$HOME/.claude/settings.json"; then
  echo "  merged ~/.claude/settings.json"
else
  failures+=("merge ~/.claude/settings.json")
fi
import_md_list "$HOME/.claude/CLAUDE.md" "$(fwdpath "$REPO/config/global-rules.md")" "$(fwdpath "$REPO/config/claude/CLAUDE.md")"
while IFS= read -r t3_cl; do
  [ -n "$t3_cl" ] || continue
  [ "$(canon_path "$t3_cl" 2>/dev/null || true)" = "$(canon_path "$HOME/.claude" 2>/dev/null || true)" ] && continue
  if merge_settings "$REPO/config/claude/settings.base.json" "$t3_cl/settings.json"; then
    echo "  merged $t3_cl/settings.json"
  else
    failures+=("merge $t3_cl/settings.json")
  fi
  import_md_list "$t3_cl/CLAUDE.md" "$(fwdpath "$REPO/config/global-rules.md")" "$(fwdpath "$REPO/config/claude/CLAUDE.md")"
  link_dir "$REPO/third-party/prompt-cache-control" "$t3_cl/skills/prompt-cache-control"
done <<EOF
$(t3_claude_homes)
EOF
link_file "$REPO/config/global-rules.md" "$HOME/.gemini/GEMINI.md"
# Sync global-rules.md into T3 Code Antigravity provider copies (GEMINI.md + .t3-rule-copies.json) so active T3 threads get UTF-8 clean rules immediately.
while IFS= read -r t3_ag; do
  [ -n "$t3_ag" ] || continue
  if [ -f "$t3_ag/GEMINI.md" ] && [ ! -L "$t3_ag/GEMINI.md" ]; then
    if ! cmp -s "$REPO/config/global-rules.md" "$t3_ag/GEMINI.md"; then
      backup_entry "$t3_ag/GEMINI.md" "t3-gemini"
      cp "$REPO/config/global-rules.md" "$t3_ag/GEMINI.md"
    fi
  fi
  if [ -f "$t3_ag/.t3-rule-copies.json" ] && command -v node >/dev/null 2>&1; then
    node -e '
      const fs = require("fs");
      const [rcPath, rulesPath] = process.argv.slice(1);
      const rc = JSON.parse(fs.readFileSync(rcPath, "utf8"));
      rc["GEMINI.md"] = fs.readFileSync(rulesPath, "utf8");
      const tmp = rcPath + ".tmp-" + process.pid;
      fs.writeFileSync(tmp, JSON.stringify(rc), "utf8");
      fs.renameSync(tmp, rcPath);
    ' "$(fwdpath "$t3_ag/.t3-rule-copies.json")" "$(fwdpath "$REPO/config/global-rules.md")" 2>/dev/null || true
  fi
done <<EOF
$(t3_antigravity_homes)
EOF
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
    p_failed=0
    set +e
    out="$(claude plugin install "$p" 2>&1)"; rc=$?
    set -e
    if [ "$rc" -ne 0 ] && ! printf '%s' "$out" | grep -qiE 'already (added|installed|exists|up[- ]to[- ]date)'; then
      last="$(printf '%s\n' "$out" | awk 'NF{l=$0} END{print l}')"
      echo "  $p: failed${last:+ ($last)}"
      failures+=("claude plugin install $p${last:+ ($last)}")
      p_failed=1
    fi
    if [ "$p_failed" = 0 ]; then
      set +e
      out="$(claude plugin update "$p" 2>&1)"; rc=$?
      set -e
      if [ "$rc" -ne 0 ] && ! printf '%s' "$out" | grep -qiE 'already (added|installed|exists|up[- ]to[- ]date)'; then
        last="$(printf '%s\n' "$out" | awk 'NF{l=$0} END{print l}')"
        echo "  $p: update failed${last:+ ($last)}"
        failures+=("claude plugin update $p${last:+ ($last)}")
      else
        echo "  $p"
      fi
    fi
  done
fi
[ "${MOVED:-0}" = 1 ] && echo "Moved replaced files/folders to $BACKUP"
if [ "${#failures[@]}" -gt 0 ]; then
  echo "Failed steps:" >&2
  for f in "${failures[@]}"; do echo "  - $f" >&2; done
  exit 1
fi
echo "Done. Restart Claude Code, Antigravity / agy CLI, and T3 Code so they load the changes."

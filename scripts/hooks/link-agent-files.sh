#!/bin/sh
# git post-checkout hook body: when `git worktree add` creates a new worktree, symlink the gitignored
# private agent files from the main checkout into it, so Claude Code (CLAUDE.md, .claude/skills),
# Gemini / Antigravity (GEMINI.md, .agents/, .gemini/) and every other agent (AGENTS.md) find the
# project rules. Edits made in a worktree land in the main checkout's single copy.
#
# Wired up per repo by a tiny post-checkout stub (written by scripts/install-worktree-hook.sh) that execs this file
# via `git config --global agentkit.linkHook <path to this file>`. No-op for normal checkouts,
# fresh clones and the main worktree itself.
#
# Per-worktree files are NOT linked: .agents/PLAN.md, .agents/plan-archive/, dotfiles in .agents/
# (plan-keeper state), .claude/settings.local.json, .claude/worktrees/.

case "${1:-}" in 0000000000000000000000000000000000000000*) ;; *) exit 0 ;; esac
top="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
main="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
[ -n "$main" ] && [ "$main" != "$top" ] || exit 0
export MSYS=winsymlinks:nativestrict

# lnk <target> <link>: symlink if missing; Windows dirs fall back to a junction when symlinks are off.
lnk() {
  [ -e "$1" ] && [ ! -e "$2" ] && [ ! -L "$2" ] || return 0
  ln -s "$1" "$2" 2>/dev/null && return 0
  if [ -d "$1" ] && command -v cygpath >/dev/null 2>&1; then
    MSYS2_ARG_CONV_EXCL='*' cmd /c mklink /J "$(cygpath -w "$2")" "$(cygpath -w "$1")" >/dev/null 2>&1 || true
  fi
  return 0
}

for f in AGENTS.md CLAUDE.md GEMINI.md; do lnk "$main/$f" "$top/$f"; done

if [ -d "$main/.agents" ]; then
  mkdir -p "$top/.agents"
  for e in "$main/.agents"/*; do
    [ -e "$e" ] || continue
    n="$(basename "$e")"
    case "$n" in PLAN.md | plan-archive) continue ;; esac
    lnk "$e" "$top/.agents/$n"
  done
fi

for d in .claude .gemini; do
  [ -d "$main/$d" ] || continue
  mkdir -p "$top/$d"
  for n in settings.json skills agents commands rules hooks extensions; do
    lnk "$main/$d/$n" "$top/$d/$n"
  done
done

linked=""
for f in AGENTS.md CLAUDE.md GEMINI.md; do { [ -L "$top/$f" ] && [ -e "$top/$f" ]; } && linked="$linked $f"; done
for e in "$top/.agents"/*; do { [ -L "$e" ] && [ -e "$e" ]; } && linked="$linked .agents/$(basename "$e")"; done
[ -n "$linked" ] && echo "agent files linked from main checkout:$linked"
exit 0

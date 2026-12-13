#!/usr/bin/env bash
# Make new git worktrees of a project get the gitignored private agent files (AGENTS.md, CLAUDE.md,
# GEMINI.md, .agents/, .claude/ and .gemini/ config) as symlinks to the main checkout. Works for
# worktrees made by any tool that runs `git worktree add` (Claude Code, T3, Gemini, plain git).
#
#   bash scripts/install-worktree-hook.sh <project-dir>...
#
# Sets `git config --global agentkit.linkHook` to scripts/hooks/link-agent-files.sh and writes a
# post-checkout stub into the project's active hooks dir:
#   - .git/hooks (default): local only, shared by all worktrees.
#   - a tracked core.hooksPath dir such as .githooks: the stub must be committed, because each
#     worktree runs the hooks from its own checkout. The stub holds no paths or private text.
# An existing post-checkout that does not call the stub gets a call appended, not replaced.
set -euo pipefail
AW="$(cd "$(dirname "$0")/.." && pwd -P)"
. "$AW/scripts/lib.sh"
aw_worktree_guard "$AW" || exit 1
HOOK_PATH="$AW/scripts/hooks/link-agent-files.sh"
command -v cygpath >/dev/null 2>&1 && HOOK_PATH="$(cygpath -m "$HOOK_PATH")"
git config --global agentkit.linkHook "$HOOK_PATH"
marker='agentkit.linkHook'
stub='#!/bin/sh
# New worktree: link the private agent files from the main checkout (agentkit.linkHook; no-op if unset).
h="$(git config --get agentkit.linkHook)"
[ -n "$h" ] && [ -f "$h" ] && sh "$h" "$@"
exit 0'

for P in "$@"; do
  P="$(cd "$P" && pwd)"
  hp="$(git -C "$P" config --get core.hooksPath || true)"
  dir="$(cd "$P" && git rev-parse --git-path hooks)"
  case "$dir" in /* | ?:*) ;; *) dir="$P/$dir" ;; esac
  mkdir -p "$dir"
  f="$dir/post-checkout"
  if [ ! -f "$f" ]; then
    printf '%s\n' "$stub" > "$f"
  elif ! grep -q "$marker" "$f" && ! head -n 1 "$f" | grep -qE '^#!.*(sh|bash)'; then
    echo "$P: WARN existing post-checkout is not a sh/bash script; skipped (call the agentkit.linkHook script from it yourself)" >&2
    continue
  elif ! grep -q "$marker" "$f"; then
    # Insert after the shebang: appending would put the call after a final `exit 0`, where it never runs.
    # Pass lines separately so BSD awk (macOS) never sees a literal newline inside a -v string value.
    s1='# agent-workflow: link private agent files into new worktrees'
    s2='h="$(git config --get agentkit.linkHook)"; [ -n "$h" ] && [ -f "$h" ] && sh "$h" "$@" || true'
    awk -v s1="$s1" -v s2="$s2" 'NR==1{print; print s1; print s2; next} {print}' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
  fi
  chmod +x "$f"
  if [ -n "$hp" ] && git -C "$P" ls-files --error-unmatch "$hp" >/dev/null 2>&1; then
    echo "$P: wrote $hp/post-checkout (tracked hooks dir: commit it)"
  else
    echo "$P: wrote ${f#$P/}"
  fi
done

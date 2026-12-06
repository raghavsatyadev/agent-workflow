#!/usr/bin/env bash
# Extra setup for the cross-delegate skill; agent-workflow/install.sh runs it after linking skills.
#   ~/.cross-delegate/          shims for cross-delegate-ui, config.mjs, server.mjs
#   ~/.agents/cross-delegate.json seeded from defaults.json if absent (never overwrites user config)
#   cross-delegate plugin       Claude Code local marketplace (userConfig in /plugin UI)
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
bin="$HOME/.cross-delegate"
. "$here/../../../scripts/shim.sh"
shim "$bin" "$here/cross-delegate-ui" "$here/config.mjs" "$here/server.mjs"

# Seed ~/.agents/cross-delegate.json without overwriting existing user settings.
mkdir -p "$HOME/.agents"
if [ ! -f "$HOME/.agents/cross-delegate.json" ]; then
  cp "$here/defaults.json" "$HOME/.agents/cross-delegate.json"
fi

# The plugin loads the skill for Claude Code; a skills link too would list it twice.
lnk="$HOME/.claude/skills/cross-delegate"
if [ -L "$lnk" ] || [ -d "$lnk" ]; then
  if command -v cygpath >/dev/null 2>&1; then MSYS2_ARG_CONV_EXCL='*' cmd /c rmdir "$(cygpath -w "$lnk")" >/dev/null 2>&1 || true
  else rm -f "$lnk" 2>/dev/null || true; fi
fi

if [ "${AW_NO_CLI:-0}" != 1 ] && command -v claude >/dev/null 2>&1; then
  mp="$here"; command -v cygpath >/dev/null 2>&1 && mp="$(cygpath -w "$mp")"
  claude plugin marketplace add "$mp" >/dev/null 2>&1 || true
  claude plugin marketplace update cross-delegate >/dev/null 2>&1 || true
  claude plugin install cross-delegate@cross-delegate \
    --config enabled=true \
    --config defaultIsolation=shared \
    --config easyClaudeModel=claude-haiku-5-5 \
    --config mediumClaudeModel=claude-sonnet-5-5 \
    --config hardClaudeModel=claude-opus-5-5 \
    --config easyGeminiModel=gemini-4-hydrogen \
    --config mediumGeminiModel=gemini-4-hydrogen \
    --config hardGeminiModel=gemini-4-neon >/dev/null 2>&1 || true
  claude plugin update cross-delegate@cross-delegate >/dev/null 2>&1 || true
fi
echo "Installed: shims in $bin, config ~/.agents/cross-delegate.json, plugin cross-delegate@cross-delegate"

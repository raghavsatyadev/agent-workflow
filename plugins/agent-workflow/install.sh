#!/usr/bin/env bash
# Installs the unified agent-workflow plugin (Cross-Delegate + Plan-Keeper + Token-Saver).
# Writes ~/.plan-keeper/ shims and registers agent-workflow@agent-workflow in Claude Code.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
pk="$repo/plugins/plan-keeper/plugins/plan-keeper/scripts"
bin="$HOME/.plan-keeper"
. "$repo/scripts/shim.sh"
shim "$bin" "$pk/plan-hook.sh" "$pk/quota-hook.sh" "$pk/agy-plan-hook.mjs"

if [ "${AW_NO_CLI:-0}" != 1 ] && command -v claude >/dev/null 2>&1; then
  mp="$here"; command -v cygpath >/dev/null 2>&1 && mp="$(cygpath -w "$mp")"
  # Remove legacy separate plugins so hooks never double-fire.
  for old in plan-keeper@raghav-plugins token-saver@token-saver cross-delegate@cross-delegate; do
    claude plugin uninstall "$old" >/dev/null 2>&1 || true
  done
  claude plugin marketplace add "$mp" >/dev/null 2>&1 || true
  claude plugin marketplace update agent-workflow >/dev/null 2>&1 || true
  claude plugin install agent-workflow@agent-workflow >/dev/null 2>&1 || true
  claude plugin update agent-workflow@agent-workflow >/dev/null 2>&1 || true
fi
echo "Installed: shims in $bin, unified plugin agent-workflow@agent-workflow"

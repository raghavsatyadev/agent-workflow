#!/usr/bin/env bash
# Installs the unified agent-workflow plugin (Cross-Delegate + Plan-Keeper + Token-Saver).
# Writes ~/.plan-keeper/ shims, migrates ~/.claude/settings.json, and registers agent-workflow@agent-workflow.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
pk="$here/scripts"
bin="$HOME/.plan-keeper"
. "$repo/scripts/shim.sh"
shim "$bin" "$pk/plan-hook.sh" "$pk/quota-hook.sh" "$pk/quota-statusline.sh" "$pk/agy-plan-hook.mjs" "$pk/agy-local-model-hook.mjs" "$pk/start-services.mjs"

# Migrate legacy statusLine path and prune removed separate plugin/marketplace entries in ~/.claude/settings.json.
node - "$HOME/.claude/settings.json" <<'JS'
const fs = require("node:fs");
const f = process.argv[2];
if (!fs.existsSync(f)) process.exit(0);
const s = JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
if (typeof s.statusLine?.command === "string") {
  s.statusLine.command = s.statusLine.command.replace(
    /plugins\/plan-keeper\/plugins\/plan-keeper\/scripts\/quota-statusline\.sh/g,
    "plugins/agent-workflow/scripts/quota-statusline.sh"
  );
}
for (const old of ["plan-keeper@raghav-plugins", "token-saver@token-saver", "cross-delegate@cross-delegate"]) {
  delete s.enabledPlugins?.[old];
}
for (const mp of ["raghav-plugins", "token-saver", "cross-delegate"]) {
  delete s.extraKnownMarketplaces?.[mp];
}
fs.writeFileSync(f, JSON.stringify(s, null, 2) + "\n");
JS

if [ "${AW_NO_CLI:-0}" != 1 ] && command -v claude >/dev/null 2>&1; then
  mp="$here"; command -v cygpath >/dev/null 2>&1 && mp="$(cygpath -w "$mp")"
  for old in plan-keeper@raghav-plugins token-saver@token-saver cross-delegate@cross-delegate; do
    claude plugin uninstall "$old" >/dev/null 2>&1 || true
  done
  for oldmp in raghav-plugins token-saver cross-delegate; do
    claude plugin marketplace remove "$oldmp" >/dev/null 2>&1 || true
  done
  claude plugin marketplace add "$mp" >/dev/null 2>&1 || true
  claude plugin marketplace update agent-workflow >/dev/null 2>&1 || true
  claude plugin install agent-workflow@agent-workflow >/dev/null 2>&1 || true
  claude plugin update agent-workflow@agent-workflow >/dev/null 2>&1 || true
fi
echo "Installed: shims in $bin, unified plugin agent-workflow@agent-workflow"

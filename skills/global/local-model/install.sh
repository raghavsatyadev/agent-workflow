#!/usr/bin/env bash
# Extra setup for the local-model skill; agent-workflow/install.sh runs it after it links the skill.
#   ~/.local-model/          shims (one-line launchers, not copies) for local-model.sh, lm-ask, lm-on,
#                            lm-off, lm-backend, jgl, lm-rank, lm-diffcheck and the Node hooks (lm-client,
#                            lm-gate, lm-loop, tool-guard, lm-route, session-size, ...); they run this
#                            folder's files. The folder also keeps usage.log, backend, state/ and gate/.
#   agent-workflow plugin    plugins/agent-workflow registers this folder's hooks (Claude Code
#                            hooks/hooks.json, Antigravity hooks.json via agy-hook.mjs). See README.md.
# Re-run to update. Migrates older installs: the `nimble` skill and ~/.nimble/ (keeps usage.log),
# the global hooks in ~/.claude/settings.json, the lm-savings@local-model mod, the shims of renamed
# scripts. The ~/.claude/skills/local-model link is left alone: the root installer owns it.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
bin="$HOME/.local-model"
. "$here/../../../scripts/shim.sh"
shim "$bin" "$here/local-model.sh" "$here"/lm-ask "$here"/lm-off "$here"/lm-on "$here"/lm-llama "$here"/lm-backend "$here"/lm-savings "$here"/jgl "$here"/lm-rank "$here"/lm-diffcheck "$here"/*.mjs
# Shims of renamed scripts, and the copy of the old mod.
trash_path "$bin/lm-enforce.mjs" "$bin/lm-steer.mjs" "$bin/lm-session.mjs" "$bin/lm-shell.mjs" "$bin/mod"
old="$HOME/.nimble"
if [ -d "$old" ]; then
  [ -f "$old/usage.log" ] && cat "$old/usage.log" >>"$bin/usage.log"
  trash_path "$old"
fi
trash_path "$HOME/.claude/nimble" "$HOME/.claude/skills/nimble" "$HOME/.gemini/skills/nimble" "$HOME/.agents/skills/nimble"
# Old global hooks and the lm-savings mod entries in ~/.claude/settings.json: the plugin has them now.
node - "$HOME/.claude/settings.json" <<'JS'
const fs = require("fs"), f = process.argv[2];
if (!fs.existsSync(f)) process.exit(0);
const raw = fs.readFileSync(f, "utf8");
const s = JSON.parse(raw.replace(/^\uFEFF/, ""));
const OLD = /\.local-model\/(lm-on|lm-off|lm-gate\.mjs|lm-loop\.mjs|lm-enforce\.mjs|tool-guard\.mjs|lm-route\.mjs|lm-session\.mjs|session-size\.mjs|lm-diffcheck\.mjs)|nimble-(on|off)/;
for (const [ev, list] of Object.entries(s.hooks ?? {})) {
  if (!Array.isArray(list)) continue;
  const keep = list
    .map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !OLD.test(h.command ?? "")) }))
    .filter((g) => g.hooks.length);
  if (keep.length) s.hooks[ev] = keep;
  else delete s.hooks[ev];
}
if (s.hooks && !Object.keys(s.hooks).length) delete s.hooks;
delete s.enabledPlugins?.["lm-savings@local-model"];
delete s.extraKnownMarketplaces?.["local-model"];
const next = JSON.stringify(s, null, 2) + "\n";
if (raw.replace(/\r\n/g, "\n") === next) process.exit(0);
const real = fs.realpathSync(f); // keep a linked settings.json a link
const tmp = `${real}.tmp.${process.pid}`;
fs.writeFileSync(tmp, next);
fs.renameSync(tmp, real);
JS
echo "Installed: shims in $bin, backend $(bash "$here/lm-backend")"

#!/usr/bin/env bash
# Extra setup for the cross-delegate skill; agent-workflow/install.sh runs it after linking skills.
#   ~/.agent-workflow/          shims for cross-delegate-ui, config.mjs, providers.mjs, quota.mjs, stats.mjs, server.mjs
#   ~/.agents/cross-delegate.json seeded from defaults.json if absent (never overwrites user config)
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
bin="$HOME/.agent-workflow"
. "$here/../../../scripts/shim.sh"
shim "$bin" "$here/cross-delegate-ui" "$here/config.mjs" "$here/providers.mjs" "$here/quota.mjs" "$here/stats.mjs" "$here/server.mjs"
# Clean legacy ~/.cross-delegate shim folder if present.
[ -d "$HOME/.cross-delegate" ] && rm -rf "$HOME/.cross-delegate" 2>/dev/null || true

# Seed ~/.agents/cross-delegate.json without overwriting existing user settings.
mkdir -p "$HOME/.agents"
if [ ! -f "$HOME/.agents/cross-delegate.json" ]; then
  cp "$here/defaults.json" "$HOME/.agents/cross-delegate.json"
fi
echo "Installed: shims in $bin, config ~/.agents/cross-delegate.json"

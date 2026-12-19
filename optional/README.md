# Optional backups (not installed by default)

Items in this folder are archived backups of optional tools/MCP servers. Do not install or wire them by default.

## `flow-mcp`

- Upstream: `https://github.com/GTAI-1/flow-mcp.git`
- Purpose: Local MCP server that drives Google Flow in a dedicated Chrome profile.
- `node_modules/` and `.git/` were omitted to keep this backup small (~1 MB).
- Reinstall if needed:
  1. Copy `optional/flow-mcp` back to a working folder (or clone upstream).
  2. Run `npm ci` (and `npm run build` if modifying `src/`).
  3. Add to `~/.gemini/antigravity/mcp_config.json`:
     ```json
     "flow": {
       "command": "node",
       "args": ["<path-to-flow-mcp>/dist/index.js"]
     }
     ```

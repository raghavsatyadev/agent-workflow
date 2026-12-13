#!/usr/bin/env node
// Trampoline for the Antigravity "agent-workflow-console" sidecar: starts cross-delegate's server.mjs
// whether the plugin dir is a symlink into the repo or the ~/.agent-workflow shims are installed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const candidates = [
  path.join(os.homedir(), ".agent-workflow", "server.mjs"),
  path.resolve(here, "../../../skills/global/cross-delegate/server.mjs"),
];
const found = candidates.find((p) => fs.existsSync(p));
if (!found) {
  console.error(`agent-workflow-console: server.mjs not found (looked in ${candidates.join(", ")}). Run agent-workflow/install.sh.`);
  process.exit(1);
}
await import(pathToFileURL(found).href);

#!/usr/bin/env node
// Trampoline so plugins/agent-workflow/hooks.json can invoke local-model's agy-hook.mjs
// reliably regardless of whether Antigravity resolves the plugin directory symlink.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.join(os.homedir(), ".local-model", "agy-hook.mjs"),
  path.resolve(here, "../../../skills/global/local-model/agy-hook.mjs"),
];
const target = candidates.find((p) => fs.existsSync(p));
if (!target) {
  const hook = process.argv[2] || "";
  process.stdout.write(JSON.stringify(hook === "pre-tool" ? { decision: "allow" } : {}) + "\n");
  process.exit(0);
}
await import(pathToFileURL(target).href);

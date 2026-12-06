import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULTS_PATH = path.join(__dirname, "defaults.json");
export const CONFIG_DIR = path.join(os.homedir(), ".agents");
export const CONFIG_PATH = path.join(CONFIG_DIR, "cross-delegate.json");

export const MODEL_CATALOG = {
  claudeAgent: {
    label: "Claude Code CLI (claudeAgent)",
    optionKey: "effort",
    optionValues: ["low", "medium", "high", "xhigh", "max", "ultrathink"],
    models: [
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
      { id: "claude-fable-5-2", label: "Claude Fable 5.2" }
    ]
  },
  antigravity: {
    label: "Antigravity (Gemini models)",
    optionKey: "thought_level",
    optionValues: ["low", "medium", "high", "xhigh"],
    models: [
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
      { id: "gemini-4-carbon", label: "Gemini 4 Carbon" },
      { id: "gemini-4-neon", label: "Gemini 4 Neon" }
    ]
  }
};

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

export function loadDefaults() {
  return JSON.parse(fs.readFileSync(DEFAULTS_PATH, "utf8"));
}

function deepMerge(base, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object") {
      out[k] = deepMerge(base[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function loadConfig() {
  const defaults = loadDefaults();
  const userCfg = readJsonSafe(CONFIG_PATH);
  return deepMerge(defaults, userCfg || {});
}

export function saveConfig(input) {
  const defaults = loadDefaults();
  const merged = deepMerge(defaults, input || {});
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
  return merged;
}

export function resetConfig() {
  const defaults = loadDefaults();
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaults, null, 2) + "\n", "utf8");
  return defaults;
}

export function ensureConfigFile() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return resetConfig();
  }
  return loadConfig();
}

if (process.argv[1] && path.basename(process.argv[1]) === "config.mjs") {
  const cmd = process.argv[2] || "get";
  if (cmd === "get") {
    console.log(JSON.stringify(loadConfig(), null, 2));
  } else if (cmd === "reset") {
    console.log(JSON.stringify(resetConfig(), null, 2));
  } else if (cmd === "path") {
    console.log(CONFIG_PATH);
  } else {
    console.error("Usage: node config.mjs [get|reset|path]");
    process.exit(2);
  }
}

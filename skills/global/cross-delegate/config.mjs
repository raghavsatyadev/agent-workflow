import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULTS_PATH = path.join(__dirname, "defaults.json");
export const CONFIG_DIR = path.join(os.homedir(), ".agents");
export const CONFIG_PATH = path.join(CONFIG_DIR, "cross-delegate.json");
export const CLAUDE_SETTINGS_PATH = path.join(os.homedir(), ".claude", "settings.json");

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

function mtimeMsSafe(filePath) {
  try {
    return fs.existsSync(filePath) ? fs.statSync(filePath).mtimeMs : 0;
  } catch {
    return 0;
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

function applyClaudePluginConfig(cfg) {
  const settings = readJsonSafe(CLAUDE_SETTINGS_PATH);
  const pc = settings?.pluginConfigs?.["cross-delegate@cross-delegate"];
  if (!pc || typeof pc !== "object") return cfg;

  const next = structuredClone(cfg);
  if (typeof pc.enabled === "boolean") next.enabled = pc.enabled;
  else if (typeof pc.enabled === "string") next.enabled = pc.enabled.toLowerCase() !== "false";
  if (pc.defaultIsolation === "shared" || pc.defaultIsolation === "worktree") {
    next.defaultIsolation = pc.defaultIsolation;
  }
  if (pc.easyClaudeModel) next.fromAntigravity.easy.model = pc.easyClaudeModel;
  if (pc.mediumClaudeModel) next.fromAntigravity.medium.model = pc.mediumClaudeModel;
  if (pc.hardClaudeModel) next.fromAntigravity.hard.model = pc.hardClaudeModel;
  if (pc.easyGeminiModel) next.fromClaude.easy.model = pc.easyGeminiModel;
  if (pc.mediumGeminiModel) next.fromClaude.medium.model = pc.mediumGeminiModel;
  if (pc.hardGeminiModel) next.fromClaude.hard.model = pc.hardGeminiModel;
  return next;
}

function syncClaudePluginConfig(cfg) {
  const settings = readJsonSafe(CLAUDE_SETTINGS_PATH);
  if (!settings || typeof settings !== "object") return;
  if (!settings.pluginConfigs?.["cross-delegate@cross-delegate"]) return;

  settings.pluginConfigs["cross-delegate@cross-delegate"] = {
    ...settings.pluginConfigs["cross-delegate@cross-delegate"],
    enabled: !!cfg.enabled,
    defaultIsolation: cfg.defaultIsolation || "shared",
    easyClaudeModel: cfg.fromAntigravity?.easy?.model || "claude-haiku-5-5",
    mediumClaudeModel: cfg.fromAntigravity?.medium?.model || "claude-sonnet-5-5",
    hardClaudeModel: cfg.fromAntigravity?.hard?.model || "claude-opus-5-5",
    easyGeminiModel: cfg.fromClaude?.easy?.model || "gemini-4-hydrogen",
    mediumGeminiModel: cfg.fromClaude?.medium?.model || "gemini-4-hydrogen",
    hardGeminiModel: cfg.fromClaude?.hard?.model || "gemini-4-neon"
  };
  try {
    fs.writeFileSync(CLAUDE_SETTINGS_PATH, JSON.stringify(settings, null, 2) + "\n", "utf8");
  } catch {
    // Non-fatal if Claude settings is read-only or locked.
  }
}

export function loadConfig() {
  const defaults = loadDefaults();
  const userCfg = readJsonSafe(CONFIG_PATH);
  const merged = deepMerge(defaults, userCfg || {});
  const configMtime = mtimeMsSafe(CONFIG_PATH);
  const claudeMtime = mtimeMsSafe(CLAUDE_SETTINGS_PATH);
  // Only apply Claude pluginConfigs overrides if Claude's settings were edited more recently
  // than ~/.agents/cross-delegate.json (prevents clobbering saves from the local UI).
  return claudeMtime > configMtime + 500 ? applyClaudePluginConfig(merged) : merged;
}

export function saveConfig(input) {
  const defaults = loadDefaults();
  const merged = deepMerge(defaults, input || {});
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  syncClaudePluginConfig(merged);
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
  return merged;
}

export function resetConfig() {
  const defaults = loadDefaults();
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  syncClaudePluginConfig(defaults);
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

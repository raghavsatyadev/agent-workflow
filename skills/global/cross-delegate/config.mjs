import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULTS_PATH = path.join(__dirname, "defaults.json");
export const CONFIG_DIR = path.join(os.homedir(), ".agents");
export const CONFIG_PATH = path.join(CONFIG_DIR, "cross-delegate.json");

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

function mergeQuota(rawQuota, defQuota) {
  return {
    ...defQuota,
    ...(rawQuota || {}),
    providerPlans: {
      ...(defQuota?.providerPlans || {}),
      ...(rawQuota?.providerPlans || {})
    }
  };
}

function dedupeRules(rules) {
  const seen = new Set();
  return rules.filter((r) => {
    if (!r?.leadProvider || seen.has(r.leadProvider)) return false;
    seen.add(r.leadProvider);
    return true;
  });
}

function migrateLegacy(raw, defaults) {
  if (!raw || typeof raw !== "object") return defaults;
  if (Array.isArray(raw.rules) && raw.rules.length) {
    return {
      ...defaults,
      ...raw,
      quota: mergeQuota(raw.quota, defaults.quota),
      rules: dedupeRules(raw.rules)
    };
  }
  // Migrate v1 fromAntigravity / fromClaude into dynamic rules[]
  const rules = [];
  if (raw.fromAntigravity) {
    const tp = raw.fromAntigravity.targetProvider || "claudeAgent";
    rules.push({
      leadProvider: "antigravity",
      tiers: {
        easy: { provider: tp, ...(raw.fromAntigravity.easy || defaults.rules[0].tiers.easy) },
        medium: { provider: tp, ...(raw.fromAntigravity.medium || defaults.rules[0].tiers.medium) },
        hard: { provider: tp, ...(raw.fromAntigravity.hard || defaults.rules[0].tiers.hard) }
      }
    });
  }
  if (raw.fromClaude) {
    const tp = raw.fromClaude.targetProvider || "antigravity";
    rules.push({
      leadProvider: "claudeAgent",
      tiers: {
        easy: { provider: tp, ...(raw.fromClaude.easy || defaults.rules[1].tiers.easy) },
        medium: { provider: tp, ...(raw.fromClaude.medium || defaults.rules[1].tiers.medium) },
        hard: { provider: tp, ...(raw.fromClaude.hard || defaults.rules[1].tiers.hard) }
      }
    });
  }
  return {
    enabled: raw.enabled ?? defaults.enabled,
    defaultIsolation: raw.defaultIsolation || defaults.defaultIsolation,
    autoReview: raw.autoReview ?? defaults.autoReview,
    councilReview: raw.councilReview ?? defaults.councilReview,
    skipUnitTests: raw.skipUnitTests ?? defaults.skipUnitTests,
    quota: mergeQuota(raw.quota, defaults.quota),
    rules: rules.length ? rules : defaults.rules
  };
}

export function loadConfig() {
  const defaults = loadDefaults();
  const userCfg = readJsonSafe(CONFIG_PATH);
  return migrateLegacy(userCfg, defaults);
}

export function saveConfig(input) {
  const defaults = loadDefaults();
  const next = migrateLegacy(input, defaults);
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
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

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULTS_PATH = path.join(__dirname, "defaults.json");
export const CONFIG_DIR = path.join(os.homedir(), ".agents");
export const CONFIG_PATH = path.join(CONFIG_DIR, "cross-delegate.json");
const LOCAL_MODEL_DIR = path.join(os.homedir(), ".local-model");
const LOCAL_BACKEND_PATH = path.join(LOCAL_MODEL_DIR, "backend");
const LOCAL_MODEL_PATH = path.join(LOCAL_MODEL_DIR, "model");
const LOCAL_GATE_PATH = path.join(LOCAL_MODEL_DIR, "gate-enabled");
const LOCAL_SESSION_PATH = path.join(LOCAL_MODEL_DIR, "session-threshold");
const PLAN_KEEPER_ENV_PATH = path.join(os.homedir(), ".plan-keeper.env");

function readTextSafe(filePath) {
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8").trim() : "";
  } catch {
    return "";
  }
}

function readDecisionModel(fallback) {
  const b = readTextSafe(LOCAL_BACKEND_PATH);
  const m = readTextSafe(LOCAL_MODEL_PATH);
  const g = readTextSafe(LOCAL_GATE_PATH);
  const s = readTextSafe(LOCAL_SESSION_PATH);
  const parsedThresh = s !== "" && Number.isFinite(Number(s)) ? Number(s) : null;
  return {
    backend: b === "jev" ? "jev" : (fallback?.backend || "local"),
    model: m || fallback?.model || "nimble:latest",
    gateEnabled: g === "0" ? false : (g === "1" ? true : (fallback?.gateEnabled ?? true)),
    sessionThreshold: parsedThresh !== null ? parsedThresh : (fallback?.sessionThreshold ?? 100000)
  };
}

function syncDecisionModel(dm) {
  if (!dm || typeof dm !== "object") return;
  try {
    fs.mkdirSync(LOCAL_MODEL_DIR, { recursive: true });
    if (dm.backend === "local" || dm.backend === "jev") {
      fs.writeFileSync(LOCAL_BACKEND_PATH, dm.backend + "\n", "utf8");
    }
    if (dm.model) {
      fs.writeFileSync(LOCAL_MODEL_PATH, String(dm.model).trim() + "\n", "utf8");
    }
    if (typeof dm.gateEnabled === "boolean") {
      fs.writeFileSync(LOCAL_GATE_PATH, (dm.gateEnabled ? "1" : "0") + "\n", "utf8");
    }
    if (typeof dm.sessionThreshold === "number" && Number.isFinite(dm.sessionThreshold)) {
      fs.writeFileSync(LOCAL_SESSION_PATH, String(dm.sessionThreshold) + "\n", "utf8");
    }
  } catch {}
}

function readPlanKeeperEnv(quota) {
  const txt = readTextSafe(PLAN_KEEPER_ENV_PATH);
  if (!txt) return quota;
  const out = { ...quota };
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^(PLAN_KEEPER_[A-Z_]+)=(.*)$/);
    if (!m) continue;
    const [, k, v] = m;
    if (k === "PLAN_KEEPER_QUOTA_HANDOFF" && Number.isFinite(Number(v))) out.handoffPct = Number(v);
    if (k === "PLAN_KEEPER_QUOTA_FINAL" && Number.isFinite(Number(v))) out.finalStopPct = Number(v);
    if (k === "PLAN_KEEPER_QUOTA_ASK" && ["auto", "1", "0"].includes(v.trim())) {
      out.quotaCheckMode = v.trim() === "1" ? "ask" : v.trim() === "0" ? "off" : "auto";
    }
  }
  return out;
}

function syncPlanKeeperEnv(quota) {
  if (!quota || typeof quota !== "object") return;
  try {
    const handoff = Number(quota.handoffPct ?? 90);
    const finalStop = Number(quota.finalStopPct ?? 95);
    const mode = quota.quotaCheckMode === "ask" ? "1" : quota.quotaCheckMode === "off" ? "0" : "auto";
    const body = [
      `PLAN_KEEPER_QUOTA_HANDOFF=${handoff}`,
      `PLAN_KEEPER_QUOTA_FINAL=${finalStop}`,
      `PLAN_KEEPER_QUOTA_ASK=${mode}`
    ].join("\n") + "\n";
    fs.writeFileSync(PLAN_KEEPER_ENV_PATH, body, "utf8");
  } catch {}
}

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

function normalizeRule(r, defaultIso) {
  const tiers = {};
  for (const k of ["easy", "medium", "hard"]) {
    const t = r.tiers?.[k] || {};
    tiers[k] = { mode: t.mode || "custom", ...t };
  }
  return {
    leadProvider: r.leadProvider,
    isolation: r.isolation || defaultIso || "shared",
    plan: r.plan || { mode: "auto" },
    review: r.review || { mode: "auto" },
    tiers
  };
}

function dedupeRules(rules, defaultIso) {
  const seen = new Set();
  return rules
    .filter((r) => {
      if (!r?.leadProvider || seen.has(r.leadProvider)) return false;
      seen.add(r.leadProvider);
      return true;
    })
    .map((r) => normalizeRule(r, defaultIso));
}

function migrateLegacy(raw, defaults) {
  if (!raw || typeof raw !== "object") return defaults;
  const iso = raw.defaultIsolation || defaults.defaultIsolation;
  if (Array.isArray(raw.rules) && raw.rules.length) {
    return {
      ...defaults,
      ...raw,
      decisionModel: { ...(defaults.decisionModel || {}), ...(raw.decisionModel || {}) },
      quota: mergeQuota(raw.quota, defaults.quota),
      rules: dedupeRules(raw.rules, iso)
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
  const cfg = migrateLegacy(userCfg, defaults);
  cfg.decisionModel = readDecisionModel(cfg.decisionModel);
  cfg.quota = readPlanKeeperEnv(cfg.quota);
  return cfg;
}

export function saveConfig(input) {
  const defaults = loadDefaults();
  const next = migrateLegacy(input, defaults);
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2) + "\n", "utf8");
  syncDecisionModel(next.decisionModel);
  syncPlanKeeperEnv(next.quota);
  return next;
}

export function resetConfig() {
  const defaults = loadDefaults();
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaults, null, 2) + "\n", "utf8");
  syncDecisionModel(defaults.decisionModel);
  syncPlanKeeperEnv(defaults.quota);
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

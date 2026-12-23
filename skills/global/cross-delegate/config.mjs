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

// Write via a temp file + rename so readers never see a half-written file.
export function writeAtomic(filePath, data) {
  const tmp = `${filePath}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, data, "utf8");
  try {
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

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
  const failed = [];
  if (!dm || typeof dm !== "object") return failed;
  try { fs.mkdirSync(LOCAL_MODEL_DIR, { recursive: true }); } catch { return [LOCAL_MODEL_DIR]; }
  const tryWrite = (p, v) => {
    try { writeAtomic(p, v); } catch { failed.push(p); }
  };
  if (dm.backend === "local" || dm.backend === "jev") tryWrite(LOCAL_BACKEND_PATH, dm.backend + "\n");
  if (dm.model) tryWrite(LOCAL_MODEL_PATH, String(dm.model).trim() + "\n");
  if (typeof dm.gateEnabled === "boolean") tryWrite(LOCAL_GATE_PATH, (dm.gateEnabled ? "1" : "0") + "\n");
  if (typeof dm.sessionThreshold === "number" && Number.isFinite(dm.sessionThreshold)) {
    tryWrite(LOCAL_SESSION_PATH, String(dm.sessionThreshold) + "\n");
  }
  return failed;
}

function readPlanKeeperEnv(quota) {
  const txt = readTextSafe(PLAN_KEEPER_ENV_PATH);
  if (!txt) return quota;
  const out = { ...quota };
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^(PLAN_KEEPER_[A-Z_]+)=(.*)$/);
    if (!m) continue;
    const [, k, rawV] = m;
    const v = rawV.trim();
    if (k === "PLAN_KEEPER_QUOTA_HANDOFF" && v !== "" && Number.isFinite(Number(v))) out.handoffPct = Number(v);
    if (k === "PLAN_KEEPER_QUOTA_FINAL" && v !== "" && Number.isFinite(Number(v))) out.finalStopPct = Number(v);
    if (k === "PLAN_KEEPER_QUOTA_ASK" && ["auto", "1", "0"].includes(v)) {
      out.quotaCheckMode = v === "1" ? "ask" : v === "0" ? "off" : "auto";
    }
  }
  return out;
}

// Quota handoff runs only while pauseWithPlanKeeper is on and Claude's plan has usage windows.
function quotaHandoffOn(quota) {
  const plan = quota.providerPlans?.claudeAgent;
  return quota.pauseWithPlanKeeper !== false && (plan === undefined || plan === "windowed");
}

// Rewrites the keys this console owns in ~/.plan-keeper.env and keeps any other lines (LF endings).
function syncPlanKeeperEnv(quota) {
  if (!quota || typeof quota !== "object") return [];
  try {
    const handoff = Number(quota.handoffPct ?? (100 - Number(quota.minRemainingPct ?? 10)));
    const finalStop = Math.max(handoff, Number(quota.finalStopPct ?? 95));
    const owned = {
      PLAN_KEEPER_QUOTA: quotaHandoffOn(quota) ? "1" : "0",
      PLAN_KEEPER_QUOTA_HANDOFF: String(handoff),
      PLAN_KEEPER_QUOTA_FINAL: String(finalStop)
    };
    const ask = { ask: "1", off: "0", auto: "auto" }[quota.quotaCheckMode];
    if (ask) owned.PLAN_KEEPER_QUOTA_ASK = ask;
    const kept = readTextSafe(PLAN_KEEPER_ENV_PATH)
      .split(/\r?\n/)
      .filter((line) => line.trim() && !Object.hasOwn(owned, line.split("=")[0].trim()));
    const body = [...kept, ...Object.entries(owned).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n";
    writeAtomic(PLAN_KEEPER_ENV_PATH, body);
    return [];
  } catch {
    return [PLAN_KEEPER_ENV_PATH];
  }
}

function clampQuota(quota) {
  if (!quota || typeof quota !== "object") return quota;
  const h = Number(quota.handoffPct);
  const f = Number(quota.finalStopPct);
  if (Number.isFinite(h) && Number.isFinite(f) && f < h) quota.finalStopPct = h;
  return quota;
}

function readUserConfig(filePath) {
  if (!fs.existsSync(filePath)) return { data: null, error: null };
  try {
    return { data: JSON.parse(fs.readFileSync(filePath, "utf8")), error: null };
  } catch (err) {
    return { data: null, error: `Could not parse ${filePath}: ${err.message}. Showing defaults; saving will back up the damaged file first.` };
  }
}

export function getConfigRevision() {
  try {
    const st = fs.statSync(CONFIG_PATH);
    return `${Math.trunc(st.mtimeMs)}-${st.size}`;
  } catch {
    return "missing";
  }
}

function backupConfig(tag) {
  if (!fs.existsSync(CONFIG_PATH)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dst = `${CONFIG_PATH}.${tag}-${stamp}`;
  fs.copyFileSync(CONFIG_PATH, dst);
  return dst;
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
  if (Array.isArray(raw.rules) || (Number(raw.version) >= 2 && !raw.fromAntigravity && !raw.fromClaude)) {
    return {
      ...defaults,
      ...raw,
      decisionModel: { ...(defaults.decisionModel || {}), ...(raw.decisionModel || {}) },
      quota: mergeQuota(raw.quota, defaults.quota),
      rules: dedupeRules(Array.isArray(raw.rules) ? raw.rules : defaults.rules, iso)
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

export function loadConfigWithMeta() {
  const defaults = loadDefaults();
  const { data: userCfg, error: configError } = readUserConfig(CONFIG_PATH);
  const cfg = migrateLegacy(userCfg, defaults);
  cfg.decisionModel = readDecisionModel(cfg.decisionModel);
  cfg.quota = clampQuota(readPlanKeeperEnv(cfg.quota));
  return { config: cfg, configError, revision: getConfigRevision() };
}

export function loadConfig() {
  return loadConfigWithMeta().config;
}

export function saveConfigWithMeta(input, { expectedRevision } = {}) {
  const cur = readUserConfig(CONFIG_PATH);
  if (expectedRevision && !cur.error) {
    const actual = getConfigRevision();
    if (actual !== expectedRevision) {
      const err = new Error("Settings changed elsewhere; refresh before saving.");
      err.statusCode = 409;
      throw err;
    }
  }
  const backupPath = cur.error ? backupConfig("bad") : null;
  const defaults = loadDefaults();
  const next = migrateLegacy(input, defaults);
  clampQuota(next.quota);
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  writeAtomic(CONFIG_PATH, JSON.stringify(next, null, 2) + "\n");
  const warnings = [
    ...syncDecisionModel(next.decisionModel),
    ...syncPlanKeeperEnv(next.quota)
  ];
  return { config: next, warnings, revision: getConfigRevision(), backupPath };
}

export function saveConfig(input) {
  return saveConfigWithMeta(input).config;
}

export function resetConfigWithMeta() {
  const cur = readUserConfig(CONFIG_PATH);
  const backupPath = fs.existsSync(CONFIG_PATH) ? backupConfig(cur.error ? "bad" : "bak") : null;
  const defaults = loadDefaults();
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  writeAtomic(CONFIG_PATH, JSON.stringify(defaults, null, 2) + "\n");
  const warnings = [
    ...syncDecisionModel(defaults.decisionModel),
    ...syncPlanKeeperEnv(defaults.quota)
  ];
  return { config: defaults, warnings, revision: getConfigRevision(), backupPath };
}

export function resetConfig() {
  return resetConfigWithMeta().config;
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

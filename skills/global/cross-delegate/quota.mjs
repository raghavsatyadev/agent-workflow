import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.mjs";
import { discoverCatalog } from "./providers.mjs";

const CLAUDE_QUOTA_ENV = process.env.PLAN_KEEPER_QUOTA_FILE || path.join(os.homedir(), ".claude", "quota.env");
const CODEX_SESSIONS_DIR = path.join(os.homedir(), ".codex", "sessions");
const QUOTA_STATE_PATH = path.join(os.homedir(), ".agents", "cross-delegate-quota.json");
const HEALTH_STATE_PATH = path.join(os.homedir(), ".agents", "cross-delegate-health.json");
const STALE_SECONDS = 900;
const MIN_POLL_MS = 300_000; // never poll faster than 5 minutes

function readJsonSafe(filePath, fallback = {}) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function readClaudeQuotaEnv() {
  try {
    if (!fs.existsSync(CLAUDE_QUOTA_ENV)) return null;
    const raw = fs.readFileSync(CLAUDE_QUOTA_ENV, "utf8");
    const kv = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^(\w+)=(.*)$/);
      if (m) kv[m[1]] = m[2].trim();
    }
    const now = Math.floor(Date.now() / 1000);
    const updated = Number(kv.QUOTA_UPDATED || 0);
    const resets = Number(kv.QUOTA_RESETS || 0);
    const used5h = kv.QUOTA_PCT !== undefined && kv.QUOTA_PCT !== "" ? Number(kv.QUOTA_PCT) : null;
    const used7d = kv.QUOTA_WEEK_PCT !== undefined && kv.QUOTA_WEEK_PCT !== "" ? Number(kv.QUOTA_WEEK_PCT) : null;
    if (used5h === null || !Number.isFinite(used5h)) return null;
    const has7d = used7d !== null && Number.isFinite(used7d);
    const weekResets = Number(kv.QUOTA_WEEK_RESETS || 0);
    const reset5h = resets > 0 && now >= resets;
    const reset7d = weekResets > 0 && now >= weekResets;
    const eff5h = reset5h ? 0 : used5h;
    const eff7d = has7d ? (reset7d ? 0 : used7d) : null;
    const stale = updated > 0 && (now - updated) > STALE_SECONDS;
    const worstUsed = eff7d !== null ? Math.max(eff5h, eff7d) : eff5h;
    const buckets = [
      {
        id: "claude-5h",
        label: "5-hour",
        remainingPct: Math.max(0, 100 - eff5h),
        resetsAt: !reset5h && resets ? new Date(resets * 1000).toISOString() : null
      }
    ];
    if (eff7d !== null) {
      buckets.push({
        id: "claude-weekly",
        label: "Weekly",
        remainingPct: Math.max(0, 100 - eff7d),
        resetsAt: !reset7d && weekResets ? new Date(weekResets * 1000).toISOString() : null
      });
    }
    const tightest = buckets.reduce((a, b) => (b.remainingPct < a.remainingPct ? b : a), buckets[0]);
    return {
      remainingPct: Math.max(0, 100 - worstUsed),
      usedPct: worstUsed,
      used5hPct: eff5h,
      used7dPct: eff7d,
      resetsAt: tightest.resetsAt,
      buckets,
      stale,
      source: reset5h && !has7d ? "claude-quota-env-reset" : "claude-quota-env"
    };
  } catch {
    return null;
  }
}

function parseAgyUsageJson(parsed) {
  const groups = parsed?.command?.data?.groups;
  if (Array.isArray(groups)) {
    const gemini = groups.find((g) => /gemini/i.test(g.name || "")) || groups[0];
    const buckets = (gemini?.buckets || []).filter((b) => !b.disabled && typeof b.remaining_fraction === "number");
    if (buckets.length) {
      const normalized = buckets
        .map((b) => ({
          id: b.id || b.window,
          label: b.window === "5h" ? "5-hour" : b.window === "weekly" ? "Weekly" : (b.name || b.window),
          order: b.window === "5h" ? 0 : b.window === "weekly" ? 1 : 2,
          remainingPct: Math.max(0, Math.min(100, Math.round(b.remaining_fraction * 100))),
          resetsAt: b.reset_time || null
        }))
        .sort((a, b) => a.order - b.order);
      const tightest = normalized.reduce((a, b) => (b.remainingPct < a.remainingPct ? b : a), normalized[0]);
      return {
        remainingPct: tightest.remainingPct,
        resetsAt: tightest.resetsAt,
        buckets: normalized,
        source: "agy-usage-json"
      };
    }
  }
  const pct = parsed?.remainingPct ?? parsed?.remaining_pct ?? (
    typeof parsed?.usedPct === "number" ? 100 - parsed.usedPct :
    typeof parsed?.used_percentage === "number" ? 100 - parsed.used_percentage : null
  );
  if (typeof pct !== "number" || !Number.isFinite(pct)) return null;
  return {
    remainingPct: Math.max(0, Math.min(100, Math.round(pct))),
    resetsAt: parsed.resetsAt || parsed.resets_at || null,
    source: "agy-usage-json"
  };
}

function fetchAgyQuotaJson(timeoutMs = 8000) {
  const cleanEnv = { ...process.env };
  for (const k of Object.keys(cleanEnv)) {
    if (/^(ANTIGRAVITY_|AGY_|GEMINI_HOME)/.test(k)) delete cleanEnv[k];
  }
  return new Promise((resolve) => {
    execFile("agy", ["usage", "--json"], { timeout: timeoutMs, windowsHide: true, env: cleanEnv }, (err, stdout) => {
      if (err || !stdout) return resolve(null);
      try {
        resolve(parseAgyUsageJson(JSON.parse(stdout)));
      } catch {
        resolve(null);
      }
    });
  });
}

function readCodexSessionQuota() {
  try {
    if (!fs.existsSync(CODEX_SESSIONS_DIR)) return null;
    // Find the most recently modified .jsonl session log (passive local read, zero network calls)
    let latest = null;
    const walk = (dir, depth = 0) => {
      if (depth > 4) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, depth + 1);
        else if (e.name.endsWith(".jsonl")) {
          const mt = fs.statSync(p).mtimeMs;
          if (!latest || mt > latest.mt) latest = { p, mt };
        }
      }
    };
    walk(CODEX_SESSIONS_DIR);
    if (!latest) return null;
    const lines = fs.readFileSync(latest.p, "utf8").trim().split(/\r?\n/).reverse();
    for (const line of lines.slice(0, 200)) {
      if (!line.includes("rate_limits")) continue;
      try {
        const obj = JSON.parse(line);
        const rl = obj?.payload?.rate_limits || obj?.rate_limits;
        const p = rl?.primary;
        if (p && typeof p.used_percent === "number") {
          const s = rl?.secondary;
          const worstUsed = s && typeof s.used_percent === "number" ? Math.max(p.used_percent, s.used_percent) : p.used_percent;
          const resetsAt = typeof p.resets_in_seconds === "number" ? new Date(latest.mt + p.resets_in_seconds * 1000).toISOString() : null;
          if (resetsAt && Date.parse(resetsAt) <= Date.now()) {
            return { remainingPct: 100, usedPct: 0, resetsAt: null, stale: false, source: "codex-session-reset" };
          }
          const buckets = [
            { id: "codex-5h", label: "5-hour", remainingPct: Math.max(0, Math.round(100 - p.used_percent)), resetsAt }
          ];
          if (s && typeof s.used_percent === "number") {
            const sReset = typeof s.resets_in_seconds === "number" ? new Date(latest.mt + s.resets_in_seconds * 1000).toISOString() : null;
            buckets.push({ id: "codex-weekly", label: "Weekly", remainingPct: Math.max(0, Math.round(100 - s.used_percent)), resetsAt: sReset });
          }
          return {
            remainingPct: Math.max(0, Math.round(100 - worstUsed)),
            usedPct: Math.round(worstUsed),
            resetsAt,
            buckets,
            stale: (Date.now() - latest.mt) > STALE_SECONDS * 1000,
            source: "codex-session-log"
          };
        }
      } catch {}
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeSavedBuckets(entry, now) {
  if (!Array.isArray(entry.buckets) || !entry.buckets.length) return null;
  return entry.buckets.map((b) => {
    const expired = b.resetsAt && Date.parse(b.resetsAt) <= now;
    return expired ? { ...b, remainingPct: 100, resetsAt: null, resetElapsed: true } : b;
  });
}

function buildFromSaved(id, meta, planType, entry, now) {
  if (!entry || typeof entry.remainingPct !== "number") return null;
  const buckets = normalizeSavedBuckets(entry, now);
  let remainingPct = entry.remainingPct;
  let resetsAt = entry.resetsAt || null;
  if (buckets && buckets.length) {
    const tightest = buckets.reduce((a, b) => (b.remainingPct < a.remainingPct ? b : a), buckets[0]);
    remainingPct = tightest.remainingPct;
    resetsAt = tightest.resetsAt || null;
  } else if (resetsAt && Date.parse(resetsAt) <= now) {
    remainingPct = 100;
    resetsAt = null;
  }
  const fetchedAt = entry.fetchedAt || entry.updatedAt || null;
  return {
    provider: id,
    label: meta.label,
    planType,
    remainingPct,
    usedPct: 100 - remainingPct,
    resetsAt,
    buckets,
    fetchedAt,
    cached: true,
    stale: fetchedAt ? (now - fetchedAt) > STALE_SECONDS * 1000 : false,
    source: entry.source || "cached"
  };
}

export async function getQuotaSnapshot({ force = false } = {}) {
  const cfg = loadConfig();
  const catalog = await discoverCatalog();
  const saved = readJsonSafe(QUOTA_STATE_PATH, {});
  const health = readJsonSafe(HEALTH_STATE_PATH, {});
  const plans = cfg.quota?.providerPlans || {};
  const now = Date.now();
  const out = {};
  let savedDirty = false;

  const pollMin = Math.max(5, Number(cfg.quota?.pollIntervalMinutes ?? 10));
  if ((plans.antigravity || "windowed") === "windowed") {
    const prevAgy = saved.antigravity;
    // Adaptive interval: default 10 min; tighten to 5 min only when remaining < 25%.
    const intervalMs = (typeof prevAgy?.remainingPct === "number" && prevAgy.remainingPct < 25)
      ? MIN_POLL_MS
      : Math.max(MIN_POLL_MS, pollMin * 60_000);
    const lastAttempt = prevAgy?.lastAttemptAt || prevAgy?.updatedAt || 0;
    const agyFresh = !force && lastAttempt && (now - lastAttempt) < intervalMs;
    if (!agyFresh) {
      const liveAgy = await fetchAgyQuotaJson();
      if (liveAgy) {
        saved.antigravity = { ...liveAgy, fetchedAt: now, updatedAt: now, lastAttemptAt: now };
        savedDirty = true;
      } else {
        // Record attempt timestamp without overwriting the last good fetchedAt/values.
        saved.antigravity = { ...(prevAgy || {}), lastAttemptAt: now };
        savedDirty = true;
      }
    }
  }

  for (const [id, meta] of Object.entries(catalog)) {
    const planType = plans[id] || (id === "ollama" ? "unlimited" : "windowed");
    if (planType === "unlimited") {
      out[id] = {
        provider: id,
        label: meta.label,
        planType: "unlimited",
        remainingPct: 100,
        unlimited: true,
        online: id === "ollama" ? !!meta.online : true,
        source: "local-unlimited"
      };
      continue;
    }

    if (id === "claudeAgent") {
      const cq = readClaudeQuotaEnv();
      if (cq) {
        saved[id] = { ...cq, fetchedAt: now, updatedAt: now };
        savedDirty = true;
        out[id] = { provider: id, label: meta.label, planType, fetchedAt: now, ...cq };
        continue;
      }
    }

    if (id === "codex") {
      const cx = readCodexSessionQuota();
      if (cx) {
        saved[id] = { ...cx, fetchedAt: now, updatedAt: now };
        savedDirty = true;
        out[id] = { provider: id, label: meta.label, planType, fetchedAt: now, ...cx };
        continue;
      }
    }

    const fromSaved = buildFromSaved(id, meta, planType, saved[id], now);
    if (fromSaved) {
      out[id] = fromSaved;
    } else {
      out[id] = {
        provider: id,
        label: meta.label,
        planType,
        remainingPct: null,
        resetsAt: null,
        source: "unknown"
      };
    }
  }

  if (savedDirty) writeJsonSafe(QUOTA_STATE_PATH, saved);

  return { thresholdPct: cfg.quota?.minRemainingPct ?? 10, maxFailures: cfg.quota?.maxConsecutiveFailures ?? 2, providers: out, health };
}

export function recordQuota(provider, remainingPct, resetsAt = null, source = "agent") {
  const saved = readJsonSafe(QUOTA_STATE_PATH, {});
  saved[provider] = {
    remainingPct: Math.max(0, Math.min(100, Number(remainingPct))),
    resetsAt: resetsAt || null,
    updatedAt: Date.now(),
    source
  };
  writeJsonSafe(QUOTA_STATE_PATH, saved);
  return saved[provider];
}

export function recordHealth(provider, model, ok, reason = "") {
  const health = readJsonSafe(HEALTH_STATE_PATH, {});
  const key = `${provider}:${model}`;
  if (ok) {
    delete health[key];
  } else {
    const prev = health[key]?.consecutiveFailures || 0;
    health[key] = {
      provider,
      model,
      consecutiveFailures: prev + 1,
      lastReason: reason || "unresponsive",
      updatedAt: Date.now()
    };
  }
  writeJsonSafe(HEALTH_STATE_PATH, health);
  return health[key] || { provider, model, consecutiveFailures: 0 };
}

export async function checkRoute(leadProvider, targetProvider, targetModel = "") {
  const snap = await getQuotaSnapshot();
  const threshold = snap.thresholdPct;
  const lead = snap.providers[leadProvider] || { provider: leadProvider, remainingPct: null, planType: "unknown" };
  const target = snap.providers[targetProvider] || { provider: targetProvider, remainingPct: null, planType: "unknown" };

  const isLow = (p) => p.planType === "windowed" && typeof p.remainingPct === "number" && p.remainingPct < threshold;
  const leadLow = isLow(lead);
  const targetLow = isLow(target);

  const healthKey = `${targetProvider}:${targetModel}`;
  const failCount = snap.health[healthKey]?.consecutiveFailures || 0;
  const alternatives = Object.values(snap.providers)
    .filter((p) => p.provider !== targetProvider && (p.unlimited ? p.online !== false : !isLow(p)))
    .map((p) => ({ provider: p.provider, label: p.label, planType: p.planType, remainingPct: p.remainingPct }));

  if (targetModel && failCount >= snap.maxFailures) {
    return { status: "model_unresponsive", failCount, lead, target, targetModel, alternatives, action: "ask_user_switch_or_pause" };
  }
  if (leadLow && targetLow) {
    return { status: "both_low", threshold, lead, target, alternatives, action: "pause_with_plan_keeper_unless_user_insists" };
  }
  if (targetLow) {
    return { status: "implementer_low", threshold, lead, target, alternatives, action: "ask_user_switch_or_use_lead" };
  }
  return { status: "ok", threshold, lead, target };
}

if (process.argv[1] && path.basename(process.argv[1]) === "quota.mjs") {
  const [cmd, a, b, c, d] = process.argv.slice(2);
  if (cmd === "status" || !cmd) {
    console.log(JSON.stringify(await getQuotaSnapshot(), null, 2));
  } else if (cmd === "check" && a && b) {
    console.log(JSON.stringify(await checkRoute(a, b, c || ""), null, 2));
  } else if (cmd === "record" && a && b !== undefined) {
    console.log(JSON.stringify(recordQuota(a, Number(b), c || null), null, 2));
  } else if (cmd === "fail" && a && b) {
    console.log(JSON.stringify(recordHealth(a, b, false, c || "unresponsive"), null, 2));
  } else if (cmd === "ok" && a && b) {
    console.log(JSON.stringify(recordHealth(a, b, true), null, 2));
  } else {
    console.error("Usage: node quota.mjs [status | check <lead> <target> [model] | record <provider> <remainingPct> [resetsAt] | fail <provider> <model> [reason] | ok <provider> <model>]");
    process.exit(2);
  }
}

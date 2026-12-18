import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.mjs";
import { discoverCatalog } from "./providers.mjs";

const HOME_DIR = os.homedir();
const CLAUDE_QUOTA_ENV = process.env.PLAN_KEEPER_QUOTA_FILE || path.join(HOME_DIR, ".claude", "quota.env");
const CODEX_SESSIONS_DIR = path.join(HOME_DIR, ".codex", "sessions");
const QUOTA_STATE_PATH = path.join(HOME_DIR, ".agents", "cross-delegate-quota.json");
const HEALTH_STATE_PATH = path.join(HOME_DIR, ".agents", "cross-delegate-health.json");
const T3_CACHE_DIRS = process.env.T3_CACHES_DIR ? [process.env.T3_CACHES_DIR] : [
  path.join(HOME_DIR, ".t3", "caches"),
  path.join(HOME_DIR, "Library", "Application Support", "T3 Code", "caches"),
  path.join(HOME_DIR, "Library", "Caches", "T3 Code"),
  path.join(process.env.XDG_CONFIG_HOME || path.join(HOME_DIR, ".config"), "T3 Code", "caches"),
  path.join(process.env.XDG_CACHE_HOME || path.join(HOME_DIR, ".cache"), "T3 Code"),
  path.join(process.env.APPDATA || path.join(HOME_DIR, "AppData", "Roaming"), "t3-code", "caches"),
  path.join(HOME_DIR, "Library", "Application Support", "t3-code", "caches"),
  path.join(process.env.XDG_CONFIG_HOME || path.join(HOME_DIR, ".config"), "t3-code", "caches"),
  path.join(process.env.XDG_CACHE_HOME || path.join(HOME_DIR, ".cache"), "t3"),
];
const STALE_SECONDS = 900;
const MIN_POLL_MS = 300_000; // never poll faster than 5 minutes
// Conservative remaining-% rounding shared by every source (never overstate headroom).
const floorPct = (v) => Math.max(0, Math.min(100, Math.floor(v + 1e-9)));

function readJsonSafe(filePath, fallback = {}) {
  try { return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : fallback; }
  catch { return fallback; }
}

function writeJsonSafe(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function pickTightest(buckets) {
  const numeric = (buckets || []).filter((b) => typeof b.remainingPct === "number");
  return numeric.length ? numeric.reduce((a, b) => (b.remainingPct < a.remainingPct ? b : a), numeric[0]) : null;
}

// An elapsed window: a stale snapshot cannot prove it is healthy, so never fabricate 100% from it.
function elapsedBucket(base, stale) {
  return stale
    ? { ...base, remainingPct: null, resetsAt: null, expiredStale: true }
    : { ...base, remainingPct: 100, resetsAt: null, resetElapsed: true };
}

// Passive read of T3 Code's local provider cache (~/.t3/caches/<provider>.json or OS cache dir). No network, no credentials.
function readT3CacheQuota(providerId, now = Date.now()) {
  try {
    const filePath = T3_CACHE_DIRS
      .map((d) => path.join(d, `${providerId}.json`))
      .filter((p) => fs.existsSync(p))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    if (!filePath) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const all = parsed?.usageLimits?.windows;
    if (!Array.isArray(all) || !all.length) return null;
    const parsedAt = Date.parse(parsed?.usageLimits?.checkedAt || parsed?.checkedAt || "");
    const checkedAt = Number.isFinite(parsedAt) ? parsedAt : fs.statSync(filePath).mtimeMs;
    let windows = all.filter((w) => w && typeof w.usedPercent === "number" && Number.isFinite(w.usedPercent));
    if (providerId === "antigravity") {
      // Unused 3p-* windows must not distort Gemini quota (matches parseAgyUsageJson).
      const gemini = windows.filter((w) => /^gemini-/i.test(w.id || "") || /gemini/i.test(w.label || ""));
      if (gemini.length) windows = gemini;
    }
    if (!windows.length) return null;
    const stale = (now - checkedAt) > STALE_SECONDS * 1000;
    const buckets = windows
      .map((w) => {
        const is5h = w.kind === "session" || /5-?h|five_hour/i.test(w.id || w.label || "");
        const is7d = w.kind === "weekly" || /week|seven_day/i.test(w.id || w.label || "");
        const base = {
          id: w.id || w.label,
          label: is5h ? "5-hour" : is7d ? "Weekly" : (w.label || w.id || "Window"),
          order: is5h ? 0 : is7d ? 1 : 2
        };
        const resetMs = w.resetsAt ? Date.parse(w.resetsAt) : NaN;
        if (Number.isFinite(resetMs) && resetMs <= now) return elapsedBucket(base, stale);
        return {
          ...base,
          remainingPct: floorPct(100 - w.usedPercent),
          resetsAt: w.resetsAt || null
        };
      })
      .sort((a, b) => a.order - b.order);
    const tightest = pickTightest(buckets);
    return {
      remainingPct: tightest ? tightest.remainingPct : null,
      usedPct: tightest ? 100 - tightest.remainingPct : null,
      resetsAt: tightest ? tightest.resetsAt : null,
      buckets,
      updatedAt: checkedAt,
      fetchedAt: checkedAt,
      stale,
      source: "t3-cache"
    };
  } catch {
    return null;
  }
}

function readClaudeQuotaEnv(now = Date.now()) {
  try {
    if (!fs.existsSync(CLAUDE_QUOTA_ENV)) return null;
    const raw = fs.readFileSync(CLAUDE_QUOTA_ENV, "utf8");
    const kv = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^(\w+)=(.*)$/);
      if (m) kv[m[1]] = m[2].trim();
    }
    const nowS = Math.floor(now / 1000);
    const updated = Number(kv.QUOTA_UPDATED || 0);
    const resets = Number(kv.QUOTA_RESETS || 0);
    const used5h = kv.QUOTA_PCT !== undefined && kv.QUOTA_PCT !== "" ? Number(kv.QUOTA_PCT) : null;
    const used7d = kv.QUOTA_WEEK_PCT !== undefined && kv.QUOTA_WEEK_PCT !== "" ? Number(kv.QUOTA_WEEK_PCT) : null;
    if (used5h === null || !Number.isFinite(used5h)) return null;
    const has7d = used7d !== null && Number.isFinite(used7d);
    const weekResets = Number(kv.QUOTA_WEEK_RESETS || 0);
    // Keep the file's real timestamp: never stamp "now" onto an old reading.
    const updatedAt = updated > 0 ? updated * 1000 : fs.statSync(CLAUDE_QUOTA_ENV).mtimeMs;
    const stale = (now - updatedAt) > STALE_SECONDS * 1000;
    const reset5h = resets > 0 && nowS >= resets;
    const reset7d = weekResets > 0 && nowS >= weekResets;
    const mk = (id, label, used, resetEpoch, elapsed, order) => {
      const base = { id, label, order };
      if (elapsed) return elapsedBucket(base, stale);
      return {
        ...base,
        remainingPct: floorPct(100 - used),
        resetsAt: resetEpoch ? new Date(resetEpoch * 1000).toISOString() : null
      };
    };
    const buckets = [mk("claude-5h", "5-hour", used5h, resets, reset5h, 0)];
    if (has7d) buckets.push(mk("claude-weekly", "Weekly", used7d, weekResets, reset7d, 1));
    const tightest = pickTightest(buckets);
    const usedOf = (b) => (typeof b.remainingPct === "number" ? 100 - b.remainingPct : null);
    return {
      remainingPct: tightest ? tightest.remainingPct : null,
      usedPct: tightest ? 100 - tightest.remainingPct : null,
      used5hPct: usedOf(buckets[0]),
      used7dPct: has7d ? usedOf(buckets[1]) : null,
      resetsAt: tightest ? tightest.resetsAt : null,
      buckets,
      updatedAt,
      fetchedAt: updatedAt,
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
          remainingPct: floorPct(b.remaining_fraction * 100),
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
    remainingPct: floorPct(pct),
    resetsAt: parsed.resetsAt || parsed.resets_at || null,
    source: "agy-usage-json"
  };
}

function fetchAgyQuotaJson(timeoutMs = 8000) {
  const cleanEnv = { ...process.env };
  const dummySsh = Boolean(cleanEnv.ANTIGRAVITY_AGENT) || /^(127\.0\.0\.1|::1)\s/.test(cleanEnv.SSH_CONNECTION || "");
  for (const k of Object.keys(cleanEnv)) {
    if (/^(ANTIGRAVITY_|AGY_|GEMINI_HOME)/.test(k) || (dummySsh && /^SSH_(CONNECTION|CLIENT|TTY)$/.test(k))) {
      delete cleanEnv[k];
    }
  }
  if (process.platform !== "win32") {
    const dirs = (cleanEnv.PATH || "").split(path.delimiter).filter(Boolean);
    for (const extra of [path.join(HOME_DIR, ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"]) {
      if (!dirs.includes(extra)) dirs.push(extra);
    }
    cleanEnv.PATH = dirs.join(path.delimiter);
  }
  return new Promise((resolve) => {
    execFile("agy", ["usage", "--json"], { timeout: timeoutMs, windowsHide: true, env: cleanEnv }, (err, stdout) => {
      if (err || !stdout) return resolve(null);
      try { resolve(parseAgyUsageJson(JSON.parse(stdout))); } catch { resolve(null); }
    });
  });
}

function readCodexSessionQuota(now = Date.now()) {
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
          const stale = (now - latest.mt) > STALE_SECONDS * 1000;
          const mk = (id, label, order, w) => {
            const resetMs = typeof w.resets_in_seconds === "number" ? latest.mt + w.resets_in_seconds * 1000 : null;
            const base = { id, label, order };
            if (resetMs !== null && resetMs <= now) return elapsedBucket(base, stale);
            return {
              ...base,
              remainingPct: floorPct(100 - w.used_percent),
              resetsAt: resetMs !== null ? new Date(resetMs).toISOString() : null
            };
          };
          const buckets = [mk("codex-5h", "5-hour", 0, p)];
          if (s && typeof s.used_percent === "number") buckets.push(mk("codex-weekly", "Weekly", 1, s));
          const tightest = pickTightest(buckets);
          return {
            remainingPct: tightest ? tightest.remainingPct : null,
            usedPct: tightest ? 100 - tightest.remainingPct : null,
            resetsAt: tightest ? tightest.resetsAt : null,
            buckets,
            updatedAt: latest.mt,
            fetchedAt: latest.mt,
            stale,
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

function normalizeSavedBuckets(entry, now, stale) {
  if (!Array.isArray(entry.buckets) || !entry.buckets.length) return null;
  return entry.buckets.map((b) => {
    const expired = Boolean((b.resetElapsed && stale) || (b.resetsAt && Date.parse(b.resetsAt) <= now));
    return expired ? elapsedBucket(b, stale) : b;
  });
}

function buildFromSaved(id, meta, planType, entry, now) {
  if (!entry) return null;
  const hasBuckets = Array.isArray(entry.buckets) && entry.buckets.length > 0;
  if (typeof entry.remainingPct !== "number" && !hasBuckets) return null;
  const fetchedAt = entry.fetchedAt || entry.updatedAt || null;
  const stale = fetchedAt ? (now - fetchedAt) > STALE_SECONDS * 1000 : true;
  const buckets = normalizeSavedBuckets(entry, now, stale);
  let remainingPct = typeof entry.remainingPct === "number" ? entry.remainingPct : null;
  let resetsAt = entry.resetsAt || null;
  if (buckets && buckets.length) {
    // All buckets expired-and-stale: surface null (stale) rather than silently hiding the provider.
    const tightest = pickTightest(buckets);
    remainingPct = tightest ? tightest.remainingPct : null;
    resetsAt = tightest ? tightest.resetsAt : null;
  } else if (resetsAt && Date.parse(resetsAt) <= now) {
    remainingPct = stale ? null : 100;
    resetsAt = null;
  }
  return {
    provider: id,
    label: meta.label,
    planType,
    remainingPct,
    usedPct: remainingPct === null ? null : 100 - remainingPct,
    ...(entry.used5hPct !== undefined ? { used5hPct: entry.used5hPct } : {}),
    ...(entry.used7dPct !== undefined ? { used7dPct: entry.used7dPct } : {}),
    resetsAt,
    buckets,
    fetchedAt,
    updatedAt: entry.updatedAt || fetchedAt,
    cached: !entry.live,
    stale,
    source: entry.source || "cached"
  };
}

// Candidate ordering: newest reading wins; on a tie prefer live CLI > t3-cache > local files > saved.
const ORIGIN_RANK = { live: 0, t3: 1, local: 2, saved: 3 };
const candidateTime = (c) => c.updatedAt || c.fetchedAt || 0;

function pickCandidate(cands) {
  return [...cands].sort((a, b) =>
    candidateTime(b) - candidateTime(a)
    || ORIGIN_RANK[a.origin] - ORIGIN_RANK[b.origin]
  )[0] || null;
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
  const dirtyKeys = new Set();
  let liveAgyCandidate = null;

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
        liveAgyCandidate = { ...liveAgy, fetchedAt: now, updatedAt: now, lastAttemptAt: now, origin: "live", live: true };
      } else {
        // Record attempt timestamp without overwriting the last good fetchedAt/values.
        saved.antigravity = { ...(prevAgy || {}), lastAttemptAt: now };
        savedDirty = true;
        dirtyKeys.add("antigravity");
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

    // Collect every source's reading; the newest wins. Sources keep their true timestamps, so a
    // manual `record` (stamped now) is never clobbered by an older file and staleness stays truthful.
    const cands = [];
    const prev = saved[id];
    // Local files (claude env, codex log) are re-read live with true timestamps; a legacy saved copy must not outrank t3-cache.
    const LIVE_LOCAL_SOURCES = ["claude-quota-env", "claude-quota-env-reset", "codex-session-log"];
    if (prev && (prev.fetchedAt || prev.updatedAt) && !LIVE_LOCAL_SOURCES.includes(prev.source)
      && (typeof prev.remainingPct === "number" || (Array.isArray(prev.buckets) && prev.buckets.length > 0))) {
      cands.push({ ...prev, origin: "saved" });
    }
    const addLocal = (origin, c) => { if (c) cands.push({ ...c, origin, live: true }); };
    addLocal("t3", readT3CacheQuota(id, now));
    if (id === "antigravity" && liveAgyCandidate) cands.push(liveAgyCandidate);
    if (id === "claudeAgent") addLocal("local", readClaudeQuotaEnv(now));
    if (id === "codex") addLocal("local", readCodexSessionQuota(now));

    const winner = pickCandidate(cands);
    if (winner && winner.origin !== "saved") {
      const { origin, live, stale, cached, ...persist } = winner;
      if (id === "antigravity") {
        const attempt = Math.max(winner.lastAttemptAt || 0, prev?.lastAttemptAt || 0);
        if (attempt) persist.lastAttemptAt = attempt;
      }
      saved[id] = persist;
      savedDirty = true;
      dirtyKeys.add(id);
    }
    const fromSaved = winner ? buildFromSaved(id, meta, planType, winner, now) : null;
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

  // Re-read before writing: other agents may have recorded quota while we awaited; merge only our keys.
  if (savedDirty) {
    const latest = readJsonSafe(QUOTA_STATE_PATH, {});
    for (const k of dirtyKeys) latest[k] = saved[k];
    writeJsonSafe(QUOTA_STATE_PATH, latest);
  }

  return { thresholdPct: cfg.quota?.minRemainingPct ?? 10, maxFailures: cfg.quota?.maxConsecutiveFailures ?? 2, providers: out, health };
}

export function recordQuota(provider, remainingPct, resetsAt = null, source = "agent") {
  const saved = readJsonSafe(QUOTA_STATE_PATH, {});
  saved[provider] = { remainingPct: Math.max(0, Math.min(100, Number(remainingPct))), resetsAt: resetsAt || null, updatedAt: Date.now(), source };
  writeJsonSafe(QUOTA_STATE_PATH, saved);
  return saved[provider];
}

export function recordHealth(provider, model, ok, reason = "") {
  const health = readJsonSafe(HEALTH_STATE_PATH, {});
  const key = `${provider}:${model}`;
  if (ok) delete health[key];
  else health[key] = { provider, model, consecutiveFailures: (health[key]?.consecutiveFailures || 0) + 1, lastReason: reason || "unresponsive", updatedAt: Date.now() };
  writeJsonSafe(HEALTH_STATE_PATH, health);
  return health[key] || { provider, model, consecutiveFailures: 0 };
}

export async function checkRoute(leadProvider, targetProvider, targetModel = "") {
  const snap = await getQuotaSnapshot();
  const threshold = snap.thresholdPct;
  const lead = snap.providers[leadProvider] || { provider: leadProvider, remainingPct: null, planType: "unknown" };
  const target = snap.providers[targetProvider] || { provider: targetProvider, remainingPct: null, planType: "unknown" };

  const sessionRemaining = (p) => {
    if (Array.isArray(p.buckets) && p.buckets.length) {
      const b5h = p.buckets.find((b) => b.order === 0 || /5-?h|five_hour|session/i.test(`${b.id || ""} ${b.label || ""}`));
      return b5h && typeof b5h.remainingPct === "number" ? b5h.remainingPct : null;
    }
    return typeof p.remainingPct === "number" ? p.remainingPct : null;
  };
  const isLow = (p) => {
    const rem = sessionRemaining(p);
    return p.planType === "windowed" && typeof rem === "number" && rem <= threshold;
  };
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
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === "status" || !cmd) console.log(JSON.stringify(await getQuotaSnapshot(), null, 2));
  else if (cmd === "check" && a && b) console.log(JSON.stringify(await checkRoute(a, b, c || ""), null, 2));
  else if (cmd === "record" && a && b !== undefined) console.log(JSON.stringify(recordQuota(a, Number(b), c || null), null, 2));
  else if (cmd === "fail" && a && b) console.log(JSON.stringify(recordHealth(a, b, false, c || "unresponsive"), null, 2));
  else if (cmd === "ok" && a && b) console.log(JSON.stringify(recordHealth(a, b, true), null, 2));
  else {
    console.error("Usage: node quota.mjs [status | check <lead> <target> [model] | record <provider> <remainingPct> [resetsAt] | fail <provider> <model> [reason] | ok <provider> <model>]");
    process.exit(2);
  }
}

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RUNS_LOG_PATH = path.join(os.homedir(), ".agents", "cross-delegate-runs.jsonl");
const LOCAL_USAGE_LOG = path.join(os.homedir(), ".local-model", "usage.log");

// Approximate blended $/1M tokens used only for relative savings estimates vs. hard frontier.
const COST_PER_M = {
  "claude-opus-5-6": 18.0, // assumed same as 5.5
  "claude-opus-5-5": 18.0,
  "claude-sonnet-5-6": 4.5, // assumed same as 5.5
  "claude-sonnet-5-5": 4.5,
  "claude-haiku-5-5": 1.0,
  "claude-fable-5-2": 6.0,
  "gemini-4-neon": 10.0,
  "gemini-4-carbon": 5.0,
  "gemini-helium": 1.5, // same list price as Hydrogen
  "gemini-4-hydrogen": 1.5,
  "gpt-5.4": 10.0,
  "gpt-5.4-mini": 1.5,
  "o4-mini": 2.0,
  "codex-mini": 1.5
};

const BASELINE_COST_PER_M = 18.0; // Frontier hard baseline (e.g. Opus)
const DEFAULT_TOKENS_BY_TIER = { trivial: 15000, easy: 45000, medium: 120000, hard: 250000 };
const TIER_NAMES = new Set(Object.keys(DEFAULT_TOKENS_BY_TIER));

function formatModelLabel(provider, model, tier) {
  const m = String(model || "").trim();
  if (!m) return `${provider} (${tier || "unknown"} tier)`;
  if (TIER_NAMES.has(m.toLowerCase())) return `${provider} (${m.toLowerCase()} tier)`;
  return m;
}

function modelCostPerM(provider, model) {
  if (provider === "ollama") return 0;
  return COST_PER_M[model] ?? 4.5;
}

export function logRun({ lead, target, tier = "medium", model = "", tokens = 0 }) {
  const estTokens = Number(tokens) > 0 ? Number(tokens) : (DEFAULT_TOKENS_BY_TIER[tier] || 80000);
  const safeModel = formatModelLabel(target, model, tier);
  const actualCost = (estTokens / 1e6) * modelCostPerM(target, safeModel);
  const baselineCost = (estTokens / 1e6) * BASELINE_COST_PER_M;
  const entry = {
    ts: Date.now(),
    lead,
    target,
    tier,
    model: safeModel,
    tokens: estTokens,
    estCostUsd: Number(actualCost.toFixed(4)),
    estSavedUsd: Number(Math.max(0, baselineCost - actualCost).toFixed(4))
  };
  fs.mkdirSync(path.dirname(RUNS_LOG_PATH), { recursive: true });
  fs.appendFileSync(RUNS_LOG_PATH, JSON.stringify(entry) + "\n", "utf8");
  return entry;
}

function readRuns(sinceMs) {
  try {
    if (!fs.existsSync(RUNS_LOG_PATH)) return [];
    const lines = fs.readFileSync(RUNS_LOG_PATH, "utf8").trim().split(/\r?\n/).filter(Boolean);
    const out = [];
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj.ts >= sinceMs) out.push(obj);
      } catch {}
    }
    return out;
  } catch {
    return [];
  }
}

const RENAMED_TOOLS = { "nimble-ask": "lm-ask", "lm-enforce": "tool-guard", "lm-session": "session-size" };

// Bytes kept out of the frontier context by one usage.log row (same rule as lm-savings.mjs / register.js):
// lm-gate saves input minus its summary; lm-ask, lm-compress, lm-rank and jgl save their input on a valid
// hit; routing, loop and guard rows only steer, so they save nothing.
function savedBytes(tool, bytesIn, result) {
  const res = String(result || "").trim();
  if (tool === "lm-gate") return Math.max(0, bytesIn - (Number(res.split(" ").pop()) || 0));
  if (!["lm-ask", "lm-compress", "lm-rank", "jgl"].includes(tool)) return 0;
  if (!res || /^(failed|error|timeout|none)\b/i.test(res)) return 0;
  if ((tool === "jgl" || tool === "lm-rank") && !(Number(res.split(" ")[0]) > 0)) return 0;
  return bytesIn;
}

function readLocalModelSavings(sinceMs) {
  try {
    if (!fs.existsSync(LOCAL_USAGE_LOG)) return { calls: 0, savedTokens: 0, estSavedUsd: 0, events: [] };
    const lines = fs.readFileSync(LOCAL_USAGE_LOG, "utf8").trim().split(/\r?\n/).filter(Boolean);
    let calls = 0;
    let savedChars = 0;
    const events = [];
    for (const line of lines) {
      const parts = line.split("\t");
      const ts = Date.parse(parts[0]);
      if (Number.isFinite(ts) && ts < sinceMs) continue;
      if (parts.length < 5) continue;
      const tool = RENAMED_TOOLS[parts[1]] || parts[1];
      const chars = savedBytes(tool, Number(parts[3]) || 0, parts[4]);
      if (chars > 0) {
        calls += 1;
        savedChars += chars;
        if (Number.isFinite(ts)) events.push({ ts, tokens: Math.max(1, Math.round(chars / 4)) });
      }
    }
    const savedTokens = Math.round(savedChars / 4);
    const estSavedUsd = Number(((savedTokens / 1e6) * BASELINE_COST_PER_M).toFixed(2));
    return { calls, savedTokens, estSavedUsd, events };
  } catch {
    return { calls: 0, savedTokens: 0, estSavedUsd: 0, events: [] };
  }
}

export function getStats(range = "7d") {
  const now = Date.now();
  const rangeMs = range === "24h" ? 86400_000 : range === "30d" ? 30 * 86400_000 : range === "all" ? now : 7 * 86400_000;
  const sinceMs = range === "all" ? 0 : now - rangeMs;
  const runs = readRuns(sinceMs);
  const localSavings = readLocalModelSavings(sinceMs);

  const bucketCount = range === "24h" ? 24 : range === "30d" ? 30 : 14;
  const earliestTs = [runs[0]?.ts, localSavings.events?.[0]?.ts].filter((t) => typeof t === "number" && t > 0);
  const effectiveSpan = range === "all"
    ? (earliestTs.length ? Math.max(86400_000, now - Math.min(...earliestTs)) : 7 * 86400_000)
    : rangeMs;
  const stepMs = effectiveSpan / bucketCount;
  const startMs = now - effectiveSpan;

  const series = Array.from({ length: bucketCount }, (_, i) => ({
    ts: Math.round(startMs + i * stepMs),
    byProvider: {},
    savedUsd: 0,
    tokens: 0,
    runs: 0
  }));

  const byModel = {};
  const byProvider = {};
  let totalTokens = 0;
  let totalCostUsd = 0;
  let totalSavedUsd = 0;
  let nonHardRuns = 0;

  for (const r of runs) {
    totalTokens += r.tokens || 0;
    totalCostUsd += r.estCostUsd || 0;
    totalSavedUsd += r.estSavedUsd || 0;
    if (r.tier !== "hard") nonHardRuns += 1;

    const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor((r.ts - startMs) / stepMs)));
    const b = series[idx];
    b.runs += 1;
    b.tokens += r.tokens || 0;
    b.savedUsd += r.estSavedUsd || 0;
    b.byProvider[r.target] = (b.byProvider[r.target] || 0) + (r.tokens || 0);

    const modelLabel = formatModelLabel(r.target, r.model, r.tier);
    const mk = `${r.target}:${modelLabel}`;
    if (!byModel[mk]) byModel[mk] = { provider: r.target, model: modelLabel, runs: 0, tokens: 0, costUsd: 0, savedUsd: 0 };
    byModel[mk].runs += 1;
    byModel[mk].tokens += r.tokens || 0;
    byModel[mk].costUsd += r.estCostUsd || 0;
    byModel[mk].savedUsd += r.estSavedUsd || 0;

    if (!byProvider[r.target]) byProvider[r.target] = { provider: r.target, runs: 0, tokens: 0, costUsd: 0, savedUsd: 0 };
    byProvider[r.target].runs += 1;
    byProvider[r.target].tokens += r.tokens || 0;
    byProvider[r.target].costUsd += r.estCostUsd || 0;
    byProvider[r.target].savedUsd += r.estSavedUsd || 0;
  }

  for (const ev of localSavings.events || []) {
    const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor((ev.ts - startMs) / stepMs)));
    series[idx].byProvider.ollama = (series[idx].byProvider.ollama || 0) + ev.tokens;
  }
  if (localSavings.savedTokens > 0) {
    const o = byProvider.ollama || (byProvider.ollama = { provider: "ollama", runs: 0, tokens: 0, costUsd: 0, savedUsd: 0 });
    o.runs += localSavings.calls;
    o.tokens += localSavings.savedTokens;
    o.savedUsd += localSavings.estSavedUsd;
  }

  const breakdown = Object.values(byModel).sort((a, b) => b.tokens - a.tokens);
  return {
    range,
    totalRuns: runs.length,
    totalTokens: totalTokens + localSavings.savedTokens,
    totalCostUsd: Number(totalCostUsd.toFixed(2)),
    totalSavedUsd: Number((totalSavedUsd + localSavings.estSavedUsd).toFixed(2)),
    routingSavedUsd: Number(totalSavedUsd.toFixed(2)),
    frontierPreservedPct: runs.length ? Math.round((nonHardRuns / runs.length) * 100) : (localSavings.calls ? 100 : 0),
    localSavings: { calls: localSavings.calls, savedTokens: localSavings.savedTokens, estSavedUsd: localSavings.estSavedUsd },
    byProvider: Object.values(byProvider).sort((a, b) => b.tokens - a.tokens),
    breakdown,
    series
  };
}

if (process.argv[1] && path.basename(process.argv[1]) === "stats.mjs") {
  const [cmd, a, b, c, d, e] = process.argv.slice(2);
  if (cmd === "log" && a && b) {
    console.log(JSON.stringify(logRun({ lead: a, target: b, tier: c || "medium", model: d || "", tokens: Number(e || 0) }), null, 2));
  } else {
    console.log(JSON.stringify(getStats(cmd === "get" ? (a || "7d") : (cmd || "7d")), null, 2));
  }
}

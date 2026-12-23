#!/usr/bin/env node
// plan-keeper native Antigravity hook adapter (cross-platform: Windows cmd /c, macOS/Linux sh -c).
// Usage: node scripts/agy-plan-hook.mjs <session-start|pre-invocation|stop>
// Shares one canonical plan location across all agents (Claude Code, Antigravity, Codex, Cursor): .agents/PLAN.md.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const hook = process.argv[2] || "";
const MAX_LINES = 150;
const PLAN_LIMIT = 60; // warn at session start when PLAN.md is longer
const HIST_MAX = 150, HIST_KEEP = 100; // HISTORY.md over HIST_MAX lines: older lines move to .history-archive.md
const emit = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

let input = {};
try {
  if (!process.stdin.isTTY) {
    const raw = fs.readFileSync(0, "utf8").trim();
    if (raw) input = JSON.parse(raw);
  }
} catch {
  emit({});
  process.exit(0);
}

const workCwd = input.cwd || input.workspacePaths?.[0] || process.cwd();

function git(dir, ...args) {
  try {
    return execFileSync("git", args, {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 4000,
      maxBuffer: 16 * 1024 * 1024,
    }).trim();
  } catch {
    return "";
  }
}

// Resolve git worktree root AND main checkout root. Each worktree keeps its own .agents/PLAN.md;
// DECISIONS.md and HISTORY.md are shared (linked into the worktree's .agents/ by link-agent-files.sh,
// else read from the main checkout's .agents/).
const wtRoot = git(workCwd, "rev-parse", "--show-toplevel") || workCwd;
let mainRoot = wtRoot;
const commonDir = git(wtRoot, "rev-parse", "--git-common-dir");
if (commonDir) {
  const resolvedCommon = path.resolve(wtRoot, commonDir);
  if (path.basename(resolvedCommon) === ".git") mainRoot = path.dirname(resolvedCommon);
}

// Always use .agents/; auto-migrate legacy .claude/ plan files if present (never overwrite).
const dir = path.join(wtRoot, ".agents");
const rel = ".agents";
const legacyDir = path.join(wtRoot, ".claude");
const inWorktree = path.resolve(wtRoot) !== path.resolve(mainRoot);
const LEGACY_ENTRIES = [
  "PLAN.md", "DECISIONS.md", "HISTORY.md", ".history-archive.md", "plan-archive",
  ".PLAN.md.bak", ".last-ask", ".last-prompt", ".turn", ".turn-start", ".plan-pending", ".plan-agy.log",
];
if (["PLAN.md", "DECISIONS.md", "HISTORY.md"].some((f) => fs.existsSync(path.join(legacyDir, f)))) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of LEGACY_ENTRIES) {
      const src = path.join(legacyDir, f);
      const dst = path.join(dir, f);
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        try { fs.renameSync(src, dst); } catch {}
      }
    }
  } catch {}
}

const shared = (name) => {
  const local = path.join(dir, name);
  return fs.existsSync(local) || !inWorktree ? local : path.join(mainRoot, ".agents", name);
};
const fmt = (p) => p.replace(/\\/g, "/");
const planPath = path.join(dir, "PLAN.md");
const decPath = shared("DECISIONS.md");
const decRel = decPath === path.join(dir, "DECISIONS.md") ? `${rel}/DECISIONS.md` : fmt(decPath);
const histPath = shared("HISTORY.md");
// Own file: plan-hook.sh/.ps1 (Claude) write a different fingerprint format to ".turn-start".
// Keyed by conversation so parallel sessions in one checkout never clobber each other's baseline.
const sid = String(input.conversationId || input.sessionId || "").replace(/[^\w.-]/g, "").slice(0, 64);
const tstatePath = path.join(dir, sid ? `.turn-start-agy-${sid}` : ".turn-start-agy");

// PLAN.md lines with the Log section cut to its first 2 entries (140 chars each) plus a count line.
function trimPlanLog(all) {
  const out = [];
  let inLog = false, n = 0;
  const flush = () => { if (inLog && n > 2) out.push(`- ... (+${n - 2} older log entries in .agents/PLAN.md)`); };
  for (let l of all) {
    if (l.startsWith("## ")) { flush(); inLog = /^## Log/.test(l); n = 0; out.push(l); continue; }
    if (inLog && l.startsWith("- ")) {
      n++;
      if (n <= 2) out.push(l.length > 140 ? l.slice(0, 137) + "..." : l);
      continue;
    }
    if (inLog && n > 2) continue;
    out.push(l);
  }
  flush();
  return out;
}

const inGit = () => Boolean(git(wtRoot, "rev-parse", "--is-inside-work-tree"));
const fingerprint = () => {
  const excl = [":!.claude", ":!.agents/PLAN.md", ":!.agents/DECISIONS.md", ":!.agents/HISTORY.md", ":!.agents/plan-archive", ":!.agents/.*"];
  const text = [
    git(wtRoot, "rev-parse", "HEAD"),
    git(wtRoot, "status", "--porcelain", "--", ".", ...excl),
    git(wtRoot, "diff", "--", ".", ...excl),
  ].join("\n");
  return createHash("sha1").update(text).digest("hex");
};
const workDone = () => {
  if (!fs.existsSync(tstatePath) || !inGit()) return false;
  try {
    return fingerprint() !== fs.readFileSync(tstatePath, "utf8").trim();
  } catch {
    return false;
  }
};
const planTouched = () => {
  try {
    return fs.statSync(planPath).mtimeMs > fs.statSync(tstatePath).mtimeMs;
  } catch {
    return false;
  }
};
const inject = (text) => emit({ injectSteps: [{ systemMessage: { systemMessage: text } }] });

// Passive Antigravity quota handoff: local files only (T3 Code cache + cross-delegate state), no network, no credentials.
const QUOTA_STALE_MS = 900_000;
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };

function findT3CacheFile(fileName) {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming");
  const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const dirs = process.env.T3_CACHES_DIR
    ? [process.env.T3_CACHES_DIR]
    : [
        path.join(home, ".t3", "caches"),
        path.join(appData, "T3 Code", "caches"),
        path.join(appData, "t3-code", "caches"),
        path.join(localAppData, "t3-code", "caches"),
        path.join(home, "Library", "Application Support", "T3 Code", "caches"),
        path.join(home, "Library", "Caches", "T3 Code"),
        path.join(home, "Library", "Application Support", "t3-code", "caches"),
        path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "T3 Code", "caches"),
        path.join(process.env.XDG_CACHE_HOME || path.join(home, ".cache"), "T3 Code"),
        path.join(process.env.XDG_CACHE_HOME || path.join(home, ".cache"), "t3"),
      ];
  let best = "";
  let bestMt = -1;
  for (const d of dirs) {
    const p = path.join(d, fileName);
    try {
      const mt = fs.statSync(p).mtimeMs;
      if (mt > bestMt) {
        best = p;
        bestMt = mt;
      }
    } catch {}
  }
  return best || path.join(dirs[0], fileName);
}

function agyQuotaWindows(now) {
  const home = os.homedir();
  const cachePath = findT3CacheFile("antigravity.json");
  const is5h = (w) => {
    const t = `${w.id || ""} ${w.label || ""}`;
    if (w.kind === "weekly" || /week|seven_day/i.test(t)) return false;
    return w.kind === "session" || /5-?h|five_hour/i.test(t);
  };
  const sources = [];
  const t3 = readJson(cachePath);
  let all = (t3?.usageLimits?.windows || []).filter((w) => w && typeof w.usedPercent === "number" && Number.isFinite(w.usedPercent));
  const gemini = all.filter((w) => /^gemini-/i.test(w.id || "") || /gemini/i.test(w.label || ""));
  if (gemini.length) all = gemini;
  const sessionWins = all.filter(is5h);
  if (sessionWins.length) {
    let at = Date.parse(t3.usageLimits.checkedAt || t3.checkedAt || "");
    if (!Number.isFinite(at)) { try { at = fs.statSync(cachePath).mtimeMs; } catch { at = 0; } }
    sources.push({ at, wins: sessionWins.map((w) => ({ id: "5h", label: "5-hour", used: Math.ceil(w.usedPercent), resets: Date.parse(w.resetsAt || "") })) });
  }
  const sv = readJson(path.join(home, ".agents", "cross-delegate-quota.json"))?.antigravity;
  const svAt = Number(sv?.fetchedAt || sv?.updatedAt || 0);
  if (svAt) {
    // A manual `quota.mjs record antigravity <pct> <resetsAt>` has no buckets: treat it as the 5-hour window.
    const svBuckets = Array.isArray(sv.buckets) && sv.buckets.length ? sv.buckets
      : typeof sv.remainingPct === "number" && Number.isFinite(sv.remainingPct)
        ? [{ id: "5h", label: "5-hour", remainingPct: sv.remainingPct, resetsAt: sv.resetsAt || null }] : [];
    const wins = svBuckets
      .filter((b) => b && typeof b.remainingPct === "number" && Number.isFinite(b.remainingPct) && is5h(b))
      .map((b) => {
        const parsed = b.resetsAt ? Date.parse(b.resetsAt) : null;
        return { id: "5h", label: "5-hour", used: Math.ceil(100 - b.remainingPct), resets: b.resetsAt ? parsed : null };
      })
      .filter((w) => w.resets === null || (Number.isFinite(w.resets) && w.resets > now));
    if (wins.length) sources.push({ at: svAt, wins });
  }
  const best = sources.sort((a, b) => b.at - a.at)[0];
  if (!best || now - best.at > QUOTA_STALE_MS) return [];
  return best.wins.filter((w) => w.resets === null || (Number.isFinite(w.resets) && w.resets > now));
}

// Returns a message to inject (pre-invocation) or a continue reason (stop), once per window and tier; else null.
function checkAgyQuotaHandoff(hookName, input, planPath, histPath, decPath) {
  if (process.env.PLAN_KEEPER_QUOTA === "0") return null;
  const home = os.homedir();
  const cfg = readJson(path.join(home, ".agents", "cross-delegate.json"))?.quota || {};
  if (cfg.pauseWithPlanKeeper === false) return null;
  if (cfg.providerPlans?.antigravity !== undefined && cfg.providerPlans.antigravity !== "windowed") return null;
  const pk = {};
  try {
    for (const l of fs.readFileSync(path.join(home, ".plan-keeper.env"), "utf8").split(/\r?\n/)) {
      const m = l.match(/^(PLAN_KEEPER_\w+)=(.*)$/);
      if (m) pk[m[1]] = m[2].trim();
    }
  } catch {}
  const num = (...vals) => { for (const v of vals) { if (v != null && String(v).trim() !== "" && Number.isFinite(Number(v))) return Number(v); } return null; };
  const at1 = num(process.env.PLAN_KEEPER_QUOTA_HANDOFF, pk.PLAN_KEEPER_QUOTA_HANDOFF, cfg.handoffPct,
    typeof cfg.minRemainingPct === "number" && Number.isFinite(cfg.minRemainingPct) ? 100 - cfg.minRemainingPct : undefined) ?? 90;
  const at2 = num(process.env.PLAN_KEEPER_QUOTA_FINAL, pk.PLAN_KEEPER_QUOTA_FINAL, cfg.finalStopPct) ?? 95;
  const now = Date.now();
  const win = agyQuotaWindows(now).reduce((a, b) => (!a || b.used > a.used ? b : a), null);
  if (!win || win.used < at1) return null;
  const tier = win.used >= at2 ? 2 : 1;
  const convId = String(input.conversationId || input.sessionId || "nosession").replace(/[^\w.-]/g, "_");
  const markerDir = path.join(home, ".gemini", "quota-handoff");
  const resetKey = Number.isFinite(win.resets) ? Math.floor(win.resets / 1000) : "manual";
  const key = path.join(markerDir, `${convId}-${win.id.replace(/[^\w.-]/g, "_")}-${resetKey}`);
  const marker = (name) => `${key}-${name}`;
  const touch = (name) => { try { fs.mkdirSync(markerDir, { recursive: true }); fs.writeFileSync(marker(name), "0\n"); } catch {} };
  const dflt = { hour: "2-digit", minute: "2-digit" };
  const when = Number.isFinite(win.resets)
    ? new Date(win.resets).toLocaleString("en-GB", dflt)
    : "next reset";
  const head = `[quota-handoff] Antigravity (Gemini) usage is at ${win.used}% of the ${win.label} limit (resets ${when})`;
  if (hookName === "pre-invocation") {
    if (fs.existsSync(marker(String(tier)))) return null;
    touch(String(tier));
    if (tier === 2) touch("1");
    return tier === 1
      ? `${head}. Write a handoff now per plan-writing-rules: ${fmt(planPath)} Now = in-progress items with exact next action, files, half-done edits; Next = what remains. Shell-append finished items to ${fmt(histPath)}; open questions only in ${fmt(decPath)}. Finish the current step, start nothing new, end with a two-line summary.`
      : `${head}; nearly used up. Update the handoff in ${fmt(planPath)} with any changes, then stop and say the handoff is saved.`;
  }
  if (hookName === "stop") {
    if (input.continuationActive || (input.terminationReason && input.terminationReason !== "NO_TOOL_CALL")) return null;
    if (fs.existsSync(marker(`stop-${tier}`)) || planTouched()) return null;
    touch(`stop-${tier}`);
    return `${head}. Save the handoff in ${fmt(planPath)} in ONE edit (Now = in-progress + exact next action/files; Next = rest), then stop.`;
  }
  return null;
}

if (hook === "session-start") {
  const parts = [];
  if (fs.existsSync(planPath)) {
    const all = fs.readFileSync(planPath, "utf8").replace(/\r?\n$/, "").split(/\r?\n/);
    const lines = trimPlanLog(all).slice(0, MAX_LINES).join("\n");
    parts.push(`[plan-keeper] Saved plan from ${rel}/PLAN.md. Resume from 'Now' unless the user asks for something else.\n${lines}`);
    if (all.length > PLAN_LIMIT) parts.push(`[plan-keeper] PLAN.md is ${all.length} lines (limit ${PLAN_LIMIT}). Before other work, compact it in one edit per the plan-writing-rules skill: delete finished items, merge related ones, Log = last 5 lines, Notes = durable facts only.`);
    if (fs.existsSync(path.join(legacyDir, "PLAN.md"))) {
      parts.push(`[plan-keeper] Legacy .claude/PLAN.md also exists alongside ${rel}/PLAN.md — merge any unique items into ${rel}/PLAN.md and move .claude/PLAN.md to the Recycle Bin/trash.`);
    }
  } else {
    const legacy = ["task_plan.md", "progress.md", "findings.md", "PLAN.md", "PROGRESS.md", "TODO.md", "TASKS.md", "HANDOFF.md", ".planning", "memory/PLAN.md"];
    try {
      for (const f of fs.readdirSync(path.join(wtRoot, "docs"))) if (/plan.*\.md$/i.test(f)) legacy.push(`docs/${f}`);
    } catch {}
    const found = legacy.find((f) => fs.existsSync(path.join(wtRoot, f)));
    if (found) {
      parts.push(`[plan-keeper] Found old plan/progress docs (e.g. ${found}) but no ${rel}/PLAN.md. Tell the user they can run /agent-workflow:import-old-plan-docs to convert them.`);
    }
  }
  // Rotate HISTORY.md (never loaded, but sessions append to it): keep the header and the newest lines.
  // Resolve symlinks first, lock beside the real file (stale after 60 s), and rename from a per-process temp file.
  try {
    if (fs.existsSync(histPath)) {
      const realHist = fs.realpathSync(histPath);
      const histDir = path.dirname(realHist);
      const lockDir = path.join(histDir, ".history-rotate.lock");
      try {
        if (Date.now() - fs.statSync(lockDir).mtimeMs > 60_000) fs.rmdirSync(lockDir);
      } catch {}
      let locked = false;
      try {
        fs.mkdirSync(lockDir);
        locked = true;
      } catch {}
      if (locked) {
        try {
          const h = fs.readFileSync(realHist, "utf8").replace(/\r?\n$/, "").split(/\r?\n/);
          if (h.length > HIST_MAX) {
            const hasHeader = h[0]?.startsWith("# ");
            const head = hasHeader ? [h[0]] : [];
            const body = hasHeader ? h.slice(1) : h;
            const cut = Math.max(0, body.length - HIST_KEEP);
            if (cut > 0) {
              fs.appendFileSync(path.join(histDir, ".history-archive.md"), body.slice(0, cut).join("\n") + "\n");
              const tmp = `${realHist}.tmp.${process.pid}`;
              fs.writeFileSync(tmp, [...head, ...body.slice(cut)].join("\n") + "\n");
              fs.renameSync(tmp, realHist);
            }
          }
        } finally {
          try { fs.rmdirSync(lockDir); } catch {}
        }
      }
    }
  } catch {}
  if (fs.existsSync(decPath)) {
    const items = fs.readFileSync(decPath, "utf8").split(/\r?\n/).filter((l) => l.startsWith("- ")).slice(0, 20);
    if (items.length) {
      parts.push(`[plan-keeper] Decisions still waiting on the user (${decRel}):\n${items.join("\n")}\nMention these in one short line at the start of your first reply. Delete settled lines from ${decRel}.`);
    }
  }
  if (inWorktree) {
    parts.push(`[plan-keeper] Worktree: this checkout's plan is ${rel}/PLAN.md; DECISIONS.md and HISTORY.md are shared with ${fmt(mainRoot)}.`);
  }
  // Per-conversation baselines from conversations that ended long ago.
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!f.startsWith(".turn-start-agy-")) continue;
      const p = path.join(dir, f);
      if (Date.now() - fs.statSync(p).mtimeMs > 2 * 86_400_000) fs.unlinkSync(p);
    }
  } catch {}
  parts.push("[plan-keeper] Put each question for the user on its own line starting 'DECIDE: '. Write it self-contained: name the feature/file, what prompted it, and the options.");
  inject(parts.join("\n\n"));
  process.exit(0);
}

if (hook === "pre-invocation") {
  // Proto3 JSON omits 0: first invocation of a turn has invocationNum === 0 / undefined; >= 1 are tool follow-ups.
  const quotaMsg = checkAgyQuotaHandoff("pre-invocation", input, planPath, histPath, decPath);
  if (Number(input.invocationNum || 0) >= 1) {
    if (quotaMsg) inject(quotaMsg); else emit({});
    process.exit(0);
  }
  if (inGit()) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(tstatePath, fingerprint() + "\n", "utf8");
    } catch {}
  }
  const planMsg = "[plan-keeper] Multi-step? Update .agents/PLAN.md first.";
  inject(quotaMsg ? `${quotaMsg}\n\n${planMsg}` : planMsg);
  process.exit(0);
}

if (hook === "stop") {
  const quotaReason = checkAgyQuotaHandoff("stop", input, planPath, histPath, decPath);
  if (quotaReason) {
    emit({ decision: "continue", reason: quotaReason });
    process.exit(0);
  }
  if (input.continuationActive || (input.terminationReason && input.terminationReason !== "NO_TOOL_CALL")) {
    emit({});
    process.exit(0);
  }
  if (!fs.existsSync(planPath) || !workDone() || planTouched()) {
    emit({});
    process.exit(0);
  }
  emit({
    decision: "continue",
    reason: `plan-keeper: files changed but ${fmt(planPath)} not updated. In ONE edit per plan-writing-rules: drop finished items (one-line Log summary, keep 5; shell-append each to ${fmt(histPath)} unread), set Now/Next, merge duplicates. Then stop.`,
  });
  process.exit(0);
}

emit({});

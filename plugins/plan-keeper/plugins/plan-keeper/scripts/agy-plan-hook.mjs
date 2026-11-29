#!/usr/bin/env node
// plan-keeper native Antigravity hook adapter (cross-platform: Windows cmd /c, macOS/Linux sh -c).
// Usage: node scripts/agy-plan-hook.mjs <session-start|pre-invocation|stop>
// Shares one canonical plan location across all agents (Claude Code, Antigravity, Codex, Cursor): .agents/PLAN.md.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const hook = process.argv[2] || "";
const MAX_LINES = 150;
const PLAN_LIMIT = 60; // warn at session start when PLAN.md is longer
const HIST_MAX = 150, HIST_KEEP = 100; // HISTORY.md over HIST_MAX lines: older lines move to .history-archive.md
const emit = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

let input = {};
try {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (raw) input = JSON.parse(raw);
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
    }).trim();
  } catch {
    return "";
  }
}

// Resolve git worktree root AND main checkout root (shared across worktrees).
const wtRoot = git(workCwd, "rev-parse", "--show-toplevel") || workCwd;
let mainRoot = wtRoot;
const commonDir = git(wtRoot, "rev-parse", "--git-common-dir");
if (commonDir) {
  const resolvedCommon = path.resolve(wtRoot, commonDir);
  if (path.basename(resolvedCommon) === ".git") mainRoot = path.dirname(resolvedCommon);
}

// Always use shared .agents/; auto-migrate legacy .claude/ plan files if present (never overwrite).
const dir = path.join(mainRoot, ".agents");
const rel = ".agents";
const legacyDir = path.join(mainRoot, ".claude");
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

const planPath = path.join(dir, "PLAN.md");
const decPath = path.join(dir, "DECISIONS.md");
const histPath = path.join(dir, "HISTORY.md");
const tstatePath = path.join(dir, ".turn-start");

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

if (hook === "session-start") {
  const parts = [];
  if (fs.existsSync(planPath)) {
    const all = fs.readFileSync(planPath, "utf8").replace(/\r?\n$/, "").split(/\r?\n/);
    const lines = all.slice(0, MAX_LINES).join("\n");
    parts.push(`[plan-keeper] Saved plan from ${rel}/PLAN.md. Resume from 'Now' unless the user asks for something else.\n${lines}`);
    if (all.length > PLAN_LIMIT) parts.push(`[plan-keeper] PLAN.md is ${all.length} lines (limit ${PLAN_LIMIT}). Before other work, compact it in one edit per the plan-writing-rules skill: delete finished items, merge related ones, Log = last 5 lines, Notes = durable facts only.`);
    if (fs.existsSync(path.join(legacyDir, "PLAN.md"))) {
      parts.push(`[plan-keeper] Legacy .claude/PLAN.md also exists alongside ${rel}/PLAN.md — merge any unique items into ${rel}/PLAN.md and delete .claude/PLAN.md.`);
    }
  } else {
    const legacy = ["task_plan.md", "progress.md", "findings.md", "PLAN.md", "PROGRESS.md", "TODO.md", "TASKS.md", "HANDOFF.md", ".planning", "memory/PLAN.md"];
    const found = legacy.find((f) => fs.existsSync(path.join(mainRoot, f)));
    if (found) {
      parts.push(`[plan-keeper] Found old plan/progress docs (e.g. ${found}) but no ${rel}/PLAN.md. Mention that they can be migrated into ${rel}/PLAN.md using the plan-writing-rules skill.`);
    }
  }
  // Rotate HISTORY.md (never loaded, but sessions append to it): keep the header and the newest lines.
  try {
    const h = fs.readFileSync(histPath, "utf8").replace(/\r?\n$/, "").split(/\r?\n/);
    if (h.length > HIST_MAX) {
      const head = h.filter((l) => l.startsWith("# ")).slice(0, 1);
      const body = h.filter((l) => !l.startsWith("# "));
      const cut = Math.max(0, body.length - HIST_KEEP);
      if (cut > 0) {
        fs.appendFileSync(path.join(dir, ".history-archive.md"), body.slice(0, cut).join("\n") + "\n");
        fs.writeFileSync(histPath, [...head, ...body.slice(cut)].join("\n") + "\n");
      }
    }
  } catch {}
  if (fs.existsSync(decPath)) {
    const items = fs.readFileSync(decPath, "utf8").split(/\r?\n/).filter((l) => l.startsWith("- ")).slice(0, 20);
    if (items.length) {
      parts.push(`[plan-keeper] Decisions still waiting on the user (${rel}/DECISIONS.md):\n${items.join("\n")}\nMention these in one short line at the start of your first reply. Delete settled lines from ${rel}/DECISIONS.md.`);
    }
  }
  if (path.resolve(wtRoot) !== path.resolve(mainRoot)) {
    parts.push(`[plan-keeper] Plan file: ${planPath.replace(/\\/g, "/")} (main checkout, shared by all worktrees). Never edit a PLAN.md inside the worktree.`);
  }
  parts.push("[plan-keeper] Put each question for the user on its own line starting 'DECIDE: '. Write it self-contained: name the feature/file, what prompted it, and the options.");
  inject(parts.join("\n\n"));
  process.exit(0);
}

if (hook === "pre-invocation") {
  // Proto3 JSON omits 0: first invocation of a turn has invocationNum === 0 / undefined; >= 1 are tool follow-ups.
  if (Number(input.invocationNum || 0) >= 1) {
    emit({});
    process.exit(0);
  }
  if (inGit()) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(tstatePath, fingerprint() + "\n", "utf8");
    } catch {}
  }
  inject(`[plan-keeper] Multi-step task: add/merge it into ${planPath.replace(/\\/g, "/")} first (skip quick ones).`);
  process.exit(0);
}

if (hook === "stop") {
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
    reason: `plan-keeper: files changed this turn but ${planPath.replace(/\\/g, "/")} was not updated. Update it now in ONE edit: delete finished items (add a one-line summary to Log, keep the last 5; append each finished item as one line to ${histPath.replace(/\\/g, "/")} with a shell append, without reading it), set Now/Next to what remains, merge duplicates. Then stop without further work.`,
  });
  process.exit(0);
}

emit({});

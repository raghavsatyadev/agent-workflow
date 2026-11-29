#!/usr/bin/env node
// CLI token-savings report (reads ~/.local-model/usage.log; agent-agnostic sibling of /tool-savings).
// Usage: node lm-savings.mjs [days|today|all]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DAY = 86400000;
const RENAMED = { "nimble-ask": "lm-ask", "lm-enforce": "tool-guard", "lm-session": "session-size" };

const day = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const saved = (tool, bytesIn, result) => {
  if (tool === "lm-gate" || tool === "graphify") return Math.max(0, bytesIn - (Number(result.split(" ").pop()) || 0));
  if (tool === "lm-ask") return bytesIn;
  return 0;
};

function since(arg, now) {
  const a = String(arg || "").trim().toLowerCase();
  if (a === "all") return { from: 0, label: "all time" };
  if (a === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return { from: d.getTime(), label: "today" };
  }
  const n = Number(a) > 0 ? Number(a) : 7;
  return { from: now - n * DAY, label: `last ${n} day${n === 1 ? "" : "s"}` };
}

const file = process.env.LOCAL_MODEL_USAGE_LOG_FILE || path.join(os.homedir(), ".local-model", "usage.log");
if (!fs.existsSync(file)) {
  console.log(`No usage log at ${file}`);
  process.exit(0);
}

const { from, label } = since(process.argv[2], Date.now());
const rows = {};
let first = null;
for (const line of fs.readFileSync(file, "utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 5) continue;
  const t = Date.parse(f[0]);
  if (!(t >= from)) continue;
  if (first === null || t < first) first = t;
  const tool = RENAMED[f[1]] || f[1];
  const bytesIn = Number(f[3]) || 0;
  const r = rows[tool] || (rows[tool] = { calls: 0, ms: 0, saved: 0, notes: {} });
  r.calls += 1;
  r.ms += Number(f[2]) || 0;
  r.saved += saved(tool, bytesIn, f[4]);
  const word = f[4].split(" ")[0];
  if (["lm-route", "lm-loop", "tool-guard", "lm-gate", "graphify"].includes(tool)) r.notes[word] = (r.notes[word] || 0) + 1;
  if (tool === "lm-diffcheck") r.notes.flags = (r.notes.flags || 0) + (Number(word) || 0);
}

const tools = Object.keys(rows).sort((a, b) => rows[b].saved - rows[a].saved || rows[b].calls - rows[a].calls);
if (!tools.length) {
  console.log(`${label}: no local-model calls logged.`);
  process.exit(0);
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const tok = (n) => `~${n / 4 >= 1000 ? (n / 4000).toFixed(1) + "K" : Math.round(n / 4)} tok`;
let total = 0;
const body = tools.map((k) => {
  const r = rows[k];
  total += r.saved;
  return [
    k,
    String(r.calls),
    `${Math.round(r.ms / r.calls)} ms`,
    r.saved >= 1024 ? `${kb(r.saved)} (${tok(r.saved)})` : "-",
    Object.entries(r.notes).map(([n, c]) => `${c} ${n}`).join(", ") || "-",
  ];
});
const head = ["Tool", "Calls", "Avg time", "Saved", "Notes"];
const right = [false, true, true, false, false];
const w = head.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
const row = (cells) => "| " + cells.map((c, i) => (right[i] ? c.padStart(w[i]) : c.padEnd(w[i]))).join(" | ") + " |";
const rule = "|" + w.map((n, i) => (right[i] ? "-".repeat(n + 1) + ":" : "-".repeat(n + 2))).join("|") + "|";
console.log([`**${label}** (since ${day(first)})`, "", row(head), rule, ...body.map(row), "", `**Total saved:** ${kb(total)} (${tok(total)}, at 4 bytes per token)`].join("\n"));

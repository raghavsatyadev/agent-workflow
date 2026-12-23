#!/usr/bin/env node
// Cross-agent response-format hook for Claude Code and Antigravity.
// Usage: node response-format-hook.mjs <claude-prompt|claude-stop|agy-pre|agy-stop>
// Env: RESPONSE_FORMAT_HOOK=0 disables; RESPONSE_FORMAT_MAX_PARA=260 tunes paragraph limit.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mode = process.argv[2] || "";
const disabled = process.env.RESPONSE_FORMAT_HOOK === "0";
const maxPara = Math.max(120, Number(process.env.RESPONSE_FORMAT_MAX_PARA) || 260);
const REMINDER =
  "[response-format] Reply with bold group headers + short bullets (1 line each). No prose walls (>2 sentences). Skip filler; keep code, paths, hashes, and commands verbatim.";
const VERBOSE_OPT_OUT =
  /\b(explain in detail|long[- ]form|essay|write a paragraph|verbose|don'?t summarize|full explanation|in prose)\b/i;

const emit = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

function optOutPath(input) {
  const sid = String(input?.session_id || "").replace(/[^\w.-]/g, "").slice(0, 64);
  return sid ? path.join(os.tmpdir(), `aw-rf-optout-${sid}`) : "";
}

function readStdinJson() {
  try {
    if (process.stdin.isTTY) return {};
    const raw = fs.readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readLastAgyResponse(transcriptPath) {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return "";
  try {
    const stat = fs.statSync(transcriptPath);
    const bytes = Math.min(stat.size, 65536);
    const buf = Buffer.alloc(bytes);
    const fd = fs.openSync(transcriptPath, "r");
    try {
      fs.readSync(fd, buf, 0, bytes, Math.max(0, stat.size - bytes));
    } finally {
      fs.closeSync(fd);
    }
    const lines = buf.toString("utf8").split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i].trim();
      if (!line || !line.includes("PLANNER_RESPONSE")) continue;
      try {
        const entry = JSON.parse(line);
        if (entry.type === "PLANNER_RESPONSE" && typeof entry.content === "string" && entry.content.trim()) {
          return entry.content;
        }
      } catch {}
    }
  } catch {}
  return "";
}

function countSentences(text) {
  const cleaned = text
    .replace(/\b(?:e\.g|i\.e|vs|etc|cf|al|Mr|Mrs|Ms|Dr|Sr|Jr)\./gi, "abbr")
    .replace(/\d+\.\d+/g, "num");
  const matches = cleaned.match(/[.!?]+(?:\s|$)/g);
  return matches ? matches.length : 1;
}

function detectWallOfText(raw) {
  if (!raw || typeof raw !== "string") return null;
  const stripped = raw
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/~~~[\s\S]*?~~~/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`[^`\n]+`/g, "code");

  const blocks = stripped.split(/\r?\n\s*\r?\n/);
  let hasStructure = false;
  let totalProse = 0;

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const proseLines = [];
    for (const line of lines) {
      if (
        /^#{1,6}\s/.test(line) ||
        /^[-*•+]\s/.test(line) ||
        /^\d+[.)]\s/.test(line) ||
        /^\|/.test(line) ||
        /^>/.test(line) ||
        /^[-*_]{3,}$/.test(line) ||
        /^DECIDE:/i.test(line) ||
        /^\*\*[^*]+\*\*:?$/.test(line)
      ) {
        hasStructure = true;
        continue;
      }
      proseLines.push(line);
    }

    if (!proseLines.length) continue;
    const para = proseLines.join(" ").replace(/\s+/g, " ").trim();
    const len = para.length;
    totalProse += len;
    if (len >= maxPara) return `prose paragraph is ${len} chars (limit ${maxPara})`;
    const sentences = countSentences(para);
    if (sentences >= 3 && len >= 180) return `${sentences}-sentence prose paragraph (${len} chars)`;
  }

  if (!hasStructure && totalProse >= 420) return `${totalProse} chars of unstructured prose`;
  return null;
}

function rewriteReason(detail, isAgy) {
  return `[response-format] Wall of text detected (${detail}). Rewrite your reply using bold group headers + short 1-line bullets, no prose paragraphs >2 sentences, no filler. Keep all technical facts, paths, hashes, commands, and code intact.${isAgy ? " Then stop." : ""}`;
}

if (disabled) {
  if (mode.startsWith("agy-")) emit({});
  process.exit(0);
}

if (mode === "claude-prompt") {
  const input = readStdinJson();
  const optedOut = VERBOSE_OPT_OUT.test(String(input.prompt || ""));
  const marker = optOutPath(input);
  if (marker) {
    try {
      if (optedOut) fs.writeFileSync(marker, String(Date.now()) + "\n");
      else fs.rmSync(marker, { force: true });
    } catch {}
  }
  if (!optedOut) {
    process.stdout.write(REMINDER + "\n");
  }
  process.exit(0);
}

if (mode === "claude-stop") {
  const input = readStdinJson();
  if (input.stop_hook_active) process.exit(0);
  const marker = optOutPath(input);
  if (marker) {
    try {
      const st = fs.statSync(marker);
      if (Date.now() - st.mtimeMs < 2 * 3_600_000) process.exit(0);
    } catch {}
  }
  const violation = detectWallOfText(input.last_assistant_message || "");
  if (violation) {
    emit({ decision: "block", reason: rewriteReason(violation, false) });
  }
  process.exit(0);
}

if (mode === "agy-pre") {
  const input = readStdinJson();
  if (Number(input.invocationNum || 0) >= 1 || VERBOSE_OPT_OUT.test(String(input.lastUserInput || ""))) {
    emit({});
    process.exit(0);
  }
  emit({ injectSteps: [{ systemMessage: { systemMessage: REMINDER } }] });
  process.exit(0);
}

if (mode === "agy-stop") {
  const input = readStdinJson();
  if (
    input.continuationActive ||
    (input.terminationReason && input.terminationReason !== "NO_TOOL_CALL") ||
    VERBOSE_OPT_OUT.test(String(input.lastUserInput || ""))
  ) {
    emit({});
    process.exit(0);
  }
  const msg = readLastAgyResponse(input.transcriptPath || "");
  const violation = detectWallOfText(msg);
  if (violation) {
    emit({ decision: "continue", reason: rewriteReason(violation, true) });
    process.exit(0);
  }
  emit({});
  process.exit(0);
}

if (mode.startsWith("agy-")) emit({});

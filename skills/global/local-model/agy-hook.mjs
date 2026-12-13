#!/usr/bin/env node
// token-saver native Antigravity hook adapter (Windows cmd /c, macOS/Linux sh -c).
// Translates Antigravity camelCase hook payloads into tool-guard.mjs / lm-loop.mjs calls and
// starts lm-on on SessionStart, reusing the exact same rules and state as Claude Code.
// Off: LOCAL_MODEL_HOOKS=0.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hook = process.argv[2] || "";
const emit = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const failOpen = () => {
  emit(hook === "pre-tool" ? { decision: "allow" } : {});
  process.exit(0);
};

const homeBin = path.join(os.homedir(), ".local-model");
const globallyDisabled =
  process.env.LOCAL_MODEL_HOOKS === "0" ||
  (process.env.LOCAL_MODEL_HOOKS !== "1" && fs.existsSync(path.join(homeBin, "disabled")));
if (globallyDisabled) failOpen();

let input = {};
try {
  if (!process.stdin.isTTY) {
    const raw = fs.readFileSync(0, "utf8").trim();
    if (raw) input = JSON.parse(raw);
  }
} catch {
  failOpen();
}

const here = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = (name) => (fs.existsSync(path.join(here, name)) ? path.join(here, name) : path.join(homeBin, name));

if (hook === "session-start") {
  // Run lm-on synchronously (it returns quickly after dispatching Ollama + jgl proxy via
  // Win32_Process.Create on Windows / background on Unix, so the hook's Job Object doesn't
  // kill bash before Ollama is launched).
  try {
    const lmOn = scriptPath("lm-on");
    if (fs.existsSync(lmOn)) {
      const bash = process.platform === "win32" && fs.existsSync("C:\\Program Files\\Git\\bin\\bash.exe")
        ? "C:\\Program Files\\Git\\bin\\bash.exe"
        : "bash";
      spawnSync(bash, [lmOn], { stdio: "ignore", timeout: 6000, windowsHide: true });
    }
  } catch {}
  emit({});
  process.exit(0);
}

const sid = String(input.conversationId || "agy").replace(/[^\w-]/g, "");
const cwd = input.cwd || input.workspacePaths?.[0] || process.cwd();

function runHook(script, payload) {
  try {
    const r = spawnSync(process.execPath, [scriptPath(script)], {
      input: JSON.stringify(payload),
      encoding: "utf8",
      timeout: 8000,
      cwd,
    });
    const out = (r.stdout || "").trim();
    return out ? JSON.parse(out) : null;
  } catch {
    return null;
  }
}

if (hook === "pre-invocation") {
  // Classify only on the first model call of a turn (proto3 omits 0).
  if (Number(input.invocationNum || 0) >= 1) failOpen();
  const prompt = String(input.lastUserInput || "").trim();
  if (prompt.length < 12 || prompt.startsWith("/")) failOpen();
  const res = runHook("lm-route.mjs", {
    hook_event_name: "UserPromptSubmit",
    session_id: sid,
    cwd,
    prompt,
  });
  const ctx = res?.hookSpecificOutput?.additionalContext;
  if (ctx) {
    emit({ injectSteps: [{ systemMessage: { systemMessage: String(ctx) } }] });
  } else {
    emit({});
  }
  process.exit(0);
}

const tc = input.toolCall || {};
const name = String(tc.name || "");
const args = tc.args || {};

function mapTool() {
  if (name === "run_command") {
    return { tool_name: "Bash", tool_input: { command: String(args.CommandLine || "") } };
  }
  if (name === "read_file") {
    const start = Number(args.StartLine);
    const end = Number(args.EndLine);
    const limit = Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start + 1 : undefined;
    return { tool_name: "Read", tool_input: { file_path: String(args.Path || ""), ...(limit ? { limit } : {}) } };
  }
  if (name === "write_file" || name === "edit_file") {
    return { tool_name: "Edit", tool_input: { file_path: String(args.Path || "") } };
  }
  return null;
}

const mapped = mapTool();
if (!mapped) failOpen();

if (hook === "pre-tool") {
  const base = { hook_event_name: "PreToolUse", session_id: sid, cwd, ...mapped };
  const checks = mapped.tool_name === "Bash" ? ["lm-loop.mjs", "tool-guard.mjs"] : ["tool-guard.mjs"];
  for (const s of checks) {
    const res = runHook(s, base);
    const h = res?.hookSpecificOutput;
    if (h?.permissionDecision === "deny") {
      emit({ decision: "deny", reason: String(h.permissionDecisionReason || "Blocked by token-saver hook.") });
      process.exit(0);
    }
  }
  emit({ decision: "allow" });
  process.exit(0);
}

if (hook === "post-tool") {
  const hasErr = Boolean(input.error);
  if (mapped.tool_name === "Bash" && hasErr) {
    runHook("lm-loop.mjs", {
      hook_event_name: "PostToolUseFailure",
      session_id: sid,
      cwd,
      ...mapped,
      tool_error: String(input.error),
    });
  } else {
    const base = { hook_event_name: "PostToolUse", session_id: sid, cwd, ...mapped, tool_response: { stdout: "" } };
    if (mapped.tool_name === "Bash" || mapped.tool_name === "Edit") runHook("lm-loop.mjs", base);
    runHook("tool-guard.mjs", base);
  }
  emit({});
  process.exit(0);
}

failOpen();

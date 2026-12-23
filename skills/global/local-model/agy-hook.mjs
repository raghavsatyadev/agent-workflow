#!/usr/bin/env node
// Local-model native Antigravity hook adapter (agent-workflow plugin; Windows cmd /c, macOS/Linux sh -c).
// Translates Antigravity camelCase hook payloads into tool-guard.mjs / lm-loop.mjs / lm-route.mjs
// calls (with LM_HARNESS=agy) and starts lm-on on SessionStart, reusing the same rules and state
// as Claude Code. Notes the hooks add to the agent's context come back as injectSteps.
// Off: LOCAL_MODEL_HOOKS=0.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hook = process.argv[2] || "";
process.env.LM_HARNESS = "agy"; // child hooks phrase their hints for Antigravity
const emit = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const failOpen = () => {
  emit(hook === "pre-tool" ? { decision: "allow" } : {});
  process.exit(0);
};

const homeBin = path.join(os.homedir(), ".local-model");
const globallyDisabled =
  process.env.LOCAL_MODEL_HOOKS === "0" ||
  (process.env.LOCAL_MODEL_HOOKS !== "1" && fs.existsSync(path.join(homeBin, "disabled")));
if (globallyDisabled) {
  // Warn once per session when the switch file is the cause (LOCAL_MODEL_HOOKS=0 is a deliberate per-run choice).
  if (hook === "session-start" && process.env.LOCAL_MODEL_HOOKS !== "0") {
    emit({
      injectSteps: [{
        systemMessage: {
          systemMessage:
            "[local-model] The local model is turned off on this PC: lm-ask and jgl do not work. Tell the user in one line, " +
            "with how to turn it on: bash ~/.local-model/lm-on --enable. Use rg until then; do not turn it on unless the user asks.",
        },
      }],
    });
    process.exit(0);
  }
  failOpen();
}

let input = {};
try {
  if (!process.stdin.isTTY) {
    const raw = fs.readFileSync(0, "utf8").trim();
    if (raw) input = JSON.parse(raw);
  }
} catch {
  failOpen();
}

// Git Bash, not WSL's bash.exe from System32: Program Files first, then next to git.exe on PATH.
function gitBash() {
  if (process.platform !== "win32") return "bash";
  const env = process.env;
  const c = [env.ProgramW6432, env.ProgramFiles, env["ProgramFiles(x86)"]]
    .filter(Boolean)
    .map((d) => path.join(d, "Git", "bin", "bash.exe"));
  try {
    const r = spawnSync("where", ["git.exe"], { encoding: "utf8", timeout: 3000, windowsHide: true });
    for (const g of String(r.stdout || "").split(/\r?\n/).filter(Boolean))
      c.push(path.join(path.dirname(g), "..", "bin", "bash.exe"), path.join(path.dirname(g), "..", "..", "bin", "bash.exe"));
  } catch {}
  return c.find((p) => fs.existsSync(p)) || "bash";
}

const here = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = (name) => (fs.existsSync(path.join(here, name)) ? path.join(here, name) : path.join(homeBin, name));

if (hook === "session-start") {
  // Run lm-on synchronously (it returns quickly after dispatching Ollama + jgl proxy via
  // Win32_Process.Create on Windows / background on Unix, so the hook's Job Object doesn't
  // kill bash before Ollama is launched). Antigravity has no SessionEnd hook, so use a 10 m TTL.
  try {
    const lmOn = scriptPath("lm-on");
    if (fs.existsSync(lmOn)) {
      const agySid = String(input.conversationId || "").replace(/[^\w-]/g, "");
      const env = agySid ? { ...process.env, LM_SESSION_ID: agySid, LM_SESSION_TTL: "600" } : process.env;
      spawnSync(gitBash(), [lmOn], { stdio: "ignore", timeout: 6000, windowsHide: true, env });
    }
  } catch {}
  emit({});
  process.exit(0);
}

const sid = String(input.conversationId || "agy").replace(/[^\w-]/g, "");
const cwd = input.cwd || input.workspacePaths?.[0] || process.cwd();

const inject = (notes) => ({ injectSteps: [{ systemMessage: { systemMessage: notes.map(String).join("\n") } }] });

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
  emit(ctx ? inject([ctx]) : {});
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
      emit({ decision: "deny", reason: String(h.permissionDecisionReason || "Blocked by the local-model hook.") });
      process.exit(0);
    }
  }
  emit({ decision: "allow" });
  process.exit(0);
}

if (hook === "post-tool") {
  // run_command reports a non-zero exit in its output ("Command exited with code N"), not as an error.
  const raw = [input.output, input.result, input.toolResult, input.toolOutput, tc.result, tc.output].find((x) => x != null);
  const out = raw == null ? "" : typeof raw === "string" ? raw : JSON.stringify(raw);
  const code = Number(out.match(/Command exited with code (-?\d+)/i)?.[1] ?? 0);
  const failed = Boolean(input.error) || code !== 0;
  const notes = [];
  const note = (res) => {
    const c = res?.hookSpecificOutput?.additionalContext;
    if (c) notes.push(c);
  };
  if (mapped.tool_name === "Bash" && failed) {
    note(runHook("lm-loop.mjs", {
      hook_event_name: "PostToolUseFailure",
      session_id: sid,
      cwd,
      ...mapped,
      tool_error: String(input.error || `Command exited with code ${code}`),
      tool_output: out.slice(-20000),
    }));
  } else {
    const base = { hook_event_name: "PostToolUse", session_id: sid, cwd, ...mapped, tool_response: { stdout: out.slice(-20000) } };
    if (mapped.tool_name === "Bash" || mapped.tool_name === "Edit") note(runHook("lm-loop.mjs", base));
    note(runHook("tool-guard.mjs", base));
  }
  emit(notes.length ? inject(notes) : {});
  process.exit(0);
}

failOpen();

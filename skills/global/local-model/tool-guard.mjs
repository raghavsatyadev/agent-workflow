#!/usr/bin/env node
// Enforce: makes the agent use lm-ask, jgl and lm-rank instead of pouring logs into its context.
// Instructions and memory do not do this on their own; a refused call does. One script, two hooks
// (the agent-workflow plugin's local-model hooks add them):
//
//   PreToolUse   Bash|Read|Grep   denies a log dump before it runs, and names the fix:
//     - `adb logcat -d` (no -t N), `cat`/`less`/`tac` on a log, `head`/`tail -n` over the line
//       limit, `tail -f`, `sed` on a log (except -i or a small `-n 'a,bp'` range), `rg`/`grep` on a
//       log without -c/-l/-q or -m N. Allowed when a later pipe stage cuts it down (lm-ask, lm-rank,
//       wc, rg -c, head/tail within the limit) or stdout goes to a file (`> tmp/x.log`).
//     - Read of a log with no `limit` or one over the line limit; Grep content mode on a log
//       with no head_limit within the line limit.
//     The body of `bash -c "..."`, `sh -c`, `powershell -Command "..."` (Get-Content, Select-String),
//     $(...) and backticks is checked the same way, two levels deep.
//     A log is a path matching LOCAL_MODEL_ENFORCE_LOGS (default: *.log, *.trace, tmp/gradle-agent-*,
//     tombstones, hs_err_pid*, *crash*.txt, anr*.txt, logcat*.txt, bugreport*.txt).
//     Nothing is denied when neither the local model nor a Jev key could answer lm-ask.
//   PostToolUse  Bash|Grep|Read|Edit|Write|MultiEdit|NotebookEdit   adds a note to the agent's context:
//     - LOCAL_MODEL_ENFORCE_SEARCHES (default 3) code searches in a row -> names the better tool for
//       that search (search-steer.mjs): jgl for free text, else the jgl / lm-rank hint. A code search
//       is rg/grep over a folder, a glob or the working folder as the first pipeline stage, or the
//       Grep tool on a folder outside count mode; `cmd | grep x` and a look inside a named file do
//       not count.
//     jgl, jg, lm-rank or a file edit resets the counts.
//   Forcing: after the second search note, PreToolUse refuses the next code search that jgl answers
//     better, once, and says how to run it anyway. Exact strings and symbols are never refused.
//
// Hooks also run inside subagents, so this covers them. Off: LOCAL_MODEL_HOOKS=0 or
// LOCAL_MODEL_ENFORCE=0 in the environment, or LM_ENFORCE=0 in one command.
// LOCAL_MODEL_ENFORCE_LINES (default 30) is the line limit. One line per deny or note in usage.log.
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { canAnswer, disabled, usage } from "./lm-client.mjs";
import { GREPS, grepInfo, num, parse } from "./shell-parse.mjs";
import { pick } from "./search-steer.mjs";

const env = process.env;
if (disabled() || env.LOCAL_MODEL_ENFORCE === "0") process.exit(0);
const LINES = Number(env.LOCAL_MODEL_ENFORCE_LINES || 30);
const SEARCHES = Number(env.LOCAL_MODEL_ENFORCE_SEARCHES || 3);
const LOG_RE = new RegExp(
  env.LOCAL_MODEL_ENFORCE_LOGS ||
    String.raw`(\.log(\.\d+)?|\.trace)$|(^|/)tmp/gradle-agent-[^/]*$|(^|/)(tombstone[^/]*|hs_err_pid[^/]*|[^/]*crash[^/]*\.txt|anr[^/]*\.txt|logcat[^/]*\.txt|bugreport[^/]*\.txt)$`,
  "i",
);
const LM = "~/.local-model/lm-ask";
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

let input;
try {
  input = JSON.parse(fs.readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}
const event = input.hook_event_name;
const tool = input.tool_name;
const ti = input.tool_input || {};
const isLog = (p) => typeof p === "string" && LOG_RE.test(p.replace(/\\/g, "/"));
const emit = (o) => process.stdout.write(JSON.stringify(o));

// ---- what counts as a dump, and what cuts one down ---------------------------------------------

// head/tail: lines it prints (Infinity for -f or +N), 10 by default
function headTailLines(st) {
  let n = 10;
  const a = st.args;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (/^-[a-zA-Z]*f/.test(x) || x === "--follow" || x.startsWith("--follow=")) return Infinity;
    let v = null;
    if (x === "-n" || x === "--lines") v = a[++i];
    else if (/^-n.+/.test(x)) v = x.slice(2);
    else if (x.startsWith("--lines=")) v = x.slice(8);
    else if (/^-\d+$/.test(x)) v = x.slice(1);
    else if (x === "-c" || x === "--bytes" || /^-c\d/.test(x) || x.startsWith("--bytes=")) return 1; // bytes: small enough
    if (v === null) continue;
    if (String(v).startsWith("+") && st.cmd === "tail") return Infinity;
    n = num(String(v).replace(/^-/, ""));
    if (Number.isNaN(n)) return Infinity;
  }
  return n;
}

// sed -n 'a,bp' (or 'ap') that prints at most LINES lines
function sedSmall(st) {
  const script = st.args.find((x) => /^\d+(,\d+)?p$/.test(x));
  if (!st.args.includes("-n") || !script) return false;
  const [a, b = a] = script.slice(0, -1).split(",").map(Number);
  return b - a + 1 <= LINES;
}

// stage -> kind of dump it is ("logcat" | "read" | "search") or null
function dump(st) {
  const { cmd, args } = st;
  if (cmd === "adb") {
    const words = args.join(" ").split(/\s+/);
    const at = words.indexOf("logcat");
    if (at < 0) return null;
    const after = words.slice(at + 1);
    const dumpFlag = after.some((x) => x === "-d" || x === "--dump" || /^-[a-zA-Z]*d[a-zA-Z]*$/.test(x));
    const t = after.findIndex((x) => x === "-t" || x === "-T");
    const tail = t >= 0 ? num(after[t + 1] ?? "") : NaN;
    if (dumpFlag && !(tail <= LINES)) return "logcat";
    return null;
  }
  const files = () => [...args.filter((x) => !x.startsWith("-")), ...st.in];
  if (["cat", "tac", "less", "more", "bat", "batcat", "nl", "type", "strings"].includes(cmd))
    return files().some(isLog) ? "read" : null;
  if (cmd === "head" || cmd === "tail")
    return files().some(isLog) && headTailLines(st) > LINES ? "read" : null;
  if (cmd === "sed") {
    if (!files().some(isLog) || args.some((x) => /^-[a-zA-Z]*i/.test(x) || x.startsWith("--in-place"))) return null;
    if (sedSmall(st)) return null;
    return "read";
  }
  if (GREPS.has(cmd)) {
    const g = grepInfo(st);
    return g.files.some(isLog) && !g.small ? "search" : null;
  }
  // PowerShell, reached through `powershell -Command "..."`
  if (cmd === "get-content" || cmd === "gc") {
    if (!files().some(isLog)) return null;
    const n = args.findIndex((x) => /^-(tail|totalcount|head|first|last)$/i.test(x));
    const small = n >= 0 && num(args[n + 1] ?? "") <= LINES && !args.some((x) => /^-wait$/i.test(x));
    return small ? null : "read";
  }
  if (cmd === "select-string" || cmd === "sls")
    return files().some(isLog) && !args.some((x) => /^-(quiet|list)$/i.test(x)) ? "search" : null;
  return null;
}

// a later stage that cuts the output down to a verdict, a count or a few lines
function cuts(st) {
  if (["lm-ask", "lm-rank", "wc", "jgl", "measure-object"].includes(st.cmd)) return true;
  if (st.cmd === "select-object" || st.cmd === "select") {
    const n = st.args.findIndex((x) => /^-(first|last)$/i.test(x));
    return n >= 0 && num(st.args[n + 1] ?? "") <= LINES;
  }
  if (st.cmd === "head" || st.cmd === "tail") return headTailLines(st) <= LINES;
  if (st.cmd === "sed" && sedSmall(st)) return true;
  if (GREPS.has(st.cmd)) return grepInfo(st).small;
  return st.out;
}

// PowerShell has no `< FILE` input redirection: pipe the file in instead.
const PS_CMDS = new Set(["get-content", "gc", "select-string", "sls"]);
// Bare `bash` in PowerShell is WSL's; call Git Bash by path.
const askFile = (ps, q) =>
  ps ? `Get-Content -Raw FILE | & "$env:ProgramFiles\\Git\\bin\\bash.exe" "$HOME/.local-model/lm-ask" ${q}` : `${LM} ${q} < FILE`;
const FIX = {
  logcat: (ex) =>
    `\`${ex}\` dumps the whole log buffer into your context. Save it to a file and ask the local model:\n` +
    `  adb logcat -d > tmp/logcat.txt\n` +
    `  ${LM} choice "What is the root cause of the failure?" crash="app crash" anr="ANR" other="other" < tmp/logcat.txt\n` +
    `For exact lines: \`rg -c PATTERN tmp/logcat.txt\`, then \`rg -m 20 PATTERN tmp/logcat.txt\`, or \`adb logcat -d -t ${LINES}\`.`,
  read: (ex, ps) =>
    `\`${ex}\` prints a log into your context. Ask the local model instead:\n` +
    `  ${askFile(ps, 'yesno "Did it succeed?"')}\n` +
    `  ${askFile(ps, 'choice "What is the root cause?" a="..." b="..." other="other"')}\n` +
    (ps
      ? `For exact lines: \`(Select-String PATTERN FILE).Count\` first, then \`Get-Content FILE -Tail ${LINES}\`.`
      : `For exact lines: \`rg -c PATTERN FILE\` first, then \`rg -m 20 PATTERN FILE\` or \`tail -n ${LINES} FILE\`.`),
  search: (ex, ps) =>
    `\`${ex}\` prints every match in a log into your context. ` +
    (ps
      ? `Count first (\`(Select-String PATTERN FILE).Count\`), then print a few (\`| Select-Object -First ${LINES}\`), `
      : `Count first (\`rg -c PATTERN FILE\`), then print a few (\`rg -m 20 PATTERN FILE\`, or pipe to \`head -n ${LINES}\`), `) +
    `or ask the local model: \`${askFile(ps, 'choice "<question>" a="..." other="other"')}\`.`,
  uiautomator: (ex) =>
    `\`${ex}\` takes 1.5–3 s, breaks during animations, and unbinds TalkBack.\n` +
    `Use AndroidWorld MCP \`get_ui\` (~20 ms warm UiAutomation, TalkBack-safe; start headlessly with \`--mcp\` if not open), ` +
    `or \`dev.sh dump/find/tap\` (android-device-test, backed by UiAgentMain). Bypass once: \`LM_ENFORCE=0 ${ex}\`.`,
  "adb-input-unicode": (ex) =>
    `\`${ex}\` fails on non-ASCII or multiline text (adb input text is single-line ASCII only).\n` +
    `Use AndroidWorld MCP \`type_text\` or \`dev.sh text\` (clipboard-backed UTF-8 injection). Bypass once: \`LM_ENFORCE=0 ...\`.`,
  "androidworld-mcp": (ex, toolName) =>
    `AndroidWorld MCP is running — use AndroidWorld MCP \`${toolName}\` instead of raw \`${ex}\`.\n` +
    `Bypass once if AndroidWorld cannot handle this case: \`LM_ENFORCE=0 ${ex}\`.`,
};

// Detect whether AndroidWorld's local MCP server is currently listening (from ~/.androidworld/state.json).
function tcpOpen(port, ms = 120) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: "127.0.0.1", port });
    const done = (ok) => {
      sock.removeAllListeners();
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(ms, () => done(false));
    sock.once("connect", () => done(true));
    sock.once("error", () => done(false));
  });
}

// The agent can call AndroidWorld MCP tools only when its harness has the server configured:
// agy / T3 Antigravity ACP read ~/.gemini/config/mcp_config.json or T3's antigravity-acp/mcp/androidworld;
// Claude reads ~/.claude.json and <cwd>/.mcp.json.
function mcpConfigured() {
  const home = os.homedir();
  const names = (f) => {
    try {
      return /"androidworld"\s*:/i.test(fs.readFileSync(f, "utf8"));
    } catch {
      return false;
    }
  };
  if (/^(agy|antigravity)$/i.test(env.LM_HARNESS || "")) {
    if (names(path.join(home, ".gemini", "config", "mcp_config.json"))) return true;
    try {
      const root = path.join(home, ".t3", "userdata", "providers", "antigravity");
      return fs.readdirSync(root).some((d) => fs.existsSync(path.join(root, d, "antigravity-acp", "mcp", "androidworld")));
    } catch {
      return false;
    }
  }
  return names(path.join(home, ".claude.json")) || names(path.join(cwd, ".mcp.json"));
}

async function androidWorldMcpState() {
  if (env.ANDROIDWORLD_MCP_ENFORCE === "0") return { active: false, readOnly: false };
  if (env.ANDROIDWORLD_MCP_ENFORCE === "1") return { active: true, readOnly: false };
  if (env.ANDROIDWORLD_MCP_ENFORCE === "readonly") return { active: true, readOnly: true };
  if (!mcpConfigured()) return { active: false, readOnly: false };
  try {
    const stateFile = path.join(os.homedir(), ".androidworld", "state.json");
    const st = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    const access = String(st.mcpAccess || "Off");
    const port = Number(st.mcpPort || 0);
    if (access === "Off" || !Number.isInteger(port) || port <= 0) return { active: false, readOnly: false };
    const listening = await tcpOpen(port);
    return { active: listening, readOnly: access === "ReadOnly" };
  } catch {
    return { active: false, readOnly: false };
  }
}

// Native adb / emu commands that have a direct AndroidWorld MCP equivalent.
function androidWorldReplacement(st) {
  const { cmd, args } = st;
  if (cmd !== "adb" && cmd !== "emu") return null;
  const words = args.join(" ").split(/\s+/).filter(Boolean);
  if (cmd === "emu") {
    if (words[0] === "shot") return { tool: "screenshot (or get_ui for text/refs)", readOnly: true };
    if (words[0] !== "adb") return null;
  }
  const has = (a, b) => {
    const i = words.indexOf(a);
    return i >= 0 && (b === undefined || words[i + 1] === b);
  };
  if (words.includes("devices") && !words.includes("shell")) return { tool: "list_devices", readOnly: true };
  if (words.includes("screencap")) return { tool: "screenshot (or get_ui for text/refs)", readOnly: true };
  if (has("input", "tap")) return { tool: "tap", readOnly: false };
  if (has("input", "swipe") || has("input", "draganddrop") || has("input", "roll")) return { tool: "swipe", readOnly: false };
  if (has("input", "text")) return { tool: "type_text", readOnly: false };
  if (has("input", "keyevent")) return { tool: "press_key", readOnly: false };
  if (has("am", "start") || words.includes("monkey")) return { tool: "open_app", readOnly: false };
  if (has("am", "force-stop") || has("pm", "clear")) return { tool: "manage_app", readOnly: false };
  if (has("pm", "list") && words[words.indexOf("list") + 1] === "packages") return { tool: "list_apps", readOnly: true };
  if (has("pm", "grant") || has("pm", "revoke")) return { tool: "set_permission", readOnly: false };
  if (has("dumpsys", "jobscheduler")) return { tool: "get_work_jobs", readOnly: true };
  if (has("settings", "put") || has("wm", "density") || (has("cmd", "uimode") && words.includes("night")))
    return { tool: "set_device_settings", readOnly: false };
  const lcIdx = words.indexOf("logcat");
  if (lcIdx >= 0) {
    const after = words.slice(lcIdx + 1);
    const bIdx = after.indexOf("-b");
    if (bIdx >= 0 && after[bIdx + 1] === "crash") return { tool: "get_last_crash", readOnly: true };
    if (after.some((x) => x === "-d" || x === "--dump" || /^-[a-zA-Z]*d[a-zA-Z]*$/.test(x)))
      return { tool: "logcat (or get_last_crash for crashes)", readOnly: true };
  }
  return null;
}

function findAndroidWorldReplacement(pipelines) {
  for (const pipe of pipelines)
    for (const st of pipe) {
      if (st.inner.length) {
        const hit = findAndroidWorldReplacement(st.inner);
        if (hit) return hit;
      }
      const rep = androidWorldReplacement(st);
      if (rep) return { ...rep, st };
    }
  return null;
}

// Slow / brittle raw Android UI commands that should go through AndroidWorld MCP or dev.sh.
function slowAndroidUi(st) {
  const { cmd, args } = st;
  if (cmd !== "adb" && cmd !== "emu") return null;
  const words = args.join(" ").split(/\s+/);
  const uiIdx = words.indexOf("uiautomator");
  if (uiIdx >= 0 && words[uiIdx + 1] === "dump") return "uiautomator";
  const inIdx = words.indexOf("input");
  if (inIdx >= 0 && words[inIdx + 1] === "text") {
    const rest = args.slice(args.findIndex((a) => a.includes("text")) + 1).join(" ");
    const full = words.slice(inIdx + 2).join(" ");
    if (/[^\x20-\x7e]/.test(rest) || /[^\x20-\x7e]/.test(full)) return "adb-input-unicode";
  }
  return null;
}

function findSlowAndroidUi(pipelines) {
  for (const pipe of pipelines)
    for (const st of pipe) {
      if (st.inner.length) {
        const hit = findSlowAndroidUi(st.inner);
        if (hit) return hit;
      }
      const kind = slowAndroidUi(st);
      if (kind) return { kind, st };
    }
  return null;
}

// first dump that nothing after it cuts down; a wrapper or $(...) body counts unless its own
// stage or a later one cuts it (`bash -c "cat a.log" | head -5`, `lm-ask q <<< "$(cat a.log)"`)
function findDump(pipelines, ps = false) {
  for (const pipe of pipelines)
    for (let i = 0; i < pipe.length; i++) {
      if (pipe.slice(i).some(cuts)) continue;
      if (pipe[i].inner.length) {
        const hit = findDump(pipe[i].inner, ps || /^(powershell|pwsh)$/.test(pipe[i].cmd));
        if (hit) return hit;
      }
      const kind = dump(pipe[i]);
      if (kind) return { kind, st: pipe[i], ps: ps || PS_CMDS.has(pipe[i].cmd) };
    }
  return null;
}

// lm-ask can answer: a Jev key (env or file) or the local model up
const canAsk = () => canAnswer({ jev: true });

// needAsk: only deny when lm-ask could answer (the log fixes point at it)
async function deny(kind, detail, reason, needAsk = true) {
  if (needAsk && !(await canAsk())) process.exit(0);
  await usage("tool-guard", 0, 0, `denied ${kind}`, detail);
  emit({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `[tool-guard] ${reason}`,
    },
  });
  process.exit(0);
}

const command = String(ti.command ?? "");
const short = (s) => (s.length > 100 ? s.slice(0, 97) + "..." : s);
const bypass = /\bLM_ENFORCE=0\b/.test(command);
const cwd = input.cwd || process.cwd();

// Per-session counters: searches since the last nudge, nudges since the last jgl/jg/lm-rank
// or edit, and `force` (deny the next steerable search once).
const sid = String(input.session_id || "").replace(/[^\w-]/g, "");
const dir = path.join(os.homedir(), ".local-model", "state");
const file = path.join(dir, `enforce-${sid}.json`);
let state = {};
try {
  if (sid) state = JSON.parse(fs.readFileSync(file, "utf8"));
} catch {}
const save = () => {
  if (!sid) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, file);
    // Old sessions: drop state files untouched for 2 days.
    const cut = Date.now() - 2 * 86400e3;
    for (const f of fs.readdirSync(dir))
      if (f.startsWith("enforce-") && fs.statSync(path.join(dir, f)).mtimeMs < cut) fs.rmSync(path.join(dir, f), { force: true });
  } catch {}
};
const reset = () => {
  const had = state.searches || state.nudges || state.force;
  state = {};
  if (had) save();
};

// A search for code: rg/grep over a folder, a glob or the working folder, as the first pipeline
// stage. Not `cmd | grep x` (a filter) and not a look inside files named explicitly.
const isDir = (p) => {
  try {
    return fs.statSync(path.resolve(cwd, p)).isDirectory();
  } catch {
    return false;
  }
};
function codeSearch(st) {
  if (!st || !GREPS.has(st.cmd)) return false;
  const { files } = grepInfo(st);
  if (files.length) return files.some((f) => isDir(f) || /[*?[]/.test(f));
  const plainGrep = ["grep", "egrep", "fgrep", "zgrep"].includes(st.cmd);
  return !plainGrep || st.args.some((x) => x === "--recursive" || /^-[a-zA-Z]*[rR]/.test(x));
}
const GOOD = ["jgl", "jg", "lm-rank"];
const pipelines = tool === "Bash" && command && !bypass ? parse(command) : [];
const usedGood = pipelines.flat().some((st) => GOOD.includes(st.cmd));
const searchStage = pipelines.map((p) => p[0]).find(codeSearch);
// pattern of this call when it is a code search, else null
const searchPattern =
  tool === "Grep" && ti.output_mode !== "count" && (!ti.path || isDir(ti.path))
    ? String(ti.pattern ?? "")
    : !usedGood && searchStage
      ? String(grepInfo(searchStage).pattern ?? "")
      : null;

if (event === "PreToolUse") {
  if (tool === "Bash") {
    if (!command || bypass) process.exit(0);
    const uiHit = findSlowAndroidUi(pipelines);
    if (uiHit) await deny(uiHit.kind, command, FIX[uiHit.kind](short([uiHit.st.cmd, ...uiHit.st.args].join(" "))), false);
    const awHit = findAndroidWorldReplacement(pipelines);
    if (awHit) {
      const aw = await androidWorldMcpState();
      if (aw.active && (awHit.readOnly || !aw.readOnly)) {
        await deny("androidworld-mcp", command, FIX["androidworld-mcp"](short([awHit.st.cmd, ...awHit.st.args].join(" ")), awHit.tool), false);
      }
    }
    const hit = findDump(pipelines);
    if (hit) await deny(hit.kind, command, FIX[hit.kind](short([hit.st.cmd, ...hit.st.args].join(" ")), hit.ps));
  } else if (tool === "Read" && isLog(ti.file_path)) {
    if (ti.limit && ti.limit <= LINES) process.exit(0);
    await deny(
      "read",
      ti.file_path,
      `Reading ${path.basename(ti.file_path)} loads the whole log into your context. Ask the local model:\n` +
        `  ${LM} choice "What is the root cause?" a="..." other="other" < "${ti.file_path}"\n` +
        `For exact lines: Grep with output_mode "count" first, then Read with offset and limit <= ${LINES}.`,
    );
  } else if (tool === "Grep" && (isLog(ti.path) || isLog(ti.glob)) && ti.output_mode === "content") {
    const limit = ti.head_limit ?? 250;
    if (limit > 0 && limit <= LINES) process.exit(0);
    await deny(
      "search",
      `${ti.pattern} ${ti.path ?? ti.glob}`,
      `Grep content mode on a log prints every match. Use output_mode "count" first, then head_limit <= ${LINES}, ` +
        `or ask the local model: \`${LM} choice "<question>" a="..." other="other" < FILE\`.`,
    );
  }
  // Forced: after repeated nudges, the next search that jgl answers better is refused once.
  if (state.force && searchPattern !== null) {
    const better = await pick(searchPattern);
    if (better) {
      state.force = false;
      state.nudges = 0;
      save();
      const again =
        tool === "Grep"
          ? "Refused once: if you need this exact text, repeat the same Grep and it will run."
          : `Refused once: for an exact string, run it as \`LM_ENFORCE=0 rg -n "..."\`.`;
      await deny(`search-${better.tool}`, tool === "Grep" ? `Grep ${ti.pattern}` : command,
        `You keep searching text after earlier notes. For "${short(searchPattern)}" use ${better.text}\n${again}`, false);
    }
  }
  process.exit(0);
}

if (event !== "PostToolUse" || !sid) process.exit(0);

if (EDIT_TOOLS.has(tool) || usedGood) {
  reset();
  process.exit(0);
}

const notes = [];
if (searchPattern !== null) {
  state.searches = (state.searches || 0) + 1;
  if (state.searches >= SEARCHES) {
    const better = await pick(searchPattern);
    notes.push(
      `[tool-guard] ${state.searches} text searches in a row. ` +
        (better
          ? `For "${short(searchPattern)}" use ${better.text}`
          : `If you do not know the exact name, ask by meaning: \`~/.local-model/jgl --files "<what the code does>"\`. ` +
            `If the hits are many, let \`~/.local-model/lm-rank\` pick the files worth opening. Keep rg for exact names and error strings.`) +
        (state.nudges >= 1 ? ` The next search like this is refused once.` : ""),
    );
    await usage("tool-guard", 0, 0, `search-nudge${better ? "-" + better.tool : ""}`, tool === "Grep" ? `Grep ${ti.pattern}` : command);
    state.searches = 0;
    state.nudges = (state.nudges || 0) + 1;
    if (state.nudges >= 2) state.force = true;
  }
}
save();
if (notes.length) emit({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: notes.join("\n") } });

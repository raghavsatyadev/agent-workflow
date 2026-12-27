#!/usr/bin/env node
// Project-scoped service starter for Claude Code and Antigravity SessionStart hooks.
// Reads START_SERVICES from <project>/agent-kit.env (or auto-detects AndroidWorld for Android
// projects or whenever the androidworld MCP server is configured on this machine) and launches
// missing background services without blocking the session:
//   - androidworld: headless AndroidWorld MCP server (`--mcp`) when not already listening
//   - chrome: user's main Google Chrome profile (for CUA driver) when Chrome is not running
// Global Ollama / local-model startup is handled separately by lm-on / agy-hook.mjs.
// Disable with AW_AUTO_START_SERVICES=0.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const mode = args[0] === "agy" || args[0] === "claude" ? args[0] : "cli";

function done(summary = "") {
  if (mode === "agy") {
    process.stdout.write("{}\n");
  } else if (summary && mode !== "claude") {
    process.stdout.write(summary + "\n");
  }
  process.exit(0);
}

if (process.env.AW_AUTO_START_SERVICES === "0") done();

let input = {};
if (mode === "agy" || mode === "claude") {
  try {
    if (!process.stdin.isTTY) {
      const raw = fs.readFileSync(0, "utf8").trim();
      if (raw) input = JSON.parse(raw);
    }
  } catch {}
}

function flagValue(name) {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : "";
}

function git(dir, ...gitArgs) {
  try {
    return execFileSync("git", gitArgs, {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 3000,
    }).trim();
  } catch {
    return "";
  }
}

function parseEnvFile(filePath) {
  const map = {};
  try {
    const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      map[key] = val;
    }
  } catch {}
  return map;
}

function findKitEnv(startDir) {
  if (!startDir || !fs.existsSync(startDir)) return null;
  const direct = path.join(startDir, "agent-kit.env");
  if (fs.existsSync(direct)) return direct;
  const wtRoot = git(startDir, "rev-parse", "--show-toplevel");
  if (wtRoot) {
    const inWt = path.join(wtRoot, "agent-kit.env");
    if (fs.existsSync(inWt)) return inWt;
    const commonDir = git(wtRoot, "rev-parse", "--git-common-dir");
    if (commonDir) {
      const resolved = path.resolve(wtRoot, commonDir);
      if (path.basename(resolved) === ".git") {
        const inMain = path.join(path.dirname(resolved), "agent-kit.env");
        if (fs.existsSync(inMain)) return inMain;
      }
    }
  }
  return null;
}

function isTcpListening(port, host = "127.0.0.1", timeoutMs = 350) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ port, host });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeoutMs);
    sock.once("connect", () => finish(true));
    sock.once("timeout", () => finish(false));
    sock.once("error", () => finish(false));
  });
}

function psSingleQuote(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

function winCmdLine(bin, binArgs) {
  const quote = (a) => (/[\s"&|<>^]/.test(a) ? `"${String(a).replace(/"/g, '\\"')}"` : String(a));
  return [`"${String(bin).replace(/"/g, '\\"')}"`, ...binArgs.map(quote)].join(" ");
}

async function spawnDetached(bin, binArgs, hideWindow = false, checkPort = 0) {
  if (!bin || (/[\\/]/.test(bin) && !fs.existsSync(bin))) return false;
  // On Windows, hook runners place child processes in a Job Object (KILL_ON_JOB_CLOSE), which
  // kills plain detached spawns and Start-Process children when the hook exits. Spawning via
  // WMI Win32_Process.Create starts the process outside the hook's Job Object so it survives.
  if (process.platform === "win32") {
    try {
      const cmdLine = winCmdLine(bin, binArgs);
      const startup = hideWindow
        ? "$si = New-CimInstance -ClassName Win32_ProcessStartup -Namespace root/cimv2 -Property @{ ShowWindow = [uint16]0 } -ClientOnly; " +
          `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ${psSingleQuote(cmdLine)}; ProcessStartupInformation = $si }; if ($null -eq $r) { exit 99 }; if ($r.ReturnValue -ne 0) { exit $r.ReturnValue }`
        : `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ${psSingleQuote(cmdLine)} }; if ($null -eq $r) { exit 99 }; if ($r.ReturnValue -ne 0) { exit $r.ReturnValue }`;
      execFileSync("powershell.exe", ["-NoProfile", "-Command", startup], {
        stdio: "ignore",
        timeout: 4000,
        windowsHide: true,
      });
      return true;
    } catch (err) {
      // Known WMI Win32_Process.Create failure ReturnValues (2=AccessDenied, 3=InsufficientPrivilege,
      // 8=UnknownFailure, 9=PathNotFound, 21=InvalidParameter): process creation itself failed.
      if (typeof err?.status === "number" && [2, 3, 8, 9, 21].includes(err.status) && !err?.killed) return false;
      // Timeout, null $r (99), or PowerShell/WMI error: re-check port before falling back so we do not launch twice.
      if (checkPort > 0 && (await isTcpListening(checkPort, "127.0.0.1", 250))) return true;
    }
  }
  try {
    const child = spawn(bin, binArgs, {
      detached: true,
      stdio: "ignore",
      windowsHide: hideWindow,
    });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

function isExecutable(filePath) {
  try {
    if (!fs.statSync(filePath).isFile()) return false;
    if (process.platform === "win32") return true;
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function whichBin(names) {
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  if (process.platform !== "win32") {
    for (const extra of [path.join(os.homedir(), ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"]) {
      if (!dirs.includes(extra)) dirs.push(extra);
    }
  }
  for (const name of names) {
    for (const dir of dirs) {
      const cand = path.join(dir, name);
      if (isExecutable(cand)) return cand;
    }
  }
  return "";
}

function findAndroidWorldBin() {
  if (process.env.ANDROIDWORLD_BIN) {
    return fs.existsSync(process.env.ANDROIDWORLD_BIN) ? process.env.ANDROIDWORLD_BIN : null;
  }
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    const candidate = path.join(local, "AndroidWorld", "AndroidWorld.exe");
    return fs.existsSync(candidate) ? candidate : "";
  }
  if (process.platform === "darwin") {
    const candidates = [
      "/Applications/AndroidWorld.app/Contents/MacOS/AndroidWorld",
      path.join(os.homedir(), "Applications", "AndroidWorld.app", "Contents", "MacOS", "AndroidWorld"),
    ];
    for (const c of candidates) {
      if (isExecutable(c)) return c;
    }
    return whichBin(["androidworld", "AndroidWorld"]);
  }
  const fromPath = whichBin(["androidworld", "AndroidWorld"]);
  if (fromPath) return fromPath;
  const home = os.homedir();
  for (const candidate of [
    path.join(home, ".local", "bin", "androidworld"),
    path.join(home, ".local", "bin", "AndroidWorld"),
    "/opt/androidworld/bin/AndroidWorld",
    "/opt/androidworld/bin/androidworld",
    "/usr/local/bin/androidworld",
    "/usr/bin/androidworld",
  ]) {
    if (isExecutable(candidate)) return candidate;
  }
  return "";
}

function readAndroidWorldState() {
  let port = 53061;
  let mcpAccess = "FullControl";
  try {
    const statePath = path.join(os.homedir(), ".androidworld", "state.json");
    if (fs.existsSync(statePath)) {
      const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
      if (Number.isInteger(state?.mcpPort) && state.mcpPort > 0) port = state.mcpPort;
      if (state?.mcpAccess) mcpAccess = String(state.mcpAccess);
    }
  } catch {}
  return { port, mcpAccess };
}

function isAndroidWorldConfigured(workCwd) {
  const home = os.homedir();
  const files = [
    path.join(home, ".gemini", "config", "mcp_config.json"),
    path.join(home, ".gemini", "antigravity", "mcp_config.json"),
    path.join(home, ".claude.json"),
    ...(workCwd ? [path.join(workCwd, ".mcp.json")] : []),
  ];
  for (const f of files) {
    try {
      if (/"androidworld"\s*:/i.test(fs.readFileSync(f, "utf8"))) return true;
    } catch {}
  }
  try {
    const root = path.join(home, ".t3", "userdata", "providers", "antigravity");
    if (fs.existsSync(root)) {
      for (const d of fs.readdirSync(root)) {
        if (fs.existsSync(path.join(root, d, "antigravity-acp", "mcp", "androidworld"))) return true;
        const cfg = path.join(root, d, "config", "mcp_config.json");
        if (fs.existsSync(cfg) && /"androidworld"\s*:/i.test(fs.readFileSync(cfg, "utf8"))) return true;
      }
    }
  } catch {}
  return false;
}

async function waitForPort(port, waitMs) {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (await isTcpListening(port, "127.0.0.1", 250)) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return await isTcpListening(port, "127.0.0.1", 250);
}

function isProcessRunning(winImageNames, unixNames) {
  try {
    if (process.platform === "win32") {
      for (const img of winImageNames) {
        const out = execFileSync("tasklist", ["/FI", `IMAGENAME eq ${img}`, "/NH"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          timeout: 3000,
          windowsHide: true,
        });
        if (out.toLowerCase().includes(img.toLowerCase())) return true;
      }
      return false;
    }
    const out = execFileSync("ps", ["-ax", "-o", "comm="], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2000,
    });
    const lines = out.split(/\r?\n/).map((l) => l.trim().split("/").pop());
    return lines.some((name) => unixNames.some((u) => name === u));
  } catch {
    return false;
  }
}

function isRecentStamp(stampPath, windowMs) {
  try {
    const ts = Number(fs.readFileSync(stampPath, "utf8").trim());
    return Number.isFinite(ts) && Date.now() - ts < windowMs;
  } catch {
    return false;
  }
}

function writeStamp(stampPath) {
  try {
    fs.mkdirSync(path.dirname(stampPath), { recursive: true });
    fs.writeFileSync(stampPath, String(Date.now()), "utf8");
  } catch {}
}

async function withStartLock(dir, prefix, windowMs, onBusy, fn) {
  const lockDir = path.join(dir, `.${prefix}.lock`);
  const stampPath = path.join(dir, `.${prefix}.ts`);
  if (isRecentStamp(stampPath, windowMs)) return onBusy();
  let locked = false;
  try {
    fs.mkdirSync(dir, { recursive: true });
    try {
      if (Date.now() - fs.statSync(lockDir).mtimeMs > windowMs) fs.rmdirSync(lockDir);
    } catch {}
    fs.mkdirSync(lockDir);
    locked = true;
  } catch {
    return onBusy();
  }
  try {
    if (isRecentStamp(stampPath, windowMs)) return onBusy();
    return await fn(() => writeStamp(stampPath));
  } finally {
    if (locked) { try { fs.rmdirSync(lockDir); } catch {} }
  }
}

async function ensureAndroidWorld(waitMs = 0) {
  const { port, mcpAccess } = readAndroidWorldState();
  if (mcpAccess === "Off") return "androidworld:mcp-off";
  if (await isTcpListening(port)) return "androidworld:already-running";
  const awRunning = () => isProcessRunning(["AndroidWorld.exe"], ["AndroidWorld", "androidworld"]);
  const waitResult = async (idle) =>
    waitMs > 0 ? ((await waitForPort(port, waitMs)) ? "androidworld:started-ready" : "androidworld:started-waiting") : idle;
  if (awRunning()) return waitResult("androidworld:already-running");
  const bin = findAndroidWorldBin();
  if (bin === null) return "androidworld:failed";
  if (!bin) return "androidworld:not-installed";
  return withStartLock(
    path.join(os.homedir(), ".androidworld"),
    "start",
    15_000,
    () => waitResult("androidworld:already-starting"),
    async (markStarted) => {
      if (await isTcpListening(port)) return "androidworld:already-running";
      if (awRunning()) return waitResult("androidworld:already-running");
      markStarted();
      if (!(await spawnDetached(bin, ["--mcp"], true, port))) return "androidworld:failed";
      return waitResult("androidworld:started");
    },
  );
}

const LINUX_CHROME_COMM_RE = /^(chrome|google-chrome(-s(table)?)?|chromium(-browse(r)?)?)$/;

function isChromeRunning() {
  if (process.platform === "win32") return isProcessRunning(["chrome.exe"], []);
  if (process.platform === "darwin") return isProcessRunning([], ["Google Chrome"]);
  try {
    const out = execFileSync("ps", ["-eo", "comm="], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2000,
    });
    return out.split(/\r?\n/).some((l) => LINUX_CHROME_COMM_RE.test(l.trim()));
  } catch {
    try {
      for (const entry of fs.readdirSync("/proc")) {
        if (!/^\d+$/.test(entry)) continue;
        try {
          if (LINUX_CHROME_COMM_RE.test(fs.readFileSync(path.join("/proc", entry, "comm"), "utf8").trim())) return true;
        } catch {}
      }
    } catch {}
    return false;
  }
}

function findChromeBin() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) {
    return process.env.CHROME_BIN;
  }
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    const candidates = [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      path.join(local, "Google", "Chrome", "Application", "chrome.exe"),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return "";
  }
  if (process.platform === "darwin") {
    for (const app of [
      "/Applications/Google Chrome.app",
      path.join(os.homedir(), "Applications", "Google Chrome.app"),
    ]) {
      if (fs.existsSync(app)) return app;
    }
    return "";
  }
  const fromPath = whichBin(["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]);
  if (fromPath) return fromPath;
  for (const c of [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
    "/var/lib/flatpak/exports/bin/com.google.Chrome",
    "/var/lib/flatpak/exports/bin/org.chromium.Chromium",
  ]) {
    if (isExecutable(c)) return c;
  }
  return "";
}

async function ensureChrome() {
  if (isChromeRunning()) return "chrome:already-running";
  const bin = findChromeBin();
  if (!bin) return "chrome:not-installed";
  return withStartLock(
    path.join(os.homedir(), ".plan-keeper"),
    "chrome-start",
    15_000,
    () => "chrome:already-starting",
    async (markStarted) => {
      if (isChromeRunning()) return "chrome:already-running";
      markStarted();
      if (process.platform === "darwin" && bin.endsWith(".app")) {
        return (await spawnDetached("open", ["-ga", bin], false)) ? "chrome:started" : "chrome:failed";
      }
      // Launch the user's main Chrome profile (no --user-data-dir override) so CUA driver can attach.
      return (await spawnDetached(bin, ["--no-first-run", "--no-default-browser-check"], false))
        ? "chrome:started"
        : "chrome:failed";
    },
  );
}

async function main() {
  const explicitService = flagValue("--service");
  const rawWait = flagValue("--wait");
  const waitMs = rawWait ? Math.max(0, Number(rawWait) || 0) : mode === "agy" || mode === "claude" ? 4500 : 0;
  const workCwd = flagValue("--project") || input.cwd || input.workspacePaths?.[0] || process.cwd();
  const services = new Set();
  let explicitlyDisabled = false;

  if (explicitService) {
    for (const s of explicitService.split(/[\s,]+/).filter(Boolean)) services.add(s.toLowerCase());
  } else {
    const envPath = findKitEnv(workCwd);
    if (envPath) {
      const env = parseEnvFile(envPath);
      const raw = (env.START_SERVICES || "").trim().toLowerCase();
      if (raw) {
        if (raw === "none" || raw === "off" || raw === "false") {
          explicitlyDisabled = true;
        } else {
          for (const s of raw.split(/[\s,]+/).filter(Boolean)) services.add(s);
        }
      } else {
        const isAndroid =
          env.PROJECT_PROFILE === "android" ||
          Boolean((env.APP_MODULE || "").trim()) ||
          Boolean((env.APPLICATION_ID || "").trim()) ||
          Boolean((env.ANDROID_SKILLS || "").trim());
        if (isAndroid) services.add("androidworld");
      }
    }
    // Always keep AndroidWorld running when its MCP server is configured and installed,
    // even from multi-repo roots (e.g. CurrentProjects) or repos without agent-kit.env.
    if (!explicitlyDisabled && !services.has("androidworld") && isAndroidWorldConfigured(workCwd) && findAndroidWorldBin()) {
      services.add("androidworld");
    }
  }

  const results = [];
  if (services.has("androidworld")) results.push(await ensureAndroidWorld(waitMs));
  if (services.has("chrome")) results.push(await ensureChrome());

  done(results.join(" "));
}

main().catch(() => done());

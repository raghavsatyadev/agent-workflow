#!/usr/bin/env node
// PreToolUse guard that ensures AndroidWorld MCP is running on this PC before any
// androidworld MCP tool call runs (independent of local-model disabled flag).
// Usage: node androidworld-guard.mjs <claude|agy>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mode = process.argv[2] === "agy" ? "agy" : "claude";

function allow() {
  process.stdout.write(JSON.stringify(mode === "agy" ? { decision: "allow" } : {}) + "\n");
  process.exit(0);
}

function deny(reason) {
  if (mode === "agy") {
    process.stdout.write(JSON.stringify({ decision: "deny", reason }) + "\n");
  } else {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: reason,
        },
      }) + "\n",
    );
  }
  process.exit(0);
}

let input = {};
try {
  if (!process.stdin.isTTY) {
    const raw = fs.readFileSync(0, "utf8").trim();
    if (raw) input = JSON.parse(raw);
  }
} catch {
  allow();
}

function isAndroidWorldCall() {
  if (mode === "agy") {
    const name = String(input.toolCall?.name || "");
    const args = input.toolCall?.args || {};
    if (/^mcp_androidworld_/i.test(name)) return true;
    if (name === "call_mcp_tool" && String(args.ServerName || "").toLowerCase() === "androidworld") return true;
    return false;
  }
  return /^mcp__androidworld__/i.test(String(input.tool_name || ""));
}

if (!isAndroidWorldCall()) allow();

function readState() {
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

function isTcpListening(port, host = "127.0.0.1", timeoutMs = 200) {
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

function findStartServices() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(here, "start-services.mjs"),
    path.join(os.homedir(), ".plan-keeper", "start-services.mjs"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || "";
}

function launchHint(port) {
  if (process.platform === "win32") {
    return `Start AndroidWorld on PC first: \`Start-Process "$env:LOCALAPPDATA\\AndroidWorld\\AndroidWorld.exe" -ArgumentList '--mcp'\` (or open AndroidWorld from the Start Menu), wait until 127.0.0.1:${port} is listening, then retry.`;
  }
  if (process.platform === "darwin") {
    return `Start AndroidWorld first: \`open -a AndroidWorld --args --mcp\` (or \`/Applications/AndroidWorld.app/Contents/MacOS/AndroidWorld --mcp &\`), wait until 127.0.0.1:${port} is listening, then retry.`;
  }
  return `Start AndroidWorld first: \`androidworld --mcp &\`, wait until 127.0.0.1:${port} is listening, then retry.`;
}

async function main() {
  const { port, mcpAccess } = readState();
  if (mcpAccess === "Off") {
    deny("AndroidWorld MCP is set to Off in ~/.androidworld/state.json. Open AndroidWorld on PC and enable MCP in Settings before calling androidworld tools.");
  }
  if (await isTcpListening(port)) allow();

  const starter = findStartServices();
  if (starter) {
    spawnSync(process.execPath, [starter, "--service", "androidworld", "--wait", "8000"], {
      stdio: "ignore",
      timeout: 12000,
      windowsHide: true,
    });
    if (await isTcpListening(port, "127.0.0.1", 400)) allow();
  }

  deny(`AndroidWorld is not running on 127.0.0.1:${port} (auto-start did not bring it up in time). ${launchHint(port)}`);
}

main().catch(() => allow());

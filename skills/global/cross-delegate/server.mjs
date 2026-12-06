import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  CONFIG_PATH,
  MODEL_CATALOG,
  ensureConfigFile,
  loadConfig,
  resetConfig,
  saveConfig
} from "./config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_PATH = path.join(__dirname, "ui.html");

function parseArgs(argv) {
  let port = Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.CROSS_DELEGATE_PORT || 47831);
  let openBrowser = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port" && argv[i + 1]) {
      port = Number(argv[++i]);
    } else if (argv[i] === "--open") {
      openBrowser = true;
    }
  }
  return { port: Number.isFinite(port) ? port : 47831, openBrowser };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 128) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function openUrl(url) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  }
}

ensureConfigFile();
const { port, openBrowser } = parseArgs(process.argv.slice(2));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    const html = fs.readFileSync(UI_PATH, "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(html);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/config") {
    sendJson(res, 200, {
      configPath: CONFIG_PATH,
      catalog: MODEL_CATALOG,
      config: loadConfig()
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/config") {
    try {
      const body = await readBody(req);
      const saved = saveConfig(body);
      sendJson(res, 200, { ok: true, config: saved });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/reset") {
    sendJson(res, 200, { ok: true, config: resetConfig() });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

function listen(tryPort) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && tryPort !== 0) {
      listen(0);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(tryPort, "127.0.0.1", () => {
    const addr = server.address();
    const boundUrl = `http://127.0.0.1:${addr.port}`;
    console.log(`cross-delegate settings UI: ${boundUrl}`);
    console.log(`config file: ${CONFIG_PATH}`);
    if (openBrowser) openUrl(boundUrl);
  });
}

listen(port);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}

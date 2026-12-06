import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  CONFIG_PATH,
  ensureConfigFile,
  loadConfig,
  resetConfig,
  saveConfig
} from "./config.mjs";
import { discoverCatalog } from "./providers.mjs";
import { getQuotaSnapshot } from "./quota.mjs";
import { getStats } from "./stats.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_ASSETS = {
  "/": { file: "ui.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "ui.html", type: "text/html; charset=utf-8" },
  "/ui.css": { file: "ui.css", type: "text/css; charset=utf-8" },
  "/ui-components.js": { file: "ui-components.js", type: "application/javascript; charset=utf-8" },
  "/ui-analytics.js": { file: "ui-analytics.js", type: "application/javascript; charset=utf-8" },
  "/ui-settings.js": { file: "ui-settings.js", type: "application/javascript; charset=utf-8" },
  "/ui.js": { file: "ui.js", type: "application/javascript; charset=utf-8" }
};

function parseArgs(argv) {
  const sidecarPort = process.env.ANTIGRAVITY_SIDECAR_WEB_PORT;
  let port = Number(sidecarPort || process.env.CROSS_DELEGATE_PORT || 47831);
  let openBrowser = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port" && argv[i + 1]) {
      port = Number(argv[++i]);
    } else if (argv[i] === "--open") {
      openBrowser = true;
    }
  }
  return { port: Number.isFinite(port) ? port : 47831, openBrowser, isSidecar: !!sidecarPort };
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

function probeExisting(tryPort) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${tryPort}/api/config`, { timeout: 500 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

ensureConfigFile();
const { port, openBrowser, isSidecar } = parseArgs(process.argv.slice(2));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");

  if (req.method === "GET" && STATIC_ASSETS[url.pathname]) {
    const asset = STATIC_ASSETS[url.pathname];
    const body = fs.readFileSync(path.join(__dirname, asset.file), "utf8");
    res.writeHead(200, { "Content-Type": asset.type, "Cache-Control": "no-store" });
    res.end(body);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/config") {
    const [catalog, quota] = await Promise.all([discoverCatalog(), getQuotaSnapshot()]);
    sendJson(res, 200, { configPath: CONFIG_PATH, catalog, quota, config: loadConfig() });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/stats") {
    const range = url.searchParams.get("range") || "7d";
    const [catalog, quota] = await Promise.all([discoverCatalog(), getQuotaSnapshot()]);
    sendJson(res, 200, { ok: true, stats: getStats(range), catalog, quota });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/refresh") {
    const [catalog, quota] = await Promise.all([discoverCatalog(), getQuotaSnapshot({ force: true })]);
    sendJson(res, 200, { ok: true, catalog, quota });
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

async function listen(tryPort) {
  if (!isSidecar && tryPort !== 0 && (await probeExisting(tryPort))) {
    const existingUrl = `http://127.0.0.1:${tryPort}`;
    console.log(`cross-delegate settings UI already running: ${existingUrl}`);
    if (openBrowser) openUrl(existingUrl);
    process.exit(0);
  }
  server.once("error", (err) => {
    if (!isSidecar && err.code === "EADDRINUSE" && tryPort !== 0) {
      listen(0);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(tryPort, "127.0.0.1", () => {
    const addr = server.address();
    const boundUrl = `http://127.0.0.1:${addr.port}`;
    console.log(`agent-workflow console: ${boundUrl}`);
    console.log(`config file: ${CONFIG_PATH}`);
    if (openBrowser && !isSidecar) openUrl(boundUrl);
  });
}

listen(port);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.closeAllConnections?.();
    server.close();
    process.exit(0);
  });
}

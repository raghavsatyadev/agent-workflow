import http from "node:http";
import https from "node:https";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  CONFIG_PATH,
  ensureConfigFile,
  loadConfigWithMeta,
  resetConfigWithMeta,
  saveConfigWithMeta
} from "./config.mjs";
import { discoverCatalog } from "./providers.mjs";
import { getQuotaSnapshot } from "./quota.mjs";
import { getStats } from "./stats.mjs";
import { ensureLanTls } from "./tls.mjs";

function displayPath(p) {
  const home = os.homedir();
  if (!p || !home) return p;
  const norm = (s) => s.replace(/\\/g, "/").replace(/\/+$/, "");
  const np = norm(p);
  const nh = norm(home);
  const match = process.platform === "win32"
    ? np.toLowerCase().startsWith(nh.toLowerCase())
    : np.startsWith(nh);
  if (match && (np.length === nh.length || np[nh.length] === "/")) {
    return "~" + np.slice(nh.length);
  }
  return p;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_ASSETS = {
  "/": { file: "ui.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "ui.html", type: "text/html; charset=utf-8" },
  "/ui.css": { file: "ui.css", type: "text/css; charset=utf-8" },
  "/ui-mobile.css": { file: "ui-mobile.css", type: "text/css; charset=utf-8" },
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

// Loopback by default; --lan (or CROSS_DELEGATE_HOST) opens it to the local network behind a token.
const HOST = process.env.CROSS_DELEGATE_HOST || (process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1");
const LOOPBACK_BIND = HOST === "127.0.0.1" || HOST === "::1" || HOST === "localhost";
const TOKEN = LOOPBACK_BIND ? "" : process.env.CROSS_DELEGATE_TOKEN || crypto.randomBytes(16).toString("hex");
const COOKIE = "aw_token";

function isLoopbackPeer(addr) {
  const ip = String(addr || "").replace(/^::ffff:/i, "");
  return ip === "::1" || /^127\./.test(ip);
}

function sameToken(given) {
  const a = Buffer.from(String(given || ""));
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Token from ?token=, the aw_token cookie, Authorization: Bearer, or x-aw-token.
function requestToken(req, url) {
  const q = url.searchParams.get("token");
  if (q) return q;
  const m = String(req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (m) return decodeURIComponent(m[1]);
  const auth = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (auth) return auth[1].trim();
  return req.headers["x-aw-token"] || "";
}

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === "IPv4" && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

// Loopback, RFC1918 (10/8, 172.16/12, 192.168/16) and link-local (169.254/16) peers only.
function isLocalPeer(addr) {
  const ip = String(addr || "").replace(/^::ffff:/i, "");
  if (ip === "::1" || /^fe80:/i.test(ip) || /^f[cd][0-9a-f]{2}:/i.test(ip)) return true;
  const m = ip.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

// Host header must be an IP literal, localhost, or a bare/.local/.lan name (blocks DNS rebinding via public names).
function isAllowedHost(header) {
  const host = String(header || "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) return true;
  if (host.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return true;
  return host === "localhost" || !host.includes(".") || /\.(local|lan|home\.arpa)$/.test(host);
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
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      raw += chunk;
      if (raw.length > 1024 * 128) {
        tooLarge = true;
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (tooLarge) return;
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
  const spawnQuiet = (cmd, args) => {
    try {
      const child = spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true });
      child.on("error", () => {});
      child.unref();
    } catch {}
  };
  if (process.platform === "win32") {
    spawnQuiet("cmd", ["/c", "start", "", url]);
  } else if (process.platform === "darwin") {
    spawnQuiet("open", [url]);
  } else {
    spawnQuiet("xdg-open", [url]);
  }
}

function probePath(tryPort, pathname, useHttps = false) {
  return new Promise((resolve) => {
    const mod = useHttps ? https : http;
    const opts = useHttps ? { timeout: 500, rejectUnauthorized: false } : { timeout: 500 };
    const req = mod.get(`${useHttps ? "https" : "http"}://127.0.0.1:${tryPort}${pathname}`, opts, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", () => resolve(0));
    req.on("timeout", () => {
      req.destroy();
      resolve(0);
    });
  });
}

async function probeExisting(tryPort) {
  for (const useHttps of [false, true]) {
    const code = await probePath(tryPort, "/api/ping", useHttps);
    if (code === 200) return useHttps ? "https" : "http";
    if (code === 404 && (await probePath(tryPort, "/api/config", useHttps)) === 200) return useHttps ? "https" : "http";
  }
  return "";
}

ensureConfigFile();
const { port, openBrowser, isSidecar } = parseArgs(process.argv.slice(2));

async function handle(req, res) {
  if (!isLocalPeer(req.socket.remoteAddress) || !isAllowedHost(req.headers.host)) {
    sendJson(res, 403, { error: "Forbidden: local network access only" });
    return;
  }
  const url = new URL(req.url || "/", "http://127.0.0.1");
  // Non-loopback peers need the token on /api/*; a valid ?token= on a page load sets the cookie for later calls.
  if (TOKEN && !isLoopbackPeer(req.socket.remoteAddress)) {
    const ok = sameToken(requestToken(req, url));
    if (url.pathname.startsWith("/api/") && !ok) {
      sendJson(res, 401, { error: "Unauthorized: open the LAN URL printed by the server (it carries ?token=)" });
      return;
    }
    if (ok && url.searchParams.has("token")) {
      const secure = !LOOPBACK_BIND ? "; Secure" : "";
      res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(TOKEN)}; Path=/; HttpOnly; SameSite=Strict${secure}`);
    }
  }
  // Cross-site pages can send text/plain or form POSTs without CORS; only application/json (which needs a
  // preflight that this server never grants) may change state, so a web page cannot rewrite the config.
  if (req.method === "POST" && !/^application\/json\b/i.test(String(req.headers["content-type"] || ""))) {
    sendJson(res, 415, { error: "POST requires Content-Type: application/json" });
    return;
  }

  if (req.method === "GET" && STATIC_ASSETS[url.pathname]) {
    const asset = STATIC_ASSETS[url.pathname];
    const body = fs.readFileSync(path.join(__dirname, asset.file), "utf8");
    res.writeHead(200, { "Content-Type": asset.type, "Cache-Control": "no-store" });
    res.end(body);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/ping") {
    sendJson(res, 200, { ok: true, lan: !LOOPBACK_BIND });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/config") {
    const [catalog, quota] = await Promise.all([discoverCatalog(), getQuotaSnapshot()]);
    const { config, configError, revision } = loadConfigWithMeta();
    sendJson(res, 200, { ok: true, configPath: displayPath(CONFIG_PATH), catalog, quota, config, configError, revision });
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
      const expectedRevision = req.headers["x-config-revision"] || body?._revision || "";
      const payload = body && typeof body === "object" && "config" in body && typeof body.config === "object"
        ? body.config : body;
      const saved = saveConfigWithMeta(payload, { expectedRevision: String(expectedRevision || "") || undefined });
      sendJson(res, 200, { ok: true, ...saved });
    } catch (err) {
      sendJson(res, err?.statusCode || 400, { ok: false, error: err.message, conflict: err?.statusCode === 409 });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/reset") {
    sendJson(res, 200, { ok: true, ...resetConfigWithMeta() });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

const requestListener = async (req, res) => {
  try {
    await handle(req, res);
  } catch (err) {
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: err?.message || String(err) });
    else res.end();
  }
};

// Plain HTTP stays loopback-only; --lan / non-loopback binds serve HTTPS with a local self-signed cert.
const lanTls = LOOPBACK_BIND ? null : ensureLanTls(lanAddresses());
const server = lanTls
  ? https.createServer({ key: lanTls.key, cert: lanTls.cert }, requestListener)
  : http.createServer(requestListener);

server.once("listening", () => {
  const addr = server.address();
  const scheme = lanTls ? "https" : "http";
  const boundUrl = `${scheme}://127.0.0.1:${addr.port}`;
  console.log(`agent-workflow console: ${boundUrl}/`);
  if (HOST === "0.0.0.0" || HOST === "::") {
    for (const ip of lanAddresses()) console.log(`agent-workflow console (LAN, self-signed HTTPS): https://${ip}:${addr.port}/?token=${TOKEN}`);
  } else if (!LOOPBACK_BIND) {
    console.log(`agent-workflow console (bound ${HOST}, self-signed HTTPS): https://${HOST}:${addr.port}/?token=${TOKEN}`);
  }
  if (lanTls) {
    console.log(`TLS cert: ${lanTls.certPath} (SHA-256: ${lanTls.fingerprint})`);
  }
  console.log(`config file: ${CONFIG_PATH}`);
  if (openBrowser && !isSidecar) openUrl(boundUrl);
});

async function listen(tryPort) {
  const existingScheme = !isSidecar && tryPort !== 0 ? await probeExisting(tryPort) : "";
  if (existingScheme) {
    if (!LOOPBACK_BIND) {
      console.error(`cross-delegate settings UI is already running on 127.0.0.1:${tryPort}; stop it first to restart with --lan.`);
      process.exit(1);
    }
    const existingUrl = `${existingScheme}://127.0.0.1:${tryPort}`;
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
  server.listen(tryPort, HOST);
}

listen(port);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.closeAllConnections?.();
    server.close();
    process.exit(0);
  });
}

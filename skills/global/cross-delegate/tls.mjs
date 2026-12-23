// Self-signed TLS certificate generator for cross-delegate console `--lan` mode.
// Zero external dependencies: builds a standard X.509 v3 ECDSA P-256 certificate via node:crypto,
// stores it under ~/.agents/console-tls/, and restricts key.pem to the current user only.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { CONFIG_DIR } from "./config.mjs";

const TLS_DIR = path.join(CONFIG_DIR, "console-tls");
const CERT_PATH = path.join(TLS_DIR, "cert.pem");
const KEY_PATH = path.join(TLS_DIR, "key.pem");

function derLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  let v = n;
  while (v > 0) { bytes.unshift(v & 0xff); v >>= 8; }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag, body) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.concat(body);
  return Buffer.concat([Buffer.from([tag]), derLen(buf.length), buf]);
}

function derInt(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from([buf]);
  let i = 0;
  while (i < b.length - 1 && b[i] === 0) i++;
  const trimmed = b.subarray(i);
  const padded = trimmed[0] & 0x80 ? Buffer.concat([Buffer.from([0]), trimmed]) : trimmed;
  return derTag(0x02, padded);
}

function derOid(dotStr) {
  const parts = dotStr.split(".").map(Number);
  const out = [40 * parts[0] + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i];
    const enc = [v & 0x7f];
    while ((v >>= 7) > 0) enc.unshift((v & 0x7f) | 0x80);
    out.push(...enc);
  }
  return derTag(0x06, Buffer.from(out));
}

function derBitString(buf) {
  return derTag(0x03, Buffer.concat([Buffer.from([0x00]), buf]));
}

function derUtcTime(date) {
  const p = (n) => String(n).padStart(2, "0");
  const s = `${p(date.getUTCFullYear() % 100)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`;
  return derTag(0x17, Buffer.from(s, "ascii"));
}

function ipv4Bytes(ip) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (!m) return null;
  const nums = m.slice(1).map(Number);
  return nums.every((x) => x >= 0 && x <= 255) ? Buffer.from(nums) : null;
}

function derExtension(oid, valueDer, critical = false) {
  const items = [derOid(oid)];
  if (critical) items.push(Buffer.from([0x01, 0x01, 0xff]));
  items.push(derTag(0x04, valueDer));
  return derTag(0x30, items);
}

function buildSelfSignedCert(sanIps = []) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
    publicKeyEncoding: { type: "spki", format: "der" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" }
  });

  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f;
  if (serial[0] === 0) serial[0] = 1;

  const sigAlg = derTag(0x30, [derOid("1.2.840.10045.4.3.2")]); // ecdsa-with-SHA256
  const cn = derTag(0x30, [
    derTag(0x31, [derTag(0x30, [derOid("2.5.4.3"), derTag(0x0c, Buffer.from("agent-workflow-console", "utf8"))])])
  ]);
  const now = Date.now();
  const validity = derTag(0x30, [
    derUtcTime(new Date(now - 3600 * 1000)),
    derUtcTime(new Date(now + 365 * 86400 * 1000))
  ]);

  const sanEntries = [
    derTag(0x82, Buffer.from("localhost", "ascii")),
    derTag(0x87, Buffer.from([127, 0, 0, 1])),
    derTag(0x87, Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]))
  ];
  const seen = new Set(["127.0.0.1"]);
  for (const ip of sanIps) {
    if (seen.has(ip)) continue;
    const bytes = ipv4Bytes(ip);
    if (bytes) {
      seen.add(ip);
      sanEntries.push(derTag(0x87, bytes));
    }
  }

  const extensions = derTag(0xa3, [
    derTag(0x30, [
      derExtension("2.5.29.19", derTag(0x30, []), true), // BasicConstraints CA:FALSE
      derExtension("2.5.29.15", derTag(0x03, Buffer.from([0x07, 0x80])), true), // KeyUsage: digitalSignature
      derExtension("2.5.29.37", derTag(0x30, [derOid("1.3.6.1.5.5.7.3.1")]), false), // EKU: serverAuth
      derExtension("2.5.29.17", derTag(0x30, sanEntries), false) // SAN
    ])
  ]);

  const tbs = derTag(0x30, [
    derTag(0xa0, [derInt(2)]), // v3
    derInt(serial),
    sigAlg,
    cn,
    validity,
    cn,
    publicKey,
    extensions
  ]);

  const sig = crypto.sign("sha256", tbs, privateKey);
  const certDer = derTag(0x30, [tbs, sigAlg, derBitString(sig)]);
  const b64 = certDer.toString("base64").match(/.{1,64}/g).join("\n");
  const certPem = `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`;
  return { cert: certPem, key: privateKey };
}

function restrictKeyPermissions(keyPath) {
  if (process.platform === "win32") {
    const user = process.env.USERNAME || os.userInfo().username;
    execFileSync("icacls", [keyPath, "/inheritance:r", "/grant:r", `${user}:(F)`], {
      stdio: "ignore",
      windowsHide: true
    });
  } else {
    fs.chmodSync(keyPath, 0o600);
  }
}

function existingCertUsable(certPem, keyPem, sanIps) {
  try {
    const x509 = new crypto.X509Certificate(certPem);
    const exp = Date.parse(x509.validTo);
    if (!Number.isFinite(exp) || exp - Date.now() < 30 * 86400 * 1000) return false;
    const sanSet = new Set((x509.subjectAltName || "").split(/,\s*/).map((s) => s.trim()));
    for (const ip of sanIps) {
      if (ipv4Bytes(ip) && !sanSet.has(`IP Address:${ip}`)) return false;
    }
    const pub = crypto.createPublicKey(keyPem);
    if (!x509.checkPublicKey(pub)) return false;
    return true;
  } catch {
    return false;
  }
}

export function ensureLanTls(sanIps = []) {
  fs.mkdirSync(TLS_DIR, { recursive: true, mode: 0o700 });
  if (fs.existsSync(CERT_PATH) && fs.existsSync(KEY_PATH)) {
    try {
      const cert = fs.readFileSync(CERT_PATH, "utf8");
      const key = fs.readFileSync(KEY_PATH, "utf8");
      if (existingCertUsable(cert, key, sanIps)) {
        restrictKeyPermissions(KEY_PATH);
        const fingerprint = new crypto.X509Certificate(cert).fingerprint256;
        return { cert, key, certPath: CERT_PATH, keyPath: KEY_PATH, fingerprint };
      }
    } catch {}
  }
  const { cert, key } = buildSelfSignedCert(sanIps);
  const tmpKey = `${KEY_PATH}.tmp-${process.pid}`;
  fs.writeFileSync(tmpKey, key, { encoding: "utf8", mode: 0o600 });
  restrictKeyPermissions(tmpKey);
  fs.renameSync(tmpKey, KEY_PATH);
  restrictKeyPermissions(KEY_PATH);
  const tmpCert = `${CERT_PATH}.tmp-${process.pid}`;
  fs.writeFileSync(tmpCert, cert, { encoding: "utf8", mode: 0o644 });
  fs.renameSync(tmpCert, CERT_PATH);
  const fingerprint = new crypto.X509Certificate(cert).fingerprint256;
  return { cert, key, certPath: CERT_PATH, keyPath: KEY_PATH, fingerprint };
}

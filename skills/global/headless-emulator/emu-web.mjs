// Browser view of a headless emulator: node emu-web.mjs <serial> <port> <stamp-dir>
// The page shows the screen (a new screenshot as soon as the last one arrives) and sends clicks as taps,
// drags as swipes and keys as key events. Only on 127.0.0.1. While a page is open the emulator counts as used,
// so `emu idle` does not pause it.
import http from "node:http";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [serial, port = "8790", stampDir] = process.argv.slice(2);
if (!serial) { console.error("usage: node emu-web.mjs <serial> [port] [stamp-dir]"); process.exit(2); }

const adb = (args, opts = {}) => new Promise((ok, fail) =>
  execFile("adb", ["-s", serial, ...args], { encoding: "buffer", maxBuffer: 64 << 20, ...opts },
    (e, out) => (e ? fail(e) : ok(out))));
const used = () => stampDir && fs.writeFileSync(path.join(stampDir, `${serial}.last`), `${Math.floor(Date.now() / 1000)}\n`);

// Remote and keyboard keys to Android key codes (TV: arrows are the D-pad, Enter is select).
const KEYS = { ArrowUp: 19, ArrowDown: 20, ArrowLeft: 21, ArrowRight: 22, Enter: 23, Escape: 4, Backspace: 4,
  Home: 3, " ": 85, PageUp: 24, PageDown: 25, m: 82, Tab: 61 };

const PAGE = `<!doctype html><meta charset=utf-8><title>${serial}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; padding: 10px 14px 14px; background: radial-gradient(640px 320px at 50% -10%, rgba(43,107,255,0.22), transparent 70%), #000; color: #e8eefb; font: 500 13px/1.4 "Google Sans Flex", system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .hud { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 7px 14px; border-radius: 999px; background: rgba(14,18,28,0.82); backdrop-filter: blur(18px); border: 1px solid rgba(255,255,255,0.12); box-shadow: inset 0 1px 0 rgba(255,255,255,0.10), 0 10px 28px -12px rgba(0,0,0,0.8); max-width: 96vw; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg, #2b6bff, #77c6fe); box-shadow: 0 0 10px rgba(43,107,255,0.8); }
  .serial { font-weight: 700; color: #92beff; font-variant-numeric: tabular-nums; }
  .hint { color: #9aa7bf; }
  #err { margin: 0; color: #fda4af; font-weight: 600; min-height: 0; }
  #err:empty { display: none; }
  canvas { max-width: 100vw; max-height: calc(100vh - 68px); border-radius: 20px; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 24px 64px -16px rgba(0,0,0,0.9); cursor: crosshair; user-select: none; touch-action: none; background: #05070c; }
</style>
<div class=hud><span class=dot></span><span class=serial>${serial}</span><span class=hint>Click to tap · drag to swipe · arrows/Enter · Esc = Back · type text</span></div>
<p id=err></p>
<canvas id=s></canvas>
<script>
const s = document.getElementById("s");
const g = s.getContext("2d");
const err = document.getElementById("err");
// Draw each shot into one canvas: swapping an <img> source many times a second makes the cursor flicker.
const load = async () => {
  try {
    const r = await fetch("/shot.png?" + Date.now());
    if (!r.ok) throw new Error((await r.text()).trim().split(String.fromCharCode(10)).pop());
    const b = await createImageBitmap(await r.blob());
    if (s.width !== b.width) { s.width = b.width; s.height = b.height; }
    g.drawImage(b, 0, 0); b.close(); err.textContent = ""; setTimeout(load, 150);
  } catch (e) { err.textContent = "No picture: " + (e.message || "server not reachable"); setTimeout(load, 1000); }
};
load();
const at = (e) => { const r = s.getBoundingClientRect();
  return [Math.round((e.clientX - r.left) * s.width / r.width), Math.round((e.clientY - r.top) * s.height / r.height)]; };
const send = (q) => fetch("/input?" + new URLSearchParams(q), { method: "POST" });
let down = null;
s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); down = [at(e), Date.now()]; };
s.onpointerup = (e) => { if (!down) return; const [[x1, y1], t] = down, [x2, y2] = at(e); down = null;
  if (Math.hypot(x2 - x1, y2 - y1) < 10) send({ t: "tap", x: x1, y: y1 });
  else send({ t: "swipe", x: x1, y: y1, x2, y2, ms: Math.max(100, Date.now() - t) }); };
const KEYS = ${JSON.stringify(Object.keys(KEYS))};
document.onkeydown = (e) => {
  if (KEYS.includes(e.key)) { send({ t: "key", k: e.key }); e.preventDefault(); }
  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) send({ t: "text", s: e.key });
};
</script>`;

const num = (v) => String(Math.max(0, Math.round(Number(v) || 0)));

// TV emulators have no touchscreen and TV apps ignore taps. There a click walks the D-pad focus to the item under
// the pointer (reading the screen layout after each step) and presses Enter.
const touch = adb(["shell", "dumpsys", "input"]).then((o) => /TOUCHSCREEN/.test(String(o))).catch(() => true);
const box = (b) => { const m = b.match(/\d+/g).map(Number); return { l: m[0], t: m[1], r: m[2], b: m[3] }; };
const inside = (x, y, n) => x >= n.l && x < n.r && y >= n.t && y < n.b;
async function nodes() {
  const xml = String(await adb(["exec-out", "uiautomator", "dump", "/dev/tty"], { timeout: 10000 }));
  // A node without a full bounds="[l,t][r,b]" (truncated dump) is skipped, not a crash.
  return [...xml.matchAll(/<node [^>]*>/g)]
    .filter(([n]) => (n.match(/bounds="([^"]+)"/)?.[1].match(/\d+/g) || []).length >= 4)
    .map(([n]) => ({ ...box(n.match(/bounds="([^"]+)"/)[1]),
      focusable: /focusable="true"/.test(n) || /clickable="true"/.test(n), focused: /focused="true"/.test(n) }));
}
async function focusClick(x, y) {
  for (let step = 0; step < 15; step++) {
    const all = await nodes();
    const hit = all.filter((n) => n.focusable && inside(x, y, n))
      .sort((a, b) => (a.r - a.l) * (a.b - a.t) - (b.r - b.l) * (b.b - b.t))[0];
    if (!hit) return;
    const f = all.filter((n) => n.focused).pop();
    if (!f || (inside((f.l + f.r) / 2, (f.t + f.b) / 2, hit) || inside((hit.l + hit.r) / 2, (hit.t + hit.b) / 2, f)))
      return adb(["shell", "input", "keyevent", "23"]);
    const dx = (hit.l + hit.r - f.l - f.r) / 2, dy = (hit.t + hit.b - f.t - f.b) / 2;
    const k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 22 : 21) : (dy > 0 ? 20 : 19);
    await adb(["shell", "input", "keyevent", String(k)]);
  }
}

http.createServer(async (req, res) => {
  // DNS rebinding: a public name that resolves to 127.0.0.1 keeps its own Host header, so only accept ours.
  if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) { res.writeHead(403); return res.end(); }
  used();
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/") { res.writeHead(200, { "content-type": "text/html" }); return res.end(PAGE); }
    if (url.pathname === "/shot.png") {
      const png = await adb(["exec-out", "screencap", "-p"], { timeout: 15000 });
      res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" }); return res.end(png);
    }
    if (url.pathname === "/input" && req.method === "POST") {
      const q = url.searchParams;
      const t = q.get("t");
      if (t === "tap" && !(await touch)) await focusClick(Number(q.get("x")), Number(q.get("y")));
      else if (t === "tap") await adb(["shell", "input", "tap", num(q.get("x")), num(q.get("y"))]);
      else if (t === "swipe") await adb(["shell", "input", "swipe", num(q.get("x")), num(q.get("y")),
        num(q.get("x2")), num(q.get("y2")), num(q.get("ms"))]);
      else if (t === "key" && KEYS[q.get("k")]) await adb(["shell", "input", "keyevent", String(KEYS[q.get("k")])]);
      // Text: letters and digits only, one at a time (input text needs shell escaping for the rest).
      else if (t === "text" && /^[A-Za-z0-9]$/.test(q.get("s") || "")) await adb(["shell", "input", "text", q.get("s")]);
      res.writeHead(204); return res.end();
    }
    res.writeHead(404); res.end();
  } catch (e) {
    res.writeHead(502, { "content-type": "text/plain" }); res.end(String(e.message || e));
  }
}).listen(Number(port), "127.0.0.1", () => console.log(`emu web: http://127.0.0.1:${port} (${serial}), Ctrl+C ends`));

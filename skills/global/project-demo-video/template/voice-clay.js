// "look": "clay" and the beat type "clay": a miniature world of modelling clay with real shadows, soft light and depth. Loaded after voice-hud.js.
// The blocks are here: pieces, pictures, signs, letters, light, camera, words. voice-clay-folk.js makes figures. What stands there and what happens is a film's own
// file ("scripts"): { "type": "clay", "scene": "bakery" } calls SCENES.bakery = { build(C), draw(C, t) }. Lengths are cm, turns are degrees.
const clayLin = (x) => (typeof x === 'string' ? hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) : x);
const clayFont = () => { if (clayFont.on) return; clayFont.on = 1; const s = document.createElement('style'); s.textContent = '@font-face{font-family:GC;src:url(google-sans-flex-clay.woff2);font-weight:1 1000}.big,.signoff{font-family:GC,G,sans-serif!important;font-variation-settings:normal!important;font-stretch:normal!important}'; document.head.append(s); document.fonts.load('800 40px GC'); };
LOOKS.clay = {
  vars: (o) => { const s = o.sky || {}, bg = full6((dark ? s.dark : s.light) || (dark ? '#2b2f63' : '#bfe0ea')); return { bg, card: dark ? '#14181f' : '#fffdf8', ink: full6(themed(o.ink) || (dark ? '#fff1d6' : '#43261a')) , pop: themed(o.pop) && full6(themed(o.pop)) }; },
  type: { wght: 800, wdth: 104, rond: 100, track: -0.012 }, dev: { b: 8, r: 1 }, flat: true,
  text: { right: [70, 560, 72, 'l', 300], left: [660, 560, 72, 'l', 300], top: [0, 1140, 66, 'c', 96], mid: [0, 1140, 92, 'c', 380], cap: [0, 1140, 60, 'c', 716] },
};
GROUND.clay = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// Things made by hand move in steps: 12 pictures a second. The camera and app pictures stay smooth.
const onTwos = (t) => Math.floor(t * 12 + 1e-3) / 12;
WORDS.clay = (c, t, ts, out) => {
  const u = onTwos(t) - onTwos(ts), z = t - out; if (u < -0.001 || z > 0.17) return hide(c);
  const k = u < 0.08 ? [1, 0.9, -1.5] : u < 0.16 ? [0.98, 1.04, 0.5] : [1, 1, 0], q = 1;
  c.style.visibility = 'visible'; c.style.filter = ''; c.style.opacity = z > 0 ? 1 - z / 0.17 : 1; c.style.transform = `scale(${k[0] * q},${k[1] * q}) rotate(${k[2]}deg)`; c.style.transformOrigin = '50% 88%';
};
// The words of a caption, rolled from clay: the letters stay as text for the layout check, a small picture lies over each.
function clayWord(span) {
  if (span.done) return; span.done = true; const cs = getComputedStyle(span), z = parseFloat(cs.fontSize), K = Math.max(2, window.devicePixelRatio || 1), w = span.offsetWidth, h = span.offsetHeight, m = z * 0.3, cv = document.createElement('canvas'); cv.width = Math.ceil((w + 2 * m) * K); cv.height = Math.ceil((h + 2 * m) * K);
  const mk = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(K, K); return g; }, a = mk(), base = span.dataset.col || cs.color;
  a.font = `${cs.fontWeight} ${z}px ${cs.fontFamily}`; a.letterSpacing = cs.letterSpacing; a.textBaseline = 'alphabetic'; const M = a.measureText(span.textContent), by = m + (h - M.fontBoundingBoxAscent - M.fontBoundingBoxDescent) / 2 + M.fontBoundingBoxAscent;
  const text = (g, r) => { g.font = a.font; g.letterSpacing = a.letterSpacing; g.textBaseline = 'alphabetic'; g.filter = r ? `blur(${r * K}px)` : 'none'; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = z * 0.035; g.fillText(span.textContent, m, by); g.strokeText(span.textContent, m, by); return g.getImageData(0, 0, cv.width, cv.height).data; };
  const A = text(a, 0), B1 = text(mk(), z * 0.045), B2 = text(mk(), z * 0.10), W = cv.width, H = cv.height, rgb = /(\d+)\D+(\d+)\D+(\d+)/.exec(base).slice(1).map((v) => (v / 255) ** 2.2), O = new ImageData(W, H), D = O.data, l = [-0.42, -0.62, 0.66], q = z * K, sd = rnd(w, z) * 40;
  const hh = (i) => (B1[i] * 0.55 + B2[i] * 0.75) / 255;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4 + 3, al = A[i] / 255; if (!al) continue; const s = 6 / q, px = x * s + sd, py = y * s, dent = CM.noise(px, py, 1) * 0.5 + 0.25 * CM.noise(px * 2.6, py * 2.6, 4), gx = (hh(i + 4) - hh(i - 4)) * q * 0.085 + 0.10 * (CM.noise(px + 0.3, py, 1) - CM.noise(px - 0.3, py, 1)), gy = (hh(i + W * 4) - hh(i - W * 4)) * q * 0.085 + 0.10 * (CM.noise(px, py + 0.3, 1) - CM.noise(px, py - 0.3, 1)), n = 1 / Math.hypot(gx, gy, 1), nl = Math.max(0, (-gx * l[0] - gy * l[1] + l[2]) * n), hv = Math.max(0, (-gx * -0.24 - gy * -0.36 + 0.9) * n), v = 0.5 + 0.76 * nl + 0.05 * dent, sp = 0.12 * hv ** 30 * nl;
    for (let e = 0; e < 3; e++) D[i - 3 + e] = 255 * Math.min(1, rgb[e] * v + sp) ** (1 / 2.2); D[i] = A[i]; }
  const g = cv.getContext('2d'), f = document.createElement('canvas'); f.width = W; f.height = H; f.getContext('2d').putImageData(O, 0, 0); g.filter = `blur(${z * 0.05 * K}px)`; g.globalAlpha = +(LK.o.shadow ?? 0.34); g.drawImage(a.canvas, 0, 0); g.globalCompositeOperation = 'source-in'; g.filter = 'none'; g.globalAlpha = 1; g.fillStyle = `rgba(${LK.o.shade || '40,18,30'},${LK.o.shadow ?? 0.34})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  const t2 = document.createElement('canvas'); t2.width = W; t2.height = H; t2.getContext('2d').drawImage(cv, z * 0.035 * K, z * 0.055 * K); g.clearRect(0, 0, W, H); g.drawImage(t2, 0, 0); g.drawImage(f, 0, 0);
  cv.style.cssText = `position:absolute;left:${-m}px;top:${-m}px;width:${W / K}px;height:${H / K}px`; span.style.position = 'relative'; span.style.color = 'transparent'; span.append(cv);
}

// One film's world. build(C) calls part(), plate(), sign(), figure(); draw(C, t) moves them.
class Clay {
  constructor(b) { Object.assign(this, { b, parts: [], meshes: [], pics: [], signs: [], marks: [], shots: [], env: null, now: 0 }); }
  get dark() { return dark; }
  // A piece. o: x, y, z, rx, ry, rz, s, sx, sy, sz, col, top (colour of its upper side) and topK (how much), spec, bump, lum (gives light itself), seed, kind.
  part(mesh, o = {}) { const p = { i: this.parts.length, spec: 0.5, bump: 0.16, lum: 0, seed: rnd(this.parts.length, 3) * 9, kind: 0, on: true, k: [1, 1, 1], ...o }; p.c = clayLin(o.col ?? '#ffffff'); p.t = o.top ? clayLin(o.top) : [0, 0, 0]; p.m = CM.mat(p); this.parts.push(p); this.meshes.push(mesh); return p; }
  tint(p, col) { p.c = clayLin(col); return p; }
  move(p, o) { p.m = Array.isArray(o) ? o : CM.mat(o); return p; }
  // A picture of the app on a flat plate, w x h cm. view: [x, y, w, h] in shares. r: round corners as a share of the width.
  plate(img, w, o = {}) { const im = IMG[img]; if (!im) throw Error(`clay: "${img}" is not in the beat's "pics"`); const v = o.view || [0, 0, 1, 1], h = o.h ?? (w * v[3] * im.height) / (v[2] * im.width); return this.part(CM.plate(w, h), { kind: 1, lum: 0.97, r: 0.03, ...o, w, h, view: v, a: this.pic(img), b: -1, open: 0, from: [0.5, 0.5], hl: null }); }
  pic(img) { let k = this.pics.indexOf(img); if (k < 0) k = this.pics.push(img) - 1; return k; }
  // Letters pressed on a plate. font size in shares of the plate's height, lines split at "|".
  sign(text, w, h, o = {}) { const s = { text, w, h, size: 0.6, ...o }; this.signs.push(s); return (s.p = this.part(CM.plate(w, h), { kind: 2, bump: 0.1, r: 0.1, ...o, w, h, view: [0, 0, 1, 1], ink: clayLin(o.ink ?? '#ffffff') })); }
  // Values over time: [[t, value, speed, damp], ...]; a value is a number or a list. twos: in steps of 1/12 s.
  track(L, twos = false) { const K = L.map((k) => [typeof k[0] === 'string' ? when(k[0]) : k[0], ...k.slice(1)]); return (t) => HUD.track(twos ? onTwos(t) : t, K); }
  mark(name, p, w = p.w, h = p.h) { this.marks.push([name, p, w, h]); }
  // Camera. shots: [{ at, x, y, z, dist, yaw, pitch, fov, ap, to: [{ at, x, ..., w }] }]: a cut at every shot, a glide at every "to".
  camera(shots) { this.shots = shots.map((s) => { const c0 = { x: 0, y: 6, z: 0, dist: 60, yaw: 0, pitch: 8, fov: 26, ap: 0.3, ...s }, tr = {}; for (const k of ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'fov', 'ap']) { tr[k] = new Pose(c0[k]); for (const m of s.to || []) if (m[k] !== undefined) tr[k].to(when(m.at), m[k], m.w ?? 3, 1); } return { t: s.at === undefined ? -99 : when(s.at), tr, drift: s.drift ?? 0.6 }; }); }
  cam(t) {
    let s = this.shots[0]; for (const x of this.shots) if (this.now >= x.t) s = x; const c = Object.fromEntries(Object.entries(s.tr).map(([k, v]) => [k, v.at(t)])), a = rad(c.yaw + s.drift * Math.sin(t * 0.41)), e = rad(c.pitch + 0.3 * s.drift * Math.sin(t * 0.33 + 1));
    const z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], l = Math.hypot(z[2], z[0]), x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]], at = [c.x, c.y, c.z], tan = Math.tan(rad(c.fov / 2));
    return { x, y, z, at, eye: at.map((v, i) => v + z[i] * c.dist), tan, ap: c.ap, focus: c.dist, reach: c.dist * tan * 2.5 + 16 };
  }
  // The letters of all signs on one picture: red is the letter, green its height.
  type() {
    const N0 = 2048, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = N0; g.fillStyle = '#000'; g.fillRect(0, 0, N0, N0); let x = 0, y = 0, row = 0;
    for (const s of this.signs) { const W = Math.min(N0, Math.round(s.px ?? 640)), H = Math.round((W * s.h) / s.w); if (x + W > N0) { x = 0; y += row; row = 0; } if (y + H > N0) throw Error('clay: too many letters for one picture, give signs a smaller "px"'); const L = s.text.split('|'), z = (H * s.size) / L.length;
      const put = (ctx, bl) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip(); ctx.filter = bl ? `blur(${bl}px)` : 'none'; ctx.font = `800 ${z}px GC`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = z * 0.05; const f = Math.min(1, (W * 0.9) / Math.max(...L.map((l) => ctx.measureText(l).width))); ctx.translate(x + W / 2, y + H / 2); ctx.scale(f, f); L.forEach((l, i) => { const Y = (i - (L.length - 1) / 2) * z * 1.12 / 1 + z * 0.04; ctx.fillText(l, 0, Y); ctx.strokeText(l, 0, Y); }); ctx.restore(); };
      g.globalCompositeOperation = 'lighter'; g.fillStyle = g.strokeStyle = '#f00'; put(g, 0); g.fillStyle = g.strokeStyle = '#0f0'; put(g, z * 0.07); s.p.view = [x / N0, y / N0, W / N0, H / N0]; x += W; row = Math.max(row, H); }
    return cv;
  }
  start() {
    let nv = 0, ni = 0; for (const m of this.meshes) { nv += m.p.length / 3; ni += m.i.length; } const v = new Float32Array(nv * 8), I = new Uint32Array(ni); let a = 0, c = 0;
    this.meshes.forEach((m, k) => { const n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], m.c?.[i] ?? 0, k], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[c + i] = m.i[i] + a; a += n; c += m.i.length; });
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv);
    this.data = new Float32Array(this.parts.length * CLAY_TX * 4); this.tris = ni / 3; this.gl = clayGL(cv, { v, i: I }, this.parts.length, this.pics.map((n) => IMG[n]), this.b.tex || [2048, 1536], this.type(), this.b.shadows ?? 2048);
  }
  fill() {
    const D = this.data; for (const p of this.parts) { const o = p.i * CLAY_TX * 4; if (!p.on) { D.fill(0, o, o + 12); continue; } D.set(p.m, o); D.set(p.c, o + 12); D[o + 15] = p.spec; D[o + 16] = p.lum; D[o + 17] = p.kind; D[o + 18] = p.bump; D[o + 19] = p.seed;
      if (p.kind === 1 || p.kind === 2) { D.set(p.view, o + 20); D[o + 24] = p.a ?? 0; D[o + 25] = p.b ?? -1; D[o + 26] = p.open ?? 0; D[o + 27] = p.w; D[o + 28] = p.r; D[o + 29] = p.from?.[0] ?? 0.5; D[o + 30] = p.from?.[1] ?? 0.5; D[o + 31] = p.h; if (p.hl) D.set(p.hl.box, o + 32); D.set(p.kind === 2 ? [...p.ink, 1] : p.hl ? [...clayLin(p.hl.col), p.hl.k] : [0, 0, 0, 0], o + 36); }
      else D.set([...p.t, p.topK ?? (p.top ? 1 : 0)], o + 36); D.set([...p.k, p.half ?? 0], o + 40); }
  }
  render(t) { this.fill(); const sh = 0.5 / 60; this.gl.render({ data: this.data, cam: (k) => this.cam(t + k * sh), env: this.env, P: this.b.passes ?? LK?.o.passes ?? 24 }); }
}
PRIM.clay = {
  rect: () => undefined,
  init(b) {
    const S = SCENES[b.scene]; if (!S) throw Error(`clay: no scene "${b.scene}"; name its file in "scripts"`); clayFont(); const C = (b.C = new Clay(b)); b.S = S; b.boxes = new Map(); S.build(C, b); C.late = true;
  },
  draw(b, t) {
    const C = b.C; if (C.late) { C.late = false; C.start(); (N.texts || []).filter((e) => e.beat === b).forEach((e) => e.lines.forEach((l) => [...l.children].forEach((c) => { const k = b.words?.[norm(c.textContent)]; if (k && c.style.color) c.style.color = themed(k); clayWord(c); }))); }
    C.now = t; C.marks = []; b.S.draw(C, t, b); C.render(t);
    if (typeof checkText !== 'function') return; const c = C.cam(t); for (const e of b.boxes.values()) hide(e);           // Boxes for the layout check only.
    C.marks.forEach(([n, p, w, h], i) => { if (!p.on) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } const q = [-1, 1].flatMap((x) => [-1, 1].map((y) => onFrame(c, CM.point(p.m, [(x * w) / 2, (y * h) / 2, 0])))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), T = Math.min(...Y); e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${T}px;width:${Math.max(...X) - l}px;height:${Math.max(...Y) - T}px`; });
  },
};

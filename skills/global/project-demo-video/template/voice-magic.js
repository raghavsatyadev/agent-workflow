// "look": "magic" and the beat type "magic": a small stage with a follow spot, gloves without a body, silk that is really simulated, cards, phones and a polished floor.
// Loaded after voice-clay.js (meshes: CM, letters) and voice-magic-gl.js, -hand.js, -cloth.js. What stands there and what happens is a film's own file ("scripts"):
// { "type": "magic", "scene": "trick" } calls SCENES.trick = { build(M), draw(M, t) }. Lengths are cm, turns are degrees, y is up, the audience is at +z.
const magicFont = () => { if (magicFont.on) return; magicFont.on = 1; const s = document.createElement('style'); s.textContent = '@font-face{font-family:GM;src:url(google-sans-flex-wide.woff2);font-weight:1 1000;font-stretch:25% 151%}'; document.head.append(s); document.fonts.load('700 40px GM'); };
LOOKS.magic = {
  vars: (o) => ({ bg: full6(themed(o.ground) || (dark ? '#07070a' : '#e9a51c')), card: dark ? '#17171c' : '#fff6de', ink: full6(themed(o.ink) || (dark ? '#fff8ea' : '#2a1204')), pop: full6(themed(o.pop) || (dark ? '#6fc3ff' : '#0b2fb0')) }),
  type: { wght: 760, wdth: 132, track: -0.03 }, dev: { b: 8, r: 1 }, flat: true,
  text: { right: [72, 520, 76, 'l', 400], left: [700, 510, 76, 'l', 400], top: [0, 1140, 60, 'c', 96], mid: [0, 1140, 92, 'c', 380], cap: [0, 1140, 60, 'c', 692] },
};
GROUND.magic = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// Follow-spot words: they are there at once, a little too large for two pictures, and leave as one.
WORDS.magic = (c, t, ts, out) => { const u = t - ts, z = t - out; if (u < -0.001 || z > 0.14) return hide(c); const k = 1 + 0.07 * Math.exp(-u * 22); c.style.visibility = 'visible'; c.style.filter = ''; c.style.opacity = z > 0 ? 1 - z / 0.14 : clamp(0.35 + u * 14); c.style.transform = `translateY(${(5 * Math.exp(-u * 20)).toFixed(2)}px) scale(${k.toFixed(4)})`; c.style.transformOrigin = '50% 80%'; };

// Even margins: the content is measured by its ink, then the plate is made around it, so all four sides are exactly "pad".
const magicInk = (cv, bg, min = 9) => { const w = cv.width, h = cv.height, d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data; let l = w, t = h, r = -1, b = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 20 && (!bg || Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > min)) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } } return [l, t, r + 1, b + 1]; };
const magicCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const MAGIC_PADS = [];
// A rounded slab with soft edges: phones, cards, boards.
function magicSlab(w, h, d, R, e = Math.min(d * 0.45, 0.3)) {
  const n = 9, O = []; for (const [cx, cy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = ((a0 + i / n) * Math.PI) / 2; O.push([cx, cy, Math.cos(a), Math.sin(a)]); }
  const rows = []; for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) { const a = ((s < 0 ? k : 4 - k) / 4) * Math.PI / 2; rows.push([e * (1 - Math.sin(a)), s * (d / 2 - e + e * Math.cos(a))]); } const m = { p: [], i: [] }, W = O.length;
  for (const [ins, z] of rows) for (const [cx, cy, c, s] of O) m.p.push(cx * (w / 2 - R) + c * (R - ins), cy * (h / 2 - R) + s * (R - ins), z); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W; i++) { const a = j * W + i, b = j * W + ((i + 1) % W); m.i.push(a, b, a + W, b, b + W, a + W); }
  for (const [j, z] of [[0, -d / 2], [rows.length - 1, d / 2]]) { const c = m.p.length / 3; m.p.push(0, 0, z); for (let i = 0; i < W; i++) m.i.push(c, j * W + i, j * W + ((i + 1) % W)); } CM.normals(m); for (let k = 2; k < m.p.length; k += 3) if (Math.abs(Math.abs(m.p[k]) - d / 2) < 1e-6) { m.n[k - 2] = m.n[k - 1] = 0; m.n[k] = Math.sign(m.p[k]); } return m;
}

class Magic {
  constructor(b) { Object.assign(this, { b, parts: [], meshes: [], pics: [], hands: [], silks: [], drapes: [], marks: [], shots: [], env: null, now: 0 }); }
  get dark() { return dark; }
  // A piece. kind: 0 solid, 1 picture, 3 light, 4 silk, 5 velvet, 7 floor, 8 cotton. spec and gloss (power): how it shines. lum: gives light itself. x8, k8: second colour (silk, stitches) and switch.
  part(mesh, o = {}) { const p = { i: this.parts.length, spec: 0.2, gloss: 24, bump: 0, lum: 0, kind: 0, on: true, ...o }; p.c = clayLin(o.col ?? '#ffffff'); p.sec = clayLin(o.x8 ?? '#ffffff'); p.m = CM.mat(o); this.parts.push(p); this.meshes.push(mesh); return p; }
  put(p, m) { p.m = Array.isArray(m) ? m : CM.mat(m); p.on = true; return p; }
  hide(...L) { for (const p of L.flat()) { p.on = false; if (p.all) this.hide(p.all); } }
  pic(im) { const o = typeof im === 'string' ? IMG[im] : im; if (!o) throw Error(`magic: "${im}" is not in the beat's "pics"`); let k = this.pics.indexOf(o); if (k < 0) k = this.pics.push(o) - 1; return k; }
  // A picture on a flat plate w cm wide. lum 1 is a screen, 0 is paper.
  plate(im, w, o = {}) { const I = typeof im === 'string' ? IMG[im] : im, a = this.pic(im), h = o.h ?? (w * I.height) / I.width; return this.part(CM.plate(w, h), { kind: 1, lum: 0, r: 0.03, spec: 0.25, gloss: 30, ...o, w, h, a, b: -1, open: 0, from: [0.5, 0.5], view: [0, 0, 1, 1], tap: [0, 0, 0], bright: 1 }); }
  // A card or a board with its picture in front: a slab, a face, a back. Move it with put(card, m).
  card(im, w, o = {}) { const f = this.plate(im, w, { r: 0.045, ...o }), h = f.h, d = o.d ?? 0.12, all = [f, this.part(magicSlab(w, h, d, (o.r ?? 0.045) * w + 0.001), { col: o.edge ?? '#ffffff', spec: 0.2 })]; if (o.back) all.push(this.plate(o.back, w, { r: o.r ?? 0.045, h })); const T = CM.mat({ z: d / 2 + 0.012 }), K = CM.mat({ ry: 180, z: -d / 2 - 0.012 }); return { w, h, face: f, all, put: (m) => { const M = Array.isArray(m) ? m : CM.mat(m); this.put(f, CM.mul(M, T)); this.put(all[1], M); if (all[2]) this.put(all[2], CM.mul(M, K)); return M; } }; }
  // A phone: body, screen, back. show(a, b, k, from): picture a, with b opening from a point; k 0 to 1.
  phone(im, o = {}) {
    const w = 6.9, h = (w * 2856) / 1280, D = 0.82, s = this.plate(im, w, { h, r: 0.06, lum: 0.96, spec: 0.5, gloss: 60 }), body = this.part(magicSlab(w + 0.42, h + 0.42, D, 0.62, 0.26), { col: o.col ?? '#23252b', spec: 0.9, gloss: 40 }), glass = this.part(magicSlab(w + 0.08, h + 0.08, 0.04, 0.45, 0.015), { col: '#020203', spec: 0.6, gloss: 60 }), bump = this.part(CM.join([[magicSlab(5.4, 1.9, 0.3, 0.94, 0.12), {}]]), { col: o.bump ?? '#32353d', spec: 0.9, gloss: 40 }), eyes = [-1.65, 0, 1.65].map((x) => [this.part(CM.lathe([[0.001, 0.12], [0.62, 0.12], [0.72, 0.05], [0.72, -0.1]], { lump: 0, hard: true }), { col: '#07080b', spec: 1.4, gloss: 70 }), x]);
    const all = [s, body, glass, bump, ...eyes.map((e) => e[0])]; return { w: w + 0.42, h: h + 0.42, d: D, screen: s, all, m: null,
      put: (m) => { const M = Array.isArray(m) ? m : CM.mat(m), at = (q) => CM.mul(M, CM.mat(q)); this.put(body, M); this.put(glass, at({ z: D / 2 + 0.006 })); this.put(s, at({ z: D / 2 + 0.034 })); this.put(bump, at({ y: h / 2 - 1.9, z: -D / 2 - 0.1 })); eyes.forEach(([e, x]) => this.put(e, at({ x, y: h / 2 - 1.9, z: -D / 2 - 0.27, rx: -90 }))); return M; },
      show: (a, b, k = 0, from = [0.5, 0.5]) => { s.a = this.pic(a); s.b = b && k > 0 ? this.pic(b) : -1; s.open = k >= 1 ? 9 : 2.6 * smooth(k); s.from = from; }, uv: (u, v) => [(u - 0.5) * w, (0.5 - v) * h, D / 2] };
  }
  // A plate around its content with the same margin on all sides. draw(g) paints on a w x h canvas with the ground "bg"; pad in px of that canvas.
  sheet(name, w, h, bg, pad, draw, min) { const c = magicCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = bg; g.fillRect(0, 0, w, h); draw(g, w, h); const q = magicInk(c, hex3(full6(bg)), min), o = magicCanvas(q[2] - q[0] + 2 * pad, q[3] - q[1] + 2 * pad), z = o.getContext('2d', { willReadFrequently: true }); z.fillStyle = bg; z.fillRect(0, 0, o.width, o.height); z.drawImage(c, q[0], q[1], q[2] - q[0], q[3] - q[1], pad, pad, q[2] - q[0], q[3] - q[1]); return this.log(name, o, bg, min); }
  // Part of an app picture as a plate: the ink inside "box" (px of the picture) in the middle of the same even margin.
  crop(name, img, box, pad, min, size) { const I = IMG[img], c = magicCanvas(box[2] - box[0], box[3] - box[1]), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(I, -box[0], -box[1]); const p = g.getImageData(2, 2, 1, 1).data, bg = '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join(''), q = magicInk(c, [p[0], p[1], p[2]], min), W = size?.[0] ?? q[2] - q[0] + 2 * pad, H = size?.[1] ?? q[3] - q[1] + 2 * pad, o = magicCanvas(W, H), z = o.getContext('2d', { willReadFrequently: true }); z.fillStyle = bg; z.fillRect(0, 0, W, H); z.drawImage(c, q[0], q[1], q[2] - q[0], q[3] - q[1], (W - q[2] + q[0]) / 2, (H - q[3] + q[1]) / 2, q[2] - q[0], q[3] - q[1]); return Object.assign(this.log(name, o, bg, min), { bg }); }
  log(name, o, bg, min) { const q = magicInk(o, hex3(full6(bg)), min); MAGIC_PADS.push({ name, w: o.width, h: o.height, l: q[0], t: q[1], r: o.width - q[2], b: o.height - q[3] }); o.name = name; return o; }
  // A glove. o: left, col, stitch, sleeve { col, cuff }, badge (a picture on the back of the hand). set(m, from, to, k, add).
  glove(o = {}) {
    const g = { ...o, i: this.hands.length, on: false, from: 'relax', to: 'relax', k: 0, add: null }, s = o.left ? -1 : 1, L = (pts, q = {}) => CM.lathe(pts, { lump: 0, seg: 40, ...q });
    g.p = this.part({ p: [0, 0, 0], n: [0, 1, 0], i: [] }, { col: o.col ?? '#f4f2ee', kind: 8, spec: o.spec ?? 0.05, gloss: 12, bump: 0.10, x8: o.stitch ?? '#9a9793', k8: 1 });
    const hem = this.part(CM.lathe([[2.1, -2.1], [2.75, -2.25], [3.0, -1.9], [2.92, -1.45], [2.35, -1.2], [2.1, -1.3]], { lump: 0, seg: 40 }), { col: o.col ?? '#f4f2ee', kind: 8, spec: 0.05, bump: 0.1 }), sl = o.sleeve || {};
    const cuff = this.part(L([[2.2, -1.9], [2.62, -1.95], [2.66, -2.6], [2.72, -3.6], [2.8, -5]]), { col: sl.cuff ?? '#fbfaf6', spec: 0.08 }), arm = this.part(L([[2.7, -3.7], [3.15, -3.62], [3.3, -4.0], [3.45, -8], [3.9, -16], [4.7, -32], [5.6, -60]]), { col: sl.col ?? '#101014', spec: sl.spec ?? 0.12, gloss: 10 }), pin = this.part(CM.ball(0.42, 0.42, 0.42, { lump: 0 }), { col: sl.pin ?? '#d9a441', spec: 1.2, gloss: 40 });
    g.all = [g.p, hem, cuff, arm, pin]; if (o.badge) { g.rim = this.part(magicSlab(4.7, 4.7, 0.36, 1.1, 0.14), { col: o.rim ?? '#ffffff', spec: 0.7, gloss: 40 }); g.badge = this.plate(o.badge, 4.24, { r: 0.21, spec: 0.3 }); g.all.push(g.rim, g.badge); }
    g.set = (m, from = 'relax', to = from, k = 1, add = null) => { Object.assign(g, { on: true, from, to, k, add }); const M = (g.m = Array.isArray(m) ? m : CM.mat(m)); this.put(g.p, M); this.put(hem, M); this.put(cuff, M); this.put(arm, M); this.put(pin, CM.mul(M, CM.mat({ x: s * 1.2, y: -4.6, z: -3.05 }))); if (g.badge) { this.put(g.rim, CM.mul(M, CM.mat({ x: s * 0.05, y: 4.7, z: -1.98, rx: 7 }))); this.put(g.badge, CM.mul(M, CM.mat({ x: s * 0.05, y: 4.7 - 0.026, z: -2.19, ry: 180, rx: -7 }))); } if (g.gone) { g.on = false; this.hide(g.p, hem, g.rim || [], g.badge || []); } };
    g.off = () => { g.on = false; this.hide(g.all); }; g.gone = false; g.off(); this.hands.push(g); return g;
  }
  // Silk that was simulated: a MAGIC_SILK.sim() result. show(sim, t) for this moment.
  silk(o = {}) { const s = { on: false, p: this.part({ p: [0, 0, 0], n: [0, 1, 0], i: [] }, { col: o.col ?? '#1a3bd6', kind: 4, x8: o.shine ?? '#8fb2ff', spec: 0.5 }) }; s.show = (sim, t) => { Object.assign(s, { on: true, sim, t }); this.put(s.p, {}); }; s.off = () => { s.on = false; this.hide(s.p); }; s.off(); this.silks.push(s); return s; }
  // A velvet curtain: f(u, v) -> [x, y, z], w x h points.
  drape(o = {}) { const s = { w: o.w ?? 220, h: o.h ?? 14, on: true, f: null, p: this.part({ p: [0, 0, 0], n: [0, 1, 0], i: [] }, { col: o.col ?? '#3a0a18', kind: 5, x8: o.shine ?? '#a03050' }) }; s.V = new Float32Array(s.w * s.h * 3); s.set = (f) => { s.f = f; s.on = true; this.put(s.p, {}); }; s.off = () => { s.on = false; this.hide(s.p); }; this.drapes.push(s); return s; }
  // Values over time: [[at, value, speed, damp], ...], on springs. "at" is a word or seconds of the film.
  track(L) { const K = L.map(([a, ...r]) => [typeof a === 'string' ? when(a) : a, ...r]).sort((a, b) => a[0] - b[0]), n = Array.isArray(K[0][1]) ? K[0][1].length : 0, P = Array.from({ length: n || 1 }, (_, j) => { const q = new Pose(n ? K[0][1][j] : K[0][1]); for (const [t, v, w, z] of K.slice(1)) q.to(t, n ? v[j] : v, w ?? 12, z ?? 0.86); return q; }); return (t) => (n ? P.map((q) => q.at(t)) : P[0].at(t)); }
  // Which pose of the hand: [[at, pose], ...]; a change takes d seconds around its word.
  poses(L, d = 0.16) { const K = L.map(([a, p]) => [typeof a === 'string' ? when(a) : a, p]); return (t) => { let i = 0; while (i + 1 < K.length && t >= K[i + 1][0] - d / 2) i++; return i ? [K[i - 1][1], K[i][1], clamp((t - K[i][0]) / d + 0.5)] : [K[0][1], K[0][1], 1]; }; }
  mark(name, p, o = {}) { this.marks.push([name, p, o]); }
  camera(shots) { this.shots = shots.map((s) => { const c0 = { x: 0, y: 9, z: 0, dist: 62, yaw: 0, pitch: 5, fov: 24, ap: 0.25, sx: 0, sy: 0, ...s }, tr = {}; for (const k of ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'fov', 'ap']) { tr[k] = new Pose(c0[k]); for (const m of s.to || []) if (m[k] !== undefined) tr[k].to(when(m.at), m[k], m.w ?? 3, m.damp ?? 1); } return { t: s.at === undefined ? -99 : when(s.at), tr, drift: s.drift ?? 0.25 }; }); }
  cam(t) {
    let s = this.shots[0]; for (const x of this.shots) if (this.now >= x.t) s = x; const c = Object.fromEntries(Object.entries(s.tr).map(([k, v]) => [k, v.at(t)])), q = this.shake || 0, a = rad(c.yaw + s.drift * Math.sin(t * 0.37)), e = rad(c.pitch + 0.3 * s.drift * Math.sin(t * 0.29 + 1) + q);
    const z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], l = Math.hypot(z[2], z[0]), x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]], at = [c.x, c.y, c.z], tan = Math.tan(rad(c.fov / 2)); return { x, y, z, at, eye: at.map((v, i) => v + z[i] * c.dist), tan, ap: c.ap, focus: c.dist, reach: c.dist * tan * 1.7 + 14 };
  }
  start() {
    for (const q of this.b.pics || []) if (!q.source) this.pic(typeof q === 'string' ? q : q.img);
    let nv = 0, ni = 0; for (const m of this.meshes) { nv += m.p.length / 3; ni += m.i.length; } const v = new Float32Array(nv * 8), I = new Uint32Array(ni), order = this.parts.map((p) => p.i).sort((a, b) => (this.parts[b].kind === 7) - (this.parts[a].kind === 7)); let a = 0, c = 0, nf = 0;
    for (const k of order) { const m = this.meshes[k], n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], m.c?.[i] ?? 0, k], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[c + i] = m.i[i] + a; a += n; c += m.i.length; if (this.parts[k].kind === 7) nf = c; }
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'), cap = [120000, 720000]; cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv);
    this.data = new Float32Array(this.parts.length * MAGIC_TX * 4); this.V = new Float32Array(cap[0] * 8); this.I = new Uint32Array(cap[1]); this.gl = magicGL(cv, { v, i: I, nf }, this.parts.length, this.pics, this.b.tex || [1024, 2048], cap, this.b.shadows ?? 2048);
  }
  fill() {
    const D = this.data, V = this.V, I = this.I; let nv = 0, ni = 0; const tri = (T, n) => { for (let i = 0; i < T.length; i++) I[ni + i] = T[i] + nv; ni += T.length; nv += n; };
    for (const p of this.parts) { const o = p.i * MAGIC_TX * 4; if (!p.on) { D.fill(0, o, o + 12); continue; } D.set(p.m, o); D.set(p.c, o + 12); D[o + 15] = p.spec; D[o + 16] = p.lum; D[o + 17] = p.kind; D[o + 18] = p.bump; D[o + 19] = p.gloss; D.set(p.sec, o + 32); D[o + 35] = p.k8 ?? 0;
      if (p.kind === 1) { D.set(p.view, o + 20); D[o + 24] = p.a; D[o + 25] = p.b; D[o + 26] = p.open; D[o + 27] = p.w; D[o + 28] = p.r; D[o + 29] = p.from[0]; D[o + 30] = p.from[1]; D[o + 31] = p.h; D.set([...p.tap, p.bright], o + 36); } }
    for (const g of this.hands) if (g.on) { const T = MAGIC_HAND.write(V, nv * 8, g.p.i, g.left, g.from, g.to, g.k, g.add); tri(T.i, T.n); }
    for (const s of this.silks) if (s.on) { const M = MAGIC_SILK.write(s.sim, s.t, V, nv * 8, s.p.i, s.up ?? 2); tri(MAGIC_SILK.tris(M, M), M * M); }
    for (const s of this.drapes) if (s.on && s.f) { const { w, h, V: Q } = s; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) Q.set(s.f(i / (w - 1), j / (h - 1)), (j * w + i) * 3); MAGIC_SILK.grid(Q, w, h, V, nv * 8, s.p.i); tri(MAGIC_SILK.tris(w, h), w * h); }
    return { data: D, v: V, nv, i: I, ni };
  }
  render(t) { const sh = 0.5 / 60; this.gl.render({ step: (k) => { this.marks = []; this.b.S.draw(this, t + k * sh, this.b); return this.fill(); }, env: () => this.env, cam: (k) => this.cam(t + k * sh), P: this.b.passes ?? LK?.o.passes ?? 18, S: this.b.steps_ ?? 9 }); }
}
PRIM.magic = {
  rect: () => undefined,
  init(b) {
    const S = SCENES[b.scene]; if (!S) throw Error(`magic: no scene "${b.scene}"; name its file in "scripts"`); magicFont(); if (b.hush) CUES.hush = b.hush.flatMap((h) => [when(h.from), when(h.to)]); if (b.sounds) for (const s of b.sounds) (CUES.scene ||= []).push({ ...s, t: when(s.at) }); if (b === B.at(-1)) CUES.musicEnd = 1e4;
    b.S = S; b.boxes = new Map(); b.M = new Magic(b); b.late = true;
  },
  draw(b, t) {
    const M = b.M; if (b.late) { b.late = false; b.S.build(M, b); M.start(); } M.now = t; M.render(t);
    if (typeof checkText !== 'function') return; const c = M.cam(t); for (const e of b.boxes.values()) hide(e);
    M.marks.forEach(([n, p], i) => { if (!p.on) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } const q = magicBox(c, p), W = Math.max(0, q[2] - q[0]); e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${q[0]}px;top:${q[1]}px;width:${W}px;height:${q[3] - q[1]}px`; });
  },
};
// The box of a plate in the 1280 x 800 frame.
function magicBox(c, p) { const q = [-1, 1].flatMap((x) => [-1, 1].map((y) => onFrame(c, CM.point(p.m, [(x * p.w) / 2, (y * p.h) / 2, 0])))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }

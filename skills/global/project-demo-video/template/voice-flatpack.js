// "look": "flatpack" and the beat type "flatpack": a clean product studio with crisp parts that click together, after the manner of an assembly leaflet.
// Loaded after voice-clay.js (it borrows the shapes in CM and the lists of parts and pictures of Clay). What stands there and what happens is a film's own file ("scripts"):
// { "type": "flatpack", "scene": "bench" } calls SCENES.bench = { build(C), draw(C, t) }. Lengths are cm, turns are degrees, times are seconds of the voice.
LOOKS.flatpack = {
  vars: (o) => ({ bg: full6(themed(o.bg) || (dark ? '#2b3038' : '#e9ecf0')), card: dark ? '#1b1f26' : '#ffffff', ink: full6(themed(o.ink) || (dark ? '#f4f6f9' : '#17191d')), pop: full6(themed(o.pop) || (dark ? '#ff8a5c' : '#c93a0a')) }),
  type: { wght: 640, wdth: 100, track: -0.03 }, dev: { b: 8, r: 1 }, flat: true,
  text: { right: [70, 560, 58, 'l', 120], left: [660, 560, 58, 'l', 120], top: [70, 1140, 58, 'l', 96], mid: [70, 1140, 58, 'l', 96], cap: [70, 1140, 58, 'l', 96] },
};
GROUND.flatpack = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// Words rise out of a slot at one speed, and are gone in two frames more than nothing.
WORDS.flatpack = (c, t, ts, out) => {
  const u = clamp((t - ts + 0.05) / 0.13), z = clamp((t - out) / 0.1); if (u <= 0 || z >= 1) return hide(c);
  c.style.visibility = 'visible'; c.style.filter = ''; c.style.opacity = 1 - z; c.style.transform = u < 1 ? `translateY(${(1 - u) * 42}%)` : ''; c.style.clipPath = u < 1 ? `inset(-20% -20% ${(1 - u) * 60}% -20%)` : '';
};
document.fonts.load('640 40px G');                    // Prints are measured while the scene is built.
const FP = {
  // A machine's move: gets going in the first "e" of the time, runs at one speed, stops as short.
  ease(u, e = 0.14) { u = clamp(u); const v = 1 / (1 - e); return u < e ? (v * u * u) / (2 * e) : u > 1 - e ? 1 - (v * (1 - u) ** 2) / (2 * e) : v * (u - e / 2); },
  // run(v0, [from, to, v1], [from, to, v2], ...): a number or a list over time. A move that starts at its end is a jump.
  run(v0, ...L) { const one = (p) => (t) => { let v = p(v0); for (const [a, b, w, e] of L) { if (t < a + LEAD) break; v = mix(v, p(w), b > a ? FP.ease((t - LEAD - a) / (b - a), e) : 1); } return v; }; return Array.isArray(v0) ? ((F) => (t) => F.map((f) => f(t)))(v0.map((_, i) => one((x) => x[i]))) : one((x) => x); },
  on: (t, a, b = 1e9) => t >= a + LEAD && t < b + LEAD,
  bump(t, a, d) { const u = (t - LEAD - a) / d; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; },
  // Outline of a rounded rectangle, n points a corner, against the clock from the right.
  round(w, h, r, n = 10) { r = Math.min(r, w / 2, h / 2); const P = []; [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([a, b, s]) => { for (let i = 0; i <= n; i++) { const q = rad(s + (90 * i) / n); P.push([a * (w / 2 - r) + Math.cos(q) * r, b * (h / 2 - r) + Math.sin(q) * r]); } }); return P; },
  // A slab in the plane of the picture, thickness d, corner r, edge bevelled by b. hole: [w, h, r, up], cut out of it.
  slab(w, h, d, r, b = 0.12, o = {}) {
    const n = o.n ?? 10, O = FP.round(w, h, r, n), N = O.length, m = { p: [], i: [] }, inset = (k) => FP.round(w - 2 * k, h - 2 * k, Math.max(0.01, r - k), n), ring = (P, z) => { const s = m.p.length / 3; P.forEach(([x, y]) => m.p.push(x, y, z)); return s; };
    const side = (s, e, flip) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; flip ? m.i.push(s + i, e + i, s + j, s + j, e + i, e + j) : m.i.push(s + i, s + j, e + i, s + j, e + j, e + i); } };
    const S = [[b, -d / 2], [b * 0.3, -d / 2 + b * 0.3], [0, -d / 2 + b], [0, d / 2 - b], [b * 0.3, d / 2 - b * 0.3], [b, d / 2]].map(([k, z]) => ring(inset(k), z)); for (let k = 0; k < S.length - 1; k++) side(S[k], S[k + 1]);
    if (o.hole) { const [hw, hh, hr, dy = 0] = o.hole, I = FP.round(hw, hh, hr, n).map(([x, y]) => [x, y + dy]), a = ring(I, d / 2), c = ring(I, -d / 2); side(S.at(-1), a); side(a, c); side(c, S[0]); }
    else for (const [s, z, f] of [[S.at(-1), d / 2, 0], [S[0], -d / 2, 1]]) { const c = m.p.length / 3; m.p.push(0, 0, z); for (let i = 0; i < N; i++) { const j = (i + 1) % N; f ? m.i.push(c, s + j, s + i) : m.i.push(c, s + i, s + j); } }
    return FP.flat(m);
  },
  // Normals that keep edges crisp: corners sharper than 40 degrees are not smoothed.
  flat(m, lim = 0.77) {
    const p = m.p, T = m.i.length / 3, fn = [], at = new Map(), q = { p: [], n: [], i: [] }, key = (a) => `${Math.round(p[a * 3] * 1e3)},${Math.round(p[a * 3 + 1] * 1e3)},${Math.round(p[a * 3 + 2] * 1e3)}`;
    for (let k = 0; k < T; k++) { const [a, b, c] = [0, 1, 2].map((j) => m.i[k * 3 + j] * 3), u = [0, 1, 2].map((j) => p[b + j] - p[a + j]), v = [0, 1, 2].map((j) => p[c + j] - p[a + j]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); fn.push([n, l]); for (let j = 0; j < 3; j++) { const e = key(m.i[k * 3 + j]); at.has(e) ? at.get(e).push(k) : at.set(e, [k]); } }
    for (let k = 0; k < T; k++) { const [n, l] = fn[k]; if (l < 1e-9) continue; for (let j = 0; j < 3; j++) { const a = m.i[k * 3 + j], s = [0, 0, 0]; for (const f of at.get(key(a))) { const [e, g] = fn[f]; if (g < 1e-9) continue; if ((e[0] * n[0] + e[1] * n[1] + e[2] * n[2]) / (g * l) > lim) for (let x = 0; x < 3; x++) s[x] += e[x]; } const L = Math.hypot(...s) || 1; q.p.push(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]); q.n.push(s[0] / L, s[1] / L, s[2] / L); q.i.push(q.i.length); } }
    return q;
  },
  box: (w, h, d, r = 0.14) => FP.flat(CM.box(w, h, d, r, { lump: 0, sub: 1 }), 0.5),
  // Turned part from points [radius, y]; sharp where the outline has a corner.
  turned: (pts, seg = 40) => FP.flat(CM.lathe(pts, { hard: 1, steps: 1, lump: 0, seg }), 0.86),
  roll: (pts, r, o = {}) => CM.roll(pts, r, { lump: 0, ...o }),
  // Meshes that already have normals, as one: [mesh, { x, y, z, rx, ry, rz, s }].
  join(list) { const m = { p: [], n: [], i: [] }; for (const [a, o = {}] of list) { const T = CM.mat(o), R = CM.mat({ rx: o.rx, ry: o.ry, rz: o.rz }), b = m.p.length / 3; for (let k = 0; k < a.p.length; k += 3) { const P = CM.point(T, [a.p[k], a.p[k + 1], a.p[k + 2]]), n = [a.n[k], a.n[k + 1], a.n[k + 2]]; m.p.push(...P); for (let j = 0; j < 3; j++) m.n.push(R[j] * n[0] + R[j + 3] * n[1] + R[j + 6] * n[2]); } for (const i of a.i) m.i.push(i + b); } return m; },
  // A dashed outline of a rounded rectangle, standing in the plane of the picture. r: half the thickness of the line.
  dashes(w, h, R, len = 1.6, r = 0.12) {
    const P = FP.round(w, h, R, 14), L = [0]; P.forEach((p, i) => L.push(L[i] + Math.hypot(...p.map((v, j) => P[(i + 1) % P.length][j] - v)))); const T = L.at(-1), n = Math.round(T / (len * 1.8)), at = (s) => { s = ((s % T) + T) % T; let i = L.findIndex((v) => v > s) - 1; if (i < 0) i = P.length - 1; const a = P[i], b = P[(i + 1) % P.length], u = (s - L[i]) / (L[i + 1] - L[i] || 1); return [mix(a[0], b[0], u), mix(a[1], b[1], u), 0]; };
    return FP.join(Array.from({ length: n }, (_, k) => [FP.roll([0, 1, 2, 3].map((j) => at((k * T) / n + (j * len) / 3)), r, { seg: 8, steps: 2, caps: 2 })]));
  },
};
class Flatpack extends Clay {
  constructor(b) { super(b); this.part(CM.normals({ p: [-900, 0, 900, 900, 0, 900, -900, 0, -900, 900, 0, -900], i: [0, 1, 2, 1, 3, 2] }), { kind: 4 }); }
  // o as in Clay.part; rough (0.1 polished, 0.5 satin, 0.9 matt), metal 0..1, gloss (how much it mirrors), lum (light of its own).
  part(mesh, o = {}) { const p = super.part(mesh, { bump: 0, ...o }); p.rough = o.rough ?? 0.55; p.metal = o.metal ?? 0; p.gloss = o.gloss ?? 1; return p; }
  // An app picture, w cm wide. p.b, p.open, p.from: a second picture opens from a point; feather is the soft edge. All in shares of the width.
  plate(img, w, o = {}) { const p = super.plate(img, w, { lum: 0.94, rough: 0.12, gloss: 0.6, ...o }); p.feather = o.feather ?? 0.12; return p; }
  // Letters printed on nothing: they lie 0.03 cm in front of what is behind them. h: height of a line of capitals and tails, align l, c, r at x.
  print(text, h, o = {}) { const lines = text.split('|'), g = Flatpack.pen(), f = `${o.wght ?? 640} 100px G`; g.font = f; g.letterSpacing = `${(o.track ?? -0.02) * 100}px`; const w = (Math.max(...lines.map((l) => g.measureText(l).width)) / 100) * h * 1.02 + h * 0.1, H = h * 1.24 * lines.length, s = { text, w, h: H, size: 1, tight: h, wght: o.wght ?? 640, track: o.track, align: o.align ?? 'l', px: o.px ?? 512 }; this.signs.push(s); const p = this.part(CM.plate(w, H), { kind: 5, rough: 0.9, gloss: 0, ...o, w, h: H, r: 0, view: [0, 0, 1, 1], ink: [0, 0, 0] }); s.p = p; p.dx = { l: w / 2, c: 0, r: -w / 2 }[s.align]; return p; }
  static pen() { return (Flatpack.g ||= document.createElement('canvas').getContext('2d')); }
  type() {
    const N0 = this.b.letters ?? 4096, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = N0; g.fillStyle = '#000'; g.fillRect(0, 0, N0, N0); let x = 0, y = 0, row = 0; const S = this.signs.map((s) => ({ s, W: Math.min(N0, Math.round(s.px ?? 512)), H: Math.round((Math.min(N0, s.px ?? 512) * s.h) / s.w) })).sort((a, b) => b.H - a.H);
    for (const { s, W, H } of S) { if (x + W > N0) { x = 0; y += row + 4; row = 0; } if (y + H > N0) throw Error('flatpack: too many letters for one picture, give prints a smaller "px"'); const L = s.text.split('|'), z = s.tight ? (H / L.length) / 1.24 : (H * s.size) / L.length; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.fillStyle = '#fff'; g.font = `${s.wght ?? 640} 100px G`; g.letterSpacing = `${(s.track ?? -0.02) * 100}px`; const q = Math.min(z / 100, (W - z * 0.1) / Math.max(...L.map((l) => g.measureText(l).width))); g.textBaseline = 'middle'; g.textAlign = { l: 'left', r: 'right' }[s.align] ?? 'center'; const X = x + { l: z * 0.05, r: W - z * 0.05 }[s.align] || x + W / 2; L.forEach((l, i) => { g.setTransform(q, 0, 0, q, s.align === 'l' ? x + z * 0.05 : s.align === 'r' ? x + W - z * 0.05 : X, y + H / 2 + (i - (L.length - 1) / 2) * (s.tight ? H / L.length : z * 1.15) + z * 0.05); g.fillText(l, 0, 0); });   /* Set at 100 px as it was measured, and never wider than its place. */  g.restore(); s.p.view = [x / N0, y / N0, W / N0, H / N0]; x += W + 4; row = Math.max(row, H); }
    return cv;
  }
  // A thin arrow along points [x, y, z] on the way of a hand: a.draw(k) shows the first k of it, the head runs in front.
  arrow(pts, o = {}) {
    const r = o.r ?? 0.14, P = []; const n = o.steps ?? 6; for (let i = 0; i < pts.length - 1; i++) { const q = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let j = 0; j < n; j++) { const t = j / n; P.push([0, 1, 2].map((e) => 0.5 * (2 * q[1][e] + (q[2][e] - q[0][e]) * t + (2 * q[0][e] - 5 * q[1][e] + 4 * q[2][e] - q[3][e]) * t * t + (3 * q[1][e] - q[0][e] - 3 * q[2][e] + q[3][e]) * t * t * t))); } } P.push(pts.at(-1));
    const rod = FP.turned([[0, 0], [1, 0], [1, 1], [0, 1]], 10), cone = FP.turned([[0, 0], [r * 3.4, 0], [0, r * 8]], 16), K = { col: o.col ?? (dark ? '#f4f6f9' : '#17191d'), rough: 0.8, gloss: 0.2, lum: dark ? 0.5 : 0, ...o.mat }, segs = P.slice(1).map(() => this.part(rod, { ...K })), head = this.part(cone, { ...K }), C = this;
    const L = [0]; P.slice(1).forEach((p, i) => L.push(L[i] + Math.hypot(...p.map((v, j) => v - P[i][j])))); const T = L.at(-1);
    return { segs, head, draw(k, off = [0, 0, 0]) { const s = clamp(k) * T, A = (p) => p.map((v, j) => v + off[j]); let tip = P[0], from = P[0]; segs.forEach((q, i) => { q.on = s > L[i] + 0.01; if (!q.on) return; const u = clamp((s - L[i]) / (L[i + 1] - L[i])), e = P[i].map((v, j) => mix(v, P[i + 1][j], u)); C.move(q, CM.span(A(P[i]), A(e), r)); tip = e; from = P[i]; }); head.on = s > 0.02; if (head.on) { const d = tip.map((v, j) => v - from[j]), l = Math.hypot(...d) || 1; C.move(head, CM.span(A(tip.map((v, j) => v - (d[j] / l) * r * 3)), A(tip.map((v, j) => v + (d[j] / l) * (1 - r * 3))), 1)); } } };
  }
  // shots: [{ at, x, y, z, dist, yaw, pitch, fov, ap, sx, sy, to: [[from, to, { ... }], ...] }]. A cut at every shot; every move runs from .. to in seconds of the voice. sx, sy shift the picture (1 is half a frame).
  camera(shots) { this.shots = shots.map((s) => { const c0 = { x: 0, y: 6, z: 0, dist: 60, yaw: 0, pitch: 8, fov: 26, ap: 0.12, sx: 0, sy: 0, ...s }, tr = {}; for (const k of ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'fov', 'ap', 'sx', 'sy']) tr[k] = FP.run(c0[k], ...(s.to || []).filter((m) => m[2][k] !== undefined).map(([a, b, v, e]) => [a, b, v[k], e ?? 0.3])); return { t: s.at === undefined ? -99 : s.at + LEAD, tr }; }); }
  cam(t) {
    let s = this.shots[0]; for (const x of this.shots) if (this.now >= x.t - 1e-6) s = x; const c = Object.fromEntries(Object.entries(s.tr).map(([k, f]) => [k, f(t)])), a = rad(c.yaw), e = rad(c.pitch);
    const z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]], at = [c.x, c.y, c.z], tan = Math.tan(rad(c.fov / 2));
    return { x, y, z, at, eye: at.map((v, i) => v + z[i] * c.dist), tan, ap: c.ap, focus: c.dist, reach: c.dist * tan * 2.1 + 14, shift: [c.sx, c.sy] };
  }
  see(c, p) { const d = p.map((v, i) => v - c.eye[i]), k = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], w = -k(c.z); return [640 + (k(c.x) / (w * c.tan) / 1.6 + c.shift[0]) * 640, 400 - (k(c.y) / (w * c.tan) + c.shift[1]) * 400]; }
  start() {
    let nv = 0, ni = 0; for (const m of this.meshes) { nv += m.p.length / 3; ni += m.i.length; } const v = new Float32Array(nv * 8), I = new Uint32Array(ni); let a = 0, c = 0;
    this.meshes.forEach((m, k) => { const n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], 0, k], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[c + i] = m.i[i] + a; a += n; c += m.i.length; });
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv); this.tris = ni / 3;
    this.data = new Float32Array(this.parts.length * FP_TX * 4); this.gl = flatpackGL(cv, { v, i: I, floor: this.meshes[0].i.length }, this.parts.length, this.pics.map((n) => IMG[n]), this.b.tex || [1024, 2048], this.type(), this.b.shadows ?? 2048);
  }
  fill() {
    const D = this.data; for (const p of this.parts) { const o = p.i * FP_TX * 4; if (!p.on) { D.fill(0, o, o + 12); continue; } D.set(p.m, o); D.set(p.c, o + 12); D[o + 15] = p.rough; D[o + 16] = p.lum; D[o + 17] = p.kind; D[o + 18] = p.metal; D[o + 19] = p.gloss; if (!p.view) continue;
      D.set(p.view, o + 20); D[o + 24] = p.a ?? 0; D[o + 25] = p.b ?? -1; D[o + 26] = p.open ?? 0; D[o + 27] = p.w; D[o + 28] = p.r; D[o + 29] = p.from?.[0] ?? 0.5; D[o + 30] = p.from?.[1] ?? 0.5; D[o + 31] = p.h; D.set(p.ink ?? [0, 0, 0], o + 32); D[o + 35] = p.feather ?? 0.1; }
    return D;
  }
  // The parts are placed again for every step of the shutter: real motion blur. Around a cut the shutter stays on its side.
  render(t) { const P = this.b.passes ?? LK?.o.passes ?? 24, S = this.b.steps3d ?? 12, sh = 0.5 / 60, near = this.shots.some((s) => Math.abs(t - s.t) < sh), q = (k) => (near ? t : t + k * sh); this.gl.render({ data: (k) => { this.b.S.draw(this, q(k), this.b); return this.fill(); }, cam: (k) => this.cam(q(k)), env: this.env, P, S }); }
}
PRIM.flatpack = {
  rect: () => undefined,
  init(b) { const S = SCENES[b.scene]; if (!S) throw Error(`flatpack: no scene "${b.scene}"; name its file in "scripts"`); const C = (b.C = new Flatpack(b)); b.S = S; b.boxes = new Map(); S.build(C, b); C.late = true; },
  draw(b, t) {
    const C = b.C; if (C.late) { C.late = false; C.start(); } C.now = t; C.marks = []; b.S.draw(C, t, b); const marks = C.marks; C.render(t);
    if (typeof checkText !== 'function') return; const c = C.cam(t); for (const e of b.boxes.values()) hide(e);           // Boxes for the layout check only.
    marks.forEach(([n, p, w, h], i) => { if (!p.on) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } const q = [-1, 1].flatMap((x) => [-1, 1].map((y) => C.see(c, CM.point(p.m, [(x * w) / 2, (y * h) / 2, 0])))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), T = Math.min(...Y); e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${T}px;width:${Math.max(...X) - l}px;height:${Math.max(...Y) - T}px`; });
  },
};

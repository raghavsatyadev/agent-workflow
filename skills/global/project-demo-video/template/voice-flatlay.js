// "look": "flatlay" and the beat type "flatlay": a cooking video filmed from straight above. One table of glazed tiles that goes on for ever, things of wood, enamel,
// linen, paper and dough, window light (light theme) or a lamp (dark theme), and a camera that walks along the table without a cut. Loaded after voice-flatpack.js.
// { "type": "flatlay", "scene": "kitchen" } calls SCENES.kitchen = { build(C), draw(C, t) } from a film's own file ("scripts"). Lengths are cm, turns are degrees,
// x goes right, z goes down the picture, y comes up to the camera. Times: a spoken word ("bowl+0.1") or seconds of the voice.
const FLK = { plain: 0, sheet: 1, tile: 4, wood: 6, dough: 7, linen: 8, smoke: 9, film: 10, glass: 11, speckle: 12, crumb: 13 };
LOOKS.flatlay = {
  vars: (o) => ({ bg: full6(themed(o.bg) || (dark ? '#142a35' : '#c9dade')), card: dark ? '#f1e6d0' : '#fffaf0', ink: full6(themed(o.ink) || (dark ? '#fff3dc' : '#13233f')), pop: full6(themed(o.pop) || (dark ? '#ffc65c' : '#a3210f')) }),
  type: { wght: 700, wdth: 100, track: -0.03 }, dev: { b: 8, r: 1 }, flat: true,
  text: { right: [68, 640, 62, 'l', 126], left: [68, 640, 62, 'l', 126], top: [68, 1140, 62, 'l', 126], mid: [68, 1140, 62, 'l', 126], cap: [68, 1140, 62, 'l', 126] },
};
GROUND.flatlay = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// Words are dusted on the table through a stencil (cocoa by day, flour by night): grain by grain, and wiped off at the end.
WORDS.flatlay = (c, t, ts, out) => { const u = clamp((t - ts + 0.05) / 0.2), z = clamp((t - out) / 0.16); if (u <= 0 || z >= 1) return hide(c); c.style.visibility = 'visible'; c.style.filter = ''; c.style.transform = ''; c.style.opacity = smooth(u) * (1 - z); };
const flDust = () => { if (flDust.on) return; flDust.on = 1; const s = el('', document.body, `<svg width="0" height="0" style="position:absolute"><filter id="fldust" x="-4%" y="-10%" width="108%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -.8" result="g"/><feGaussianBlur in="SourceAlpha" stdDeviation=".5" result="b"/><feComposite in="b" in2="g" operator="arithmetic" k1="0" k2="2.35" k3="-.72" k4="-.32" result="m"/><feComponentTransfer in="SourceGraphic" result="s"><feFuncA type="linear" slope="6"/></feComponentTransfer><feComposite in="s" in2="m" operator="in"/></filter></svg>`); s.style.cssText = 'position:absolute;width:0;height:0'; };

// Prints on paper, tags and labels: drawn on a canvas in cm, from the top left corner. Every line of type is written down (P.ink), so margins can be measured.
class FlatSheet {
  constructor(g, k, w, h) { Object.assign(this, { g, k, w, h, ink: [] }); g.scale(k, k); }
  fill(col) { this.g.fillStyle = col; this.g.fillRect(0, 0, this.w, this.h); return this; }
  rect(x, y, w, h, r, col, line) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (line) { g.strokeStyle = col; g.lineWidth = line; g.stroke(); } else { g.fillStyle = col; g.fill(); } return this; }
  line(x0, y0, x1, y1, col, w = 0.08, dash = []) { const g = this.g; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); return this; }
  // y is the base line, size the size of the type in cm. font: "sans" or "mono". Returns the width.
  text(s, x, y, size, o = {}) {
    const g = this.g, f = o.font === 'mono' ? `${o.wght ?? 600} ${size * 100}px "Cascadia Mono", Consolas, monospace` : `${o.wght ?? 640} ${size * 100}px G`; g.save(); g.font = f; g.letterSpacing = `${(o.track ?? (o.font === 'mono' ? 0 : -0.02)) * size * 100}px`; g.fillStyle = o.col ?? '#1a2230'; g.textBaseline = 'alphabetic';
    const m = g.measureText(s), w = m.width / 100, X = x - { l: 0, c: w / 2, r: w }[o.align ?? 'l']; g.translate(X, y); g.scale(0.01, 0.01); g.fillText(s, 0, 0); g.restore();
    if (!o.free) this.ink.push({ s, size, b: [X - m.actualBoundingBoxLeft / 100, y - m.actualBoundingBoxAscent / 100, X + m.actualBoundingBoxRight / 100, y + m.actualBoundingBoxDescent / 100] }); return w;
  }
  tick(x, y, s, col, w = 0.28) { const g = this.g; g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y + s * 0.5); g.quadraticCurveTo(x + s * 0.22, y + s * 0.62, x + s * 0.36, y + s * 0.95); g.quadraticCurveTo(x + s * 0.55, y + s * 0.3, x + s * 1.12, y - s * 0.12); g.stroke(); return this; }
  img(name, x, y, w, h = w) { this.g.imageSmoothingQuality = 'high'; this.g.drawImage(IMG[name], x, y, w, h); this.ink.push({ s: 'icon', pic: 1, b: [x, y, x + w, y + h] }); return this; }
}
class Flatlay extends Flatpack {
  constructor(b) { super(b); this.sheets = []; this.floor = this.parts[0]; this.lens = null; Object.assign(this.floor, { rough: 0.16, gloss: 0.9 }); }
  // o as in Flatpack.part, and mat: a name of FLK; col2: the second colour (grain, ribbon, stripe, speck, butter); r, q, sv: numbers of the material; alpha for smoke and glass; cast: false.
  part(mesh, o = {}) { const p = super.part(mesh, o); if (o.mat) p.kind = FLK[o.mat]; p.c2 = clayLin(o.col2 ?? '#000000'); return p; }
  // As in Clay, but numbers are seconds of the voice.
  track(L) { return super.track(L.map((k, i) => (i && typeof k[0] === 'number' ? [k[0] + LEAD, ...k.slice(1)] : k))); }
  // Things that lie flat: made upright (x, y), laid on the table, top away from the viewer's feet.
  static flat = [1, 0, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0];
  lay(p, o) { p.m = CM.mul(Array.isArray(o) ? o : CM.mat(o), Flatlay.flat); return p; }
  // A sheet of paper w x h cm; draw(P) prints it. o.curl: how far its corners stand up. dpc: dots a cm.
  sheet(w, h, draw, o = {}) {
    const c = o.curl ?? 0, m = c ? CM.normals(CM.grid(14, 14, (u, v) => { const x = u - 0.5, y = 0.5 - v; return [x * w, y * h, c * (Math.max(0, Math.hypot(x, y) - 0.38) * 3) ** 2 * (0.6 + 0.8 * rnd(x > 0 ? 1 : 2, y > 0 ? 3 : 4))]; })) : CM.plate(w, h);
    const p = this.part(m, { mat: 'sheet', rough: 0.9, gloss: 0.3, lum: 0, r: 0.25, q: this.parts.length, ...o, w, h, alpha: 1 }); p.sheet = { w, h, draw, dpc: o.dpc ?? 54 }; this.sheets.push(p); return p;
  }
  // How far lines of type (sizes z) go down so that what is inked, not the letters' boxes, has the same room above and below.
  static even(L, z, gap, g, font) { const m = (s, k) => { g.font = font === 'mono' ? '640 100px "Cascadia Mono", Consolas, monospace' : '680 100px G'; const q = g.measureText(s); return [q.actualBoundingBoxAscent * k / 100, q.actualBoundingBoxDescent * k / 100]; }, a = m(L[0], z[0])[0] - z[0] * 0.72, d = m(L.at(-1), z.at(-1))[1]; return (a - d) / 2; }
  // Packs the sheets on canvases of one size.
  pack(N0 = 2048) {
    const out = [], S = [...this.sheets].sort((a, b) => b.h * b.sheet.dpc - a.h * a.sheet.dpc); let x = 0, y = 0, row = 0, g = null; const page = () => { const c = document.createElement('canvas'); c.width = c.height = N0; g = c.getContext('2d'); out.push(c); x = y = row = 0; };
    for (const p of S) { const s = p.sheet, k = Math.min(s.dpc, (N0 - 8) / s.w, (N0 - 8) / s.h), W = Math.ceil(s.w * k), H = Math.ceil(s.h * k); if (!g) page(); if (x + W + 8 > N0) { x = 0; y += row; row = 0; } if (y + H + 8 > N0) page(); g.save(); g.fillStyle = s.bg ?? '#fffaf0'; g.fillRect(x, y, W + 8, H + 8); g.translate(x + 4, y + 4); const P = new FlatSheet(g, k, s.w, s.h); s.draw(P); s.ink = P.ink; g.restore(); p.a = out.length - 1; p.view = [(x + 4) / N0, (y + 4) / N0, (s.w * k) / N0, (s.h * k) / N0]; x += W + 8; row = Math.max(row, H + 8); }
    if (!out.length) page(); return out;
  }
  // keys: [{ x, z, dist, fov }, { at, x, z, dist, w, d }]: springs from place to place, never a cut. d: 1 has no bounce.
  walk(keys) { this.shots = []; this.ct = Object.fromEntries(['x', 'z', 'dist'].map((k) => [k, this.track(keys.filter((m, i) => !i || m[k] !== undefined).map((m) => [m.at ?? -99, m[k], m.w ?? 6.2, m.d ?? 0.9]))])); this.lens = keys[0]; }
  cam(t) { const [x, z, d] = ['x', 'z', 'dist'].map((k) => this.ct[k](t)), f = this.lens, e = f.eye ?? 3, tan = Math.tan(rad((f.fov ?? 22) / 2)), D = d + e; return { x: [1, 0, 0], y: [0, 0, -1], z: [0, 1, 0], at: [x, 0, z], eye: [x, d, z], tan, ap: f.ap ?? 0.25, focus: d - e, reach: d * tan * 1.95 + 12, shift: [0, 0], u: (d * tan) / 400, D }; }
  start() {
    let nv = 0, ni = 0; for (const m of this.meshes) { nv += m.p.length / 3; ni += m.i.length; } const v = new Float32Array(nv * 8), I = new Uint32Array(ni); let a = 0, c = 0;
    this.meshes.forEach((m, k) => { const n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], 0, k], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[c + i] = m.i[i] + a; a += n; c += m.i.length; });
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv); this.tris = ni / 3;
    this.data = new Float32Array(this.parts.length * FP_TX * 4); this.gl = flatlayGL(cv, { v, i: I }, this.parts.length, this.pack(), 2048, this.b.shadows ?? 2048);
  }
  // What lies far from the camera is left out.
  fill() {
    const D = this.data, cx = this.eyeX ?? 0; for (const p of this.parts) { const o = p.i * FP_TX * 4; if (!p.on || (p.alpha ?? 1) <= 0 || (p.i && Math.abs(p.m[9] - cx) > (this.far ?? 85))) { D.fill(0, o, o + 12); continue; } D.set(p.m, o); D.set(p.c, o + 12); D[o + 15] = p.rough; D[o + 16] = p.lum; D[o + 17] = p.kind; D[o + 18] = p.metal; D[o + 19] = p.gloss; if (p.view) D.set(p.view, o + 20);
      D[o + 24] = p.a ?? 0; D[o + 25] = p.alpha ?? 1; D[o + 26] = p.k2 ?? 1; D[o + 27] = p.w ?? 1; D[o + 28] = p.r ?? 1; D[o + 29] = p.q ?? 0; D[o + 30] = p.sv ?? 1; D[o + 31] = p.h ?? 1; D.set(p.c2, o + 32); D[o + 35] = p.cast === false ? 9 : p.sh ?? 0; }
    return D;
  }
  render(t) { const P = this.b.passes ?? LK?.o.passes ?? 24, S = this.b.steps3d ?? 12, sh = 0.5 / 60; this.gl.render({ data: (k) => { this.eyeX = this.ct.x(t + k * sh); this.b.S.draw(this, t + k * sh, this.b); return this.fill(); }, cam: (k) => this.cam(t + k * sh), env: this.env, P, S }); }
}
PRIM.flatlay = {
  rect: () => undefined,
  init(b) { const S = SCENES[b.scene]; if (!S) throw Error(`flatlay: no scene "${b.scene}"; name its file in "scripts"`); flDust(); const C = (b.C = new Flatlay(b)); b.S = S; b.boxes = new Map(); S.build(C, b); C.late = true; },
  draw(b, t) {
    const C = b.C; if (C.late) { C.late = false; C.start(); const say = [b, ...b.steps].filter((x) => x.lines); b.texts = N.texts.filter((e) => e.beat === b); b.texts.forEach((e, i) => { e.style.transformOrigin = '0 0'; e.style.mixBlendMode = say[i].blend ?? (dark ? 'normal' : 'multiply'); if (!say[i].plain) e.style.filter = 'url(#fldust)'; if (say[i].ink) e.style.color = say[i].ink; if (say[i].pop) e.querySelectorAll('span[style]').forEach((s) => (s.style.color = say[i].pop)); }); }
    C.now = t; C.marks = []; b.S.draw(C, t, b); const marks = C.marks; C.render(t); const c = C.cam(t);
    // The words lie on the table: they move with it.
    for (const e of b.texts) { const t0 = e.lines[0].ts[0]; if (t < t0 - 0.2 || t > e.out + 0.4) continue; const A = C.cam(t0 + 0.55), L = e.offsetLeft, T = e.offsetTop, f = (p, m, a, n) => m + (a + (p - m) * A.u - n) / c.u; e.style.transform = `translate(${f(L, 640, A.at[0], c.at[0]) - L}px,${f(T, 400, A.at[2], c.at[2]) - T}px) scale(${A.u / c.u})`; }
    if (typeof checkText !== 'function') return; for (const e of b.boxes.values()) hide(e);           // Boxes for the layout check only.
    marks.forEach(([n, p, w, h], i) => { if (!p.on) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } const q = [-1, 1].flatMap((x) => [-1, 1].map((y) => C.see(c, CM.point(p.m, p.sheet || p.up ? [(x * w) / 2, (y * h) / 2, 0] : [(x * w) / 2, 0, (y * h) / 2])))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), T = Math.min(...Y); e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${T}px;width:${Math.max(...X) - l}px;height:${Math.max(...Y) - T}px`; });
  },
};

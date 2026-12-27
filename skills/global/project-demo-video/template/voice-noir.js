// "look": "noir" and the beat type "noir": a film noir in one long room. Everything is grey; only real app pictures have a colour. Loaded after voice-flatpack-man.js (it borrows its parts,
// prints, camera and the way a figure moves). What stands there and what happens is a film's own file ("scripts"):
// { "type": "noir", "scene": "office" } calls SCENES.office = { build(C), draw(C, t), light(C, t) }. Lengths are cm, turns are degrees, times are seconds of the voice.
LOOKS.noir = {
  vars: (o) => ({ bg: dark ? '#0b0c0d' : '#eceae4', card: dark ? '#17191b' : '#ffffff', ink: dark ? '#f6f5f0' : '#121314', pop: dark ? '#ffffff' : '#000000' }),
  type: { wght: 440, wdth: 88, track: -0.01 }, dev: { b: 8, r: 1 }, flat: true,
  text: Object.fromEntries(['right', 'left', 'top', 'mid', 'cap'].map((k) => [k, [72, 1136, 56, 'l', 702]])),
};
GROUND.noir = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// A word opens like a blind: seven slats turn open, top to bottom, in 0.16 s; it closes in 0.1 s. The letters themselves never change their shape.
WORDS.noir = (c, t, ts, out) => {
  const u = clamp((t - ts + 0.04) / 0.16), z = clamp((t - out) / 0.1); if (u <= 0 || z >= 1) return hide(c); c.style.visibility = 'visible'; c.style.filter = c.style.transform = c.style.clipPath = ''; c.style.opacity = 1;
  const k = Math.min(u, 1 - z), m = k >= 1 ? '' : `repeating-linear-gradient(to bottom,#000 0,#000 ${(k * 14.3).toFixed(2)}%,transparent ${(k * 14.3 + 0.8).toFixed(2)}%,transparent 14.3%)`; c.style.maskImage = c.style.webkitMaskImage = m;
};
const noirFont = () => { if (noirFont.on) return; noirFont.on = 1; const s = document.createElement('style'), v = (w) => `font-variation-settings:"wght" ${w},"wdth" 90,"slnt" -10,"opsz" 60!important`; s.textContent = `@font-face{font-family:GN;src:url(google-sans-flex-wide.woff2);font-weight:1 1000}.big{font-family:GN,G,sans-serif!important;${v(dark ? 400 : 460)}}.big span{padding:.06em .04em .14em;margin:-.06em .17em -.14em -.04em!important}.big span[style*="color"]{${v(840)}}`; document.head.append(s); document.fonts.load('400 40px GN'); };

class Noir extends Flatpack {
  constructor(b) { super(b); this.cards = []; Object.assign(this.parts[0], { kind: 4 }); }
  grey(v) { return Array.isArray(v) ? v : [v, v, v]; }
  // A grey piece: tone 0 to 1 is how much light it gives back.
  bit(mesh, tone, o = {}) { const p = this.part(mesh, { rough: 0.6, gloss: 0.7, ...o }); p.c = this.grey(tone); return p; }
  // An evidence card: a board with a real cut-out of the app on it, the same margin on all sides. cut: [x, y, w, h] in shares of the picture. The margins are kept for the review table.
  exhibit(img, cut, w, o = {}) {
    const im = IMG[img], pad = o.pad ?? 1.1, h = (w * cut[3] * im.height) / (cut[2] * im.width), W = w + 2 * pad, H = h + 2 * pad, back = this.bit(FP.slab(W, H, 0.7, o.r ?? 1.1, 0.1), o.tone ?? (dark ? 0.7 : 0.95), { gloss: 0.3, lum: o.light ?? 0 }), pic = this.plate(img, w, { view: cut, r: (o.inner ?? 0.5) / w, lum: 1, ...o.pic });
    const E = { back, pic, w, h, W, H, pad, name: o.name ?? img }; this.cards.push(E); E.put = (M) => { M = Array.isArray(M) ? M : CM.mat(M); this.move(back, M); this.move(pic, CM.mul(M, CM.mat({ z: 0.37 }))); return E.on(true); }; E.on = (v) => { back.on = pic.on = v; return E; }; return E;
  }
  // Venetian blind over a window w x h whose upper edge is at the origin: put(M, k, turn): k 0 down to 1 up, turn of the slats 0 open to 1 shut.
  blind(w, h, n = 22, tone = 0.8) {
    const g = h / n, m = FP.box(w, 0.22, g * 1.12, 0.09), S = Array.from({ length: n }, () => this.bit(m, tone, { rough: 0.45 })), rail = this.bit(FP.box(w + 0.6, 1.8, 2.6, 0.3), tone), foot = this.bit(FP.box(w, 0.9, 1.6, 0.25), tone), cord = [-0.36, 0.36].map(() => this.bit(FP.turned([[0.1, 0], [0.1, 1]], 8), tone * 0.7));
    const B = { all: [...S, rail, foot, ...cord], put: (M, k, turn = 1) => { const drop = h * (1 - k), pack = 0.42; this.move(rail, CM.mul(M, CM.mat({ y: 0.5 }))); S.forEach((s, i) => { const y = Math.max(-g * (i + 0.8), -drop - (0) + (n - 1 - i) * pack - 0.6), free = clamp((-y - 0.0) / (g * (i + 0.8))); this.move(s, CM.mul(M, CM.mat({ y: Math.min(-0.7 - i * 0.0, y), rx: mix(4, 74, turn * free) }))); }); this.move(foot, CM.mul(M, CM.mat({ y: -drop - 1.2 }))); cord.forEach((c, i) => this.move(c, CM.mul(M, CM.mat({ x: (i ? 0.36 : -0.36) * w, z: 1.1, y: -drop - 1.2, sy: drop + 1.2 })))); } }; return B;
  }
  start() {
    let nv = 0, ni = 0; for (const m of this.meshes) { nv += m.p.length / 3; ni += m.i.length; } const v = new Float32Array(nv * 8), I = new Uint32Array(ni); let a = 0, c = 0;
    this.meshes.forEach((m, k) => { const n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], 0, k], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[c + i] = m.i[i] + a; a += n; c += m.i.length; });
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv); this.tris = ni / 3;
    this.data = new Float32Array(this.parts.length * FP_TX * 4); this.gl = noirGL(cv, { v, i: I, floor: this.meshes[0].i.length }, this.parts.length, this.pics.map((n) => IMG[n]), this.b.tex || [2048, 1280], this.type(), this.b.shadows ?? 1536);
  }
  render(t) {
    const P = this.b.passes ?? LK?.o.passes ?? 20, S = this.b.steps3d ?? 10, sh = 0.5 / 60, near = this.shots.some((s) => Math.abs(t - s.t) < sh), q = (k) => (near ? t : t + k * sh);
    this.gl.render({ data: (k) => { this.b.S.draw(this, q(k), this.b); return this.fill(); }, cam: (k) => this.cam(q(k)), env: (k) => this.b.S.light(this, q(k), this.b), P, S, t });
  }
}
PRIM.noir = {
  rect: () => undefined, textBox: () => [72, 0, 1136, 54, 'l', 706],
  init(b) { noirFont(); const S = SCENES[b.scene]; if (!S) throw Error(`noir: no scene "${b.scene}"; name its file in "scripts"`); const C = (b.C = new Noir(b)); b.S = S; b.boxes = new Map(); S.build(C, b); C.late = true; },
  draw: PRIM.flatpack.draw,
};

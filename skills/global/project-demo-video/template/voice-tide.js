// "tide" (a beat type): places by the sea in the light of a real clip, with a water line that can cross the frame. Loaded after voice-tide-gl.js, uses CM of voice-clay-mesh.js.
// The blocks are here: sets, pieces, pictures, phone, laptop, camera, water line. What stands where and what happens is a film's own file ("scripts"):
//   { "type": "tide", "scene": "loss", "film": { "type": "footage", "src", "start", "dur", "px" }, "pics": [...] } calls SCENES.loss = { build(T), draw(T, t) }.
// draw() is called for several moments of one frame (motion blur): it may only depend on t. Lengths are cm, turns are degrees.
const tideLin = (x) => (typeof x === 'string' ? hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) : x);
const TIDE_KIND = { plain: 0, screen: 1, sand: 2, glow: 3, wood: 4, bubble: 5, paper: 6, cloth: 7, rock: 8, skin: 10 };
const tideMix = (a, b, k) => (typeof a === 'number' ? mix(a, b, k) : Array.isArray(a) ? a.map((v, i) => tideMix(v, b[i], k)) : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((n) => [n, n in b ? tideMix(a[n], b[n], k) : a[n]])) : k < 0.5 ? a : b);

class Tide {
  constructor(b) { Object.assign(this, { b, parts: [], sets: {}, cur: null, wide: [], tall: [], marks: [], cams: {}, envs: {}, view: null, film: 0 }); }
  get dark() { return dark; }
  // All pieces that build() makes until the next set() belong to this place.
  set(name) { this.cur = this.sets[name] ||= { name, solid: [], glass: [] }; return this; }
  // A piece. o: x, y, z, rx, ry, rz, s, sx, sy, sz | m (12 numbers), col, gloss, sharp, thin (light comes through), mir (0..1), bump, lum, top, topK, grain (wood), bend: [size, waves per cm, phase, 1 fish | 2 weed | 3 cloth], on.
  part(mesh, o = {}) {
    const kind = TIDE_KIND[o.kind ?? 'plain']; if (kind === undefined) throw Error(`tide: unknown kind "${o.kind}"`); const i = this.parts.length;
    const p = { gloss: 0.4, sharp: 0.35, thin: 0, mir: 0, bump: 0, lum: 0, grain: 1, on: true, seed: rnd(i, 3) * 9, ...o, i, kind, mesh, bend: o.bend || [0, 0, 0, 0] }; p.c = tideLin(o.col ?? '#ffffff'); p.t = o.top ? tideLin(o.top) : [0, 0, 0]; p.m = o.m || CM.mat(p);
    this.parts.push(p); this.cur[kind === 3 || kind === 5 ? 'glass' : 'solid'].push(p); return p;
  }
  pic(img) { const im = IMG[img]; if (!im) throw Error(`tide: "${img}" is not in the beat's "pics"`); const tall = im.height > im.width, L = tall ? this.tall : this.wide; let k = L.indexOf(img); if (k < 0) k = L.push(img) - 1; return k + (tall ? 100 : 0); }
  // A picture on a flat plate, w cm wide, seen from +z. view: [x, y, w, h] in shares. r: round corners as a share of the width. paper: true is a print with a white border (cm).
  plate(img, w, o = {}) { const im = IMG[img], v = o.view || [0, 0, 1, 1]; if (!im) this.pic(img); const h = o.h ?? (w * v[3] * im.height) / (v[2] * im.width), W = w + 2 * (o.border ?? 0), H = h + 2 * (o.border ?? 0), bx = (o.border ?? 0) / w, by_ = (o.border ?? 0) / h; return this.part(o.mesh ? o.mesh(W, H) : CM.plate(W, H), { kind: 'screen', lum: o.kind === 'paper' ? 0 : 1, r: 0.03, ...o, w: W, h: H, uv: [v[0] - bx * v[2], v[1] - by_ * v[3], v[2] * (1 + 2 * bx), v[3] * (1 + 2 * by_)], a: this.pic(img), b: -1, open: 0, from: [0.5, 0.5], hl: null }); }
  // Shows picture "img" on a plate; with "prev" and k (0..1) it opens in a circle from "from".
  show(p, img, prev, k = 1, from = [0.5, 0.5]) { if (prev && k < 1) { p.a = this.pic(prev); p.b = this.pic(img); p.open = k * 2.6; p.from = from; } else { p.a = this.pic(img); p.b = -1; p.open = 0; } }
  move(p, o) { p.m = Array.isArray(o) ? o : CM.mat(o); return p; }
  // A phone: body, glass, buttons, camera on the back; its middle is the origin and the screen looks to +z. w: 7.2 cm.
  phone(img, o = {}) {
    const w = o.w ?? 7.2, im = IMG[img], sw = w - 0.42, sh = (sw * im.height) / im.width, h = sh + 0.42, d = 0.82, B = [], add = (mesh, q) => { const p = this.part(mesh, q); p.rel = p.m; B.push(p); return p; };
    add(tideSlab(w, h, d, 1.05, 0.16), { col: o.col || '#23262b', gloss: 1.1, sharp: 0.55, mir: 0.10 }); add(tideSlab(w - 0.16, h - 0.16, 0.1, 0.98, 0.04), { col: '#030304', gloss: 0.7, sharp: 0.9, z: d / 2 - 0.03 });
    const scr = add(CM.plate(sw, sh), { kind: 'screen', lum: o.lum ?? 1, r: 0.115, z: d / 2 + 0.03, w: sw, h: sh, uv: [0, 0, 1, 1], a: this.pic(img), b: -1, open: 0, from: [0.5, 0.5] });
    add(tideSlab(0.16, 1.7, 0.3, 0.07, 0.05), { col: o.col || '#23262b', gloss: 1, x: w / 2 + 0.03, y: 2.0 }); add(tideSlab(w * 0.86, 2.5, 0.34, 1.2, 0.12), { col: o.col || '#23262b', gloss: 1.1, sharp: 0.6, z: -d / 2 - 0.1, y: h / 2 - 2.8 }); for (const x of [-1.9, 0, 1.9]) add(CM.lathe([[0, 0], [0.72, 0], [0.76, 0.1], [0.7, 0.2], [0, 0.2]], { hard: true, lump: 0, seg: 20, steps: 1 }), { col: '#05070b', gloss: 1.6, sharp: 0.9, rx: -90, x, y: h / 2 - 2.8, z: -d / 2 - 0.25 });
    return { B, scr, w, h, d, sw, sh, on: true };
  }
  // A laptop: the hinge line is the origin, the keys come to +z, the lid stands up. lid: degrees it leans back.
  laptop(img, o = {}) {
    const w = o.w ?? 34, im = IMG[img], sw = w - 1.1, sh = (sw * im.height) / im.width, H = sh + 1.5, D = w * 0.66, B = [], col = o.col || '#a9adb3', add = (mesh, q) => { const p = this.part(mesh, q); p.rel = p.m; B.push(p); return p; };
    add(tideSlab(w, D, 0.9, 1.3, 0.2), { col, gloss: 0.8, sharp: 0.3, mir: 0.05, rx: -90, y: 0.55, z: D / 2 + 0.2 }); const keys = []; for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) if (!(r === 4 && k > 3 && k < 9)) keys.push([tideSlab(w * 0.0600, D * 0.078, 0.2, 0.25, 0.06), { rx: -90, x: (k - 6) * w * 0.0672, z: D * (0.13 + r * 0.098), y: 1.06 }]); keys.push([tideSlab(w * 0.33, D * 0.078, 0.2, 0.25, 0.06), { rx: -90, z: D * 0.522, y: 1.06 }]); add(CM.join(keys), { col: '#15171a', gloss: 0.5, sharp: 0.25 }); add(tideSlab(w * 0.34, D * 0.27, 0.06, 0.5, 0.02), { col: '#94989e', gloss: 0.9, sharp: 0.4, rx: -90, y: 1.0, z: D * 0.79 });
    const L = CM.mat({ rx: -(o.lid ?? 14), y: 0.9 }), lid = (mesh, q) => { const p = add(mesh, q); p.rel = CM.mul(L, p.rel); return p; }; lid(tideSlab(w, H, 0.5, 1.2, 0.14), { col, gloss: 0.8, sharp: 0.3, y: H / 2 + 0.2, z: -0.25 }); lid(tideSlab(w - 0.3, H - 0.3, 0.08, 1.05, 0.03), { col: '#040405', gloss: 0.6, sharp: 0.85, y: H / 2 + 0.2, z: 0.02 });
    const scr = lid(CM.plate(sw, sh), { kind: 'screen', lum: o.lum ?? 1, r: 0.012, w: sw, h: sh, uv: o.uv || [0, 0, 1, 1], y: H / 2 + 0.42, z: 0.09, a: this.pic(img), b: -1, open: 0, from: [0.5, 0.5] }); return { B, scr, w, H, D, sw, sh, on: true };
  }
  // Moves a thing made of several pieces. It keeps its frame in g.m.
  put(g, o) { g.m = Array.isArray(o) ? o : CM.mat(o); for (const p of g.B) { p.m = CM.mul(g.m, p.rel); p.on = g.on; } return g; }
  // Values over time: [[t or word, value, speed, damp], ...].
  track(L) { const P = new Pose(L[0][1]); L.slice(1).forEach(([t, v, w, z]) => P.to(typeof t === 'string' ? when(t) : t, v, w ?? 3, z ?? 1)); return (t) => P.at(t); }
  camera(name, c) { const a = rad(c.yaw ?? 0), e = rad(c.pitch ?? 0), r = rad(c.roll ?? 0), z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], l = Math.hypot(z[2], z[0]), x0 = [z[2] / l, 0, -z[0] / l], y0 = [z[1] * x0[2], z[2] * x0[0] - z[0] * x0[2], -z[1] * x0[0]], x = x0.map((v, i) => v * Math.cos(r) + y0[i] * Math.sin(r)), y = y0.map((v, i) => v * Math.cos(r) - x0[i] * Math.sin(r)), tan = Math.tan(rad((c.fov ?? 30) / 2)), at = [c.x ?? 0, c.y ?? 0, c.z ?? 0]; return (this.cams[name] = { x, y, z, at, eye: at.map((v, i) => v + z[i] * c.dist), tan, ap: c.ap ?? 0.2, focus: c.focus ?? c.dist, reach: c.reach ?? c.dist * tan * 2.2 + 14 }); }
  mark(name, p, set, w = p.w, h = p.h) { this.marks.push([name, p, set, w, h]); }
  start() {
    const L = []; for (const s of Object.values(this.sets)) for (const k of ['solid', 'glass']) { s['r' + k] = [L.length ? L.at(-1).z : 0, 0]; for (const p of s[k]) { const a = L.length ? L.at(-1).z : 0; L.push({ p, a, z: a + p.mesh.i.length }); s['r' + k][1] += p.mesh.i.length; } }
    let nv = 0; for (const { p } of L) nv += p.mesh.p.length / 3; const v = new Float32Array(nv * 8), I = new Uint32Array(L.at(-1).z); let a = 0;
    for (const { p, a: s } of L) { const m = p.mesh, n = m.p.length / 3; if (!m.n) CM.normals(m); for (let i = 0; i < n; i++) v.set([m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], m.c?.[i] ?? 0, p.i], (a + i) * 8); for (let i = 0; i < m.i.length; i++) I[s + i] = m.i[i] + a; a += n; }
    const k = Math.min(this.b.res ?? 1.5, window.devicePixelRatio || 1), cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; this.b.root.prepend(cv);
    const f = this.b.film, C = f?.clipKey && CLIPS[f.clipKey]; this.C = C; this.tris = I.length / 3; this.gl = tideGL(cv, { v, i: I }, this.parts.length, this.wide.map((n) => IMG[n]), this.tall.map((n) => IMG[n]), C ? [C.im[0].width, C.im[0].height] : [16, 9], this.b.shadows ?? 1536);
  }
  fill() {
    const D = new Float32Array(this.parts.length * TIDE_TX * 4);
    for (const p of this.parts) { const o = p.i * TIDE_TX * 4; if (!p.on) continue; D.set(p.m, o); D.set(p.c, o + 12); D[o + 15] = p.gloss; D[o + 16] = p.lum; D[o + 17] = p.kind; D[o + 18] = p.bump; D[o + 19] = p.seed;
      if (p.kind === 1 || p.kind === 6) { D[o + 20] = p.a; D[o + 21] = p.b; D[o + 22] = p.open; D[o + 23] = p.r; D[o + 24] = p.w; D[o + 25] = p.h; D[o + 26] = p.from[0]; D[o + 27] = p.from[1]; if (p.kind === 6) { D[o + 28] = p.border ?? 0; D[o + 29] = p.same ? 1 : 0; } else if (p.hl) D.set(p.hl, o + 28); D.set(p.uv, o + 40); } else D.set([...p.t, p.top ? p.topK ?? 1 : 0], o + 28);
      D.set(p.bend, o + 32); D[o + 36] = p.sharp; D[o + 37] = p.thin; D[o + 38] = p.mir; D[o + 39] = p.grain; }
    return D;
  }
  // One frame: draw() at "slices" moments, then every set that can be seen.
  render(t, scene) {
    if (typeof checkText === 'function') { this.cams = {}; this.marks = []; return scene.draw(this, t); }                       // The layout check needs places, not pictures.
    const n = this.b.slices ?? this.b.passes ?? 18, sh = this.b.shutter ?? 0.5 / 60, data = [], cams = []; for (let k = 0; k < n; k++) { this.cams = {}; scene.draw(this, t + ((k + 0.5) / n - 0.5) * sh); data.push(this.fill()); cams.push(this.cams); }
    this.cams = {}; this.marks = []; scene.draw(this, t); const V = this.view, l = V.line, P = this.b.passes ?? 18;
    const im = this.C?.im, q = clamp(this.film * (this.C?.fps ?? 30), 0, (im?.length ?? 1) - 1.001), f = Math.floor(q);
    [V.a, V.b].forEach((name, k) => { if (!name) return; const s = this.sets[name], env = this.envs[name], reach = l ? l.amp * 1.8 + Math.abs(l.slope) * 400 + 26 : 0; let clear = [0, 800]; if (l) clear = k ? [Math.max(0, l.y - reach), 800] : [0, Math.min(800, l.y + reach)]; if (clear[1] - clear[0] < 1) return; if (env.back.mode === 0 && im) { const z = env.back.clip || [0, 0, 1, 0]; env.back.clip = [q - f, z[1], z[2], z[3]]; }
      this.gl.set(k, { data, cam: (e) => cams[clamp(Math.floor((e + 0.5) * n), 0, n - 1)][name] || this.cams[name], env, P, t, solid: s.rsolid, glass: s.rglass, clear }, env.back.mode === 0 && im ? [im[f], im[Math.min(im.length - 1, f + 1)]] : null); });
    this.gl.show({ ...(V.post || {}), line: V.b ? l : null, t });
  }
}
// A slab with round corners in the plane (r) and a small bevel (b).
function tideSlab(w, h, d, r, b = 0.1) {
  const n = 7, ring = (R, W, H) => { const o = []; for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const a = ((c + i / n) * Math.PI) / 2, x = c === 0 || c === 3 ? W / 2 - R : R - W / 2, y = c < 2 ? H / 2 - R : R - H / 2; o.push([x + Math.cos(a) * R, y + Math.sin(a) * R]); } return o; }, R = [], m = { p: [], i: [], n: [] }, k = 3; r = Math.min(r, w / 2, h / 2);
  for (let j = 0; j <= k; j++) { const a = (j / k) * Math.PI / 2, e = b * (1 - Math.sin(a)); R.push([ring(Math.max(0.01, r - e), w - 2 * e, h - 2 * e), -d / 2 + b * (1 - Math.cos(a)), Math.sin(a), -Math.cos(a)]); } for (let j = k; j >= 0; j--) { const a = (j / k) * Math.PI / 2, e = b * (1 - Math.sin(a)); R.push([ring(Math.max(0.01, r - e), w - 2 * e, h - 2 * e), d / 2 - b * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]); }
  const L = R[0][0].length; for (const [q, z, s, c] of R) q.forEach(([x, y], i) => { const a = ((Math.floor(i / (n + 1)) + (i % (n + 1)) / n) * Math.PI) / 2; m.p.push(x, y, z); m.n.push(Math.cos(a) * s, Math.sin(a) * s, c); });
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < L; i++) { const a = j * L + i, e = j * L + ((i + 1) % L); m.i.push(a, e, a + L, e, e + L, a + L); }
  for (const [j, f] of [[0, -1], [R.length - 1, 1]]) { const c = m.p.length / 3; m.p.push(0, 0, R[j][1]); m.n.push(0, 0, f); const o = c + 1; R[j][0].forEach(([x, y]) => { m.p.push(x, y, R[j][1]); m.n.push(0, 0, f); }); for (let i = 0; i < L; i++) f > 0 ? m.i.push(c, o + i, o + ((i + 1) % L)) : m.i.push(c, o + ((i + 1) % L), o + i); }
  return m;
}
PRIM.tide = {
  rect: () => undefined,
  textBox: () => [72, 0, 760, 52, 'l', 120],
  init(b) {
    const S = SCENES[b.scene]; if (!S) throw Error(`tide: no scene "${b.scene}"; name its file in "scripts"`); const T = (b.T = new Tide(b)); b.S = S; b.boxes = new Map(); S.build(T, b); T.late = true;
    // The mark of the clip's maker: it is in the clip; where water or a thing hides it while the clip is on screen, it is drawn again on its place.
    b.star = el('', b.root, '<svg viewBox="-50 -50 100 100" width="46" height="46" style="display:block"><path d="M0-48C5-17 17-5 48 0 17 5 5 17 0 48-5 17-17 5-48 0-17-5-5-17 0-48Z" fill="#fff" fill-opacity=".62"/></svg>'); b.star.dataset.ck = 'none'; b.star.style.cssText = 'position:absolute;left:1195px;top:645px;opacity:0;z-index:3';
  },
  draw(b, t) {
    const T = b.T; if (T.late) { T.late = false; T.start(); } T.render(t, b.S); b.star.style.opacity = T.view.star ?? 0; b.S.over?.(T, t, b);
    if (typeof checkText !== 'function') return; for (const e of b.boxes.values()) hide(e);                                                     // Boxes for the layout check only.
    T.marks.forEach(([n, p, set, w, h], i) => { if (!p.on || !T.cams[set]) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } const q = [-1, 1].flatMap((x) => [-1, 1].map((y) => onFrame(T.cams[set], CM.point(p.m, [(x * w) / 2, (y * h) / 2, 0])))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), tp = Math.min(...Y); e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${tp}px;width:${Math.max(...X) - l}px;height:${Math.max(...Y) - tp}px`; });
  },
};

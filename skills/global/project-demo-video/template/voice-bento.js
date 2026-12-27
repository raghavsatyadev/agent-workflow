// "look": "bento" and the beat type "bento": a grid of tiles that resize, swap and act on spoken words, on one canvas, a function of t. Loaded after voice-hud.js (shares SCENES).
// The blocks are here (layouts, tiles, words, app crops, a red pen, daylight); what happens is the film's own file: "scripts": ["class.js"].
// { "type": "bento", "scene": "class" } calls SCENES.class = { init(B, beat), draw(P, t, B) }. One colour is loud ("a" of the look), everything else is neutral.
LOOKS.bento = {
  vars: (o) => { const g = o.ground || {}, bg = full6((dark ? g.dark : g.light) || (dark ? '#111b33' : '#c9d4e2')); return { bg, card: dark ? '#33456f' : '#ffffff', ink: dark ? '#f2f6ff' : '#121d36' }; },
  type: { wght: 800, wdth: 88, rond: 0, track: -0.025 }, dev: { b: 0, r: 1 }, flat: true,
  text: { right: [70, 560, 84, 'l', 400], left: [660, 560, 84, 'l', 400], top: [70, 1140, 84, 'l', 90], mid: [70, 1140, 110, 'l', 400], cap: [70, 1140, 48, 'l', 738] },
};
GROUND.bento = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };

const BENTO = {
  get dark() { return dark; }, get ground() { return LK.v.bg; }, get tile() { return LK.v.card; }, get ink() { return LK.v.ink; }, get a() { return themed(LK.o.a) || (dark ? '#f0443c' : '#df2b26'); },
  get pen() { return themed(LK.o.pen) || (dark ? '#ff6a5e' : '#df2b26'); }, W: 13, Z: 0.84, pad: 40, noted: new Set(),
  ramp: (t, a, b) => smooth((t - a) / (b - a)), bump: (t, a, d) => { const u = (t - a) / d; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; },
  // Values over time: [[t, value, w, damp], ...], each a spring to the value (numbers or lists).
  track: (t, L) => HUD.track(t, L),
  // One hop: up, over the top, down, and a small squash on landing. Returns { dy, sx, sy }.
  hop(t, a, h = 26, d = 0.34) { const u = (t - a) / d; if (u <= 0 || u > 1.6) return { dy: 0, sx: 1, sy: 1 }; const s = u < 1 ? 0.05 * Math.sin(Math.PI * u) : -0.07 * Math.sin((Math.PI * (u - 1)) / 0.6); return { dy: u < 1 ? -h * 4 * u * (1 - u) : 0, sx: 1 - s, sy: 1 + s }; },

  // A layout as text: rows of one letter per cell, "." is empty. cols and rows: up to 20 is a share, above it is px. Gives { letter: [l, t, r, b] }.
  grid(s) {
    const [L, T, R, Bt] = s.m || [26, 26, 1254, 774], g = s.gap ?? 14, map = s.a.split('/').map((r) => [...r.replaceAll(' ', '')]);
    const cut = (list, n, a, z) => { const v = list || Array(n).fill(1); if (v.length !== n) throw Error(`bento: ${v.length} sizes for ${n} cells in "${s.a}"`); const px = v.reduce((q, x) => q + (x > 20 ? x : 0), 0), fr = v.reduce((q, x) => q + (x > 20 ? 0 : x), 0) || 1, one = (z - a - g * (n - 1) - px) / fr; let p = a; return v.map((x) => { const w = x > 20 ? x : x * one, q = [p, p + w]; p += w + g; return q; }); };
    const X = cut(s.cols, map[0].length, L, R), Y = cut(s.rows, map.length, T, Bt), out = {};
    map.forEach((r, j) => r.forEach((k, i) => { if (k === '.') return; const c = [X[i][0], Y[j][0], X[i][1], Y[j][1]], o = out[k]; out[k] = o ? [Math.min(o[0], c[0]), Math.min(o[1], c[1]), Math.max(o[2], c[2]), Math.max(o[3], c[3])] : c; }));
    return Object.assign(out, s.put);
  },
  // Layouts in time order: [{ t, a, cols, rows, w, z, put, lag: { id: s }, top: "K" }]. All edges of a layout run on one spring, so gaps stay exact.
  // A tile that is not in a layout leaves over the nearest frame edge and comes back from there.
  plan(list, ids) {
    const G = list.map((s) => this.grid(s)), out = (r) => { const w = r[2] - r[0], h = r[3] - r[1], d = [r[2], 1280 - r[0], r[3], 800 - r[1]], i = d.indexOf(Math.min(...d)), dx = [-r[2] - 60, 1340 - r[0], 0, 0][i], dy = [0, 0, -r[3] - 60, 860 - r[1]][i]; return [r[0] + dx, r[1] + dy, r[0] + dx + w, r[1] + dy + h]; };
    const T = {}; for (const id of ids) {
      const first = G.findIndex((g) => g[id]); if (first < 0) continue; let cur = first ? out(G[first][id]) : G[0][id]; const K = [[-9, cur]], on = [];
      list.forEach((s, i) => { const r = G[i][id], n = r || (cur.gone ? cur : Object.assign(out(cur), { gone: 1 })); on.push(!!r); if (i && n.some((v, j) => Math.abs(v - cur[j]) > 0.01)) K.push([s.t + (s.lag?.[id] || 0), n, s.w ?? this.W, s.z ?? this.Z]); cur = n; }); T[id] = { K, on };
    }
    this.L = list; this.G = G; this.T = T;
  },
  at(t) { return Math.max(0, this.L.findLastIndex((s) => t >= s.t)); },
  // Where a tile is now: { x, y, w, h }, and where it will come to rest: rest(id, t).
  rect(id, t) { const k = this.T[id]; if (!k) return null; const [l, u, r, b] = this.track(t, k.K); return { x: l, y: u, w: Math.max(2, r - l), h: Math.max(2, b - u) }; },
  rest(id, t) { const r = this.G[this.at(t)][id]; return r && { x: r[0], y: r[1], w: r[2] - r[0], h: r[3] - r[1] }; },
  seen: (r) => r && r.x < 1300 && r.y < 820 && r.x + r.w > -20 && r.y + r.h > -20,

  // The view { x, y, w } of a picture that puts its box [x0, y0, x1, y1] in the middle of a tile of W x H px with at least the pad on every side.
  fit([x0, y0, x1, y1], W, H, pad = this.pad) { const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)); return [(x0 + x1 - W / k) / 2, (y0 + y1 - H / k) / 2, W / k]; },

  // Shown words, each on its spoken time. Call once per phrase, in spoken order. o: until, at, size, x, y (px in the tile, else BENTO.pad), col, lead, tile.
  say(lines, o = {}) { const L = speak(lines); let last = 0; L.flat().forEach((k) => (k.t = last = k.t ?? last)); return { L, a: L.flat()[0].t, z: 1e9, size: 60, lead: 1.02, ...o, ...(o.until !== undefined ? { z: when(o.until) } : {}) }; },
};

class BentoPen {
  constructor(c, k) { this.c = c; this.k = k; }
  start() { const { c, k } = this; c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.filter = 'none'; c.globalCompositeOperation = 'source-over'; c.shadowColor = 'transparent'; c.lineCap = c.lineJoin = 'round'; c.imageSmoothingQuality = 'high'; c.fillStyle = BENTO.ground; c.fillRect(0, 0, 1280, 800); }
  in(f) { this.c.save(); f(this.c); this.c.restore(); }
  font(z, w = 800, wd = 88, tr = -0.025) { const c = this.c; c.font = `${w} ${z}px GX, G, sans-serif`; c.fontStretch = wd < 80 ? 'condensed' : wd < 95 ? 'semi-condensed' : wd < 110 ? 'normal' : 'expanded'; c.letterSpacing = `${(tr * z).toFixed(2)}px`; }
  width(s, z, w, wd) { this.font(z, w, wd); const m = this.c.measureText(s).width; this.c.letterSpacing = '0px'; return m; }
  // o.ink: place the visible letters, not their side bearings, on x.
  text(s, x, y, z, col, o = {}) { const c = this.c; this.font(z, o.w, o.wd, o.track); c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = col; if (o.ink) { const m = c.measureText(s); x += o.align === 'center' ? (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 : m.actualBoundingBoxLeft; } if (o.o !== undefined) c.globalAlpha *= clamp(o.o); c.fillText(s, x, y); if (o.o !== undefined && o.o > 0) c.globalAlpha /= clamp(o.o) || 1; c.letterSpacing = '0px'; }
  // A tile with a soft shadow. o: fill, r (corner), rot, dx, dy, sx, sy (from the lower edge), lift (0..1 above the table), shape(c) for another outline, line. f(c, w, h) draws the face, origin = its upper left corner.
  tile(q, o, f) {
    const c = this.c, r = Math.min(o.r ?? 30, q.w * 0.24, q.h * 0.24), up = o.lift || 0, path = o.shape || ((c) => c.roundRect(0, 0, q.w, q.h, r)); c.save(); if (o.o !== undefined) c.globalAlpha *= clamp(o.o);
    c.translate(q.x + q.w / 2 + (o.dx || 0), q.y + q.h + (o.dy || 0)); if (o.rot) c.rotate(o.rot); c.scale(o.sx || 1, o.sy || 1); c.translate(-q.w / 2, -q.h);
    if (!o.bare) { c.save(); c.shadowColor = dark ? 'rgba(2,6,20,.62)' : `rgba(30,52,92,${0.24 + 0.1 * up})`; c.shadowBlur = (18 + 46 * up) * this.k; c.shadowOffsetY = (7 + 26 * up) * this.k; c.fillStyle = o.fill || BENTO.tile; c.beginPath(); path(c); c.fill(); c.restore(); }
    c.save(); c.beginPath(); path(c); c.clip(); f?.(c, q.w, q.h); c.restore(); const e = o.line || (dark ? 'rgba(200,220,255,.17)' : 'rgba(255,255,255,.75)'); c.lineWidth = o.lw || 1.6; c.strokeStyle = e; if (o.dash) c.setLineDash(o.dash); c.beginPath(); path(c); c.stroke(); c.restore();
  }
  icon(n, x, y, d, o = {}) { const c = this.c; c.save(); if (o.o !== undefined) c.globalAlpha *= clamp(o.o); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.shadowColor = dark ? 'rgba(0,6,24,.5)' : 'rgba(24,44,84,.28)'; c.shadowBlur = d * 0.09 * this.k; c.shadowOffsetY = d * 0.035 * this.k; c.drawImage(IMG[n], -d / 2, -d / 2, d, d); c.restore(); }
  // Spoken words of a phrase in a tile that is w x h: they come one by one with a short stamp.
  words(ph, t, w, h, col, rest) {
    if (!ph || t < ph.a - 0.12 || t >= ph.z) return; const c = this.c, z = ph.size, E = BENTO.pad, x0 = ph.x ?? E, sp = this.width(' ', z), lh = z * ph.lead, y0 = ph.y ?? E - 1 + z * 0.8, out = clamp((ph.z - t) / 0.1);
    ph.L.forEach((ln, j) => { let x = x0; ln.forEach((k) => { const n = this.width(k.s, z), u = clamp((t - k.t + 0.09) / 0.12); if (u > 0) { c.save(); c.globalAlpha *= u * out; c.translate(x, y0 + j * lh + 12 * (1 - u)); this.text(k.s, 0, 0, z, k.acc && ph.acc ? ph.acc : col); c.restore(); } x += n + sp; }); if (rest && (x - sp > rest.w - E + 2 || y0 + j * lh + z * 0.2 > rest.h - E + 6)) BENTO.note(`"${ln.map((k) => k.s).join(' ')}" does not fit its tile (${Math.round(x - sp)} x ${Math.round(y0 + j * lh)} in ${Math.round(rest.w)} x ${Math.round(rest.h)})`); }); if (z < 25) BENTO.note(`text of ${z} px`);
  }
  // Part of a real app picture. v: { img, x, y, w } in px of the picture: the left edge, top and width that fill the tile (see BENTO.fit); type: size of its smallest text in the picture. Gives a map from picture px to the tile.
  // back: [x, y] a point of the picture whose colour fills the tile around it, clip: [x0, y0, x1, y1] shows only this part, fade: [top, bottom] 0..1 lets a list that goes on run out softly inside the pad (run: px more than the pad, 8).
  shot(v, w, h, rest) {
    const c = this.c, im = IMG[v.img], k = w / v.w, B0 = v.back ? this.pick(v) : dark ? '#141a17' : '#f6fbf6'; c.fillStyle = B0; c.fillRect(0, 0, w, h); c.save(); if (v.clip) { const [a, b, d, e] = v.clip; c.beginPath(); c.rect((a - v.x) * k, (b - v.y) * k, (d - a) * k, (e - b) * k); c.clip(); } if (dark) c.filter = `brightness(${v.lift ?? 1.3})`; c.drawImage(im, -v.x * k, -v.y * k, im.width * k, im.height * k); c.restore();
    (v.fade || []).forEach((o, i) => { if (o <= 0) return; const E = BENTO.pad + (v.run ?? 8), y = i ? h - E : 0, g = c.createLinearGradient(0, i ? h : 0, 0, i ? h - E : E); g.addColorStop(0, B0); g.addColorStop(0.75, B0); g.addColorStop(1, B0.replace('rgb', 'rgba').replace(')', ',0)')); c.save(); c.globalAlpha *= clamp(o); c.fillStyle = g; c.fillRect(0, y, w, E); c.restore(); });
    if (rest && v.type && v.type * (rest.w / v.w) < 25) BENTO.note(`${v.img}: its text is ${(v.type * rest.w / v.w).toFixed(0)} px`); return { k, x: (p) => (p - v.x) * k, y: (p) => (p - v.y) * k };
  }
  // The colour of a picture at one point, as the tile shows it.
  pick(v) { const id = v.img + v.back; return (this.seenCol ||= {})[id] ||= (() => { const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); g.drawImage(IMG[v.img], ...v.back, 1, 1, 0, 0, 1, 1); const f = dark ? v.lift ?? 1.3 : 1; return `rgb(${[...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => Math.min(255, Math.round(x * f))).join(',')})`; })(); }
  // The red pen, u 0..1 is how much of the stroke is there.
  stroke(pts, u, w, col = BENTO.pen, o = 1) { if (u <= 0 || o <= 0) return; const c = this.c; let L = 0; const s = pts.slice(1).map((p, i) => { const d = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); L += d; return d; }); let left = L * clamp(u); c.save(); c.globalAlpha *= o; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); for (let i = 0; i < s.length && left > 0; i++) { const q = Math.min(1, left / s[i]); c.lineTo(mix(pts[i][0], pts[i + 1][0], q), mix(pts[i][1], pts[i + 1][1], q)); left -= s[i]; } c.stroke(); c.restore(); }
  tick(x, y, s, u, col, w) { const p = []; for (let i = 0; i <= 8; i++) p.push([x + s * (-0.42 + 0.3 * (i / 8)), y + s * (0.02 + 0.34 * (i / 8) ** 0.9)]); for (let i = 1; i <= 14; i++) { const q = i / 14; p.push([x + s * (-0.12 + 0.62 * q), y + s * (0.36 - 0.86 * q + 0.1 * q * (1 - q) * 4 * 0.5)]); } this.stroke(p, u, w ?? s * 0.13, col); }
  // A ring drawn by hand around a box: a bit more than one round, not closed neatly. s: { pad, loose } brings it closer where a neighbour is near.
  ring(x, y, w, h, u, lw = 7, col, o, { pad = 13, loose = 1 } = {}) { const p = []; for (let i = 0; i <= 70; i++) { const q = i / 70, a = -2.2 + q * 6.9, g = 1 + loose * (0.035 * Math.sin(a * 2 + 1) + 0.05 * q), e = 0.72; const cx = Math.cos(a), sy = Math.sin(a); p.push([x + w / 2 + Math.sign(cx) * Math.abs(cx) ** e * (w / 2 + pad) * g, y + h / 2 + Math.sign(sy) * Math.abs(sy) ** e * (h / 2 + pad - 1) * g]); } this.stroke(p, u, lw, col, o); }
  under(x0, x1, y, u, lw = 7, col, o) { const p = []; for (let i = 0; i <= 20; i++) { const q = i / 20; p.push([mix(x0, x1, q), y + 3.5 * Math.sin(q * 5 + 0.6) - 3 * q]); } this.stroke(p, u, lw, col, o); }
  // Daylight through a window (dark: the last light of the evening), slowly moving over everything.
  light(t, o = {}) {
    const g = (this.g ||= Object.assign(document.createElement('canvas'), { width: 320, height: 200 }).getContext('2d')); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.clearRect(0, 0, 320, 200); g.setTransform(0.25, 0, 0, 0.25, 0, 0); g.filter = 'blur(5px)'; const X = (o.x ?? 380) + (o.v ?? 5) * t, S = o.slant ?? -0.42;
    g.fillStyle = dark ? 'rgba(126,164,255,.17)' : 'rgba(34,62,112,.105)'; g.beginPath(); if (!dark) g.rect(-100, -100, 1480, 1000); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const x = X + i * 262, y = 40 + j * 236, d = 218, p = (a, b) => [a + (b - 400) * S, b]; g.moveTo(...p(x, y)); g.lineTo(...p(x, y + d)); g.lineTo(...p(x + 240, y + d)); g.lineTo(...p(x + 240, y)); g.closePath(); } g.fill('evenodd');
    const c = this.c; c.save(); c.globalCompositeOperation = dark ? 'screen' : 'multiply'; c.drawImage(g.canvas, 0, 0, 1280, 800); c.restore();
  }
}
BENTO.note = (m) => { if (typeof checkText === 'function' && !BENTO.noted.has(m)) { BENTO.noted.add(m); (window.BENTO_NOTES ||= []).push(m); console.warn('bento: ' + m); } };

PRIM.bento = {
  rect: () => undefined,
  init(b) {
    const S = SCENES[b.scene]; if (!S) throw Error(`bento: no scene "${b.scene}"; name its file in "scripts"`);
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; cv.dataset.ck = 'none'; b.root.append(cv); b.P = new BentoPen(cv.getContext('2d'), k); b.S = S; document.fonts.load('800 40px GX'); S.init?.(BENTO, b);
  },
  draw(b, t) { b.P.start(); b.S.draw(b.P, t, BENTO); },
};

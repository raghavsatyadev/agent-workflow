// "look": "overprint" and the beat type "overprint": a record sleeve of the sixties that moves. Three inks on card: they print over each other, sit a hair out of place,
// have grain, and shade with dots. App pictures stay as they are. Loaded after voice-hud.js (shares SCENES and HUD.track).
// { "type": "overprint", "scene": "side" } calls SCENES.side = { init(P, beat), draw(P, t) }: a film's own file ("scripts"). Lengths are px of 1280 x 800, turns are degrees.
LOOKS.overprint = {
  vars: (o) => ({ bg: full6(themed(o.ground) || (dark ? '#151a33' : '#f2e5cb')), card: dark ? '#23294a' : '#fffaf0', ink: dark ? '#f7edd8' : '#1b1613', pop: full6(themed(o.pop) || (dark ? '#ff8a5c' : '#c93a1c')) }),
  type: { wght: 780, wdth: 62, track: -0.012 }, dev: { b: 0, r: 1 }, flat: true,
  text: { right: [72, 560, 84, 'l', 300], left: [660, 560, 84, 'l', 300], top: [72, 1136, 84, 'l', 110], mid: [72, 1136, 120, 'l', 400], cap: [72, 1136, 64, 'l', 700] },
};
GROUND.overprint = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
const PRINT = { K: [255, 0, 0], A: [0, 255, 0], B: [0, 0, 255], AB: [0, 255, 255], KA: [255, 255, 0], KB: [255, 0, 255], W: [0, 0, 0] };
// The letters are printed by the scene; the words of the page stay for the layout check, without colour.
WORDS.overprint = (c, t, ts, out) => { const u = (t - ts + 0.05) / 0.1, z = (t - out) / 0.09; if (u <= 0 || z >= 1) return hide(c); c.style.visibility = 'visible'; c.style.opacity = z > 0 ? 1 - z : 1; c.style.transform = c.style.filter = ''; c.style.webkitTextFillColor = 'transparent'; };
const printFont = () => { if (printFont.on) return; printFont.on = 1; const s = document.createElement('style'); s.textContent = '@font-face{font-family:GP;src:url(google-sans-flex-wide.woff2);font-weight:1 1000;font-stretch:25% 151%}.big{font-family:GP,G,sans-serif!important;font-variation-settings:normal!important;font-stretch:62.5%!important}'; document.head.append(s); document.fonts.load('780 40px GP'); document.fonts.load('condensed 780 40px GP'); document.fonts.load('extra-condensed 780 40px GP'); };

class Press {
  constructor(b) {
    this.b = b; this.k = window.devicePixelRatio || 1; const mk = () => { const v = document.createElement('canvas'); v.width = 1280 * this.k; v.height = 800 * this.k; const c = v.getContext('2d'); c.imageSmoothingQuality = 'high'; return c; };
    this.sets = { under: mk(), photo: mk(), over: mk() }; this.used = {}; this.cache = new Map(); this.boxes = []; this.log = null;
    const cv = document.createElement('canvas'); cv.width = 1280 * this.k; cv.height = 800 * this.k; cv.dataset.ck = 'none'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; b.root.prepend(cv); this.gl = overprintGL(cv, cv.width, cv.height);
    this.off = LK.o.off || [0, 0, 1.3, -0.9, -1.1, 1.2]; this.grain = LK.o.grain ?? 1;
  }
  get dark() { return dark; }
  get c() { return this.sets[this.on]; }
  layer(n) { this.on = n; this.used[n] = 1; return this; }
  start() { for (const [n, c] of Object.entries(this.sets)) { c.setTransform(1, 0, 0, 1, 0, 0); if (this.used[n]) c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.fillStyle = 'rgba(0,0,0,.004)'; c.fillRect(0, 0, 1, 1); /* else Chrome uploads the old picture of a layer that stays empty */ c.setTransform(this.k, 0, 0, this.k, 0, 0); } this.used = {}; this.wipe = this.circ = null; this.boxes = []; this.layer('under'); }
  // A palette: { g ground, s card, k, a, b }, each a colour or { light, dark }. Three at most in a frame: pals[0], and what a wipe or a circle shows.
  static pal(p) { return ['g', 's', 'k', 'a', 'b'].flatMap((n) => hex3(full6(themed(p[n]) || p[n])).map((v) => v / 255)); }
  static mix(a, b, k) { return a.map((v, i) => mix(v, b[i], k)); }
  print(pals) { const p = pals.map((x) => (Array.isArray(x) ? x : Press.pal(x))); this.gl({ src: ['under', 'photo', 'over'].map((n) => (this.used[n] ? this.sets[n].canvas : null)), pal: [0, 1, 2].flatMap((i) => p[i] || p[0]), wipe: this.wipe, circ: this.circ, off: this.off, grain: this.grain }); }
  save() { this.c.save(); return this; } restore() { this.c.restore(); return this; }
  // Draw something at a place, turned and scaled.
  at(x, y, rot, s, fn) { const c = this.c, [sx, sy] = Array.isArray(s) ? s : [s, s]; c.save(); c.translate(x, y); if (rot) c.rotate(rad(rot)); if (sx !== 1 || sy !== 1) c.scale(sx, sy); fn(); c.restore(); }
  clip(path, fn, rule) { const c = this.c; c.save(); c.clip(path, rule || 'nonzero'); fn(); c.restore(); }
  col(ink, a = 1) { const v = Array.isArray(ink) ? ink : PRINT[ink]; return `rgba(${v.map((x) => Math.round(x * a)).join()},1)`; }
  // over: the ink goes on top of what is there (black always does), else it takes its place. tone: 0 to 1, a flat lighter tint.
  pen(ink, o = {}) { const c = this.c, over = o.over ?? (ink === 'K'); c.globalCompositeOperation = over ? 'lighter' : 'source-over'; c.fillStyle = c.strokeStyle = this.col(ink, o.tone ?? 1); return c; }
  fill(path, ink, o) { const c = this.pen(ink, o); c.fill(path, o?.rule || 'nonzero'); c.globalCompositeOperation = 'source-over'; return this; }
  line(path, ink, w, o) { const c = this.pen(ink, o); c.lineWidth = w; c.lineCap = o?.cap || 'round'; c.lineJoin = 'round'; c.setLineDash(o?.dash || []); c.stroke(path); c.globalCompositeOperation = 'source-over'; return this; }
  // Dots that shade a shape. They belong to the shape and move with it. tone(x, y) is 0 to 1; key names the shape, for it is worked out once.
  dots(key, box, tone, o = {}) {
    let p = this.cache.get(key); if (!p) { p = new Path2D(); const d = o.pitch ?? 8, a = rad(o.ang ?? 28), [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + d, n = Math.ceil(R / d); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const u = (i + (j & 1 ? 0.5 : 0)) * d, v = j * d * 0.866, x = cx + u * Math.cos(a) - v * Math.sin(a), y = cy + u * Math.sin(a) + v * Math.cos(a); if (x < x0 - d || x > x1 + d || y < y0 - d || y > y1 + d) continue; const k = clamp(tone(x, y)); if (k < 0.02) continue; const r = d * 0.62 * Math.sqrt(k); p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); } this.cache.set(key, p); }
    return p;
  }
  shade(path, key, box, tone, ink = 'K', o = {}) { const d = this.dots(key, box, tone, o); this.clip(path, () => this.fill(d, ink, { over: true, ...o })); return this; }
  font(size, w = 780, st = 'extra-condensed') { const c = this.c; c.font = `${w} ${size}px GP`; c.fontStretch = st; c.letterSpacing = `${-0.012 * size}px`; return c; }
  // Printed letters. Gives the box of the ink: [l, t, r, b] in the same place. o: size, w (weight), st (width of the letters), al, ink.
  text(s, x, y, o = {}) {
    const c = this.pen(o.ink || 'K', { ...o, over: o.over ?? false }), al = o.al || 'l'; this.font(o.size ?? 40, o.w, o.st); c.letterSpacing = `${(o.track ?? -0.012) * (o.size ?? 40)}px`; const m = c.measureText(s), L = -m.actualBoundingBoxLeft, W = m.actualBoundingBoxRight - L, X = al === 'c' ? x - L - W / 2 : al === 'r' ? x - L - W : x - L; if (!o.dry) c.fillText(s, X, y); c.globalCompositeOperation = 'source-over'; c.letterSpacing = '0px';
    return [X + L, y - m.actualBoundingBoxAscent, X + L + W, y + m.actualBoundingBoxDescent];
  }
  // A picture, as it is. view: [x, y, w, h] in px of the picture.
  img(name, view, x, y, w, h, r = 0) { const c = this.c, im = typeof name === 'string' ? IMG[name] : name; if (!im) throw Error(`overprint: "${name}" is not in "pics"`); const v = view || [0, 0, im.width, im.height]; c.save(); if (r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.clip(); } c.drawImage(im, ...v, x, y, w, h); c.restore(); }
  // Where a thing is in the frame, for the margin table: P.note('sign', textBox, cardBox) with the drawing's own numbers.
  note(name, ink, box) { if (!this.log) return; const m = this.c.getTransform(), f = (q) => { const p = [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]].map(([x, y]) => [(m.a * x + m.c * y + m.e) / this.k, (m.b * x + m.d * y + m.f) / this.k]), X = p.map((v) => v[0]), Y = p.map((v) => v[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }; this.log.push([name, f(ink), f(box)]); }
  mark(name, l, t, w, h) { this.boxes.push([name, l, t, w, h]); }
  // The spoken words of the beat, printed where the page has them: first the colour, a hair later the key ink on top. span: only the captions that begin between two times.
  words(t, o = {}) {
    if (!this.caps) { this.caps = N.texts.filter((e) => e.beat === this.b).map((e) => ({ e, w: e.lines.flatMap((l) => [...l.children].map((s, i) => { const cs = getComputedStyle(s), z = parseFloat(cs.fontSize), c = this.sets.over; c.font = `780 ${z}px GP`; c.fontStretch = 'extra-condensed'; const m = c.measureText(s.textContent); let x = 0, y = 0; for (let n = s; n && n !== txt; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { s: s.textContent, x, y: y + (s.offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, z, t: l.ts[i], pop: !!s.style.color, ls: cs.letterSpacing }; })) })); }
    const base = o.ink || (dark ? 'W' : 'K'), pop = o.pop || 'A', ghost = o.ghost || 'B';
    for (const { e, w } of this.caps) { const out = Math.max(e.out, o.hold || 0); if (t < w[0].t - 0.2 || t > out + 0.1 || (o.span && (w[0].t < o.span[0] || w[0].t >= o.span[1]))) continue; const z = clamp((t - out) / 0.09); if (z >= 1) continue;
      if (this.log && t > w.at(-1).t + 0.2 && !z) { const b = [9e9, 9e9, -9e9, -9e9]; for (const q of w) { const c = this.font(q.z); c.letterSpacing = q.ls; const m = c.measureText(q.s); [q.x - m.actualBoundingBoxLeft, q.y - m.actualBoundingBoxAscent, q.x + m.actualBoundingBoxRight, q.y + m.actualBoundingBoxDescent].forEach((v, i) => (b[i] = Math[i < 2 ? 'min' : 'max'](b[i], v))); } this.note('caption "' + w.map((q) => q.s).join(' ') + '"', b, [0, 0, 1280, 800]); }
      for (const q of w) { const u = (t - q.t + 0.05) / 0.16; if (u <= 0) continue; const c = this.c; c.font = `780 ${q.z}px GP`; c.fontStretch = 'extra-condensed'; c.letterSpacing = q.ls; const f = 1 - smooth(u); c.globalAlpha = 1 - z;
        if (u < 1) { this.pen(ghost, { over: false }); c.globalAlpha = (1 - z) * clamp(u * 3); c.fillText(q.s, q.x + 9 * f, q.y - 6 * f); }
        if (u > 0.3) { this.pen(q.pop ? pop : base, { over: false }); c.fillText(q.s, q.x, q.y + 5 * f); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.letterSpacing = '0px'; } }
  }
}
PRIM.overprint = {
  rect: () => undefined,
  init(b) { const S = SCENES[b.scene]; if (!S) throw Error(`overprint: no scene "${b.scene}"; name its file in "scripts"`); printFont(); b.S = S; b.P = new Press(b); b.ck = new Map(); S.init?.(b.P, b); },
  draw(b, t) {
    const P = b.P; P.start(); b.S.draw(P, t, b);
    if (typeof checkText !== 'function') return; for (const e of b.ck.values()) hide(e);                                  // Boxes for the layout check only.
    P.boxes.forEach(([n, l, T, w, h], i) => { let e = b.ck.get(i); if (!e) { e = el('', b.root); b.ck.set(i, e); } e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${T}px;width:${w}px;height:${h}px`; });
  },
};

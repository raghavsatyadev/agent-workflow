// "look": "hud" and the beat type "hud": things drawn in glowing lines, on one canvas, a function of t. Loaded after voice-shapes.js.
// The blocks are here (pen, limbs, type, framed app pictures, wipes, shakes, captions); what happens is a film's own file: "scripts": ["fight.js"] in film.json, next to it.
// { "type": "hud", "scene": "fight" } calls SCENES.fight = { init(H), draw(P, t, H) }. Colours: "a" and "b" of the look are the two sides, "ink" is everything else.
// Dark: lines give off light. Light: the same lines are saturated wire in the sun and throw a shadow on the ground.
const SCENES = {};
LOOKS.hud = {
  vars: (o) => { const g = o.ground || {}, bg = full6((dark ? g.dark : g.light) || (dark ? '#040508' : '#e6eceb')); return { bg, card: dark ? '#0b0d13' : '#ffffff', ink: dark ? '#eaf1ff' : '#0a1330' }; },
  type: { wght: 850, wdth: 118, rond: 0, track: -0.01 }, dev: { b: 0, r: 1 }, flat: true,
  text: { right: [70, 560, 92, 'l', 400], left: [660, 560, 92, 'l', 400], top: [70, 1140, 92, 'l', 90], mid: [70, 1140, 120, 'l', 400], cap: [70, 1140, 48, 'l', 738] },
};
GROUND.hud = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };

// A pen draws on the picture and, small, on the layer that becomes light (dark theme) or shadow (light theme).
class HudPen {
  constructor(K) { const mk = (k) => { const v = document.createElement('canvas'); v.width = 1280 * k; v.height = 800 * k; return v.getContext('2d'); }; this.K = K; this.q = 0.25; this.a = mk(K); this.e = mk(this.q); this.f = mk(this.q); this.cs = [this.a, this.e]; }
  start() { [[this.a, this.K], [this.e, this.q]].forEach(([c, k]) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.lineCap = c.lineJoin = 'round'; }); }
  each(f) { this.cs.forEach((c, i) => f(c, i)); return this; }
  save() { return this.each((c) => c.save()); } restore() { return this.each((c) => c.restore()); }
  move(x, y, s = 1, r = 0, sy = s) { return this.each((c) => { c.translate(x, y); if (r) c.rotate(r); c.scale(s, sy); }); }
  alpha(v) { return this.each((c) => (c.globalAlpha *= clamp(v))); }
  // Draw f in its own state: at x, y, scale s, turned by r (radians), with alpha o.
  at(x, y, s, r, f, o = 1) { if (o <= 0.003) return this; this.save().move(x, y, s, r); if (o < 1) this.alpha(o); f(); return this.restore(); }
  // p: function(c) that builds a path. col: line colour; o.fill: body colour (hides what is behind), o.w width, o.glow 0..1, o.dash.
  path(p, col, o = {}) {
    const w = o.w ?? HUD.w;
    this.cs.forEach((c, i) => {
      if (o.fill) { c.beginPath(); p(c); if (i && dark) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(); c.restore(); } else { c.fillStyle = i ? HUD.shade : o.fill; c.fill(); } }
      if (!col || (i && o.glow === 0)) return;
      c.beginPath(); p(c); if (o.dash) { c.setLineDash(o.dash); c.lineDashOffset = o.off || 0; }
      if (i) { c.strokeStyle = dark ? col : HUD.shade; c.lineWidth = w * (dark ? 2.6 : 1.4); const g = c.globalAlpha; c.globalAlpha = g * (o.glow ?? 1); c.stroke(); c.globalAlpha = g; }
      else { c.strokeStyle = col; if (!dark && o.glow !== 0) { const g = c.globalAlpha; c.globalAlpha = g * 0.16; c.lineWidth = w * 4; c.stroke(); c.globalAlpha = g; } c.lineWidth = w; c.stroke(); if (dark && o.glow !== 0 && w > 2) { const g = c.globalAlpha; c.globalAlpha = g * 0.75; c.strokeStyle = '#ffffff'; c.lineWidth = w * 0.3; c.stroke(); c.globalAlpha = g; } }
      if (o.dash) c.setLineDash([]);
    }); return this;
  }
  line(pts, col, o) { return this.path((c) => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))), col, o); }
  box(x, y, w, h, r, col, o) { return this.path((c) => c.roundRect(x, y, w, h, r), col, o); }
  dot(x, y, r, col, o) { return this.path((c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }, col, o); }
  // Type. o: size, font 'wide' | 'mono', wght, wdth (75, 100, 125, 150), align, out (outline width), o.glow, track (em).
  text(s, x, y, col, o = {}) {
    const z = o.size ?? 40; HUD.font(this.a, o); const m = this.a.measureText(s).width;
    this.cs.forEach((c, i) => { if (i && o.glow === 0) return; HUD.font(c, o); c.textBaseline = o.base || 'alphabetic'; const k = i && !dark ? HUD.shade : col; if (o.out) { c.strokeStyle = k; c.lineWidth = o.out * (i ? 3 : 2); c.strokeText(s, x, y); if (i && dark) c.globalCompositeOperation = 'destination-out'; c.fillStyle = i ? '#000' : HUD.bg; if (!i || dark) c.fillText(s, x, y); c.globalCompositeOperation = 'source-over'; } else { c.fillStyle = k; const g = c.globalAlpha; if (i) c.globalAlpha = g * (o.glow ?? 0.55); c.fillText(s, x, y); c.globalAlpha = g; } c.letterSpacing = '0px'; });
    return m;
  }
  width(s, o) { HUD.font(this.a, o); const m = this.a.measureText(s).width; this.a.letterSpacing = '0px'; return m; }
  // Part of an app picture in a frame. view: [x, y, w] in shares of the picture, the height follows from the frame. spots: [{ y, h, o, x, w }] in shares, lit rows.
  screen(name, view, x, y, w, h, o = {}) {
    const im = IMG[name], k = w / (view[2] * im.width), X = x - view[0] * im.width * k, Y = y - view[1] * im.height * k, r = o.r ?? 10;
    this.each((c, i) => { c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); if (i) { if (dark) { c.globalCompositeOperation = 'destination-out'; c.fill(); } else { c.fillStyle = HUD.shade; c.fill(); } } else { c.clip(); c.imageSmoothingQuality = 'high'; c.fillStyle = dark ? '#191a1c' : '#ffffff'; c.fillRect(x, y, w, h); if (dark) c.filter = 'brightness(1.22)'; c.drawImage(im, X, Y, im.width * k, im.height * k); c.filter = 'none';
      for (const s of o.spots || []) { if (s.o <= 0) continue; const a = c.globalAlpha; c.globalAlpha = a * s.o * (s.tint ?? (dark ? 0.3 : 0.2)); c.fillStyle = s.col || HUD.b; c.beginPath(); c.roundRect(X + s.x * im.width * k, Y + s.y * im.height * k, s.w * im.width * k, s.h * im.height * k, 8); c.fill(); c.globalAlpha = a * s.o; c.strokeStyle = s.col || HUD.b; c.lineWidth = 3; c.stroke(); c.globalAlpha = a; } } c.restore(); });
    this.box(x, y, w, h, r, o.col || HUD.ink, { w: o.w ?? 2, glow: o.glow ?? 0.6 }); const L = 26, d = 9; // Corner marks, like a target.
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) this.line([[cx - sx * d, cy - sy * d + sy * L], [cx - sx * d, cy - sy * d], [cx - sx * d + sx * L, cy - sy * d]], o.col || HUD.ink, { w: 3 });
    HUD.seen.push(['pic:screen', x, y, w, h]); return { k: k * im.width, x: (u) => X + u * im.width * k, y: (v) => Y + v * im.height * k };
  }
  // Two bones from a to b; bend 1 or -1 says which way the joint goes.
  limb(x0, y0, x1, y1, l, bend, col, o) { const dx = x1 - x0, dy = y1 - y0, d = Math.min(Math.hypot(dx, dy), 2 * l - 0.01) || 0.01, h = Math.sqrt(l * l - (d * d) / 4), n = Math.hypot(dx, dy) || 1, jx = x0 + dx / 2 - (dy / n) * h * bend, jy = y0 + dy / 2 + (dx / n) * h * bend; return this.path((c) => { c.moveTo(x0, y0); c.quadraticCurveTo(jx, jy, jx, jy); c.lineTo(x1, y1); }, col, o); }
  // Only this area is drawn on until restore(); what was there is gone.
  only(p) { return this.each((c) => { c.save(); c.beginPath(); p(c); c.clip(); c.clearRect(-400, -400, 2080, 1600); }); }
  finish(out, bg) {
    out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.filter = 'none'; const W0 = out.canvas.width, H0 = out.canvas.height, k = W0 / 1280, blur = (px, dst, op, x = 0, y = 0, n = 1) => { this.f.setTransform(1, 0, 0, 1, 0, 0); this.f.clearRect(0, 0, 9999, 9999); this.f.filter = `blur(${px * this.q}px)`; this.f.drawImage(this.e.canvas, 0, 0); this.f.filter = 'none'; dst.save(); dst.globalCompositeOperation = op; dst.globalAlpha = n; dst.imageSmoothingQuality = 'high'; dst.drawImage(this.f.canvas, x * k, y * k, W0, H0); dst.restore(); };
    out.drawImage(bg, 0, 0, W0, H0);
    if (!dark) { blur(9, out, 'source-over', 13, 17, 0.2); blur(3, out, 'source-over', 5, 7, 0.16); } out.drawImage(this.a.canvas, 0, 0);
    if (dark) { blur(7, out, 'lighter', 0, 0, 0.75); blur(26, out, 'lighter', 0, 0, 0.7); }
  }
}


// What a film's own file works with.
const HUD = {
  get w() { return dark ? 3.4 : 3; }, seen: [], get dark() { return dark; }, get bg() { return dark ? LK.v.bg : '#ffffff'; }, get ground() { return LK.v.bg; }, get ink() { return dark ? '#eaf1ff' : '#0a1330'; }, shade: '#0a1330',
  font(c, o) { const z = o.size ?? 40; if (o.font === 'mono') { c.fontStretch = 'normal'; c.font = `${o.wght ?? 700} ${z}px Consolas, "Cascadia Mono", monospace`; c.letterSpacing = '0px'; } else { c.font = `${o.wght ?? 850} ${z}px GX, G, sans-serif`; c.fontStretch = { 75: 'condensed', 100: 'normal', 125: 'expanded', 150: 'extra-expanded' }[o.wdth ?? 125]; c.letterSpacing = `${(o.track ?? -0.01) * z}px`; } c.textAlign = o.align || 'left'; },
  // 0 to 1 between a and b; a spring that starts at a; a bump of length d at a.
  ramp: (t, a, b) => smooth((t - a) / (b - a)), spring: (t, a, w = 12, z = 0.7) => step(t - a, w, z), bump: (t, a, d) => { const u = (t - a) / d; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; },
  // Values over time: [[t, value, w, damp], ...], each a spring to the value (numbers or lists of numbers).
  track(t, L) { const one = (g) => { let s = g(L[0][1]), last = s; for (const [a, v, w = 10, z = 0.85] of L.slice(1)) { const n = g(v); if (t > a) s += (n - last) * step(t - a, w, z); last = n; } return s; }; return Array.isArray(L[0][1]) ? L[0][1].map((_, i) => one((v) => v[i])) : one((v) => v); },
  // The camera shakes only after a hit: [[t, px], ...].
  shake(t, hits) { let x = 0, y = 0; for (const [a, p] of hits) { const d = t - a; if (d >= 0 && d < 0.6) { const e = p * Math.exp(-d * 9); x += e * Math.cos(d * 71); y += e * Math.sin(d * 83 + 1); } } return [x, y]; },
  // Rings of light that run out from a hit.
  ring(P, t, a, x, y, col, R = 260, d = 0.55) { const u = (t - a) / d; if (u > 0 && u < 1) for (const k of [1, 0.62]) P.path((c) => { const r = R * k * (1 - (1 - u) ** 3); c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }, col, { w: 5 * (1 - u) + 0.5, glow: 1 - u }); },
  // Spokes that fly off a hit.
  sparks(P, t, a, x, y, col, n = 14, R = 150, d = 0.45) { const u = (t - a) / d; if (u <= 0 || u >= 1) return; const e = 1 - (1 - u) ** 3; for (let i = 0; i < n; i++) { const g = (i / n) * 6.283 + rnd(i, a) * 0.4, r = R * (0.6 + 0.6 * rnd(i, 7)); P.line([[x + Math.cos(g) * r * (0.25 + 0.75 * e), y + Math.sin(g) * r * (0.25 + 0.75 * e)], [x + Math.cos(g) * r * (0.2 + 0.98 * e ** 0.6), y + Math.sin(g) * r * (0.2 + 0.98 * e ** 0.6)]], col, { w: 4 * (1 - u) + 0.6 }); } },
  // Captions: spoken words on one line at the foot of the frame, each one there when it is said. Give speak() the lines once, in spoken order.
  captions(list) { return list.map((c) => { const [say, o = {}] = Array.isArray(c) ? c : [c], w = speak(say)[0]; let last = 0; w.forEach((k) => (k.t = last = k.t ?? last)); return { w, ...o, a: w[0].t, z: o.until ? when(o.until) : 1e9 }; }).map((c, i, L) => ({ ...c, z: Math.min(c.z, L[i + 1] ? L[i + 1].a - 0.12 : 1e9) })); },
  caption(P, t, caps, o = {}) { for (const c of caps) { if (t < c.a - 0.1 || t > c.z) continue; const f = { size: o.size ?? 50, wght: 850, wdth: 125 }, sp = P.width(' ', f) + 3, W0 = c.w.reduce((s, k) => s + P.width(k.s, f) + sp, -sp); let x = o.align === 'c' ? 640 - W0 / 2 : (o.x ?? 70); const y = o.y ?? 750; for (const k of c.w) { const n = P.width(k.s, f), u = clamp((t - k.t + 0.1) / 0.13); if (u > 0) P.save().alpha(u).each((g) => g.translate(0, 14 * (1 - u))), P.text(k.s, x, y, k.acc ? c.col || HUD.b : HUD.ink, { ...f, glow: k.acc ? 0.5 : 0.18 }), P.restore(); x += n + sp; } HUD.seen.push(['none', 70, y - 40, W0, 50]); } },
  // Scenes that slowly come closer (push: share per second), with a slanted cut between them: a line of light runs over the frame and the new scene is behind it. S: [{ t, draw(P, t), dir: 1 | -1, cut }].
  play(P, t, S, d = 0.3) { let i = S.findLastIndex((s) => t >= s.t); if (i < 0) i = 0; const s = S[i], u = (t - s.t) / d; const go = (s) => { const k = 1 + (s.push ?? 0.011) * Math.max(0, Math.min(t - s.t, 6)); P.save().each((c) => { c.translate(640, 420); c.scale(k, k); c.translate(-640, -420); }); s.draw(P, t); P.restore(); };
    if (!i || s.cut || u >= 1) return go(s); go(S[i - 1]); const e = smooth(u), g = s.dir ?? 1, X = g > 0 ? mix(-260, 1540, e) : mix(1540, -260, e), sk = 120; P.only((c) => { c.moveTo(X + sk, -400); c.lineTo(X - sk, 1200); c.lineTo(g > 0 ? -900 : 2200, 1200); c.lineTo(g > 0 ? -900 : 2200, -400); c.closePath(); }); go(s); P.restore(); P.line([[X + sk * 0.7, -60], [X - sk * 0.7, 860]], HUD.ink, { w: 5 }); },
};
Object.defineProperties(HUD, { a: { get: () => themed(LK.o.a) || (dark ? '#ff5f6d' : '#d8112f') }, b: { get: () => themed(LK.o.b) || (dark ? '#35f0a4' : '#007a52') } });

PRIM.hud = {
  rect: () => undefined,
  init(b) {
    const S = SCENES[b.scene]; if (!S) throw Error(`hud: no scene "${b.scene}"; name its file in "scripts"`);
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; cv.dataset.ck = 'none'; b.root.append(cv); b.cv = cv.getContext('2d'); b.P = new HudPen(k); b.S = S; b.boxes = new Map();
    document.fonts.load('850 40px GX'); const g = (b.bg = document.createElement('canvas')); g.width = 640; g.height = 400; const c = g.getContext('2d'); c.fillStyle = HUD.ground; c.fillRect(0, 0, 640, 400); S.ground?.(c, HUD); S.init?.(HUD, b);
  },
  draw(b, t) {
    HUD.seen = []; b.P.start(); b.S.draw(b.P, t, HUD); b.P.finish(b.cv, b.bg);
    if (typeof checkText !== 'function') return;          // Boxes for the layout check only.
    for (const e of b.boxes.values()) hide(e); HUD.seen.forEach(([n, x, y, w, h], i) => { if (n === 'none') return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } e.dataset.ck = n; e.style.cssText = `position:absolute;visibility:inherit;left:${x}px;top:${y}px;width:${w}px;height:${h}px`; });
  },
};

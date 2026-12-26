// "look": "shapes" and the beat type "troupe": bright flat shapes are the actors, they turn into one another, and app pictures sit in windows of any shape.
// Loaded after voice-signoff.js. The outlines come from voice-shapes-geo.js, the crowd from voice-shapes-crowd.js. All of it is one picture on one canvas, a function of t.
// { type: "troupe", ground: [...], crowd: {...}, windows: [...], actors: [...], say, steps }. A later beat with "same": true goes on in the same scene with new words.
// Colours are "#rrggbb" or { light, dark }. at: spoken words. A move springs to its values: w is the speed, damp 1 has no bounce.
LOOKS.shapes = {
  vars: (o) => { const g = o.ground || {}, bg = full6((dark ? g.dark : g.light) || (dark ? '#160a2b' : '#c9b6ff')); return { bg, card: dark ? '#241536' : '#ffffff', ink: readable(bg) === '#ffffff' ? '#fff6e6' : '#1d0a33' }; },
  type: { wght: 780, wdth: 108, rond: 100, track: -0.03 }, dev: { b: 0, r: 1 }, flat: true,
  text: { right: [70, 560, 110, 'l', 400], left: [660, 560, 110, 'l', 400], top: [70, 1140, 92, 'l', 90], mid: [70, 1140, 140, 'l', 400], cap: [70, 1140, 92, 'l', 690] },
};
GROUND.shapes = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
const themed = (v) => (v && typeof v === 'object' && !Array.isArray(v) && ('light' in v || 'dark' in v) ? v[dark ? 'dark' : 'light'] : v);

// Text that moves with the voice: every word swells in weight and width while it is spoken (words.json may give its loudness, 0 to 1, as a fourth value), then rests.
WORDS.voice = (c, t, ts, out) => {
  if (c.V === undefined) { const s = ts + 0.09, w = W.find((x) => Math.abs(x[1] + LEAD - s) < 0.012), a = !!c.style.color; c.V = { d: w ? Math.max(0.16, w[2] - w[1]) : 0.3, l: w?.[3] ?? 0.5, a }; }
  const { d, l, a } = c.V, u = t - ts, up = clamp(u / Math.min(0.16, d * 0.5)), k = smooth(up) * (1 - smooth((u - d * 0.75) / 0.5)), x = clamp((t - out) / 0.24), e = 1 - x * x, sp = step(u, 15, 0.62);
  const wg = mix(mix(320, a ? 900 : 760, smooth(up)), 1000, k * (0.35 + 0.65 * l)) * (1 - 0.55 * x), wd = mix(mix(70, a ? 122 : 106, smooth(up)), 151, k * (0.15 + 0.6 * l)) * (1 - 0.3 * x);
  c.style.visibility = u > 0 && e > 0.004 ? 'visible' : 'hidden'; c.style.opacity = clamp(u / 0.07) * e; c.style.filter = '';
  c.style.fontVariationSettings = `"wght" ${wg.toFixed(0)},"wdth" ${wd.toFixed(1)},"ROND" 100,"slnt" 0`; c.style.transformOrigin = '0 100%';
  c.style.transform = `translateY(${((1 - sp) * 0.34 + 0.16 * x).toFixed(4)}em) rotate(${((1 - sp) * 5).toFixed(2)}deg)`;
};

const TROUPE = (() => {
  class Val { constructor(v) { this.v = this.c = v; this.e = []; } to(t, v, w, z) { if (v !== this.c) this.e.push([t, v - this.c, w, z]); this.c = v; } at(t) { let s = this.v; for (const [a, d, w, z] of this.e) if (t > a) s += d * step(t - a, w, z); return s; } }
  const CH = ['x', 'y', 'w', 'h', 'r', 'rot', 'lid', 'open', 'gx', 'gy', 'bite', 'hollow', 'v0', 'v1', 'v2', 'dim', 'es'];
  // Gestures of an actor. p: its pose, d: seconds since the start.
  const DO = {
    hop(p, g, d) { const D = g.d ?? 0.42, u = d / D, i = Math.floor(u); if (u <= 0 || i >= (g.n ?? 1)) { const e = d - D * (g.n ?? 1); if (e > 0 && e < 0.4) { const q = Math.exp(-e * 9) * Math.sin(e * 22); p.sy -= 0.13 * q; p.sx += 0.1 * q; } return; } const v = u - i; p.y -= (g.h ?? 60) * 4 * v * (1 - v); p.rot += (g.lean ?? 0) * Math.sin(Math.PI * v) * (i % 2 ? -1 : 1); p.sy += 0.07 * Math.sin(Math.PI * v); },
    shake(p, g, d) { const u = d / (g.d ?? 0.7); if (u > 0 && u < 1) p.x += (g.amp ?? 16) * Math.sin(u * 6.283 * (g.n ?? 3)) * Math.sin(Math.PI * u); },
    squash(p, g, d) { if (d > 0 && d < 1.2) { const q = Math.exp(-d * 6) * Math.cos(d * 19) * clamp(d / 0.05); p.sy -= (g.amp ?? 0.28) * q; p.sx += (g.amp ?? 0.28) * 0.8 * q; } },
    thump(p, g, d) { if (d > 0 && d < 0.8) { const q = Math.exp(-d * 8) * clamp(d / 0.03); p.sx += (g.amp ?? 0.24) * q; p.sy += (g.amp ?? 0.24) * q; } },
    nod(p, g, d) { const u = d / (g.d ?? 0.5); if (u > 0 && u < 1) { p.y += 14 * Math.sin(Math.PI * u); p.sy -= 0.08 * Math.sin(Math.PI * u); } },
    sway(p, g, d, t) { const e = smooth(d / 0.5) * (1 - smooth((t - g.z) / 0.4)); p.rot += e * (g.amp ?? 9) * Math.sin(d * (g.speed ?? 2.2)); p.x += e * (g.dx ?? 14) * Math.sin(d * (g.speed ?? 2.2)); },
    breathe(p, g, d, t) { const e = smooth(d / 0.6) * (1 - smooth((t - g.z) / 0.4)); p.sy += e * 0.035 * Math.sin(d * (g.speed ?? 1.9)); p.sx -= e * 0.02 * Math.sin(d * (g.speed ?? 1.9)); },
    dance(p, g, d, t, S) { if (d < 0) return; const e = smooth(d / 0.35) * (1 - smooth((t - g.z) / 0.4)), q = ((t - S.beat) * S.bpm) / 60 + (g.late ?? 0), u = ((q % 1) + 1) % 1, v = 4 * u * (1 - u), k = Math.exp(-((Math.min(u, 1 - u) / 0.15) ** 2)); p.y -= e * (g.h ?? 46) * v; p.sy -= e * 0.12 * k; p.sx += e * 0.1 * k; p.rot += e * (g.amp ?? 12) * Math.sin(q * Math.PI); p.x += e * (g.dx ?? 12) * Math.sin(q * Math.PI); },
    look(p, g, d, t) { const e = smooth(d / 0.2) * (1 - smooth((t - g.z) / 0.3)); p.gx = mix(p.gx, Math.sin(d * (g.speed ?? 9)) * 1.3, e); },
    spin(p, g, d) { p.rot += (g.by ?? 360) * smooth(d / (g.d ?? 0.7)); },
    turning(p, g, d, t) { if (d > 0) p.rot += (g.speed ?? 20) * (Math.min(t, g.z) - g.t); },
  };
  function make(o, S, win) {
    const A = { ...o, win }, m = (o.moves || []).map((x) => ({ ...x, t: when(x.at) })).sort((a, b) => a.t - b.t), sz = o.s ?? 200, st = { x: 640, y: 400, w: o.w ?? sz, h: o.h ?? o.w ?? sz, r: 28, rot: 0, lid: 0, open: 1, gx: 0, gy: 0, bite: 0, hollow: 0, v0: o.view?.[0] ?? 0, v1: o.view?.[1] ?? 0, v2: o.view?.[2] ?? 1, dim: 0, es: 1 };
    A.V = Object.fromEntries(CH.map((k) => [k, new Val(o[k] ?? st[k])])); A.k = [{ s: o.shape || 'cookie9', t: -99 }]; A.cols = [{ t: -99, c: full6(themed(o.color) || '#ff4b33') }]; A.g = []; A.taps = []; A.shots = win ? [{ t: -99, n: o.shot }] : [];
    for (const x of m) {
      const w = x.w ?? 9, z = x.damp ?? 0.72, go = { ...x };
      if (x.s !== undefined) { go.wide = x.s; go.h = x.h ?? x.s; } if (x.view) [go.v0, go.v1, go.v2] = x.view;
      for (const k of CH) { const v = k === 'w' ? go.wide : k === 'h' && x.do ? undefined : go[k]; if (v !== undefined) A.V[k].to(x.t, v, w, ['r', 'v0', 'v1', 'v2', 'dim', 'lid', 'open', 'bite'].includes(k) ? 1 : z); }
      if (x.shape) A.k.push({ s: x.shape, t: x.t, w, z }); if (x.color) A.cols.push({ t: x.t, c: full6(themed(x.color)) });
      if (x.do) { if (!DO[x.do]) throw Error(`troupe: unknown gesture "${x.do}"`); A.g.push({ ...x, z: x.until ? when(x.until) : 1e9 }); }
      if (x.shot) { A.shots.push({ t: x.t, n: x.shot, from: x.from || [0.5, 0.5], d: x.dur ?? 0.55 }); } if (x.tap) { A.taps.push({ t: x.t, p: x.tap }); CUES.click.push(x.t); }
      if (x.sound) CUES[x.sound].push(x.t);
    }
    A.on = o.from !== undefined ? when(o.from) : -99; A.off = o.until !== undefined ? when(o.until) : 1e9; A.z = o.z ?? (win ? 1 : 3); A.hold = (o.hold || []).map((h) => ({ t: when(h.at), v: h.v, w: h.w ?? 7 }));
    if (o.of !== undefined) { A.cols[0].c = S.crowd.col[o.of]; A.k[0].s = S.crowd.name[o.of]; }
    A.id = o.id || (win ? 'window' : 'actor'); return A;
  }
  // Pose at t. An actor "of" a song starts as that one of the crowd; "hold" 1 takes it out, 0 gives it back.
  function pose(A, S, t) {
    const p = Object.fromEntries(CH.map((k) => [k, A.V[k].at(t)])); p.sx = p.sy = 1; p.open = clamp(p.open);
    if (A.of !== undefined) { const q = Crowd.pose(S.crowd, A.of, t); let k = 0; for (const h of A.hold) k = mix(k, h.v, step(t - h.t, h.w, 0.85)); const wd = S.crowd.wide[A.of], fl = S.crowd.flat[A.of]; for (const [n, v] of Object.entries({ x: q.x, y: q.y, w: q.s * wd, h: q.s * wd * fl, rot: q.rot })) p[n] = mix(v, p[n], k); p.sx = mix(q.sx, 1, clamp(k)); p.sy = mix(q.sy, 1, clamp(k)); p.open = mix(q.open, p.open, clamp(k)); }
    for (const g of A.g) DO[g.do](p, g, t - g.t, t, S); return p;
  }
  function shapeOf(A, p, t) { const K = [[A.k[0], 1]]; for (const k of A.k.slice(1)) { if (t <= k.t) break; const u = step(t - k.t, k.w, k.z); K.forEach((e) => (e[1] *= 1 - u)); K.push([k, u]); } return Shapes.blend(K.filter((e) => Math.abs(e[1]) > 0.0015).map(([k, u]) => [Shapes.outline(k.s, Math.max(2, p.w), Math.max(2, p.h), p.r), u])); }
  const colour = (L, t) => L.reduce((c, k) => (t > k.t ? mixHex(c, k.c, smooth((t - k.t) / 0.45)) : c), L[0].c);
  function drawActor(c, A, S, t) {
    const p = pose(A, S, t); if (p.w < (A.win ? 26 : 3) || p.h < (A.win ? 10 : 3)) return null; const col = colour(A.cols, t);
    c.save(); c.translate(p.x, p.y + (p.h / 2) * (1 - p.sy)); c.rotate((p.rot * Math.PI) / 180); c.scale(p.sx, p.sy);
    const P = shapeOf(A, p, t), size = Math.min(p.w, p.h * 1.3);
    for (const q of (A.parts || []).filter((x) => x.under)) part(c, q, p, col);
    if (A.win) {
      const kw = Math.max(0.05, p.v2 - p.v0), im0 = IMG[A.shots[0].n], W1 = p.w / kw, H1 = (W1 * im0.height) / im0.width, X = -p.w / 2 - p.v0 * W1, Y = -p.h / 2 - p.v1 * H1;
      if (A.edge) { Shapes.trace(c, P); c.strokeStyle = themed(A.edgeColor) || (dark ? '#fff6e6' : '#1d0a33'); c.lineWidth = 2 * A.edge; c.stroke(); }
      Shapes.trace(c, P); c.save(); c.clip(); c.fillStyle = themed(A.fill) || (dark ? '#1f130f' : '#fff8f7'); c.fillRect(-p.w, -p.h, 2 * p.w, 2 * p.h); c.imageSmoothingQuality = 'high';
      A.shots.forEach((s, i) => { if (i && t <= s.t) return; const u = i ? smooth((t - s.t) / s.d) : 1; if (A.shots[i + 1] && t > A.shots[i + 1].t + A.shots[i + 1].d) return; c.save(); if (u < 1) { const R = 2.6 * Math.hypot(p.w, p.h) * u; c.translate(X + s.from[0] * W1, Y + s.from[1] * H1); Shapes.trace(c, Shapes.outline('cookie9', R, R)); c.clip(); c.translate(-X - s.from[0] * W1, -Y - s.from[1] * H1); } c.drawImage(IMG[s.n], X, Y, W1, H1); c.restore(); });
      for (const T of A.taps) { const d = t - T.t; if (d > -0.3 && d < 0.45) { const e = clamp((d + 0.3) / 0.15) * (1 - clamp((d - 0.12) / 0.3)), R = 34 * mix(1.7, 1, clamp((d + 0.3) / 0.28)) + 44 * clamp(d / 0.4); c.globalAlpha = e * 0.55; c.fillStyle = F.acc; c.beginPath(); c.arc(X + T.p[0] * W1, Y + T.p[1] * H1, R, 0, 7); c.fill(); c.globalAlpha = 1; } }
      if (p.dim > 0.004) { c.globalAlpha = clamp(p.dim); c.fillStyle = S.now; c.fillRect(-p.w, -p.h, 2 * p.w, 2 * p.h); c.globalAlpha = 1; } c.restore();
    } else if (p.hollow > 0.5) { Shapes.trace(c, P); c.strokeStyle = col; c.lineWidth = p.hollow; c.lineJoin = 'round'; if (A.dash) { c.setLineDash(A.dash); c.lineCap = 'round'; c.lineDashOffset = -t * 26; } c.stroke(); c.setLineDash([]); }
    else { Shapes.trace(c, P); c.fillStyle = col; c.fill(); if (p.bite > 0.004) { c.save(); Shapes.trace(c, P); c.clip(); c.fillStyle = S.now; c.beginPath(); c.arc(p.w * mix(1.1, 0.3, p.bite), -p.h * mix(0.4, 0.16, p.bite), p.w * 0.47, 0, 7); c.fill(); c.restore(); } }
    for (const q of (A.parts || []).filter((x) => !x.under)) part(c, q, p, col);
    if (A.eyes) { const e = A.eyes === true ? {} : A.eyes, b = ((t * 0.29 + (A.blink ?? 0.37)) % 1) * 3.4, bl = b < 0.15 && !A.stare ? Math.abs(b / 0.075 - 1) : 1, li = lum(col) > 0.42; Shapes.eyes(c, size, { ...e, ink: e.ink || (e.white ? '#1d0a33' : li ? '#1d0a33' : '#ffffff'), white: e.white && '#fff6e6', shade: mixHex(col, '#1d0a33', 0.16), open: p.open * (p.open > 0.4 ? bl : 1), lid: p.lid, x: p.gx, y: p.gy, s: (e.s ?? 0.1) * p.es }); }
    if (A.label) label(c, A, p); c.restore(); return p;
  }
  // Extra pieces that belong to an actor, in shares of its size: a cup's handle, a key's shaft.
  function part(c, q, p, col) { c.save(); c.translate(q.x * p.w, q.y * p.h); c.rotate(((q.rot ?? 0) * Math.PI) / 180); Shapes.trace(c, Shapes.outline(q.shape || 'rect', q.w * p.w, q.h * p.h, (q.r ?? 0.1) * p.w)); if (q.hollow) { c.strokeStyle = themed(q.color) || col; c.lineWidth = q.hollow * p.w; c.stroke(); } else { c.fillStyle = q.color === 'ground' ? TROUPE.now : themed(q.color) || col; c.fill(); } c.restore(); }
  // Lines of print on a shape: [{ text, x, y, size, weight }], px from its centre. "icon": [x, y, size] is the app's own icon.
  function label(c, A, p) { const k = p.w / (A.labelW || A.w || 600); c.save(); c.scale(k, k); c.textBaseline = 'middle'; for (const l of A.label) { c.fillStyle = themed(l.color) || '#1d0a33'; c.font = `${l.weight ?? 700} ${l.size}px GX, G, sans-serif`; c.textAlign = l.align || 'left'; c.letterSpacing = `${l.track ?? -0.01 * l.size}px`; c.fillText(l.text, l.x, l.y); } if (A.icon) { const [x, y, s] = A.icon; c.beginPath(); c.roundRect(x, y, s, s, s * 0.24); c.save(); c.clip(); c.drawImage(IMG[F.logo], x, y, s, s); c.restore(); } c.restore(); }
  return { make, pose, drawActor, colour, now: '#000' };
})();

let TROUPE_NOW = null;                                 // The scene that beats with "same" go on with.
PRIM.troupe = {
  rect: () => undefined,
  textBox: () => [70, 0, 620, 110, 'l', 150],
  init(b) {
    for (const x of [b, ...(b.steps || [])]) { if (x.color) x.color = themed(x.color); if (x.pop) x.pop = themed(x.pop); }
    if (LK?.v && !LK.v.pop.startsWith('var')) LK.v.pop = `var(--pp,${LK.v.pop})`;
    if (b.same) { if (!TROUPE_NOW) throw Error('troupe: "same" needs a troupe beat before it'); b.S = TROUPE_NOW; } else {
      const S = (b.S = TROUPE_NOW = { bpm: b.bpm ?? 120, beat: b.beat !== undefined ? when(b.beat) : 0 });
      S.ground = (b.ground || []).map((g, i) => ({ ...g, t: i ? when(g.at) : -99, c: full6(themed(g.color)), from: g.from || [640, 400] })); S.crowd = b.crowd ? Crowd.build(b.crowd, S.bpm) : null; if (S.crowd) S.crowd.moods.forEach((m) => { if (m.do === 'dance') m.t0 = S.beat; });
      S.things = [...(b.windows || []).map((o) => TROUPE.make(o, S, true)), ...(b.actors || []).map((o) => TROUPE.make(o, S, false))].sort((p, q) => p.z - q.z); S.zc = b.crowd?.z ?? 2; S.ground.slice(1).forEach((g) => !g.quiet && CUES.whoosh.push(g.t));
    }
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; cv.dataset.ck = 'none'; b.root.append(cv); b.cv = cv.getContext('2d'); b.K = k; b.boxes = new Map();
  },
  draw(b, t) {
    const S = b.S, c = b.cv, skip = new Set(); if (!b.dressed) { b.dressed = true; const bl = [b, ...b.steps].filter((x) => x.lines); N.texts.filter((e) => e.beat === b).forEach((e, i) => bl[i].pop && e.style.setProperty('--pp', bl[i].pop)); }
    c.setTransform(b.K, 0, 0, b.K, 0, 0); c.fillStyle = S.ground[0].c; S.now = S.ground[0].c; c.fillRect(0, 0, 1280, 800);
    for (const g of S.ground.slice(1)) { const u = clamp((t - g.t) / (g.d ?? 0.75)); if (u <= 0) continue; if (u >= 1) { c.fillStyle = g.c; c.fillRect(0, 0, 1280, 800); S.now = g.c; continue; } const R = 3600 * smooth(u) ** 1.2; if (u > 0.5) S.now = g.c; c.save(); c.translate(...g.from); c.rotate(u * 0.9); Shapes.trace(c, Shapes.outline(g.shape || 'cookie9', R, R)); c.fillStyle = g.c; c.fill(); c.restore(); }
    TROUPE.now = S.now; const on = S.things.filter((A) => t >= A.on && t < A.off); on.forEach((A) => A.of !== undefined && skip.add(A.of));
    const seen = []; let done = false; const crowd = () => { if (!done && S.crowd) for (const p of Crowd.draw(c, S.crowd, t, skip)) seen.push(['crowd', p.x, p.y, p.s * (p.line > 0.5 ? 1 : 0.92), p.s * (p.line > 0.5 ? 0.06 : 0.92), 0]); done = true; };
    for (const A of on) { if (A.z >= S.zc) crowd(); const p = TROUPE.drawActor(c, A, S, t); if (p) seen.push([A.win ? 'window ' + A.id : A.id, p.x, p.y, p.w * 0.96, p.h * 0.96, A.quiet]); } crowd();
    // Boxes for the layout check only; a render has no use for them.
    if (typeof checkText !== 'function') return;
    for (const e of b.boxes.values()) hide(e); seen.forEach(([n, x, y, w, h, q], i) => { if (q) return; let e = b.boxes.get(i); if (!e) { e = el('', b.root); b.boxes.set(i, e); } e.dataset.ck = 'pic:' + n; e.style.cssText = `position:absolute;visibility:inherit;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`; });
  },
};

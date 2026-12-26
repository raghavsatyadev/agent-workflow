// "aurora" (a beat type of the "aurora" look): one line of light in slow flowing colour that acts on spoken words and moves with the voice and the music.
// The line is a height for every x. "line" keys give its pose, everything else lies on top. Loaded after voice-studio.js, drawn by voice-aurora-gl.js.
//   line:   [{ at, y, slope, bumps: [[x, dy, width], ...], w, z, from, lag }]   a pose; it runs along the line from x = "from", "lag" s per 1000 px
//   sing, voice, tremble: [{ at, v, w }]    px of movement with the music (bass left, treble right), with the voice (it runs to the right), of nerves
//   pulses: [{ at, x, dy, w, d, n }]        a push of the line for d s. run: [{ at, from, to, d }] a light that runs along it. heat: [{ at, until, x, w, v }]
//   ghost:  { line: [...], show: [{ at, v }] }    the dashed second line. strands: { bumps, split: [{ at, v }], focus: [{ at, i }] } three versions of it
//   pull:   { x, w, top, keys: [{ at, v, w }], show: [...] }    a point on the line that is pulled; "frames" of a thing follow it. ceil: { y, x, show }
//   buds:   earphones that stand on the line, see BUD (under: true walks behind the phones). things: phones and pieces of a screen, see makeThing. sky: [{ at, x }] travel of the colours
//   tone:   [{ at, low, mid, high }]        dB, the music sounds like that from there. count: { at, end, to, x, y, size }
const AU_N = 41, AU_D = 1500;

LOOKS.aurora = {
  vars: (o) => ({ bg: dark ? '#071f24' : '#e9ebe2', card: dark ? '#141a1b' : '#ffffff', ink: dark ? '#f6efe6' : '#10272c', pop: dark ? '#ffab7d' : '#a32e10', ...(o[dark ? 'dark' : 'light'] || {}) }),
  type: { wght: 430, wdth: 112, rond: 100, track: -0.035 }, dev: { b: 8, r: 1 },
  text: { right: [84, 520, 76, 'l', 300], left: [680, 520, 76, 'l', 300], top: [0, 1120, 72, 'c', 130], mid: [0, 1100, 104, 'c', 200], cap: [0, 1100, 62, 'c', 700] },
};
GROUND.aurora = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };

const auTrack = (keys, v0, w = 8, z = 1) => { const p = new Pose(keys?.[0]?.at === undefined && keys?.length ? keys[0].v ?? v0 : v0); for (const k of keys || []) if (k.at !== undefined) p.to(when(k.at), k.v, k.w ?? w, k.z ?? z); return p; };
const auBump = (list, x) => (list || []).reduce((s, [c, d, w]) => s + d * Math.exp(-(((x - c) / w) ** 2)), 0);
const auWin = (t, a, z, i = 0.25, o = 0.35) => smooth((t - a) / i) * (1 - smooth((t - z) / o));

// A pose: springs at AU_N places; a change starts at x = from and runs along the line.
function auPose(keys) {
  const X = Array.from({ length: AU_N }, (_, i) => -80 + (i * 1440) / (AU_N - 1)), S = X.map(() => null);
  (keys || []).forEach((k, n) => X.forEach((x, i) => { const v = (k.y ?? 480) + (k.slope ?? 0) * (x - 640) + auBump(k.bumps, x); if (!n) S[i] = new Pose(v); else S[i].to(when(k.at) + (Math.abs(x - (k.from ?? 640)) / 1000) * (k.lag ?? 0.12), v, k.w ?? 9, k.z ?? 0.5); }));
  return (t) => S.map((p) => p.at(t));
}
// Cubic B-spline through the places: no corner can show, whatever the springs do.
function auSpline(P, x) { const u = clamp((x + 80) / (1440 / (AU_N - 1)), 1, AU_N - 2.001), i = Math.floor(u), f = u - i, a = P[i - 1], b = P[i], c = P[i + 1], d = P[Math.min(AU_N - 1, i + 2)];
  return ((1 - f) ** 3 * a + (3 * f ** 3 - 6 * f * f + 4) * b + (-3 * f ** 3 + 3 * f * f + 3 * f + 1) * c + f ** 3 * d) / 6; }

// Loudness at film time t, between two frames.
function auHear(t) { const L = F.levels; if (!L) return { v: () => 0, b: Array(8).fill(0) }; const n = L.voice.length, at = (a, q) => { const u = clamp(q * L.fps, 0, n - 1.001), i = Math.floor(u); return [a[i], a[i + 1], u - i]; };
  const [p, q, f] = at(L.bands, t); return { v: (s) => { const [a, b, k] = at(L.voice, s); return mix(a, b, k); }, b: p.map((x, i) => mix(x, q[i], f)) }; }

// Moves of an earphone: { at, x, y (px above the line), lean, yaw (0 looks right, 90 at you, 180 left), s, w, damp } and "do":
const BUD = {
  drop(p, g, t) { const u = g.t - t; if (u > 0) { p.y += 2300 * u * u; p.lean += (g.spin ?? 40) * u; if (u > 0.75) p.op = 0; } else { const v = -u; p.y += 26 * Math.abs(Math.sin(v * 9)) * Math.exp(-v * 7); p.sq -= 0.24 * Math.exp(-v * 11) * Math.cos(v * 26); } },
  fling(p, g, t) { const u = t - g.t; if (u <= 0) return; p.y += (g.up ?? 1500) * u - 1350 * u * u; p.x += (g.dx ?? 120) * u; p.lean += (g.spin ?? 420) * u; if (u > (g.gone ?? 1.4)) p.op = 0; },
  fall(p, g, t) { const u = t - g.t; if (u <= 0) return; p.y -= 1500 * u * u; p.x += (g.dx ?? -60) * u; p.lean += (g.spin ?? -160) * u; if (u > 0.9) p.op = 0; },
  hop(p, g, t) { const d = g.d ?? 0.34, n = g.n ?? 1, u = (t - g.t) / d; if (u <= 0 || u > n + 0.6) return; const i = Math.min(n - 1, Math.floor(u)), v = Math.min(1, u - i); p.y += (g.h ?? 34) * 4 * v * (1 - v) * (u < n ? 1 : 0); p.x += ((g.by ?? 0) * (i + smooth(v))) / n; p.sq += 0.1 * Math.sin(Math.PI * v) - (v < 0.12 && i ? 0.16 * (1 - v / 0.12) : 0); },
  nod(p, g, t) { const d = g.d ?? 0.6, u = (t - g.t) / d; if (u > 0 && u < 1) p.nod += (g.a ?? 16) * Math.abs(Math.sin(u * Math.PI * (g.n ?? 2))); },
  shake(p, g, t) { const u = t - g.t, d = g.d ?? 0.8; if (u > 0 && u < d) p.lean += (g.a ?? 7) * Math.sin(u * (g.hz ?? 9) * 6.283) * (1 - u / d); },
  tremble(p, g, t) { const u = t - g.t, d = (g.until ? when(g.until) : g.t + 1) - g.t; if (u > 0 && u < d) { const k = smooth(u / 0.1) * (1 - smooth((u - d + 0.3) / 0.3)); p.x += k * 2.2 * Math.sin(u * 71); p.lean += k * 2.5 * Math.sin(u * 57); p.sq -= 0.13 * k; } },
};
function makeBud(a, i, b) {
  const A = { ...a, P: Object.fromEntries([['x', 640], ['y', 0], ['lean', 0], ['yaw', 0], ['s', 1]].map(([k, d]) => [k, new Pose(a[k] ?? d)])), g: [], size: a.size ?? 74 };
  for (const m of a.moves || []) { const t = when(m.at); for (const k in A.P) if (m[k] !== undefined) A.P[k].to(t, m[k], m.w ?? 9, m.damp ?? 0.8); if (m.do) { if (!BUD[m.do]) throw Error(`aurora: unknown move "${m.do}"`); A.g.push({ ...m, t }); if (m.do === 'drop') CUES.tock.push(t, 0.9); if (m.do === 'hop' && !m.quiet) for (let n = 0; n < (m.n ?? 1); n++) CUES.tock.push(t + (n + 1) * (m.d ?? 0.34), 0.35); if (m.do === 'fling') CUES.whoosh.push(t); } }
  // "by" of a hop stays: the next move starts from there.
  A.on = a.from !== undefined ? when(a.from) : -99; A.off = a.until !== undefined ? when(a.until) : 1e9; A.seed = i;
  A.box = el('', b.root); A.box.dataset.ck = 'pic:earphone ' + (a.id || i + 1); A.box.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; return A;
}
function drawBud(A, t, f, K) {
  const p = { op: t >= A.on && t < A.off ? 1 : 0, sq: 1, nod: 0 }; for (const k in A.P) p[k] = A.P[k].at(t); for (const g of A.g) BUD[g.do](p, g, t);
  if (p.op < 0.01) return hide(A.box); const fx = clamp(p.x, -30, 1310), y0 = f.y(fx), sl = f.y(fx + 14) - f.y(fx - 14), on = clamp(1 - p.y / 60), yaw = rad(p.yaw + 5 * Math.sin(t * 0.9 + A.seed * 2)), face = Math.cos(yaw);
  const lean = rad(p.lean + (on * Math.atan2(sl, 28) * 0.62 * 180) / Math.PI + (p.nod + 1.6 * Math.sin(t * 1.7 + A.seed * 3)) * (face >= 0 ? 1 : -1)), S = A.size * p.s, y = y0 - 2 - p.y, x = p.x;
  if (y < -260 || y > 1150 || x < -200 || x > 1480) return hide(A.box);
  // View to earphone: undo the lean on the frame, then the turn about its stem, seen a little from above.
  const [cl, sl2, cy, sy] = [Math.cos(lean), Math.sin(lean), Math.cos(yaw), Math.sin(yaw)], e = rad(7), ce = Math.cos(e), se = Math.sin(e);
  const mul = (a, c) => { const o = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) o.push(a[i] * c[j * 3] + a[i + 3] * c[j * 3 + 1] + a[i + 6] * c[j * 3 + 2]); return o; };
  const L = [cl, sl2, 0, -sl2, cl, 0, 0, 0, 1], E = [1, 0, 0, 0, ce, -se, 0, se, ce], Y = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], R = mul(Y, mul(E, L)), q = [];
  for (const [u, v] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) q.push([((x + u * S) / 640) - 1, 1 - (y - v * S) / 400, 0, 1, u, v]);
  Object.assign(A.box.style, { visibility: 'inherit', left: x - S * 0.75 + 'px', top: y - 2.2 * S + 'px', width: 1.5 * S + 'px', height: 2.1 * S + 'px' });
  K.push({ bud: [Math.max(0.5, p.sq), S, on * 0.8 + 0.2, A.blink?.at(t) ?? 0], rot: R, ring: A.ring === 'left' ? [0.05, 0.22, 0.85] : [0.85, 0.1, 0.035], op: p.op, quad: q });
}

// things: { id, kind: "phone" | "piece", img, x, y, w, yaw, pitch, roll, moves: [{ at, x, ..., img, from: [x, y], tap: [x, y], dim }], from, until }
// piece: { of: "phone id", box: [x, y, w, h] of its screen, r: corner (share of the box width), dim: how dark that phone gets }: it leaves the screen at "at", grows to x, y, w and goes back at "until".
function makeThing(a, i, b, use) {
  const phone = a.kind !== 'piece', A = { ...a, phone, P: Object.fromEntries([['x', 990], ['y', 400], ['w', phone ? 334 : 560], ['yaw', 0], ['pitch', 0], ['roll', 0], ['dim', 0]].map(([k, d]) => [k, new Pose((k === 'dim' && !phone ? 0 : a[k]) ?? d)])), taps: [], v: [{ t: -99, img: a.img }] };
  use(a.img); (a.frames || []).forEach((f) => use(f.img));
  for (const m of a.moves || []) { const t = when(m.at); for (const k in A.P) if (m[k] !== undefined) A.P[k].to(t, m[k], m.w0 ?? 6.5, m.damp ?? 0.92);
    if (m.img) { use(m.img); A.v.push({ t, img: m.img, from: m.from, d: m.d ?? 0.5 }); if (m.from) CUES.whoosh.push(t); } if (m.tap) { A.taps.push({ t, p: m.tap }); CUES.click.push(t); } if (m.whoosh) CUES.whoosh.push(t); }
  A.on = a.at !== undefined ? when(a.at) : -99; A.off = a.until !== undefined ? when(a.until) : 1e9; if (!phone) CUES.pop.push(A.on);
  A.box = el('', b.root); if (A.box) { A.box.dataset.ck = `pic:${phone ? 'device' : 'piece'} ${a.id || i + 1}`; A.box.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; }
  const im = IMG[a.img]; A.ar = im.height / im.width; return A;
}
const auPic = (A, t, pull) => { if (A.frames && pull > 0.002) { const n = A.frames.length, i = clamp(Math.round(pull * (n - 1)), 0, n - 1); return { a: A.frames[i].img, rev: [0.5, 0.5, 0, 0] }; }
  const i = A.v.findLastIndex((v) => t >= v.t), v = A.v[i], k = i ? clamp((t - v.t) / v.d) : 1; if (k >= 1) return { a: v.img, rev: [0.5, 0.5, 0, 0] };
  return { a: A.v[i - 1].img, b: v.img, rev: v.from ? [v.from[0], v.from[1], smooth(k) * 1.25 * Math.hypot(1, A.ar), 0] : [0.5, 0.5, smooth(k), 1] }; };
function auQuad(c, hw, hh, z, turnBy, pad) { const [cx, cy, yaw, pitch, roll] = c, R = turnBy; return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => { const X = u * (hw + pad), Y = v * (hh + pad), q = by(R, X, -Y, z), w = (AU_D - q[2]) / AU_D, x = 640 * w + (cx - 640) * 1 + q[0], y = 400 * w + (cy - 400) * 1 - q[1]; return [(x / 640) - w, w - y / 400, 0, w, X, Y]; }); }
function drawThing(A, t, all, pull, K) {
  const p = {}; for (const k in A.P) p[k] = A.P[k].at(t); let op = 1, hw, hh, r, lift = 0, turnBy, bez = 0;
  if (A.phone) { if (t < A.on || t >= A.off) { A.now = null; return hide(A.box); } bez = p.w * 0.024; hw = p.w / 2; hh = (p.w - 2 * bez) * A.ar / 2 + bez; r = p.w * 0.128; p.yaw += 1.3 * Math.sin(t * 0.55 + (A.x ?? 0)); p.pitch += 0.7 * Math.sin(t * 0.43 + 1); p.y += 2.5 * Math.sin(t * 0.7); turnBy = turn(p.yaw, p.pitch, p.roll); A.now = { p, hw, hh, bez, turnBy }; }
  else { const k = t < A.off ? step(t - A.on, 9, 0.82) : 1 - smooth((t - A.off) / 0.3), P = all.find((x) => x.id === A.of)?.now; if (k < 0.01 || t < A.on) return hide(A.box); const [x, y, w, h] = A.at4;
    let c = [p.x, p.y], w0 = p.w; if (P) { const sw = 2 * (P.hw - P.bez), sh = 2 * (P.hh - P.bez), q = by(P.turnBy, (x + w / 2 - 0.5) * sw, (0.5 - y - h / 2) * sh, 0); c = [P.p.x + q[0], P.p.y - q[1]]; w0 = w * sw; }
    p.x = mix(c[0], p.x, k); p.y = mix(c[1], p.y, k) + 2 * Math.sin(t * 0.8 + 1) * k; hw = mix(w0, p.w, k) / 2; hh = hw * A.ar; r = (A.r ?? 0.05) * 2 * hw; op = clamp(k * 5); lift = k; turnBy = turn(p.yaw * k + 1 * Math.sin(t * 0.6) * k, p.pitch * k, p.roll * k); }
  const c = [p.x, p.y], pic = auPic(A, t, pull), T = A.taps.find((x) => t > x.t - 0.3 && t < x.t + 0.45), td = T ? t - T.t : 9, sh = A.phone ? 26 : 8 + 26 * lift;
  if (p.x + hw < -60 || p.x - hw > 1340 || p.y - hh > 860 || p.y + hh < -60) return hide(A.box);
  const quads = [[2, auQuad([c[0] + 6, c[1] + sh * 0.9], hw, hh, 0, turnBy, 100)]]; if (A.phone) for (let i = 7; i >= 1; i--) quads.push([1, auQuad(c, hw, hh, -i * 1.5, turnBy, 3)]); quads.push([0, auQuad(c, hw, hh, 0, turnBy, 3)]);
  // How far the parts lifted off this screen darken it.
  let dim = p.dim, mark = [0, 0, 0, 0]; if (A.phone) for (const q of all) if (!q.phone && q.of === A.id && t > q.on) dim = Math.max(dim, (q.dim ?? (dark ? 0.55 : 0.2)) * (t < q.off ? smooth((t - q.on) / 0.35) : 1 - smooth((t - q.off) / 0.3)));
  Object.assign(A.box.style, { visibility: 'inherit', left: p.x - hw + 'px', top: p.y - hh + 'px', width: 2 * hw + 'px', height: 2 * hh + 'px' });
  K.push({ ...pic, box: [hw, hh, r, sh], cropA: [0, 0, 1, 1], rev: pic.rev, tap: T ? [...T.p, 0.055 * mix(1.7, 1, clamp((td + 0.3) / 0.28)) + 0.05 * clamp(td / 0.4), clamp((td + 0.3) / 0.12) * (1 - clamp((td - 0.08) / 0.35))] : [0, 0, 0, 0], mark, bez, dim, op, quads });
}

PRIM.aurora = {
  rect: () => undefined,
  textBox: () => [84, 0, 560, 76, 'l', 300],
  init(b) {
    const names = new Set(), use = (n) => names.add(n), S = (b.S = { pose: auPose(b.line), sing: auTrack(b.sing, 0, 5), voice: auTrack(b.voice, 0, 6), tremble: auTrack(b.tremble, 0, 8), show: auTrack(b.show, 1, 4), width: auTrack(b.width, 3.6, 5), sky: auTrack(b.sky, 0, 3), level: auTrack(b.level, 1, 4) });
    S.pulses = (b.pulses || []).map((k) => ({ d: 0.5, w: 110, n: 1, ...k, t: when(k.at) })); S.run = (b.run || []).map((k) => ({ from: -100, to: 1400, d: 0.9, ...k, t: when(k.at) })); S.heat = (b.heat || []).map((k) => ({ w: 260, v: 1, ...k, t: when(k.at), z: k.until ? when(k.until) : 1e9 }));
    if (b.ghost) { S.ghost = auPose(b.ghost.line); S.gshow = auTrack(b.ghost.show, 0, 6); }
    if (b.strands) { S.split = auTrack(b.strands.split, 0, 6, 0.7); S.focus = b.strands.focus.map((k) => ({ t: when(k.at), i: k.i })); }
    if (b.pull) { S.pull = auTrack(b.pull.keys, 0, 6, 0.9); S.pshow = auTrack(b.pull.show, 0, 9); S.px = auTrack(b.pull.xs, b.pull.x, 6); } if (b.ceil) S.cshow = auTrack(b.ceil.show, 0, 10);
    CUES.tone = (b.tone || []).map((k) => [when(k.at), k.low ?? 0, k.mid ?? 0, k.high ?? 0]);
    S.T = (b.things || []).map((a, i) => { const { at, box, ...rest } = a, A = makeThing({ ...rest, at }, i, b, use); A.at4 = box; return A; }); S.B = (b.buds || []).map((a, i) => makeBud(a, i, b));
    S.seg = Array.from({ length: 32 }, () => { const e = el('', b.root); e.dataset.ck = 'pic:line'; e.style.cssText = 'position:absolute;width:40px;visibility:inherit'; return e; });
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; cv.dataset.ck = 'none'; b.root.prepend(cv);
    S.gl = auroraGL(cv, Object.fromEntries([...names].map((n) => [n, IMG[n]]))); S.data = new Float32Array(AUN * AUL * 4);
    if (b.count) { const c = (S.count = { ...b.count, e: el('big', b.root), a: when(b.count.at), z: when(b.count.end), out: when(b.count.until) }); c.e.style.cssText = `position:absolute;left:${c.x}px;top:${c.y}px;font-size:${c.size ?? 200}px;font-variant-numeric:tabular-nums;letter-spacing:-.055em;color:var(--ink)`; CUES.tick.push(c.a, c.z - c.a); }
  },
  draw(b, t) {
    const S = b.S, H = auHear(t), pose = S.pose(t), sing = S.sing.at(t), vo = S.voice.at(t), tr = S.tremble.at(t), D = S.data, pull = S.pull ? S.pull.at(t) : 0, px = S.px?.at(t), split = S.split ? S.split.at(t) : 0;
    // Movement on top of the pose. Bands of the music live where their frequency lives on an equaliser.
    const move = (x) => { let s = 0; if (sing > 0.05) { for (let i = 0; i < 8; i++) { const c = 60 + i * 165, k = 6.283 / (430 / (1 + i * 0.62)), g = Math.exp(-(((x - c) / 330) ** 2)); s += (0.3 + 0.7 * H.b[i]) * g * (0.62 / (1 + i * 0.13)) * Math.sin(k * x - t * (3.1 + i * 0.75) + i * 1.9); } s = s * sing; s += sing * 0.3 * Math.sin(x * 0.0105 - t * 1.9); }
      if (vo > 0.05) { const e = H.v(t - clamp(x, 0, 1280) / 2100); s += vo * e * (0.72 * Math.sin(x * 0.034 - t * 27) + 0.4 * Math.sin(x * 0.061 - t * 34 + 1.3)); }
      if (tr > 0.05) s += tr * (Math.sin(x * 0.083 + t * 61) * 0.6 + Math.sin(x * 0.047 - t * 47) * 0.5) * (0.55 + 0.45 * Math.sin(x * 0.006 + t * 5)); return s; };
    const push = (x) => S.pulses.reduce((s, k) => { const u = (t - k.t) / k.d; return u <= 0 || u >= 1 ? s : s + k.dy * Math.exp(-(((x - k.x) / k.w) ** 2)) * Math.sin(Math.PI * u * k.n) * (k.n > 1 ? 1 - u : 1); }, 0);
    const cl = S.cshow?.at(t) ?? 0, soft = (y) => { if (!b.ceil) return y; const c = b.ceil.y, d = y - c; return d > 60 ? y : c + 60 * Math.exp((d - 60) / 60); };
    const f = { y: (x) => { let y = auSpline(pose, x) + move(x) + push(x); if (S.pull && Math.abs(pull) > 1e-4) y -= pull * b.pull.top * Math.exp(-(((x - px) / b.pull.w) ** 2)); return b.ceil && cl > 0.001 ? mix(y, soft(y), clamp(cl)) : y; } };
    const main = new Float32Array(AUN); for (let i = 0; i < AUN; i++) main[i] = f.y(i + AUX);
    const gp = S.ghost && S.gshow.at(t) > 0.003 ? S.ghost(t) : null, heat = (x) => S.heat.reduce((s, k) => s + (t > k.t ? k.v * auWin(t, k.t, k.z) * Math.exp(-(((x - k.x) / k.w) ** 2)) : 0), 0);
    for (let i = 0; i < AUN; i++) {
      const x = i + AUX, u = clamp((x - 60) / 165, 0, 6.999), j = Math.floor(u), band = mix(H.b[j], H.b[j + 1], u - j), h = heat(x), e = clamp(0.16 + 0.42 * band * band + 0.62 * H.v(t - clamp(x, 0, 1280) / 2100) * clamp(vo / 6) + 0.3 * h + S.run.reduce((s, k) => { const q = (t - k.t) / k.d; return q <= 0 || q >= 1 ? s : s + 1.5 * Math.exp(-(((x - mix(k.from, k.to, q)) / 70) ** 2)); }, 0), 0, 1.8);
      const df = b.strands ? auBump(b.strands.bumps, x) * split : 0, y = [main[i], main[i] - df * -0.62, main[i] - df * 0.62, gp ? auSpline(gp, x) : 900];
      for (let l = 0; l < AUL; l++) { const n = (l * AUN + i) * 4; D[n] = y[l]; D[n + 2] = l === 3 ? 0.2 : e; D[n + 3] = h; }
    }
    for (let l = 0; l < AUL; l++) for (let i = 0; i < AUN; i++) { const n = l * AUN, a = Math.max(0, i - 1), c = Math.min(AUN - 1, i + 1); D[(n + i) * 4 + 1] = (D[(n + c) * 4] - D[(n + a) * 4]) / (c - a); }
    const w = S.width.at(t), fo = S.focus?.findLast((k) => t >= k.t)?.i, sk = (i) => (fo === undefined || !split ? 0 : fo === i ? 1 : -0.45) * clamp(split), side = clamp(split * 1.4), show = S.show.at(t);
    const lanes = [show * (1 + 0.5 * Math.min(0, sk(1))), w * (1 + 0.5 * sk(1)), 0, 0, side * (0.75 + 0.45 * sk(0)), w * (0.8 + 0.6 * sk(0)), 0, -0.7, side * (0.75 + 0.45 * sk(2)), w * (0.8 + 0.6 * sk(2)), 0, 0.9, gp ? S.gshow.at(t) : 0, 2.6, 22, 0];
    const K = [], buds = (under) => S.B.filter((x) => !!x.under === under).forEach((a) => drawBud(a, t, f, K)); buds(true); S.T.filter((x) => x.phone).forEach((a) => drawThing(a, t, S.T, pull, K)); S.T.filter((x) => !x.phone).forEach((a) => drawThing(a, t, S.T, pull, K)); buds(false);
    S.gl.render({ t, dark: dark ? 1 : 0, lines: D, lanes, node: S.pull ? [px, f.y(px), b.pull.r ?? 17, clamp(S.pshow.at(t))] : [0, 0, 1, 0], ceil: b.ceil ? [b.ceil.y, clamp(cl), b.ceil.x ?? px ?? 640, 0] : [0, 0, 0, 0], sky: [S.sky.at(t), S.level.at(t), 0, 0], things: K });
    S.seg.forEach((e, i) => { const q = [0, 10, 20, 30, 40].map((d) => main[i * 40 + d - AUX]), a = Math.min(...q), z = Math.max(...q); e.style.left = i * 40 + 'px'; e.style.top = a - 5 + 'px'; e.style.height = z - a + 10 + 'px'; });
    if (S.count) { const c = S.count, o = clamp((t - c.a) / 0.15) * (1 - clamp((t - c.out) / 0.22)); c.e.style.opacity = o; c.e.style.visibility = o > 0.004 ? 'visible' : 'hidden'; c.e.textContent = Math.round(mix(0, c.to, 1 - (1 - clamp((t - c.a) / (c.z - c.a))) ** 2.2)).toLocaleString('en-US'); }
  },
};

// "stage" (a beat type of the "studio" look): real things on a coloured sweep that act on spoken words. Loaded after voice-footage.js, drawn by voice-studio-gl.js.
// { type: "stage", actors: [...], camera: [...], sweep: [{ at, floor, wall }], crowd: [{ at, x, s }], say, steps: [{ at, say, place }] }. Lengths are cm: a bank card is 8.56 x 5.4.
// An actor stands on the floor: x across, z to the viewer, y above the floor, yaw, pitch and roll in degrees, s its size. "moves" say what it does and when:
//   { at, x, z, yaw, roll, ..., w, damp }    goes there on a spring (w: speed, damp: 1 without bounce)
//   { at, do: "hop" | "waddle" | "talk" | "shake" | "nod", ... }    a gesture on top of the pose, see GESTURE
//   phones: { at, shot, from: [x, y] }, { at, tap: [x, y] }, { at, lift: [x, y, w, h], until, radius, out, zoom, dx, dy, dim } (the screen behind a lifted part gets darker by "dim")
const CARD_MM = [8.56, 5.4, 0.13, 0.36], CHAN = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 's'];
const rad = (d) => (d * Math.PI) / 180;

// A value that springs from key to key, the same in every film: no motion preset changes an actor.
class Pose { constructor(v) { this.v = this.c = v; this.e = []; } to(t, v, w = 9, z = 0.74) { if (v !== this.c) this.e.push([t, v - this.c, w, z]); this.c = v; } at(t) { let s = this.v; for (const [a, d, w, z] of this.e) if (t > a) s += d * step(t - a, w, z); return s; } }

// Columns of the turn: yaw, then pitch (positive leans back), then roll (positive leans to the right).
function turn(yaw, pitch, roll) {
  const [a, b, c] = [rad(yaw), rad(-pitch), rad(-roll)], [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [ca * cc + sa * sb * sc, cb * sc, -sa * cc + ca * sb * sc, -ca * sc + sa * sb * cc, cb * cc, sa * sc + ca * sb * cc, sa * cb, -sb, ca * cb];
}
const by = (R, x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];

// Each gesture adds to the pose p at time t. g: the move, with g.t its start.
const GESTURE = {
  // h cm high, d seconds, n times. "x"/"z" on the move itself carry it along.
  hop(p, g, t) { const d = g.d ?? 0.4, u = (t - g.t) / d, i = Math.floor(u); if (u <= 0 || i >= (g.n ?? 1)) return; const v = u - i, k = (g.h ?? 2.2) * (g.fade ? g.fade ** i : 1); p.y += k * 4 * v * (1 - v); p.roll += (g.lean ?? 0) * Math.sin(Math.PI * v) * (i % 2 ? -1 : 1); p.pitch += (g.tip ?? 0) * Math.sin(Math.PI * v); },
  // Walks as a stiff card must: from corner to corner. by: cm to go in x, bz in z, n steps of d seconds.
  waddle(p, g, t) { const n = g.n ?? 4, d = g.d ?? 0.2, u = clamp((t - g.t) / d, 0, n), i = Math.min(n - 1, Math.floor(u)), v = u - i, k = (i + smooth(v)) / n; p.x += (g.by ?? 0) * k; p.z += (g.bz ?? 0) * k; if (u >= n || u <= 0) return; const s = i % 2 ? -1 : 1; p.roll += s * (g.tilt ?? 9) * Math.sin(Math.PI * v); p.yaw += s * (g.turn ?? 7) * Math.sin(Math.PI * v); },
  // Chatters in its own rhythm. With "freeze" it stops dead in the middle of a word and holds that pose until "thaw".
  talk(p, g, t) { if (t < g.t || t > (g.thaw ?? g.z) + 0.5) return; const q = g.freeze ? Math.min(t, g.z) : t, a = (g.amp ?? 1) * clamp((q - g.t) / 0.12) * (g.freeze ? 1 - smooth((t - g.thaw) / 0.4) : 1 - clamp((t - g.z) / 0.14)), f = 6.283 * (g.hz ?? 3), s = (g.seed ?? 0) * 1.7, w = q - g.t;
    p.pitch += a * 7 * Math.sin(f * w + s); p.roll += a * 6 * Math.sin(f * 0.53 * w + s * 2.1); p.yaw += a * 11 * Math.sin(f * 0.31 * w + s * 3.3); p.y += a * 0.55 * Math.max(0, Math.sin(f * w + s + 1.2)); },
  shake(p, g, t) { const d = g.d ?? 0.7, u = (t - g.t) / d; if (u <= 0 || u >= 1) return; p.yaw += (g.amp ?? 14) * Math.sin(u * 6.283 * (g.n ?? 2)) * Math.sin(Math.PI * u); },
  nod(p, g, t) { const d = g.d ?? 0.6, u = (t - g.t) / d; if (u <= 0 || u >= 1) return; p.pitch -= (g.amp ?? 12) * Math.abs(Math.sin(u * 3.1416 * (g.n ?? 2))) * (1 - 0.4 * u); },
};

function makeActor(a, i, b, tex) {
  const A = { ...a, i, K: a.kind || 'card' }, m = (a.moves || []).map((x) => ({ ...x, t: when(x.at) }));
  const size = { card: [a.w ?? CARD_MM[0], a.h ?? (a.w ?? CARD_MM[0]) * 0.63, a.d ?? CARD_MM[2], a.r ?? CARD_MM[3]], phone: [a.w ?? 7.4, a.h ?? 0, a.d ?? 0.8, a.r ?? 1.12], panel: [a.w ?? 24, a.h ?? 13.5, a.d ?? 0.5, a.r ?? 0.9], block: [a.w ?? 10, a.h ?? 2, a.d ?? 8, a.r ?? 0.3], light: [a.w ?? 6, a.h ?? 0.1, a.d ?? 0.05, a.r ?? 0.05] }[A.K];
  if (!size) throw Error(`stage: unknown actor kind "${A.K}"`);
  if (A.K === 'phone') { const im = IMG[a.shot]; size[1] = a.h ?? ((size[0] - 0.4) * im.height) / im.width + 0.4; }
  A.half = [size[0] / 2, size[1] / 2, size[2] / 2]; A.r = size[3];
  A.P = Object.fromEntries(CHAN.map((k) => [k, new Pose(a[k] ?? (k === 's' ? 1 : 0))]));
  A.g = [];
  for (const x of m) {
    for (const k of CHAN) if (x[k] !== undefined) A.P[k].to(x.t, x[k], x.w, x.damp);
    if (x.do) {
      if (!GESTURE[x.do]) throw Error(`stage: unknown move "${x.do}"`);
      if (x.until) x.z = when(x.until); if (x.do === 'talk' && !x.z) throw Error('stage: "talk" needs "until"'); if (x.thaw) x.thaw = when(x.thaw); A.g.push(x);
      if (x.quiet) continue;
      if (x.do === 'hop') for (let n = 0; n < (x.n ?? 1); n++) CUES.tock.push(x.t + (n + 1) * (x.d ?? 0.4), Math.min(1, 0.35 + (x.h ?? 2.2) * 0.16));
      if (x.do === 'waddle') for (let n = 0; n < (x.n ?? 4); n++) CUES.tock.push(x.t + (n + 1) * (x.d ?? 0.2), 0.3);
      if (x.do === 'talk') { const hz = x.hz ?? 3; for (let q = x.t + 0.5 / hz; q < x.z - 0.05; q += 1 / hz) CUES.tock.push(q, 0.22); }
    }
    if (x.cue) CUES[x.cue].push(x.t);
  }
  const lay = (n, set) => { let k = tex[set].names.indexOf(n); if (k < 0) { k = tex[set].names.push(n) - 1; } return k; };
  A.front = A.K === 'phone' ? lay(a.shot, 'screens') : a.img ? lay(a.img, 'cards') : -1; A.rear = a.back?.img ? lay(a.back.img, 'cards') : -1;
  A.edge = tex.lin(a.edge || (a.img ? mixHex(meanColour(IMG[a.img]), '#000000', 0.25) : A.K === 'phone' ? (dark ? '#8d929b' : '#2c2e34') : A.K === 'light' ? F.acc : '#d9d9d9')); if (a.glow) A.edge = A.edge.map((v) => v * a.glow);
  A.views = [{ t: -99, k: A.front, from: [0.5, 0.5] }, ...m.filter((x) => x.shot).map((x) => { CUES.whoosh.push(x.t); return { t: x.t, k: lay(x.shot, 'screens'), from: x.from || [0.5, 0.5], d: x.dur ?? 0.55 }; })];
  A.taps = m.filter((x) => x.tap).map((x) => { CUES.click.push(x.t); return x; });
  A.lifts = m.filter((x) => x.lift).map((x) => { CUES.pop.push(x.t); return { ...x, z: x.until ? when(x.until) : 1e9 }; });
  A.dims = new Pose(a.dim ?? 0); m.forEach((x) => x.dim !== undefined && A.dims.to(x.t, x.dim, 6, 1));
  A.on = a.from !== undefined ? when(a.from) : -99; A.off = a.until !== undefined ? when(a.until) : 1e9;
  A.box = el('', b.root); A.box.dataset.ck = `pic:${A.K === 'card' ? 'card' : A.K === 'phone' ? 'device' : A.K === 'panel' ? 'panel picture' : 'block'} ${a.id || i + 1}`; A.box.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden';
  if (A.K === 'block' || A.K === 'light') A.box.dataset.ck = 'none';
  return A;
}

// The slabs of one actor at time t: itself, then the parts lifted off its screen.
function slabsOf(A, t) {
  if (t < A.on || t >= A.off) return [];
  const p = Object.fromEntries(CHAN.map((k) => [k, A.P[k].at(t)])); for (const g of A.g) GESTURE[g.do](p, g, t);
  const R = turn(p.yaw, p.pitch, p.roll), h = A.half.map((v) => v * p.s), r = A.r * p.s, up = by(R, 0, h[1], 0);
  // It stands on whatever corner is lowest; the round corners bring it a little lower.
  const low = Math.abs(R[1]) * (h[0] - r) + Math.abs(R[4]) * (h[1] - r) + Math.hypot(R[1], R[4]) * r + Math.abs(R[7]) * h[2], pos = [p.x + up[0], p.y + low, p.z + up[2]];
  let v = A.views[0], n = null; for (const x of A.views) if (t >= x.t) { n = x; if (t >= x.t + (x.d ?? 0)) v = x; } const u = n && n !== v ? smooth((t - n.t) / n.d) : 0, asp = h[1] / h[0];
  const T = A.taps.find((x) => t > x.t - 0.3 && t < x.t + 0.45), td = T ? t - T.t : 0;
  const s = { pos, r, half: h, bevel: A.bevel ?? (A.K === 'phone' ? 0.09 : A.K === 'card' ? 0.035 : 0.06), a: v.k, b: A.rear, kind: { card: 0, phone: 1, panel: 3, block: 4, light: 5 }[A.K], gloss: A.gloss ?? { card: 0.3, phone: 0.5, panel: 0.35, block: 0.25, light: 0 }[A.K], uv: A.crop4 || [0, 0, 1, 1], edge: A.edge, dim: clamp(A.dims.at(t)), rot: R,
    rev: u > 0 ? [n.from[0], n.from[1], u * 1.12 * Math.hypot(1, asp), n.k] : [0.5, 0.5, 0, -1], tap: T ? [T.tap[0], T.tap[1], 0.085 * mix(1.5, 1, clamp((td + 0.3) / 0.28)) + 0.06 * clamp(td / 0.4), clamp((td + 0.3) / 0.12) * (1 - clamp((td - 0.08) / 0.35))] : [0, 0, 0, 0] }, out = [s];
  for (const L of A.lifts) {
    if (t < L.t - 0.02) continue; const k = t < L.z ? step(t - L.t, 10, 0.8) : 1 - smooth((t - L.z) / 0.26); if (k < 0.004 || (t > L.z && k < 0.02)) continue;
    s.dim = Math.max(s.dim, (L.dim ?? (dark ? 0.5 : 0.14)) * clamp(k));
    const iw = h[0] - 0.2 * p.s, ih = h[1] - 0.2 * p.s, [x, y, w, H] = dark && L.liftDark ? L.liftDark : L.lift, z = mix(1, L.zoom ?? 1.12, k), c = by(R, (x + w / 2 - 0.5) * 2 * iw + (L.dx ?? 0) * k, (0.5 - y - H / 2) * 2 * ih + (L.dy ?? 0) * k, h[2] + 0.07 + (L.out ?? 1.3) * k);
    out.push({ ...s, pos: pos.map((q, i) => q + c[i]), r: (L.radius ?? 0.04) * 2 * iw * z, half: [w * iw * z, H * ih * z, 0.06], bevel: 0.02, a: n?.k ?? v.k, kind: 2, gloss: 0.12, uv: [x, y, w, H], edge: A.liftEdge ??= dark ? [0.05, 0.06, 0.055] : [0.62, 0.66, 0.62], dim: 0, tap: [0, 0, 0, 0], rev: [0, 0, 0, -1] });
  }
  return out;
}

function cameraAt(S, t) {
  const c = Object.fromEntries(Object.entries(S.cam).map(([k, v]) => [k, v.at(t)])), d = S.b.drift ?? 0.5, a = rad(c.yaw + d * Math.sin(t * 0.37)), e = rad(c.pitch + 0.3 * d * Math.sin(t * 0.29 + 1));
  const z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], l = Math.hypot(z[2], z[0]), x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  return { x, y, z, eye: [c.x + z[0] * c.dist, c.y + z[1] * c.dist, c.z + z[2] * c.dist], tan: Math.tan(rad(c.fov / 2)), ap: c.ap, focus: c.dist, tx: c.x };
}
// Where a point of the set is on the 1280 x 800 frame.
function onFrame(c, q) { const d = q.map((v, i) => v - c.eye[i]), dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], f = 400 / (c.tan * -dot(c.z)); return [640 + dot(c.x) * f, 400 - dot(c.y) * f]; }

PRIM.stage = {
  rect: () => undefined,
  textBox: () => [84, 0, 520, 84, 'l', 400],
  init(b) {
    const tex = { cards: { names: [] }, screens: { names: [] } }, o = LK?.name === 'studio' ? LK.o : {}, S = (b.S = { b, tex });
    tex.lin = (x) => hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    b.A = (b.actors || []).map((a, i) => makeActor(a, i, b, tex));
    const c0 = { x: 0, y: 6, z: 0, dist: 62, yaw: 0, pitch: 5, fov: 24, ap: 0, ...(b.camera?.[0]?.at === undefined ? b.camera?.[0] : {}) };
    S.cam = Object.fromEntries(Object.entries(c0).filter(([k]) => k !== 'w' && k !== 'damp').map(([k, v]) => [k, new Pose(v)]));
    for (const k of b.camera || []) if (k.at !== undefined) for (const n in S.cam) if (k[n] !== undefined) S.cam[n].to(when(k.at), k[n], k.w ?? 4, k.damp ?? 1);
    const pick = (v, d) => tex.lin(typeof v === 'string' ? v : v?.[dark ? 'dark' : 'light'] || d), g0 = { floor: LK?.v?.floor ?? '#e9e9ee', wall: LK?.v?.wall ?? '#f6f6f9' };
    S.ground = [{ t: -99, floor: tex.lin(g0.floor), wall: tex.lin(g0.wall) }]; for (const k of b.sweep || []) { const p = S.ground.at(-1), f = k.floor ? pick(k.floor, g0.floor) : p.floor; S.ground.push({ t: when(k.at), floor: f, wall: k.wall ? pick(k.wall, g0.wall) : f }); }
    S.heads = (b.crowd || []).map((h, i) => ({ s: 9, r: 1.7, dark: dark ? 0.85 : 0.4, ...h, i, t: when(h.at), z: h.until ? when(h.until) : 1e9 }));
    const L = o.lamp || {}; S.set = { lamp: L.pos || [-17, 34, 30], light: [L.key ?? (dark ? 1 : 0.86), L.fill ?? (dark ? 0.36 : 0.42), L.size ?? 9, o.shine ?? (dark ? 0.22 : 0.12)], pool: o.pool || [0, 2, dark ? 30 : 50, dark ? 0.36 : 0.76], sweep: [b.depth ?? -24, 15], accent: tex.lin(F.acc) };
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; b.root.prepend(cv);
    const dims = (n, d) => { const im = n.map((x) => IMG[x]); return im.length ? [Math.max(...im.map((x) => x.width)), Math.max(...im.map((x) => x.height))] : d; };
    S.gl = studioGL(cv, tex.cards.names.map((n) => IMG[n]), dims(tex.cards.names, [4, 4]), tex.screens.names.map((n) => IMG[n]), dims(tex.screens.names, [4, 4])); S.P = b.passes ?? o.passes ?? 24;
  },
  draw(b, t) {
    const S = b.S, sh = (b.shutter ?? 0.5) / 60, tint = (q) => { let f = S.ground[0].floor, w = S.ground[0].wall; for (const k of S.ground) if (q > k.t) { const u = smooth((q - k.t) / 0.7); f = f.map((v, i) => mix(v, k.floor[i], u)); w = w.map((v, i) => mix(v, k.wall[i], u)); } return [f, w]; };
    const heads = (q) => { const h = S.heads.flatMap((e) => { const u = step(q - e.t, 5, 0.9) * (1 - smooth((q - e.z) / 0.5)); return [e.x + 0.18 * Math.sin(q * 1.1 + e.i * 2), e.s - 13 * (1 - u) + 0.12 * Math.sin(q * 1.7 + e.i), e.r, e.dark * clamp(u * 1.5)]; }); while (h.length < 24) h.push(0, 0, 1, 0); return h.slice(0, 24); };
    const panel = b.A.find((a) => a.K === 'panel' && t >= a.on && t < a.off); let im = null;
    if (panel) { const C = CLIPS[panel.clipKey]; if (C) { const s0 = panel.play !== undefined ? when(panel.play) : Math.max(0, panel.on); im = C.im[clamp(Math.floor((t - s0) * C.fps + 1e-6), 0, C.im.length - 1)]; } else im = panel.still && IMG[panel.still]; }
    const [fl, wl] = tint(t);
    // The lamp and its pool of light travel with the camera, so every place on the sweep is lit the same.
    const cx = cameraAt(S, t).tx, set = { ...S.set, lamp: [S.set.lamp[0] + cx, S.set.lamp[1], S.set.lamp[2]], pool: [S.set.pool[0] + cx, ...S.set.pool.slice(1)] };
    S.gl.render((k) => { const q = t + k * sh; return { slabs: b.A.flatMap((a) => slabsOf(a, q)), cam: cameraAt(S, q), heads: heads(q), floor: fl, wall: wl }; }, S.P, set, im);
    // Boxes for the layout check: what stands where on the frame.
    const c = cameraAt(S, t);
    for (const a of b.A) { const s = slabsOf(a, t); if (!s.length) { hide(a.box); continue; } const q = s.flatMap((e) => [-1, 1].flatMap((x) => [-1, 1].map((y) => onFrame(c, by(e.rot, x * e.half[0], y * e.half[1], e.half[2]).map((v, i) => v + e.pos[i])))));
      const X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), T = Math.min(...Y); Object.assign(a.box.style, { visibility: 'inherit', left: l + 'px', top: T + 'px', width: Math.max(...X) - l + 'px', height: Math.max(...Y) - T + 'px' }); }
  },
};

// People, the wire and the wrist of the "crew" beat, as round limbs. No faces: character comes from posture. Lengths are decimetres, a grown-up is about 17.
// A person's own space: x to the viewer's right when it faces us, y up from the hip, z forward. Hands are targets there; elbows and knees follow by themselves.
const HAND = { down: [[2.55, -0.5, 0.35], [-2.55, -0.5, 0.35]], hips: [[1.95, 0.7, 0.75], [-1.95, 0.7, 0.75]], cross: [[-1.1, 2.75, 2.0], [1.1, 2.35, 2.25]], pockets: [[1.75, -0.1, 0.9], [-1.75, -0.1, 0.9]], cup: [[0.95, 5.75, 2.15], [-0.95, 5.75, 2.15]],
  watch: [[-0.2, 3.7, 2.7], [-2.5, -0.4, 0.4]], tap: [[-0.2, 3.7, 2.7], [-0.75, 3.95, 3.15]], prop: [[2.55, -0.5, 0.35], [-3.5, 4.9, 0.1]], wave: [[2.55, -0.5, 0.35], [-3.3, 8.6, 0.8]], sneeze: [[0.75, 5.9, 2.0], [-0.75, 5.9, 2.0]], hug: [[4.4, 4.5, -0.5], [-4.4, 4.5, -0.5]], hugL: [[4.4, 4.5, -0.5], [-2.55, -0.5, 0.35]], hugR: [[2.55, -0.5, 0.35], [-4.4, 4.5, -0.5]], shrug: [[3.4, 2.7, 1.7], [-3.4, 2.7, 1.7]], chin: [[-0.6, 2.7, 1.9], [-0.5, 5.6, 1.75]], hold: [[2.55, -0.5, 0.35], [-0.5, 8.7, 0.9]], stiff: [[2.1, -0.75, 0.1], [-2.1, -0.75, 0.1]] };
const V3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(...a) };
// The middle joint of a limb from s to e with the lengths a and b, bent toward "pole".
function joint(s, e, a, b, pole) { const v = V3.sub(e, s), L = V3.len(v) || 1e-6, d = Math.min(L, (a + b) * 0.998), n = V3.mul(v, 1 / L), x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), p = V3.sub(pole, V3.mul(n, V3.dot(pole, n))), k = V3.len(p) || 1; return [V3.add(V3.add(s, V3.mul(n, x)), V3.mul(p, h / k)), V3.add(s, V3.mul(n, d))]; }
const limbOf = (a, ra, b, rb, c, glow = 0) => [a[0], a[1], a[2], ra, b[0], b[1] + (a[0] === b[0] && a[1] === b[1] && a[2] === b[2] ? 1e-3 : 0), b[2], rb, c[0], c[1], c[2], glow];
// One bounding ball for limbs[first..end].
function ballOf(L, first, end) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = first; i < end; i++) for (const o of [0, 4]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], L[i][o + k] - L[i][o + 3]); hi[k] = Math.max(hi[k], L[i][o + k] + L[i][o + 3]); } const c = lo.map((v, k) => (v + hi[k]) / 2); let r = 0; for (let i = first; i < end; i++) for (const o of [0, 4]) r = Math.max(r, Math.hypot(L[i][o] - c[0], L[i][o + 1] - c[1], L[i][o + 2] - c[2]) + L[i][o + 3]); return [...c, r + 0.01, first, end]; }

const BODY = { x: 0, z: 0, yaw: 0, lean: 0, bow: 0, twist: 0, sway: 0, dip: 0, hy: 0, hp: 0, hr: 0, toe: 0, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, hatx: 0, haty: 0, hatz: 0, hata: 0 };
// { id, x, z, yaw, size, build, coat, legs, shoes, skin, hair, wear, watch, pose, moves: [{ at, pose, <channel>: v, w, damp, do, walk: [x, z], d, steps }] }
function makePerson(p, i, lin) {
  const P = { ...p, i, k: p.size ?? 1, g: p.build ?? 1, act: [], walks: [] }, hand = (n) => { const h = HAND[n]; if (!h) throw Error(`crew: unknown pose "${n}"`); return { lx: h[0][0], ly: h[0][1], lz: h[0][2], rx: h[1][0], ry: h[1][1], rz: h[1][2] }; };
  P.c = Object.fromEntries(['coat', 'legs', 'shoes', 'skin', 'hair', 'hat', 'extra'].map((n) => [n, lin(p[n] || { coat: '#888888', legs: '#22304d', shoes: '#f4efe6', skin: '#d99c77', hair: '#2b1d1a' }[n] || p.coat)]));
  const v0 = { ...BODY, ...hand(p.pose || 'down') }; for (const k in BODY) if (p[k] !== undefined) v0[k] = p[k]; P.P = Object.fromEntries(Object.entries(v0).map(([k, v]) => [k, new Pose(v)]));
  for (const m of p.moves || []) { const t = when(m.at), s = { ...(m.pose ? hand(m.pose) : {}), ...m }; for (const k in BODY) if (s[k] !== undefined) P.P[k].to(t, s[k], m.w ?? 8, m.damp ?? 0.72);
    if (m.do) P.act.push({ ...m, t }); if (m.walk) { P.walks.push({ ...m, t, d: m.d ?? 1.2, n: m.steps ?? 4 }); for (let j = 1; j <= (m.steps ?? 4); j++) CUES.tock.push(t + ((m.d ?? 1.2) * j) / (m.steps ?? 4), m.loud ?? 0.22); } if (m.cue) CUES[m.cue].push(t, ...(m.cue === 'tock' ? [m.loud ?? 0.3] : [])); }
  return P;
}
const DOES = {
  toe(q, g, t) { const u = (t - g.t) * (g.hz ?? 2.4); if (u > 0 && u < g.n) q.toe += 0.75 * Math.max(0, Math.sin(u * 6.283)); },
  hop(q, g, t) { const d = g.d ?? 0.36, u = (t - g.t) / d; if (u > 0 && u < (g.n ?? 1)) { const v = u % 1; q.up += (g.h ?? 1) * 4 * v * (1 - v); } },
  nod(q, g, t) { const u = (t - g.t) / (g.d ?? 0.6); if (u > 0 && u < 1) q.hp -= (g.amp ?? 14) * Math.abs(Math.sin(u * 3.1416 * (g.n ?? 2))); },
  shake(q, g, t) { const u = (t - g.t) / (g.d ?? 0.7); if (u > 0 && u < 1) q.hy += (g.amp ?? 22) * Math.sin(u * 6.283 * (g.n ?? 2)) * Math.sin(3.1416 * u); },
  bump(q, g, t) { const u = t - g.t; if (u > 0 && u < 1.2) q.lean += (g.amp ?? 9) * Math.sin(u * 13) * Math.exp(-u * 4.5); },
  wave(q, g, t) { const u = (t - g.t) / (g.d ?? 1.2); if (u > 0 && u < 1) q.rx += 1.3 * Math.sin(u * 6.283 * (g.n ?? 3)); },
};
// Adds the limbs of one person at time t. life: 1 breathes, 0 stands like a statue. Returns { hand, wrist } of the left arm.
function person(P, t, life, L, G) {
  const q = Object.fromEntries(Object.entries(P.P).map(([k, v]) => [k, v.at(t)])), k = P.k, g = P.g, s = P.i * 2.3; q.up = 0; for (const a of P.act) DOES[a.do](q, a, t);
  let ph = 0, amp = 0, px = q.x, pz = q.z; for (const w of P.walks) { if (t <= w.t) continue; const u = clamp((t - w.t) / w.d), e = w.even ? u : u * u * (3 - 2 * u), from = [px, pz]; px = mix(from[0], w.walk[0], e); pz = mix(from[1], w.walk[1], e); if (u < 1) { amp = Math.min(1, 6 * u, 6 * (1 - u)) * (w.amp ?? 1); ph = Math.PI * w.n * u; } }
  q.sway += life * 0.16 * Math.sin(t * 1.1 + s); q.hy += life * 4 * Math.sin(t * 0.7 + s * 2); q.hr += life * 2 * Math.sin(t * 0.9 + s); q.lean += life * 0.8 * Math.sin(t * 0.8 + s * 3);
  const first = L.length, c = P.c, R0 = turn(q.yaw, 0, 0), root = [px, q.up, pz], at = (x, y, z) => V3.add(root, by(R0, x * k, y * k, z * k)), bob = 0.32 * amp * Math.abs(Math.sin(ph)), hip = at(q.sway, 8.3 - q.dip + bob - 0.25 * amp, 0);
  for (const d of [1, -1]) { // Legs
    const f = ph + (d > 0 ? 0 : Math.PI), st = 2.3 * amp * Math.cos(f), up = 1.35 * amp * Math.max(0, -Math.sin(f)), tw = d * 0.16, heel = at(d * 1.02 * g - tw * 0.4, 0.55 + up * 1.2, st - 0.55), toe = at(d * 1.02 * g + tw, 0.5 + up * 0.55 + (d > 0 ? q.toe : 0), st + 1.05), ank = at(d * 1.0 * g, 1.1 + up, st - 0.4), hj = V3.add(hip, by(R0, d * 0.95 * g * k, -0.1 * k, 0)), [kn, an] = joint(hj, ank, 3.9 * k, 3.75 * k, by(R0, d * 0.12, 0, 1));
    L.push(limbOf(hj, 1.02 * k * g, kn, 0.74 * k, c.legs), limbOf(kn, 0.74 * k, an, 0.56 * k, c.legs), limbOf(heel, 0.55 * k, toe, 0.48 * k, c.shoes)); }
  G.push(ballOf(L, first, L.length)); const mid = L.length;
  const Rt = turn(q.yaw + q.twist, -q.bow, q.lean), T = (x, y, z) => V3.add(hip, by(Rt, x * k, y * k, z * k));
  L.push(limbOf(T(-0.55 * g, -0.15, 0), 1.22 * k, T(0.55 * g, -0.15, 0), 1.22 * k, c.legs), limbOf(T(0, 0.95, 0), 1.74 * k * g, T(0, 3.7, 0.05), 1.62 * k * g, c.coat), limbOf(T(-1.1 * g, 4.55, 0), 0.92 * k, T(1.1 * g, 4.55, 0), 0.92 * k, c.coat), limbOf(T(0, 4.9, 0), 0.62 * k, T(0, 6.1, 0.1), 0.58 * k, c.skin));
  const out = {};
  for (const d of [1, -1]) { const S = T(d * 1.75 * g, 4.6, 0), n = d > 0 ? 'l' : 'r', sw = 1.9 * amp * Math.cos(ph + (d > 0 ? Math.PI : 0)), tgt = T(q[n + 'x'], q[n + 'y'] + 0.5 * Math.abs(sw) * 0.5, q[n + 'z'] * (g > 1.1 ? 1.32 : 1) + sw), [e, h] = joint(S, tgt, 2.75 * k, 2.75 * k, by(Rt, d * 0.75, -0.8, -0.55)), w = V3.add(h, V3.mul(V3.sub(e, h), 0.2));
    L.push(limbOf(S, 0.8 * k, e, 0.64 * k, c.coat), limbOf(e, 0.64 * k, w, 0.56 * k, c.coat), limbOf(h, 0.54 * k, V3.add(h, V3.mul(V3.sub(h, e), 0.09)), 0.5 * k, c.skin));
    if (d > 0) { out.hand = h; if (P.watch) { const a = V3.add(h, V3.mul(V3.sub(e, h), 0.17)), b = V3.add(h, V3.mul(V3.sub(e, h), 0.25)), z = by(Rt, 0, 0.35, 1); L.push(limbOf(a, 0.62 * k, b, 0.62 * k, P.wc), limbOf(V3.add(a, V3.mul(z, 0.42 * k)), 0.36 * k, V3.add(b, V3.mul(z, 0.42 * k)), 0.36 * k, P.wf)); } } }
  const nk = T(0, 5.75, 0.05), Rh = turn(q.yaw + q.twist + q.hy, -q.bow * 0.75 + q.hp, q.lean * 0.6 + q.hr), H = (x, y, z) => V3.add(nk, by(Rh, x * k, y * k, z * k)), hat = [q.hatx, q.haty, q.hatz], HT = (x, y, z) => { const r = rad(q.hata), X = x * Math.cos(r) - (y - 2.6) * Math.sin(r), Y = x * Math.sin(r) + (y - 2.6) * Math.cos(r) + 2.6; return V3.add(H(X, Y, z), hat); };
  L.push(limbOf(H(0, 1.75, 0.1), 1.42 * k, H(0, 1.3, 0.18), 1.3 * k, c.skin), limbOf(H(0, 1.45, 1.42), 0.3 * k, H(0, 1.4, 1.6), 0.26 * k, c.skin));
  const W = P.wear || 'short', put = (F2, a, ra, b, rb, col) => L.push(limbOf(F2(...a), ra * k, F2(...b), rb * k, col));
  if (W === 'beanie') { put(HT, [0, 2.35, -0.18], 1.36, [0, 2.75, -0.3], 1.1, c.hat); put(HT, [0, 4.0, -0.35], 0.42, [0, 4.05, -0.35], 0.42, c.extra); }
  if (W === 'bun') { put(H, [0, 2.0, -0.28], 1.46, [0, 1.5, -0.4], 1.4, c.hair); put(H, [0, 3.7, -0.5], 0.72, [0, 3.8, -0.55], 0.68, c.hair); }
  if (W === 'cap') { put(H, [0, 1.75, -0.35], 1.34, [0, 1.3, -0.4], 1.25, c.hair); put(HT, [0, 2.35, -0.12], 1.47, [0, 2.75, -0.2], 1.22, c.hat); for (const x of [-0.85, -0.45, 0, 0.45, 0.85]) put(HT, [x, 2.25, 0.8], 0.26, [x * 0.9, 2.1, 2.75 - x * x * 0.9], 0.2, c.hat); }
  if (W === 'long') { put(H, [0, 2.05, -0.25], 1.5, [0, 1.4, -0.45], 1.45, c.hair); put(H, [0, 1.3, -0.75], 1.25, [0, -1.0, -0.9], 0.75, c.hair); }
  if (W === 'short') { put(H, [0, 2.08, -0.22], 1.45, [0, 1.75, -0.4], 1.36, c.hair); put(H, [-0.5, 2.95, 0.55], 0.5, [0.55, 3.05, 0.5], 0.42, c.hair); }
  if (P.scarf) { const sc = P.sc; put((...a) => T(...a), [-0.6, 5.0, 0.15], 0.78, [0.6, 5.0, 0.15], 0.78, sc); put((...a) => T(...a), [0.55, 4.7, 1.0], 0.42, [0.8, 2.3, 1.65], 0.5, sc); }
  G.push(ballOf(L, mid, L.length)); return out;
}

// The wire: one thin tube that bends from number to number. Strokes in a box 60 x 100, y down.
const DIGIT = { 0: 'M30 0C50 0 58 25 58 50C58 75 50 100 30 100C10 100 2 75 2 50C2 25 10 0 30 0', 9: 'M12 95C38 108 57 84 56 34C56 12 45 0 29 0C13 0 3 13 3 31C3 49 14 61 29 61C44 61 55 49 56 34', 8: 'M30 46C14 44 6 35 6 23C6 9 16 0 30 0C44 0 54 9 54 23C54 35 46 44 30 46C12 49 2 59 2 73C2 90 14 100 30 100C46 100 58 90 58 73C58 59 48 49 30 46', 7: 'M2 0L58 0L20 100', 6: 'M47 2C20 11 4 38 4 68C4 88 15 100 31 100C46 100 57 88 57 70C57 52 46 41 31 41C17 41 6 52 4 67', 5: 'M54 0L14 0L8 44C14 38 21 35 30 35C47 35 57 49 57 67C57 87 46 100 28 100C16 100 7 95 2 87', 4: 'M42 100L42 0L0 70L58 70', 3: 'M4 12C10 4 18 0 29 0C44 0 53 9 53 23C53 38 42 46 26 46C44 46 57 55 57 72C57 89 45 100 28 100C15 100 6 95 1 86', 2: 'M3 24C5 8 15 0 30 0C45 0 54 9 54 24C54 44 30 62 2 100L58 100', 1: 'M14 19L36 0L36 100', line: 'M-40 100L30 100L100 100' };
const WIRE_N = 45, hexLin = (x) => hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
function strokeOf(n) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); if (!DIGIT[n]) throw Error(`crew: no wire shape "${n}"`); p.setAttribute('d', DIGIT[n]); const T = p.getTotalLength(); return Array.from({ length: WIRE_N }, (_, i) => { const q = p.getPointAtLength((T * i) / (WIRE_N - 1)); return [(q.x - 30) / 100, 1 - q.y / 100]; }); }
function makeWire(w, lin) {
  const W = { ...w, c: lin(w.color?.[dark ? 'dark' : 'light'] || '#ffffff') }, s0 = strokeOf(w.start === 10 ? 0 : w.start); W.pts = s0.map(([x, y]) => [new Pose(x + (w.start === 10 ? 0.22 : 0)), new Pose(y)]); W.one = w.start === 10 ? strokeOf(1).map(([x, y]) => [x - 0.42, y]) : null; W.gone = new Pose(0);
  for (const b of w.bends || []) { const t = when(b.at), s = strokeOf(b.to); if (!b.quiet) CUES.tock.push(t, 0.5); if (W.one) W.gone.to(t, 1, 7, 1); W.pts.forEach((p, i) => { const d = Math.abs(i / (WIRE_N - 1) - 0.5) * 0.1; p[0].to(t + d, s[i][0], b.w ?? 17, b.damp ?? 0.5); p[1].to(t + d, s[i][1], b.w ?? 17, b.damp ?? 0.5); }); }
  return W;
}
// o: { x, y, z, h, yaw } of the shot.
function wire(W, t, o, L, G) {
  const c = Math.cos(rad(o.yaw || 0)), s = Math.sin(rad(o.yaw || 0)), P = (x, y) => [o.x + x * o.h * c, o.y + y * o.h, o.z - x * o.h * s], r = (o.r ?? W.r ?? 0.0095) * o.h, col = o.color ? hexLin(o.color[dark ? "dark" : "light"]) : W.c, glow = o.color && !dark ? 0 : W.glow ?? 0.8, run = (pts) => { for (let i = 0; i < pts.length - 1; i += 11) { const a = L.length; for (let j = i; j < Math.min(pts.length - 1, i + 11); j++) L.push(limbOf(pts[j], r, pts[j + 1], r, col, glow)); G.push(ballOf(L, a, L.length)); } };
  run(W.pts.map(([x, y]) => P(x.at(t), y.at(t)))); const g = W.gone.at(t); if (W.one && g < 0.98) run(W.one.map(([x, y]) => P(x, y + g * 1.8)));
}

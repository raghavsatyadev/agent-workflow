// The person of the "flatpack" look: the faceless little man of every assembly leaflet, one smooth body, tubes for arms and legs. Loaded after voice-flatpack.js.
// const m = C.man({ h: 10, col }); m.put({ x, z, yaw, lean, roll, hyaw, hpitch, hroll, la, ra, lw, rw, sit, walk, amt }). He has no face: everything is posture, and he takes
// everything literally. la, ra: a hand from its shoulder, [out, up, forward] in shares of h. lw, rw: a hand at a place in the world (lk, rk: 0 to 1, how much of it).
Flatpack.prototype.man = function (o = {}) {
  const C = this, h = o.h ?? 10, u = h / 10, K = { col: o.col ?? (dark ? '#f1f3f6' : '#23272e'), rough: 0.62, gloss: 0.8, ...o.mat };
  const F = { h, all: [], add: (m, q = {}) => { const p = C.part(m, { ...K, ...q }); F.all.push(p); return p; } };
  F.torso = F.add(CM.lathe([[0, -0.55], [0.72, -0.4], [1.02, 0.3], [1.05, 1.2], [1.16, 2.3], [1.1, 3.0], [0.78, 3.5], [0.34, 3.72], [0, 3.76]].map(([r, y]) => [r * u, y * u]), { lump: 0, seg: 36, steps: 6, sz: 0.82 }));
  F.head = F.add(CM.ball(1.42 * u, 1.46 * u, 1.42 * u, { lump: 0, seg: 40, rows: 28 }));
  const ballA = CM.ball(0.40 * u, 0.40 * u, 0.40 * u, { lump: 0, seg: 18, rows: 12 }), ballL = CM.ball(0.52 * u, 0.52 * u, 0.52 * u, { lump: 0, seg: 18, rows: 12 });
  const cyl = (r) => CM.lathe([[r, 0], [r, 1]], { hard: 1, steps: 1, lump: 0, seg: 22 }), A = cyl(0.40 * u), L = cyl(0.52 * u);
  const limb = (m, b, end) => ({ up: F.add(m), lo: F.add(m), mid: F.add(b), end: F.add(end), top: F.add(b) });
  F.arm = [0, 1].map(() => limb(A, ballA, CM.ball(0.52 * u, 0.56 * u, 0.5 * u, { lump: 0, seg: 20, rows: 14 }))); F.leg = [0, 1].map(() => limb(L, ballL, CM.ball(0.58 * u, 0.42 * u, 0.98 * u, { lump: 0, seg: 22, rows: 14 })));
  // Two bones of length a and b from p to q, bent towards w. Gives the joint; q moves closer when it is out of reach.
  const bend = (p, q, a, b, w) => { let d = q.map((v, i) => v - p[i]), l = Math.hypot(...d) || 1e-3; const m = (a + b) * 0.999; if (l > m) { d = d.map((v) => (v / l) * m); l = m; q = p.map((v, i) => v + d[i]); } const n = d.map((v) => v / l), k = (a * a - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, a * a - k * k)), t = w[0] * n[0] + w[1] * n[1] + w[2] * n[2]; let s = w.map((v, i) => v - n[i] * t); const z = Math.hypot(...s) || 1; s = s.map((v) => v / z); return [p.map((v, i) => v + n[i] * k + s[i] * r), q]; };
  const set = (I, M, p, j, q) => { C.move(I.up, CM.mul(M, CM.span(p, j))); C.move(I.lo, CM.mul(M, CM.span(j, q))); C.move(I.mid, CM.mul(M, CM.mat({ x: j[0], y: j[1], z: j[2] }))); C.move(I.top, CM.mul(M, CM.mat({ x: p[0], y: p[1], z: p[2] }))); };
  const back = (M, p) => { const d = p.map((v, i) => v - M[9 + i]); return [0, 3, 6].map((k) => { const s = M[k] ** 2 + M[k + 1] ** 2 + M[k + 2] ** 2; return (d[0] * M[k] + d[1] * M[k + 1] + d[2] * M[k + 2]) / s; }); };
  F.put = (p) => {
    const on = p.on !== false; for (const q of F.all) q.on = on; if (!on) return F;
    const wk = p.walk ?? 0, am = p.amt ?? 0, sit = p.sit ?? 0, ph = wk * Math.PI, legL = 4.05 * u, hip = legL * (1 - 0.62 * sit) - am * 0.16 * u * (0.5 - 0.5 * Math.cos(2 * ph)) - 0.05 * u;
    const G = CM.mat({ x: p.x, y: p.y ?? 0, z: p.z, ry: p.yaw ?? 0, rx: p.fall ?? 0, s: p.s ?? 1 }), B = CM.mul(G, CM.mat({ y: hip, z: (p.back ?? 0) * u, rx: (p.lean ?? 0) + am * 4, rz: -(p.roll ?? 0), ry: am * 5 * Math.sin(ph) })); F.G = G; F.B = B;
    C.move(F.torso, B); const HD = CM.mul(B, CM.mat({ y: 3.5 * u, ry: p.hyaw ?? 0, rx: p.hpitch ?? 0, rz: -(p.hroll ?? 0) })); F.H = CM.mul(HD, CM.mat({ y: 1.42 * u })); C.move(F.head, F.H);
    F.hand = [0, 1].map((i) => { const s = i ? 1 : -1, sh = [s * 1.02 * u, 2.85 * u, 0], v = (i ? p.ra : p.la) ?? [0.05, -0.33, 0.03], sw = am * 0.17 * Math.sin(ph) * s; let q = [sh[0] + s * v[0] * h, sh[1] + v[1] * h, sh[2] + (v[2] + sw) * h]; const w = i ? p.rw : p.lw, k = i ? p.rk ?? 1 : p.lk ?? 1; if (w && k > 0) { const e = back(B, w); q = q.map((x, j) => mix(x, e[j], k)); } const [j, e] = bend(sh, q, 1.75 * u, 1.75 * u, [s * 0.75, -0.6, -0.6]); set(F.arm[i], B, sh, j, e); const M = CM.mul(B, CM.mat({ x: e[0], y: e[1], z: e[2] })); C.move(F.arm[i].end, M); return M.slice(9); });
    [0, 1].forEach((i) => { const s = i ? 1 : -1, a = am * Math.sin(ph) * s, li = am * Math.max(0, Math.cos(ph) * -s), top = back(G, CM.point(B, [s * 0.52 * u, 0.0, 0])), f = [s * (0.56 + sit * 0.35) * u, 0.42 * u + li * 0.75 * u + (i ? p.rf ?? 0 : p.lf ?? 0) * u, -a * 1.35 * u + sit * 1.6 * u], an = [f[0], f[1] + 0.2 * u, f[2]], [j, e] = bend(top, an, 1.7 * u, 1.7 * u, [s * 0.15, 0, 1]); set(F.leg[i], G, top, j, e); C.move(F.leg[i].end, CM.mul(G, CM.mat({ x: e[0], y: e[1] - 0.2 * u, z: e[2] + 0.36 * u, rx: li * 16, ry: s * 7 }))); });
    return F;
  };
  return F;
};
// Where he goes: keys [{ at, x, z, face }]. Between two places he walks at one speed, turns first; standing he looks where "face" says. Gives x, z, yaw, walk, amt for put().
Flatpack.prototype.path = function (K, len = 2.7) {
  const arc = (a, b, k) => { let d = ((b - a + 540) % 360) - 180; return a + d * k; }; let done = 0; const S = K.map((k, i) => { const n = K[i + 1]; if (!n) return { ...k, d: 0 }; const d = Math.hypot(n.x - k.x, n.z - k.z), q = { ...k, d, n, N: Math.max(1, Math.round(d / len)), dir: d > 0.05 ? (k.rev ? 180 : 0) + (Math.atan2(n.x - k.x, n.z - k.z) * 180) / Math.PI : null, s0: done }; done += d > 0.05 ? q.N : 0; return q; });
  S.forEach((k, i) => { const p = S[i - 1]; k.from = p ? p.to : k.face ?? k.dir ?? 0; k.to = k.dir ?? k.face ?? k.from; });   // Every turn starts where the last one ended.
  return (t) => { const v = t - LEAD; let i = 0; while (i < S.length - 1 && v >= S[i + 1].at) i++; const k = S[i], T = 0.22; if (!k.n || k.dir === null || k.jump) return { x: k.x, z: k.z, y: k.y ?? 0, yaw: arc(k.from, k.to, FP.ease((v - k.at) / T)), walk: k.s0, amt: 0 };
    const e = clamp((v - k.at) / (k.n.at - k.at)), a = Math.min(1, clamp((v - k.at) / 0.12), clamp((k.n.at - v) / 0.12)); return { x: mix(k.x, k.n.x, e), z: mix(k.z, k.n.z, e), y: mix(k.y ?? 0, k.n.y ?? 0, e), yaw: arc(k.from, k.to, FP.ease((v - k.at) / T)), walk: k.s0 + e * k.N, amt: a }; };
};
// A posture over time: pose({ lean: 0 }, [{ at, d, lean: 8, ra: [..] }, ...]): every value goes there in d seconds (0.3) at a machine's speed, and stays.
Flatpack.prototype.pose = function (base, keys) {
  const names = new Set([...Object.keys(base), ...keys.flatMap((k) => Object.keys(k))]); names.delete('at'); names.delete('d'); const Z = { la: [0.05, -0.33, 0.03], ra: [0.05, -0.33, 0.03] }, T = {};
  for (const n of names) T[n] = FP.run(base[n] ?? Z[n] ?? 0, ...keys.filter((k) => k[n] !== undefined).map((k) => [k.at, k.at + (k.d ?? 0.3), k[n], 0.25]));
  return (t) => Object.fromEntries(Object.entries(T).map(([n, f]) => [n, f(t)]));
};

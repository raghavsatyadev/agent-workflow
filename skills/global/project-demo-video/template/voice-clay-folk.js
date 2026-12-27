// Figures for the "clay" look: a body like a gumdrop, a ball for a head, sausage arms, stub feet, dots for eyes. Loaded after voice-clay.js.
// const f = C.figure({ h: 7, body: '#d9593d', head: '#f2c9a0', add: [{ on: 'head', mesh, col, y: 1 }] }); f.put({ x, z, yaw, lean, hyaw, la, ra, walk }).
// The character is in the posture: lean (forward, degrees), roll, squash, turn of the head (hyaw, hpitch, hroll) and where the hands are.
Clay.prototype.figure = function (o) {
  const C = this, h = o.h ?? 7, w = o.w ?? 0.34, bh = h * (o.bodyH ?? 0.62), R = h * w, hr = h * (o.headR ?? 0.225), sd = o.seed ?? C.parts.length, K = { bump: 0.2, spec: 0.45 };
  const prof = o.profile || [[0, 0], [0.8, 0.02], [1, 0.16], [0.98, 0.34], [0.8, 0.66], [0.58, 0.9], [0.3, 1], [0, 1.02]];
  const F = { o, h, hr, bh, pieces: [], eyes: [], extra: [] }, add = (m, p) => { const q = C.part(m, { ...K, ...p }); F.pieces.push(q); return q; };
  F.body = add(CM.lathe(prof.map(([r, y]) => [r * R, y * bh]), { seed: sd, lump: h * 0.014, f: 0.45, sz: o.flat ?? 0.92 }), { col: o.body, top: o.bodyTop, topK: o.bodyTop ? 0.8 : 0 });
  if (o.head !== null) F.head = add(CM.ball(hr, hr * (o.headY ?? 0.95), hr * 0.97, { seed: sd + 2, lump: h * 0.008 }), { col: o.head ?? o.body });
  const e = h * (o.eye ?? 0.021), dot = CM.ball(e, e * 1.18, e * 0.6, { seg: 12, rows: 8, lump: 0 }); for (const s of [-1, 1]) F.eyes.push(add(dot, { col: '#2a1a18', spec: 1.6, bump: 0, s1: s }));
  F.lids = o.lids ? [-1, 1].map(() => add(CM.ball(e * 1.75, e * 1.15, e * 1.1, { seg: 14, rows: 10, lump: 0 }), { col: o.head ?? o.body })) : null;
  if (o.nose !== null) F.nose = add(CM.ball(h * (o.noseR ?? 0.03), h * (o.noseR ?? 0.03), h * (o.noseR ?? 0.03), { seg: 14, rows: 10 }), { col: o.nose ?? '#e08a72' });
  const arm = CM.roll([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], h * (o.armR ?? 0.036), { caps: 3, lump: 0.02 }); arm.p = arm.p.map((v, i) => (i % 3 === 1 ? clamp(v) : v)); CM.normals(arm);
  F.arms = [-1, 1].map(() => [add(arm, { col: o.arm ?? o.body }), add(arm, { col: o.arm ?? o.body })]); F.hands = [-1, 1].map((s) => add(CM.ball(h * 0.052, h * 0.056, h * 0.05, { seg: 14, rows: 10, seed: sd + s }), { col: o.hand ?? o.head ?? o.body }));
  F.feet = [-1, 1].map((s) => add(CM.ball(h * 0.095, h * 0.055, h * 0.13, { seg: 16, rows: 10, seed: sd + 5 + s }), { col: o.foot ?? '#5b3428' }));
  for (const a of o.add || []) F.extra.push([a.p || add(a.mesh, a), a]);
  // p: x, y, z, yaw (0 looks at the viewer, 90 to the right), lean, roll, sq (0.1 is squashed by a tenth), hyaw, hpitch, hroll, la, ra (hands: [out, up, forward] in shares
  // of the height from the shoulder), walk (steps done, any number), blink 0..1, look [x, y], s.
  F.put = (p) => {
    const s = p.s ?? 1, on = s > 0.01 && p.on !== false; for (const q of F.pieces) q.on = on; for (const [q] of F.extra) q.on = on; if (!on) return F;
    const wk = p.walk ?? 0, st = Math.sin(wk * Math.PI), amt = p.walk === undefined || Math.abs(wk % 1) < 1e-6 ? 0 : 1, sq = p.sq ?? 0, bob = amt * Math.abs(st) * h * 0.035;
    const G = CM.mat({ x: p.x, y: p.y ?? 0, z: p.z, ry: p.yaw ?? 0, s }), B = CM.mul(G, CM.mat({ y: bob + h * 0.035, rx: p.lean ?? 0, rz: (p.roll ?? 0) + amt * 5 * Math.cos(wk * Math.PI), sx: 1 + sq * 0.6, sy: 1 - sq, sz: 1 + sq * 0.6 })); F.B = B; F.G = G;
    C.move(F.body, B); const H = CM.mul(B, CM.mat({ y: bh * 0.96 + hr * (o.neck ?? 0.62), ry: p.hyaw ?? 0, rx: p.hpitch ?? 0, rz: p.hroll ?? 0 })); F.H = H; if (F.head) C.move(F.head, H);
    const ex = hr * (o.eyeX ?? 0.4), ey = hr * (o.eyeY ?? 0.18), z = Math.sqrt(Math.max(0.01, 1 - (ex * ex + ey * ey) / (hr * hr))) * hr * 0.97, lx = p.look?.[0] ?? 0, ly = p.look?.[1] ?? 0;
    F.eyes.forEach((q, i) => C.move(q, CM.mul(H, CM.mat({ x: (i ? 1 : -1) * ex + lx * hr * 0.1, y: ey + ly * hr * 0.1, z, ry: (i ? 1 : -1) * 22, sy: Math.max(0.12, 1 - (p.blink ?? 0)), s: (i ? p.eyeR : p.eyeL) ?? 1 }))));
    F.lids?.forEach((q, i) => C.move(q, CM.mul(H, CM.mat({ x: (i ? 1 : -1) * ex, y: ey + e * mix(1.7, 0.7, p.smug ?? 0.7), z: z * 0.97, ry: (i ? 1 : -1) * 22, rz: (i ? 1 : -1) * 5 }))));
    if (F.nose) C.move(F.nose, CM.mul(H, CM.mat({ y: hr * (o.noseY ?? -0.1), z: hr * (o.noseZ ?? 1.02) })));
    F.hand = []; [p.la, p.ra].forEach((a, i) => { const k = i ? 1 : -1, sh = [k * R * 0.66, bh * 0.74, R * 0.08], v = a ?? [0.1, -0.24, 0.05], hd = [sh[0] + k * v[0] * h, sh[1] + v[1] * h, sh[2] + v[2] * h], d = Math.hypot(hd[0] - sh[0], hd[1] - sh[1], hd[2] - sh[2]), L = h * (o.armL ?? 0.31), bend = Math.sqrt(Math.max(0, L * L - d * d)) * 0.5, el = [(sh[0] + hd[0]) / 2 + k * bend, (sh[1] + hd[1]) / 2 - bend * 0.55, (sh[2] + hd[2]) / 2 - bend * 0.3];
      C.move(F.arms[i][0], CM.mul(B, CM.span(sh, el))); C.move(F.arms[i][1], CM.mul(B, CM.span(el, hd))); C.move(F.hands[i], CM.mul(B, CM.mat({ x: hd[0], y: hd[1], z: hd[2] }))); F.hand.push(hd); });
    F.feet.forEach((q, i) => { const k = i ? 1 : -1, a = amt * st * k; C.move(q, CM.mul(G, CM.mat({ x: k * R * 0.5, y: h * 0.045 + Math.max(0, a) * h * 0.05, z: R * 0.35 + amt * Math.cos(wk * Math.PI) * k * h * 0.06, rx: -Math.max(0, a) * 14 }))); });
    for (const [q, a] of F.extra) { const base = a.on === 'head' ? H : a.on === 'body' ? B : a.on === 'handL' ? CM.mul(B, CM.mat({ x: F.hand[0][0], y: F.hand[0][1], z: F.hand[0][2] })) : a.on === 'handR' ? CM.mul(B, CM.mat({ x: F.hand[1][0], y: F.hand[1][1], z: F.hand[1][2] })) : G; C.move(q, CM.mul(base, CM.mat({ ...(a.at ? a.at(p) : a), s: a.at ? undefined : a.s }))); if (a.show) q.on = on && a.show(p); }
    return F;
  };
  return F;
};
// A gait: figure "f" goes along x (and z) between two times. Gives { x, z, yaw, walk } for put(); one step is "len" cm.
Clay.prototype.walk = function (keys, len = 2.6) {
  const K = keys.map((k) => ({ ...k, t: typeof k.at === 'string' ? when(k.at) : k.at }));
  return (t) => { const q = onTwos(t); let a = K[0], u = 0, b = a, done = 0; for (let i = 1; i < K.length; i++) { const p = K[i - 1], n = K[i], d = Math.hypot(n.x - p.x, (n.z ?? 0) - (p.z ?? 0)), N = Math.max(1, Math.round(d / len)); a = p; b = n; if (q < n.t) { u = d < 0.01 ? 0 : clamp((q - (n.go ? n.t - n.go : p.t)) / (n.go || n.t - p.t)); return { x: mix(p.x, n.x, u), z: mix(p.z ?? 0, n.z ?? 0, u), y: mix(p.y ?? 0, n.y ?? 0, u), yaw: u > 0 ? (n.yaw ?? (Math.atan2(n.x - p.x, (n.z ?? 0) - (p.z ?? 0)) * 180) / Math.PI) : p.face ?? 0, walk: u > 0 && u < 1 ? done + u * N : done, moving: u > 0 && u < 1 }; } done += N; }
    const e = K.at(-1); return { x: e.x, z: e.z ?? 0, y: e.y ?? 0, yaw: e.face ?? 0, walk: 0, moving: false }; };
};
// A pose over time: act({ x: 3, yaw: 90 }, [{ at: "word", yaw: 0, w: 12, d: 0.6 }, ...]) gives a function of t for put(). Every value is a spring in steps of 1/12 s that starts 0.05 s early. Around a cut at c use at: c + 0.01 with w: 400, and put c just before a step of 1/12 s of the film.
Clay.prototype.act = function (base, keys = []) {
  const T = {}, ch = (k, v) => (T[k] ||= Array.isArray(v) ? v.map((_, i) => new Pose(base[k]?.[i] ?? { la: [0.1, -0.24, 0.05], ra: [0.1, -0.24, 0.05] }[k]?.[i] ?? 0)) : new Pose(base[k] ?? (k === 's' ? 1 : 0)));
  for (const k in base) ch(k, base[k]);
  for (const e of keys) for (const k in e) { if (k === 'at' || k === 'w' || k === 'd') continue; const v = e[k], c = ch(k, v), t = when(e.at) - 0.05; Array.isArray(v) ? v.forEach((q, i) => c[i].to(t, q, e.w ?? 11, e.d ?? 0.72)) : c.to(t, v, e.w ?? 11, e.d ?? 0.72); }
  return (t) => { const q = onTwos(t), o = {}; for (const k in T) o[k] = Array.isArray(T[k]) ? T[k].map((c) => c.at(q)) : T[k].at(q); return o; };
};

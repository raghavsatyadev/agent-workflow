// The crowd of a "troupe" beat: up to a few hundred small shapes, each with its own colour and its own way to hop. Loaded after voice-shapes-geo.js.
// crowd: { list: [[shape, color], ...], shapes: [names], colors: { light: [], dark: [] }, moves: [{ at, who, form, ... }], moods: [{ at, who, do, ... }] }
// who: "all" (default), "3-198", or [ids]. A move sends them to a form, one after another ("by", seconds in all; "order": id, hue, x, random).
const Crowd = (() => {
  const TAU = Math.PI * 2, ids = (who, n) => (who === undefined || who === 'all' ? [...Array(n).keys()] : Array.isArray(who) ? who : (([a, b]) => [...Array(b - a + 1)].map((_, i) => a + i))(who.split('-').map(Number)));
  // A form gives place and size of the j-th of n: [x, y, size, line]. "line" 1 draws it as a line of text instead of its shape.
  const FORM = {
    grid(m, j, n) { const [x, y, w, h] = m.box, c = m.cols, r = m.rows ?? Math.ceil(n / c); if (m.hole !== undefined && j >= m.hole) j++; const col = j % c, row = Math.floor(j / c), sx = w / c, sy = h / r, q = m.jitter ?? 0; return [x + (col + 0.5 + (m.brick && row % 2 ? 0.5 : 0) - (m.brick ? 0.25 : 0)) * sx + q * sx * (rnd(j, 61) - 0.5), y + (row + 0.5) * sy + q * sy * (rnd(j, 62) - 0.5), m.size ?? Math.min(sx, sy) * 0.86]; },
    lines(m, j, n) { const [x, y, w, h] = m.box, c = m.cols, r = Math.ceil(n / c), row = j % r, W = (w / c) * mix(0.45, 0.9, rnd(j, 63)); return [x + (Math.floor(j / r) * w) / c + W / 2, y + (row + 0.5) * (h / r), W, 1]; },
    row(m, j) { return [m.x + j * (m.gap ?? 90), m.y + (j % 2 ? m.zig ?? 0 : 0), m.size ?? 70]; },
    // Walks up to a gate and through it, then on and away. passed: [{ at, n, d }]: how many are through.
    queue(m, j, n, t) { let k = 0; for (const p of m.passed) k = mix(k, p.n, p.even ? clamp((t - p.t) / (p.d ?? 1)) : smooth((t - p.t) / (p.d ?? 1))); const q = j - k, i = m.passed.findIndex((p) => p.n > j); if (i >= 0) { const p = m.passed[i], a = m.passed[i - 1]?.n ?? 0, v = (p.n - a) / (p.d ?? 1), T = p.t + (j + 0.9 - a) / v; if (t > T) return [m.gate[0] + (t - T) * v * m.gap, m.gate[1], m.size ?? 70]; } return [m.gate[0] - (q + 0.9) * m.gap, m.gate[1], m.size ?? 70]; },
    off(m, j) { const s = m.side || 'right', a = rnd(j, 64), b = 70 + 420 * rnd(j, 65); return s === 'right' ? [1280 + b, 800 * a, m.size ?? 60] : s === 'left' ? [-b, 800 * a, m.size ?? 60] : s === 'top' ? [1280 * a, -b, m.size ?? 60] : [1280 * a, 800 + b, m.size ?? 60]; },
    point(m) { return [m.x, m.y, m.size ?? 0]; },
    points(m, j) { return m.at2[j % m.at2.length]; },
    ring(m, j, n, t) { const a = (j / n) * TAU + (m.turn ?? 0) * t; return [m.x + m.r * Math.cos(a), m.y + m.r * (m.flat ?? 1) * Math.sin(a), m.size ?? 50]; },
  };
  // What they do on their place. p: { x, y, rot, sx, sy, open, gx, gy }, s size, e strength, c the character of this one.
  const MOOD = {
    idle(p, s, e, c, t) { const u = (t * 0.55 + c.a * 7) % 1; p.sy += 0.02 * e * Math.sin(t * 2.4 + c.a * 9); if (u < 0.22) p.y -= e * s * 0.16 * c.h * Math.sin((u / 0.22) * Math.PI); },
    hop(p, s, e, c, t) { const f = c.f * 1.9, u = (t * f + c.a) % 1, v = 4 * u * (1 - u); p.y -= e * s * 0.42 * c.h * v; const g = Math.exp(-((Math.min(u, 1 - u) / 0.12) ** 2)); p.sy -= 0.16 * e * g; p.sx += 0.13 * e * g; p.rot += e * c.lean * 9 * Math.sin(Math.floor(t * f + c.a) * Math.PI + u * Math.PI); },
    // On the beat of the music (m.bpm, first beat at m.t). Four ways: bounce, twist, sway, jump and turn.
    dance(p, s, e, c, t, m) { const q = ((t - m.t0) * m.bpm) / 60 + c.late, u = ((q % 1) + 1) % 1, i = Math.floor(q), v = 4 * u * (1 - u), g = Math.exp(-((Math.min(u, 1 - u) / 0.14) ** 2)), side = i % 2 ? -1 : 1;
      if (c.style === 0) { p.y -= e * s * 0.34 * v; p.sy -= 0.15 * e * g; p.sx += 0.12 * e * g; } else if (c.style === 1) { p.rot += e * 17 * side * (2 * smooth(u * 2.2) - 1); p.y -= e * s * 0.12 * v; }
      else if (c.style === 2) { p.x += e * s * 0.17 * Math.sin(q * Math.PI); p.rot += e * 12 * Math.sin(q * Math.PI); p.y -= e * s * 0.1 * v; } else { p.y -= e * s * 0.5 * v * (i % 2 ? 1 : 0.35); p.rot += i % 4 === 1 ? e * 360 * smooth(u) : 0; p.sy -= 0.14 * e * g; } },
    sway(p, s, e, c, t, m) { const q = (t - m.t0) * (m.speed ?? 2.2) + (m.step ?? 0) * c.j; p.x += e * s * 0.13 * Math.sin(q); p.rot += e * (m.amp ?? 11) * Math.sin(q); p.open = mix(p.open, 0, e * (m.eyes === false ? 0 : 1)); },
    sleep(p, s, e, c, t) { p.open = mix(p.open, 0, clamp(e * 1.6)); p.sy += e * (0.045 * Math.sin(t * 2 + c.a * 1.5) - 0.07); p.sx += e * 0.05; p.rot += e * c.lean * 8; },
    look(p, s, e, c, t, m) { const dx = m.x - p.x, dy = m.y - p.y, l = Math.hypot(dx, dy) || 1; p.gx = mix(p.gx, (dx / l) * 1.6, e); p.gy = mix(p.gy, (dy / l) * 1.6, e); },
    search(p, s, e, c, t) { const k = Math.floor(t * 2.6 * c.f + c.a * 5), u = smooth(((t * 2.6 * c.f + c.a * 5) % 1) * 3); p.gx = mix(p.gx, 2 * (mix(rnd(k - 1, 66 + c.j), rnd(k, 66 + c.j), u) - 0.5) * 2, e); p.x += e * s * 0.1 * Math.sin(t * 5 * c.f + c.a * 9); },
    still() {},
  };
  // Short things on top. d: seconds since it began for this one.
  const ACT = {
    wave(p, s, d, g) { const u = d / (g.d ?? 0.34); if (u > 0 && u < 1) { p.y -= s * (g.h ?? 0.7) * Math.sin(Math.PI * u); p.sy += 0.12 * Math.sin(Math.PI * u); } },
    bump(p, s, d, g) { if (d > 0 && d < 1.4) { const k = Math.exp(-5 * d) * Math.cos(d * 17); p.x += s * 0.2 * k; p.rot += 16 * k; p.sx -= 0.16 * Math.exp(-9 * d); } },
    nod(p, s, d, g) { const u = d / (g.d ?? 0.55); if (u > 0 && u < 1) { p.sy -= 0.2 * Math.sin(Math.PI * u); p.rot += 9 * Math.sin(Math.PI * u); } },
  };
  function build(C, bpm) {
    const n = C.list.length, cols = dark ? C.colors.dark : C.colors.light, S = { n, C, bpm };
    S.char = [...Array(n)].map((_, i) => ({ j: i, a: rnd(i, 51), f: mix(0.75, 1.3, rnd(i, 52)), h: mix(0.55, 1.25, rnd(i, 53)), lean: rnd(i, 54) * 2 - 1, style: Math.floor(rnd(i, 55) * 4), late: rnd(i, 56) < 0.12 ? 0.12 : 0 }));
    S.col = C.list.map(([, c]) => cols[c]); S.eye = S.col.map((c) => (lum(c) > 0.42 ? '#1d0a33' : '#ffffff')); S.name = C.list.map(([s]) => C.shapes[s]); S.wide = S.name.map((s) => (s === 'pill' ? 1.25 : 1)); S.flat = S.name.map((s) => (s === 'pill' ? 0.72 : 1));
    S.unit = S.name.map((s, i) => Shapes.outline(s, 100 * S.wide[i], 100 * S.wide[i] * S.flat[i])); S.line = Shapes.outline('pill', 100, 5.5);
    const hue = [...Array(n).keys()].sort((a, b) => C.list[a][1] - C.list[b][1] || C.list[a][0] - C.list[b][0] || a - b), mixd = [...Array(n).keys()].sort((a, b) => rnd(a, 57) - rnd(b, 57));
    const order = (who, o) => { const set = new Set(who), src = Array.isArray(o) ? o : o === 'hue' ? hue : o === 'mix' ? mixd : null; return src ? src.filter((i) => set.has(i)) : who; };
    S.track = [...Array(n)].map(() => []);
    for (const m of C.moves) {
      const who = order(ids(m.who, n), m.sort), T = m.at === undefined ? -99 : when(m.at); if (m.passed) m.passed.forEach((p) => (p.t = when(p.at)));
      const rank = who.map((i, j) => [m.stagger === 'random' ? rnd(i, 58) : j, i, j]).sort((a, b) => a[0] - b[0]);
      rank.forEach(([, i, j], k) => S.track[i].push({ m, j, n: who.length, f: FORM[m.form], t: T + ((m.by ?? 0) * k) / Math.max(1, who.length - 1), w: m.w ?? 8, z: m.damp ?? 0.8, hop: m.hop ?? 0 }));
      if (m.sound) CUES[m.sound].push(T);
    }
    S.track.forEach((k) => k.sort((a, b) => a.t - b.t));
    S.moods = (C.moods || []).map((m) => ({ ...m, set: new Set(ids(m.who, n)), t: m.at === undefined ? -99 : when(m.at), z: m.until ? when(m.until) : 1e9, bpm, t0: m.t0 !== undefined ? when(m.t0) : m.at === undefined ? 0 : when(m.at) }));
    S.acts = (C.acts || []).map((g) => ({ ...g, who: order(ids(g.who, n), g.sort), t: when(g.at) })); S.acts.forEach((g) => { g.rank = new Map(g.who.map((i, j) => [i, j])); });
    S.fades = (C.fades || []).map((g) => ({ ...g, set: new Set(ids(g.who, n)), t: when(g.at) }));
    return S;
  }
  // Pose of one at time t: { x, y, s, line, rot, sx, sy, open, gx, gy }.
  function pose(S, i, t) {
    const c = S.char[i]; let x = 0, y = 0, s = 0, line = 0, lift = 0, tilt = 0;
    S.track[i].forEach((k, q) => {
      if (q && t < k.t) return; const f = k.f(k.m, k.j, k.n, t), u = q ? step(t - k.t, k.w, k.z) : 1, L = f[3] ? 1 : 0;
      if (q && k.hop && u < 0.995) { const d = clamp((t - k.t) / (3.4 / k.w)), h = Math.abs(Math.sin(d * Math.PI * (k.hop === 1 ? 1 : 2 + (i % 2)))) * (1 - d * 0.6); lift += k.hop * h * (40 + 30 * c.h); tilt += c.lean * 26 * Math.sin(d * TAU) * (1 - d); }
      const s0 = s; x = mix(x, f[0], u); y = mix(y, f[1], u); s = mix(s, f[2], u); line = L && s0 < 10 ? 1 : mix(line, L, q ? clamp(u) : 1);
    });
    const p = { x, y: y - lift, s: Math.max(0, s), line, rot: tilt, sx: 1, sy: 1, open: 1, gx: 0, gy: 0 };
    const b = ((t * 0.31 + c.a * 3.7) % 1) * 3.2; if (b < 0.13) p.open = Math.abs(b / 0.065 - 1);
    for (const m of S.moods) if (t > m.t && t < m.z + 0.5 && m.set.has(i)) { const e = (m.e ?? 1) * smooth((t - m.t) / (m.in ?? 0.4)) * (1 - smooth((t - m.z) / 0.35)); if (e > 0.002) MOOD[m.do](p, p.s, e, c, t, m); }
    for (const g of S.acts) if (g.rank.has(i)) ACT[g.do](p, p.s, t - g.t - g.rank.get(i) * (g.step ?? 0), g);
    return p;
  }
  // sq: squash about the feet.
  function draw(c, S, t, skip) {
    const P = [];
    for (let i = 0; i < S.n; i++) { if (skip.has(i)) continue; const p = pose(S, i, t); if (p.s < 1 || p.x < -p.s || p.x > 1280 + p.s || p.y < -p.s * 1.5 || p.y > 800 + p.s) continue; p.i = i; P.push(p); }
    for (const p of P) one(c, S, p, t);
    return P;
  }
  function one(c, S, p, t) {
    const { i } = p, k = p.s / 100; let col = S.col[i]; for (const f of S.fades) if (f.set.has(i) && t > f.t) { const u = smooth((t - f.t) / 0.45); col = mixHex(col, f.back ? S.col[i] : (typeof f.to === 'string' ? f.to : f.to[dark ? 'dark' : 'light']), u); }
    c.save(); c.translate(p.x, p.y + p.s * 0.5 * (1 - p.sy)); c.rotate((p.rot * Math.PI) / 180); c.scale(p.sx, p.sy);
    let U = S.unit[i]; const kx = p.line > 0.002 ? p.line : 0; if (kx) U = Shapes.blend([[U, 1 - kx], [S.line, kx]]);
    c.scale(k, k); Shapes.trace(c, U, p.s < 44 ? 3 : p.s < 120 ? 2 : 1); c.fillStyle = kx > 0.5 && S.C.lineColor ? (typeof S.C.lineColor === 'string' ? S.C.lineColor : S.C.lineColor[dark ? 'dark' : 'light']) : col; c.fill();
    if (kx < 0.4 && p.s > 15) Shapes.eyes(c, 100, { ink: S.eye[i], open: p.open, x: p.gx, y: p.gy, s: p.s < 40 ? 0.14 : 0.115, gap: 0.17 });
    c.restore();
  }
  return { build, pose, draw, one, ids };
})();

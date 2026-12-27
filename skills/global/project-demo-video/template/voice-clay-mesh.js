// Shapes for the "clay" look: every builder gives a mesh { p: [x, y, z, ...], n, c (tone per point), i } that voice-clay-gl.js puts into one buffer.
// Lengths are cm. Lumps are part of the shape (the outline is uneven, as from a hand), thumb marks are drawn by the renderer.
const CM = (() => {
  const S = Math.sin, C = Math.cos, TAU = 6.283185307;
  const hash = (x, y, z, s) => { const v = S(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y, z, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a, b, k) => a + (b - a) * k, h = (i, j, k) => hash(X + i, Y + j, Z + k, s);
    return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1; };

  // Smooth normals from the triangles; points that lie on each other (seams, poles) share theirs.
  function normals(m) {
    const n = new Float64Array(m.p.length), p = m.p;
    for (let k = 0; k < m.i.length; k += 3) { const [a, b, c] = [m.i[k] * 3, m.i[k + 1] * 3, m.i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const q of [a, b, c]) for (let j = 0; j < 3; j++) n[q + j] += N[j]; }
    const at = new Map(); for (let k = 0; k < p.length; k += 3) { const key = `${Math.round(p[k] * 500)},${Math.round(p[k + 1] * 500)},${Math.round(p[k + 2] * 500)}`, q = at.get(key); if (q) q.push(k); else at.set(key, [k]); }
    for (const q of at.values()) { let s = [0, 0, 0]; for (const k of q) for (let j = 0; j < 3; j++) s[j] += n[k + j]; const l = Math.hypot(...s) || 1; for (const k of q) for (let j = 0; j < 3; j++) n[k + j] = s[j] / l; }
    m.n = Array.from(n); return m;
  }
  // Uneven by "a" cm, "f" lumps per cm.
  function lump(m, a = 0.1, f = 0.35, s = 0) { if (!m.n) normals(m); if (!a) return m; const p = m.p; for (let k = 0; k < p.length; k += 3) { const d = a * (noise(p[k] * f + s, p[k + 1] * f, p[k + 2] * f, s) + 0.4 * noise(p[k] * f * 2.7, p[k + 1] * f * 2.7 + s, p[k + 2] * f * 2.7, s + 1)); for (let j = 0; j < 3; j++) p[k + j] += m.n[k + j] * d; } return normals(m); }
  const grid = (nu, nv, f, back) => { const m = { p: [], i: [] }; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) m.p.push(...f(u / nu, v / nv)); const w = nu + 1; for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * w + u; back ? m.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) : m.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } return m; };

  const M = {
    noise, normals, lump, grid,
    // Rounded box, centred. r: radius of all edges.
    box(w, h, d, r = 0.4, o = {}) {
      const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H); const ax = (k) => { const a = [], n = 4, m = Math.max(2, Math.min(o.sub ?? 14, Math.ceil((2 * (H[k] - r)) / (o.cell ?? 1.6)))); for (let i = 0; i <= n; i++) a.push(-H[k] + (r * i) / n); for (let i = 1; i < m; i++) a.push(mix(-H[k] + r, H[k] - r, i / m)); for (let i = 0; i <= n; i++) a.push(H[k] - r + r * (i / n)); return a; };
      const A = [0, 1, 2].map(ax), m = { p: [], i: [] };
      for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { const [u, v] = [(f + 1) % 3, (f + 2) % 3], U = A[u], V = A[v], base = m.p.length / 3;
        for (const y of V) for (const x of U) { const q = []; q[f] = s * H[f]; q[u] = x; q[v] = y; const c = q.map((e, k) => Math.max(-H[k] + r, Math.min(H[k] - r, e))), e = q.map((x, k) => x - c[k]), l = Math.hypot(...e) || 1; m.p.push(...c.map((x, k) => x + (e[k] / l) * r)); }
        const W = U.length; for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = base + j * W + i; s > 0 ? m.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) : m.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } }
      return lump(m, o.lump ?? Math.min(0.16, r * 0.3), o.f ?? 0.3, o.seed ?? 0);
    },
    // Turned on a wheel: points [radius, y] from the foot up, smoothed. sx, sz squeeze it.
    lathe(pts, o = {}) {
      const n = o.seg ?? 30, k = o.steps ?? 5, P = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let j = 0; j < k; j++) { const t = j / k, h = (e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t); P.push(o.hard ? [mix(b[0], c[0], t), mix(b[1], c[1], t)] : [Math.max(0, h(0)), h(1)]); } } P.push(pts.at(-1));
      return lump(grid(n, P.length - 1, (u, v) => { const [r, y] = P[Math.round(v * (P.length - 1))]; return [S(u * TAU) * r * (o.sx ?? 1), y, C(u * TAU) * r * (o.sz ?? 1)]; }, 1), o.lump ?? 0.08, o.f ?? 0.4, o.seed ?? 0);
    },
    ball(rx, ry = rx, rz = rx, o = {}) { const n = o.seg ?? 24, h = o.rows ?? 16; return lump(grid(n, h, (u, v) => { const a = v * Math.PI; return [S(u * TAU) * S(a) * rx, -C(a) * ry, C(u * TAU) * S(a) * rz]; }, 1), o.lump ?? Math.min(rx, ry, rz) * 0.05, o.f ?? 0.9 / Math.max(rx, ry), o.seed ?? 0); },
    // A roll of clay with round ends along points [x, y, z]; r a number or a function of 0..1.
    roll(pts, r, o = {}) {
      const k = o.steps ?? 6, R = typeof r === 'function' ? r : () => r, P = []; for (let i = 0; i < pts.length - 1; i++) { const q = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let j = 0; j < k; j++) { const t = j / k; P.push([0, 1, 2].map((e) => 0.5 * (2 * q[1][e] + (q[2][e] - q[0][e]) * t + (2 * q[0][e] - 5 * q[1][e] + 4 * q[2][e] - q[3][e]) * t * t + (3 * q[1][e] - q[0][e] - 3 * q[2][e] + q[3][e]) * t * t * t))); } } P.push(pts.at(-1));
      const L = P.length, T = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(L - 1, i + 1)], d = b.map((v, e) => v - a[e]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); }), rows = [], caps = o.caps ?? 4;
      let U = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
      const F = T.map((d) => { const s = nz(X(d, U)); U = X(s, d); return [s, U]; }); const ring = (i, k0, off) => rows.push([P[i].map((v, e) => v + T[i][e] * off), F[i], k0]);
      for (let c = 0; c < caps; c++) { const a = (c / caps) * TAU / 4; ring(0, R(0) * S(a), -R(0) * C(a)); } for (let i = 0; i < L; i++) ring(i, R(i / (L - 1)), 0); for (let c = caps - 1; c >= 0; c--) { const a = (c / caps) * TAU / 4; ring(L - 1, R(1) * S(a), R(1) * C(a)); }
      return lump(grid(o.seg ?? 12, rows.length - 1, (u, v) => { const [q, [a, b], rr] = rows[Math.round(v * (rows.length - 1))], c = C(-u * TAU) * rr, s = S(-u * TAU) * rr; return [0, 1, 2].map((e) => q[e] + a[e] * c + b[e] * s); }, 1), o.lump ?? 0.03, o.f ?? 0.8, o.seed ?? 0);
    },
    ring(R, r, o = {}) { return lump(grid(o.seg ?? 40, 12, (u, v) => { const a = u * TAU, b = -v * TAU; return [C(a) * (R + r * C(b)), S(a) * (R + r * C(b)), r * S(b) * (o.flat ?? 1)]; }), o.lump ?? r * 0.06, o.f ?? 0.6, o.seed ?? 0); },
    // A flat plate for a picture or a sign, seen from +z. The renderer rounds its corners.
    plate(w, h) { const m = grid(1, 1, (u, v) => [(u - 0.5) * w, (0.5 - v) * h, 0]); m.n = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; return m; },
    // Several meshes as one part: [mesh, { x, y, z, rx, ry, rz (degrees), s, sx, sy, sz, tone }].
    join(list) {
      const m = { p: [], n: [], c: [], i: [] };
      for (const [a, o = {}] of list) { const T = CM.mat(o), b = m.p.length / 3; for (let k = 0; k < a.p.length; k += 3) { const [x, y, z] = [a.p[k], a.p[k + 1], a.p[k + 2]]; for (let j = 0; j < 3; j++) m.p.push(T[j] * x + T[j + 3] * y + T[j + 6] * z + T[j + 9]); m.c.push((a.c?.[k / 3] ?? 0) + (o.tone ?? 0)); } for (const i of a.i) m.i.push(i + b); }
      return normals(m);
    },
    // Columns of a turn (first z, then x, then y) with size and place: 12 numbers.
    mat(o) {
      const a = rad(o.ry ?? 0), b = rad(o.rx ?? 0), c = rad(o.rz ?? 0), [sa, ca, sb, cb, sc, cc] = [S(a), C(a), S(b), C(b), S(c), C(c)], s = o.s ?? 1, X = (o.sx ?? 1) * s, Y = (o.sy ?? 1) * s, Z = (o.sz ?? 1) * s;
      return [(ca * cc + sa * sb * sc) * X, cb * sc * X, (-sa * cc + ca * sb * sc) * X, (-ca * sc + sa * sb * cc) * Y, cb * cc * Y, (sa * sc + ca * sb * cc) * Y, sa * cb * Z, -sb * Z, ca * cb * Z, o.x ?? 0, o.y ?? 0, o.z ?? 0];
    },
    mul(A, B) { const R = []; for (let c = 0; c < 4; c++) for (let j = 0; j < 3; j++) R.push(A[j] * B[c * 3] + A[j + 3] * B[c * 3 + 1] + A[j + 6] * B[c * 3 + 2] + (c === 3 ? A[j + 9] : 0)); return R; },
    point: (A, [x, y, z]) => [0, 1, 2].map((j) => A[j] * x + A[j + 3] * y + A[j + 6] * z + A[j + 9]),
    // A roll of length 1 along y, stretched from a to b: arms, legs, strings.
    span(a, b, r = 1) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1e-3, y = d.map((v) => v / l), h = Math.abs(y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let x = [y[1] * h[2] - y[2] * h[1], y[2] * h[0] - y[0] * h[2], y[0] * h[1] - y[1] * h[0]]; const n = Math.hypot(...x); x = x.map((v) => v / n); const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return [...x.map((v) => v * r), ...d, ...z.map((v) => v * r), ...a]; },
  };
  return M;
})();

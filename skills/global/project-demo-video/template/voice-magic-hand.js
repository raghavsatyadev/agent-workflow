// Gloves of the "magic" look. A glove is one smooth body around the bones of a hand, made once for every pose; between two poses the bones move and bend the body, and at rest
// it is exactly the made one. Hand space: the wrist is 0, fingers point to +y, the palm looks to +z, the thumb is at +x (a right hand; the left one is its mirror). Lengths are cm.
const MAGIC_HAND = (() => {
  const S = Math.sin, C = Math.cos, D = Math.PI / 180, nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Index, middle, ring, little finger: root, lengths and thickness. Then the thumb.
  const ROOT = [[2.75, 7.9, 0], [0.95, 8.4, 0.05], [-0.9, 8.1, 0], [-2.65, 7.2, -0.1], [2.5, 2.7, 0.7]], LEN = [[3.0, 2.1, 1.5], [3.4, 2.4, 1.6], [3.1, 2.2, 1.5], [2.4, 1.7, 1.3], [3.1, 2.3, 1.5]], THICK = [[1.12, 1.05, 1.0, 0.94], [1.15, 1.08, 1.02, 0.96], [1.12, 1.05, 1.0, 0.94], [1.02, 0.96, 0.92, 0.86], [1.4, 1.2, 1.12, 1.02]];
  // f: per finger [to the side, bend 1, bend 2, bend 3] in degrees; t: directions of the three parts of the thumb.
  const POSE = {
    open: { f: [[13, 2, 7, 6], [3, 0, 5, 5], [-8, 2, 7, 6], [-21, 4, 9, 8]], t: [[0.84, 0.5, 0.2], [0.72, 0.69, 0.05], [0.6, 0.8, -0.05]] },
    relax: { f: [[6, 16, 26, 16], [1, 22, 30, 18], [-5, 26, 33, 20], [-13, 26, 32, 20]], t: [[0.62, 0.68, 0.4], [0.42, 0.86, 0.3], [0.25, 0.93, 0.25]] },
    pinch: { f: [[0, 50, 50, 18], [2, 34, 34, 16], [-6, 22, 26, 14], [-17, 10, 18, 12]], t: [[0.3, 0.5, 0.81], [0.05, 0.72, 0.69], [-0.12, 0.88, 0.46]] },
    grip: { f: [[5, -5, 2, 2], [1, -5, 2, 2], [-3, -5, 2, 2], [-8, -5, 2, 2]], t: [[0.25, 0.42, 0.87], [-0.12, 0.98, -0.10], [-0.28, 0.94, -0.22]] },
    point: { f: [[2, 2, 5, 4], [2, 78, 96, 58], [-1, 80, 96, 58], [-4, 80, 94, 56]], t: [[0.32, 0.55, 0.77], [-0.42, 0.62, 0.66], [-0.86, 0.4, 0.3]] },
    fist: { f: [[3, 78, 96, 58], [1, 80, 96, 58], [-1, 80, 96, 58], [-4, 80, 94, 56]], t: [[0.32, 0.55, 0.77], [-0.42, 0.62, 0.66], [-0.86, 0.4, 0.3]] },
  };
  const mixP = (a, b, k) => ({ f: a.f.map((r, i) => r.map((v, j) => v + (b.f[i][j] - v) * k)), t: a.t.map((r, i) => nz(r.map((v, j) => v + (b.t[i][j] - v) * k))) });
  // Bones: { o: start, m: [side, along, up], l }, five fingers of three.
  function bones(p) {
    const out = []; ROOT.forEach((r, d) => { let o = [...r]; const side = d < 4 ? [C(p.f[d][0] * D), -S(p.f[d][0] * D), 0] : [0.55, -0.35, -0.75], lie = d < 4 ? [S(p.f[d][0] * D), C(p.f[d][0] * D), 0] : null; let a = 0;
      for (let j = 0; j < 3; j++) { let y; if (d < 4) { a += p.f[d][j + 1] * D; y = [lie[0] * C(a), lie[1] * C(a), S(a)]; } else y = p.t[j]; let x = d < 4 ? side : nz(side.map((v, i) => v - y[i] * (side[0] * y[0] + side[1] * y[1] + side[2] * y[2]))); out.push({ o, m: [x, y, X(x, y)], l: LEN[d][j] }); o = o.map((v, i) => v + y[i] * LEN[d][j]); } });
    return out;
  }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const cap = (p, q) => { const ax = p[0] - q.a[0], ay = p[1] - q.a[1], az = p[2] - q.a[2], h = Math.min(1, Math.max(0, (ax * q.d[0] + ay * q.d[1] + az * q.d[2]) / q.dd)), x = ax - q.d[0] * h, y = ay - q.d[1] * h, z = az - q.d[2] * h; return Math.sqrt(x * x + y * y + z * z) - q.r0 - (q.r1 - q.r0) * h; };
  const mk = (a, b, r0, r1) => { const d = b.map((v, i) => v - a[i]); return { a, d, dd: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6, r0, r1 }; };
  const PALM = [mk([1.05, 1.1, 0], [2.5, 7.3, 0], 1.62, 1.3), mk([0.4, 1, 0], [0.9, 7.8, 0], 1.7, 1.35), mk([-0.4, 1, 0], [-0.85, 7.5, 0], 1.7, 1.3), mk([-1.05, 1.1, 0], [-2.4, 6.6, 0], 1.6, 1.25), mk([0, 1.2, 0], [0, -2.2, 0], 2.05, 2.2), mk([1.0, 1.8, 0.5], [2.4, 3.3, 0.8], 1.7, 1.45)];
  function body(p) {
    const B = bones(p), F = B.map((b, i) => mk(b.o, b.o.map((v, k) => v + b.m[1][k] * b.l), THICK[(i / 3) | 0][i % 3], THICK[(i / 3) | 0][(i % 3) + 1]));
    const f = (q) => { let pa = 1e9; for (const c of PALM) pa = pa > 1e8 ? cap(q, c) : smin(pa, cap(q, c), 1.1); let r = 1e9; for (let d = 0; d < 5; d++) { const a = cap(q, F[d * 3]), b = cap(q, F[d * 3 + 1]), c = cap(q, F[d * 3 + 2]), g = smin(smin(a, b, 0.1), c, 0.1), w = smin(smin(pa, a, d === 4 ? 1.3 : 0.8), g, 0.12); r = d ? smin(r, w, 0.26) : w; } return r; };
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of [...F, ...PALM]) for (let k = 0; k < 3; k++) for (const e of [c.a[k], c.a[k] + c.d[k]]) { lo[k] = Math.min(lo[k], e - 2.9); hi[k] = Math.max(hi[k], e + 2.9); }
    const h = 0.2, N = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 1), [nx, ny, nz1] = N, G = new Float32Array(nx * ny * nz1), id = new Int32Array(nx * ny * nz1).fill(-1), at = (x, y, z) => x + nx * (y + ny * z), P = [], I = [], q = [0, 0, 0];
    for (let z = 0; z < nz1; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx;) { q[0] = lo[0] + x * h; q[1] = lo[1] + y * h; q[2] = lo[2] + z * h; const v = f(q), s = Math.max(1, Math.min(nx - x, Math.floor(Math.abs(v) / h - 0.5))); for (let j = 0; j < s; j++) G[at(x + j, y, z)] = v; x += s; }   // Far from the surface whole steps are skipped.
    const cor = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let z = 0; z < nz1 - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const v = cor.map((c) => G[at(x + c[0], y + c[1], z + c[2])]); let m = 0; for (let k = 0; k < 8; k++) if (v[k] < 0) m |= 1 << k; if (!m || m === 255) continue; let s = [0, 0, 0], n = 0; for (const [a, b] of ed) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); for (let k = 0; k < 3; k++) s[k] += cor[a][k] + (cor[b][k] - cor[a][k]) * t; n++; } id[at(x, y, z)] = P.length / 3; P.push(lo[0] + (x + s[0] / n) * h, lo[1] + (y + s[1] / n) * h, lo[2] + (z + s[2] / n) * h); }
    for (let z = 1; z < nz1 - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const v = G[at(x, y, z)] < 0; for (const [a, b, c] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { if (v === G[at(x + a[0], y + a[1], z + a[2])] < 0) continue; const e = (i, j) => id[at(x - i * b[0] - j * c[0], y - i * b[1] - j * c[1], z - i * b[2] - j * c[2])], k = [e(0, 0), e(1, 0), e(1, 1), e(0, 1)]; if (Math.min(...k) < 0) continue; I.push(k[0], k[1], k[2], k[0], k[2], k[3]); } }
    const n = P.length / 3, Q = new Float32Array(P), M = new Float32Array(P.length), grad = (p0) => { const e = 0.06, g = [0, 1, 2].map((k) => { const a = [...p0], b = [...p0]; a[k] += e; b[k] -= e; return f(a) - f(b); }); return nz(g); };
    for (let i = 0; i < n; i++) { let p0 = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]]; let g = grad(p0); const v = f(p0); p0 = p0.map((c, k) => c - g[k] * v); g = grad(p0); Q.set(p0, i * 3); M.set(g, i * 3); }
    // Which bones pull a point: those of its own finger, and the palm (15).
    const wi = new Uint8Array(n * 4), ww = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const p0 = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]], ds = F.map((c) => cap(p0, c)); let pa = 1e9; for (const c of PALM) pa = Math.min(pa, cap(p0, c)); let d = 0; for (let k = 1; k < 5; k++) if (Math.min(ds[k * 3], ds[k * 3 + 1], ds[k * 3 + 2]) < Math.min(ds[d * 3], ds[d * 3 + 1], ds[d * 3 + 2])) d = k; const L = [d * 3, d * 3 + 1, d * 3 + 2, 15], v = [ds[d * 3], ds[d * 3 + 1], ds[d * 3 + 2], pa], m = Math.min(...v), w = v.map((x) => Math.exp(-(x - m) * 5)), s = w.reduce((a, b) => a + b); for (let k = 0; k < 4; k++) { wi[i * 4 + k] = L[k]; ww[i * 4 + k] = w[k] / s; } }
    return { n, p: Q, m: M, i: new Uint32Array(I), wi, ww, B };
  }
  const made = {}, get = (k) => (made[k] ||= body(POSE[k]));
  // Writes the glove at "from" -> "to" (k 0 to 1) into v (8 numbers a point), bent by "add" degrees per finger. Returns the mesh, for its triangles.
  function write(v, o, id, mir, from, to, k, add) {
    const T = get(k < 0.5 ? from : to), plain = (k <= 0 || k >= 1 || from === to) && !add, s = mir ? -1 : 1; let L = null;
    if (!plain) { const p = mixP(POSE[from], POSE[to], from === to ? 0 : smooth(k)); if (add) p.f = p.f.map((r, i) => r.map((x, j) => x + (j ? add[i] || 0 : 0))); L = bones(p).map((b, i) => { const a = T.B[i], R = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R.push(b.m[0][r] * a.m[0][c] + b.m[1][r] * a.m[1][c] + b.m[2][r] * a.m[2][c]); for (let r = 0; r < 3; r++) R.push(b.o[r] - R[r] * a.o[0] - R[r + 3] * a.o[1] - R[r + 6] * a.o[2]); return R; }); L.push([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]); }
    for (let i = 0; i < T.n; i++) { let x = T.p[i * 3], y = T.p[i * 3 + 1], z = T.p[i * 3 + 2], a = T.m[i * 3], b = T.m[i * 3 + 1], c = T.m[i * 3 + 2]; if (L) { let X1 = 0, Y1 = 0, Z1 = 0, A = 0, B1 = 0, C1 = 0; for (let j = 0; j < 4; j++) { const w = T.ww[i * 4 + j]; if (w < 0.004) continue; const m = L[T.wi[i * 4 + j]]; X1 += w * (m[0] * x + m[3] * y + m[6] * z + m[9]); Y1 += w * (m[1] * x + m[4] * y + m[7] * z + m[10]); Z1 += w * (m[2] * x + m[5] * y + m[8] * z + m[11]); A += w * (m[0] * a + m[3] * b + m[6] * c); B1 += w * (m[1] * a + m[4] * b + m[7] * c); C1 += w * (m[2] * a + m[5] * b + m[8] * c); } x = X1; y = Y1; z = Z1; a = A; b = B1; c = C1; }
      const j = o + i * 8; v[j] = x * s; v[j + 1] = y; v[j + 2] = z; v[j + 3] = a * s; v[j + 4] = b; v[j + 5] = c; v[j + 6] = 0; v[j + 7] = id; }
    return T;
  }
  return { POSE, get, write };
})();

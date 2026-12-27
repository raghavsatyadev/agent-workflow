// Silk and velvet of the "magic" look. The silk is simulated once, in fixed steps from a fixed start, and kept as frames, so the same time always gives the same cloth.
// silk({ n, size, from, to, pins: [{ grab: [u, v], at(t) -> [x, y, z] or null }], boxes, start }): a square of n x n points. A pin holds the points near "grab" (0 to 1); null lets go.
// "part" (cm/s2, until "partTo") keeps the front and the back half apart, so that they fall on both sides of a thing.
// Held by one pin it starts as a hanging bundle, by two as a sheet over a line between them. "start" goes on from the "end" of another one.
const MAGIC_SILK = (() => {
  function sim(o) {
    const n = o.n ?? 45, N = n * n, L = o.size / (n - 1), P = new Float32Array(N * 3), Q = new Float32Array(N * 3), h = 1 / 240, its = o.its ?? 5, pins = o.pins.map((p) => ({ ...p, held: false })), t0 = o.from - (o.pre ?? 0), [gu, gv] = pins[0].grab, first = pins[0].at(t0), other = pins[1]?.at(t0);
    if (o.start) { P.set(o.start); Q.set(o.start); } else if (other) { const [a, b] = pins, U = b.grab[0] - a.grab[0]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3, u = (i / (n - 1) - a.grab[0]) / U, v = (j / (n - 1) - a.grab[1]) * o.size, w = 0.34 + 0.1 * Math.sin(u * 9 + 0.7); P[k] = first[0] + (other[0] - first[0]) * u; P[k + 1] = first[1] + (other[1] - first[1]) * u - Math.abs(v) * Math.sqrt(1 - w * w) - 6 * u * (1 - u); P[k + 2] = first[2] + (other[2] - first[2]) * u + v * w; Q.set(P.subarray(k, k + 3), k); } } else for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3, x = (i / (n - 1) - gu) * o.size, z = (j / (n - 1) - gv) * o.size, r = Math.hypot(x, z), a = Math.atan2(z, x), w = 0.42 + 0.1 * Math.sin(a * 5 + 0.6) + 0.06 * Math.sin(a * 9); P[k] = first[0] + x * w; P[k + 1] = first[1] - r * Math.sqrt(1 - w * w); P[k + 2] = first[2] + z * w; Q.set(P.subarray(k, k + 3), k); }
    const C = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * n + i; for (const [di, dj, s] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.7], [-1, 1, 0.7], [2, 0, 0.16], [0, 2, 0.16]]) if (i + di >= 0 && i + di < n && j + dj < n) C.push([a * 3, (a + dj * n + di) * 3, L * Math.hypot(di, dj), s, (i + (j % 2) * 3 + di * 7 + dj * 13) % 4]); }
    C.sort((a, b) => a[4] - b[4]); const m = C.length, A = new Int32Array(m), B1 = new Int32Array(m), R = new Float32Array(m), K = new Float32Array(m); C.forEach((c, i) => { A[i] = c[0]; B1[i] = c[1]; R[i] = c[2]; K[i] = c[3] * 0.5; });
    for (const p of pins) { const near = (p.near = []); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1) - p.grab[0], v = j / (n - 1) - p.grab[1], d = Math.hypot(u, v) * o.size; if (d < (p.hold ?? 1.3)) near.push([(j * n + i) * 3, u * o.size * 0.35, v * o.size * 0.35, d]); } }
    // Points inside a box go out by the nearest side, and rub on it: much on its top, a little on its faces. No point goes under the floor.
    const hit = (last) => {
      for (let k = 0; k < N * 3; k += 3) {
        for (const b of o.boxes || []) {
          const x = P[k] - b.x, y = P[k + 1] - b.y, z = P[k + 2] - b.z, r = b.r ?? 0.8, X = b.w / 2, Y = b.h / 2, Z = b.d / 2; if (x > X || x < -X || y > Y || y < -Y || z > Z || z < -Z) continue;
          const cx = Math.abs(x) - X + r, cy = Math.abs(y) - Y + r, l = cx > 0 && cy > 0 ? Math.hypot(cx, cy) : 0; if (l > r) continue;
          const px = X - Math.abs(x), py = Y - y, pz = Z - Math.abs(z); let e = 2, mu = o.rub ?? 0.1;
          if (l && r - l < pz) { const g = r / Math.max(l, 1e-3); P[k] = b.x + Math.sign(x) * (X - r + cx * g); P[k + 1] = b.y + Math.sign(y) * (Y - r + cy * g); e = -1; mu = o.grip ?? 0.8; }
          else if (py < px && py < pz + 0.2) { P[k + 1] = b.y + Y; e = 1; mu = o.grip ?? 0.8; } else if (px < pz) { P[k] = b.x + Math.sign(x) * X; e = 0; } else P[k + 2] = b.z + (Math.sign(Q[k + 2] - b.z) || 1) * Z;
          if (last) for (let i = 0; i < 3; i++) if (i !== e) P[k + i] += (Q[k + i] - P[k + i]) * mu;
        }
        if (P[k + 1] < 0.12) { P[k + 1] = 0.12; if (last) { P[k] += (Q[k] - P[k]) * 0.4; P[k + 2] += (Q[k + 2] - P[k + 2]) * 0.4; } }
      }
    };
    const F = [], steps = Math.round((o.to - t0) / h);
    for (let s = 0; s <= steps; s++) {
      const t = t0 + s * h, drag = 0.9975;
      if (s % 4 === 0 && t >= o.from - 1e-6) F.push(P.slice());
      for (let k = 0; k < N * 3; k += 3) { for (let e = 0; e < 3; e++) { const x = P[k + e], v = (x - Q[k + e]) * drag; Q[k + e] = x; P[k + e] = x + v + (e === 2 && t < (o.partTo ?? -1) ? (k / (3 * n) > (n - 1) * pins[0].grab[1] ? 1 : -1) * o.part * h * h : 0) + (e === 1 ? -981 * h * h * 0.62 : 0.0016 * Math.sin(t * 2.1 + P[k + 1] * 0.3 + e) * h * 60 * 0.1); } }
      for (const p of pins) { p.p = p.at(t); if (p.p && !p.held) { p.held = true; p.off = p.near.map(([k, x, z]) => (o.start ? [P[k] - p.p[0], P[k + 1] - p.p[1], P[k + 2] - p.p[2]] : [x, 0, z])); if (o.start) { const c = p.off.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)); p.off = p.off.map((q) => q.map((v, i) => (v - c[i]) * 0.55)); } } else if (!p.p) p.held = false; }
      const fix = () => { for (const p of pins) if (p.p) p.near.forEach(([k], i) => { for (let e = 0; e < 3; e++) P[k + e] = p.p[e] + p.off[i][e]; }); };
      for (let q = 0; q < its; q++) { for (let c = 0; c < m; c++) { const a = A[c], b = B1[c], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, g = ((d - R[c]) / d) * K[c]; if (K[c] < 0.1 && d > R[c]) continue; P[a] += x * g; P[a + 1] += y * g; P[a + 2] += z * g; P[b] -= x * g; P[b + 1] -= y * g; P[b + 2] -= z * g; } fix(); hit(q === its - 1); }
    }
    return { n, from: o.from, F, end: F.at(-1) };
  }
  // The cloth at time t, twice as fine as it was simulated, written into v (8 numbers a point).
  function write(S, t, v, o, id, up = 2) {
    const n = S.n, k = Math.min(S.F.length - 1.001, Math.max(0, (t - S.from) * 60)), a = S.F[k | 0], b = S.F[Math.min(S.F.length - 1, (k | 0) + 1)], f = k - (k | 0), M = (n - 1) * up + 1, G = (write.g ||= {}), T = (G[n] ||= new Float32Array(n * n * 3)); for (let i = 0; i < T.length; i++) T[i] = a[i] + (b[i] - a[i]) * f;
    for (const d of [3, n * 3]) { const O = (G['o' + n] ||= new Float32Array(n * n * 3)); O.set(T); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d === 3 ? i && i < n - 1 : j && j < n - 1) for (let k = (j * n + i) * 3, e = 0; e < 3; e++, k++) T[k] = 0.5 * O[k] + 0.25 * (O[k - d] + O[k + d]); }   // Irons out the smallest waves of the simulation.
    const cr = (p0, p1, p2, p3, x) => 0.5 * (2 * p1 + (p2 - p0) * x + (2 * p0 - 5 * p1 + 4 * p2 - p3) * x * x + (3 * p1 - p0 - 3 * p2 + p3) * x * x * x), H = (G['h' + n] ||= new Float32Array(M * n * 3)), V = (G['v' + n] ||= new Float32Array(M * M * 3)), cl = (i) => Math.max(0, Math.min(n - 1, i));
    for (let j = 0; j < n; j++) for (let i = 0; i < M; i++) { const c = (i / up) | 0, x = i / up - c; for (let e = 0; e < 3; e++) H[(j * M + i) * 3 + e] = x ? cr(T[(j * n + cl(c - 1)) * 3 + e], T[(j * n + c) * 3 + e], T[(j * n + cl(c + 1)) * 3 + e], T[(j * n + cl(c + 2)) * 3 + e], x) : T[(j * n + c) * 3 + e]; }
    for (let j = 0; j < M; j++) { const c = (j / up) | 0, x = j / up - c; for (let i = 0; i < M; i++) for (let e = 0; e < 3; e++) V[(j * M + i) * 3 + e] = x ? cr(H[(cl(c - 1) * M + i) * 3 + e], H[(c * M + i) * 3 + e], H[(cl(c + 1) * M + i) * 3 + e], H[(cl(c + 2) * M + i) * 3 + e], x) : H[(c * M + i) * 3 + e]; }
    grid(V, M, M, v, o, id); return M;
  }
  // Points of a grid with smooth normals.
  function grid(V, w, h, v, o, id) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 3, l = (j * w + Math.max(0, i - 1)) * 3, r = (j * w + Math.min(w - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * w + i) * 3, d = (Math.min(h - 1, j + 1) * w + i) * 3, ax = V[r] - V[l], ay = V[r + 1] - V[l + 1], az = V[r + 2] - V[l + 2], bx = V[d] - V[u], by1 = V[d + 1] - V[u + 1], bz = V[d + 2] - V[u + 2]; let nx = ay * bz - az * by1, ny = az * bx - ax * bz, nz = ax * by1 - ay * bx; const q = Math.hypot(nx, ny, nz) || 1, p = o + (j * w + i) * 8; v[p] = V[k]; v[p + 1] = V[k + 1]; v[p + 2] = V[k + 2]; v[p + 3] = nx / q; v[p + 4] = ny / q; v[p + 5] = nz / q; v[p + 6] = 0; v[p + 7] = id; }
  }
  const tris = (w, h) => (tris[w + '_' + h] ||= (() => { const I = new Uint32Array((w - 1) * (h - 1) * 6); let c = 0; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.set([a, a + 1, a + w, a + 1, a + w + 1, a + w], c); c += 6; } return I; })());
  return { sim, write, grid, tris };
})();

// Outlines for the "shapes" look: Material 3 Expressive shapes that turn into one another. Loaded before voice-shapes.js, also usable alone.
// Every shape is a function of the same 360 steps around its centre, so a morph is the mix of two outlines, point by point, and can never cross itself.
const Shapes = (() => {
  const N = 360, TAU = Math.PI * 2, sup = (n) => (a) => (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (-1 / n);
  // Radius of a polygon given by its corners, seen from the centre.
  const poly = (P) => (a) => { const [dx, dy] = [Math.cos(a), Math.sin(a)]; let best = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], ex = x2 - x1, ey = y2 - y1, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const r = (x1 * ey - y1 * ex) / d, s = (x1 * dy - y1 * dx) / d; if (r > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.max(best, r); } return best; };
  const ngon = (n, turn = -90) => poly([...Array(n)].map((_, i) => { const a = (i / n) * TAU + (turn * Math.PI) / 180; return [Math.cos(a), Math.sin(a)]; }));
  const star = (n, inner) => poly([...Array(2 * n)].map((_, i) => { const a = (i / (2 * n)) * TAU - Math.PI / 2, r = i % 2 ? inner : 1; return [r * Math.cos(a), r * Math.sin(a)]; }));
  // n round leaves: circles of radius q whose centres lie d away.
  const leaves = (n, d, q) => (a) => { let r = 0; for (let i = 0; i < n; i++) { const f = a - (i / n) * TAU + Math.PI / 2, u = q * q - (d * Math.sin(f)) ** 2; if (u > 0) r = Math.max(r, d * Math.cos(f) + Math.sqrt(u)); } return Math.max(r, 0.35); };
  const wave = (n, k) => (a) => 1 + k * Math.cos(n * (a + Math.PI / 2));
  const heart = (() => { const P = []; for (let i = 0; i < 120; i++) { const u = (i / 120) * TAU; P.push([16 * Math.sin(u) ** 3 / 16, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16 - 0.05]); } return poly(P); })();
  // [radius over the angle, degrees of rounding]
  const DEF = {
    circle: [() => 1, 0], squircle: [sup(4.2), 0], cookie4: [wave(4, 0.115), 0], cookie6: [wave(6, 0.085), 0], cookie7: [wave(7, 0.075), 0], cookie9: [wave(9, 0.06), 0], cookie12: [wave(12, 0.045), 0],
    clover4: [(a) => leaves(4, 0.56, 0.5)(a + Math.PI / 4), 5], clover8: [leaves(8, 0.72, 0.31), 4], flower: [leaves(5, 0.6, 0.45), 6], sunny: [star(8, 0.76), 7], burst: [star(12, 0.76), 4], boom: [star(15, 0.62), 2.5],
    tri: [ngon(3), 17], pent: [ngon(5), 12], gem: [ngon(6), 10], diamond: [ngon(4), 12], heart: [heart, 5], shield: [poly([[-0.9, -0.85], [0.9, -0.85], [0.95, 0.1], [0, 1], [-0.95, 0.1]]), 13],
  };
  const UNIT = {};
  for (const [name, [f, soft]] of Object.entries(DEF)) {
    let R = [...Array(N)].map((_, i) => f((i / N) * TAU));
    for (let pass = 0; pass < (soft ? 3 : 0); pass++) R = R.map((_, i) => { let s = 0, w = 0; const m = Math.ceil(soft); for (let j = -m; j <= m; j++) { const k = Math.max(0, 1 - Math.abs(j) / (soft + 0.5)); s += k * R[(i + j + N) % N]; w += k; } return s / w; });
    let P = R.map((r, i) => [r * Math.cos((i / N) * TAU), r * Math.sin((i / N) * TAU)]);
    const [x0, x1, y0, y1] = [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1]))], k = 2 / Math.max(x1 - x0, y1 - y0);
    UNIT[name] = P.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k]);
  }
  // A box of w x h px with corner radius r (or [top, bottom]). Steps lie close together in the corners. "slant" pushes the top to the right.
  function box(w, h, r, slant = 0) {
    const out = new Array(N), Q = N / 4;
    for (let i = 0; i < N; i++) {
      const q = Math.floor(i / Q), u = (i - q * Q) / Q, vert = q % 2 === 0, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1, rr = Math.min(Array.isArray(r) ? r[sy < 0 ? 0 : 1] : r, w / 2, h / 2), X = w / 2 - rr, Y = h / 2 - rr;
      // Quarter q runs from one middle of a side to the next, clockwise from the right.
      let x, y; const a = vert ? [w / 2, 0] : [0, h / 2], c0 = 0.28, c1 = 0.72;
      if (u < c0) { const k = u / c0; [x, y] = vert ? [w / 2, Y * k] : [X * k, h / 2]; }
      else if (u > c1) { const k = (1 - u) / (1 - c1); [x, y] = vert ? [X * k, h / 2] : [w / 2, Y * k]; }
      else { const f = ((u - c0) / (c1 - c0)) * Math.PI / 2, g = vert ? f : Math.PI / 2 - f; [x, y] = [X + rr * Math.cos(g), Y + rr * Math.sin(g)]; }
      x *= sx; y *= sy; out[i] = [x - slant * (y / h), y];
    }
    return out;
  }
  // Outline of a shape in px, centred on 0, 0. name: a key of DEF, "pill", "rect" (radius r), "arch", "cup", "slant".
  function outline(name, w, h, r = 24) {
    if (name === 'pill') return box(w, h, 1e4);
    if (name === 'rect') return box(w, h, r);
    if (name === 'arch') return box(w, h, [1e4, 0.14 * Math.min(w, h)]);
    if (name === 'cup') return box(w, h, [0.09 * w, 0.42 * w]);
    if (name === 'slant') return box(w * 0.86, h, 0.2 * h, 0.28 * w);
    const U = UNIT[name]; if (!U) throw Error(`shapes: unknown shape "${name}"`);
    const a = w / 2, b = h / 2; return U.map(([x, y]) => [x * a, y * b]);
  }
  // keys: [[outline, weight], ...] whose weights add up to 1 (a spring may overshoot).
  const blend = (keys) => (keys.length === 1 ? keys[0][0] : keys[0][0].map((_, i) => { let x = 0, y = 0; for (const [P, k] of keys) { x += P[i][0] * k; y += P[i][1] * k; } return [x, y]; }));
  // Smooth path through the outline; "skip" takes every n-th point, enough for a small shape.
  function trace(c, P, skip = 1) {
    const n = Math.floor(P.length / skip), at = (i) => P[(i % n) * skip]; let p = at(0), q = at(1);
    c.beginPath(); c.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    for (let i = 1; i <= n; i++) { p = at(i); q = at(i + 1); c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    c.closePath();
  }
  // Two eyes. o: { open 0..1, lid 0..1 (tired), x, y (gaze -1..1), white, ink, body, s (size), gap }.
  function eyes(c, size, o) {
    const s = size * (o.s ?? 0.1), g = size * (o.gap ?? 0.17), cy = size * (o.cy ?? -0.06), open = Math.max(0, Math.min(1, o.open ?? 1));
    for (const d of [-1, 1]) {
      c.save(); c.translate(d * g + (o.x || 0) * size * 0.05, cy + (o.y || 0) * size * 0.05);
      if (open < 0.12) { c.strokeStyle = o.ink; c.lineWidth = s * 0.36; c.lineCap = 'round'; c.beginPath(); c.arc(0, -s * 0.35, s * 0.72, 0.35, Math.PI - 0.35); c.stroke(); c.restore(); continue; }
      if (o.white) {
        const lid = Math.max(0, Math.min(1, o.lid || 0)), H = s * 1.25 * open; c.beginPath(); c.ellipse(0, 0, s, H, 0, 0, TAU); c.save(); c.clip(); c.fillStyle = o.white; c.fillRect(-s, -H, 2 * s, 2 * H);
        c.fillStyle = o.ink; c.beginPath(); c.ellipse((o.x || 0) * s * 0.42, (o.y || 0) * s * 0.5 + lid * s * 0.32, s * 0.5, s * 0.56, 0, 0, TAU); c.fill();
        const L = -H + 2 * H * lid * 0.62; if (lid > 0) { c.fillStyle = o.shade; c.fillRect(-s, -H, 2 * s, L + H); c.strokeStyle = o.ink; c.lineWidth = s * 0.16; c.beginPath(); c.moveTo(-s, L); c.lineTo(s, L); c.stroke(); } c.restore();
      } else { c.fillStyle = o.ink; c.beginPath(); c.ellipse(0, 0, s * 0.62, s * 0.92 * open, 0, 0, TAU); c.fill(); }
      c.restore();
    }
  }
  return { N, names: Object.keys(DEF), outline, blend, trace, eyes };
})();

// Things for a "flatlay" table: C.spoon() is the actor (a wooden spoon with two upright cursors for eyes), C.bowl(), C.tag(), C.towel(), C.jar(), C.popcorn(). Loaded after voice-flatlay.js.
const FT = {
  // An outline [radius, y] with round corners, as many points as it needs.
  curve(pts, n = 6) { const P = []; for (let i = 0; i < pts.length - 1; i++) { const q = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let j = 0; j < n; j++) { const t = j / n; P.push([0, 1].map((e) => 0.5 * (2 * q[1][e] + (q[2][e] - q[0][e]) * t + (2 * q[0][e] - 5 * q[1][e] + 4 * q[2][e] - q[3][e]) * t * t + (3 * q[1][e] - q[0][e] - 3 * q[2][e] + q[3][e]) * t * t * t))); } } P.push(pts.at(-1)); return P.map(([r, y]) => [Math.max(0, r), y]); },
  disc: (R, y = 0, seg = 56) => CM.lathe([[R, y], [R * 0.66, y], [R * 0.33, y], [0, y]], { hard: 1, steps: 1, lump: 0, seg }),
  hoop: (R, r, seg = 64) => CM.lathe(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 2 * Math.PI; return [R + Math.cos(a) * r, Math.sin(a) * r]; }), { hard: 1, steps: 1, lump: 0, seg }),
  turned: (pts, seg = 64) => FP.flat(CM.lathe(pts, { hard: 1, steps: 1, lump: 0, seg }), 0.8),
  // A piece of popcorn: a few soft lumps around a small dark heart.
  corn(s, size = 1) { const n = 5 + Math.floor(rnd(s, 1) * 3), L = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(s, i) * 1.2, b = (rnd(s, i + 9) - 0.35) * 1.9, r = (0.48 + 0.26 * rnd(s, i + 20)) * size, d = 0.5 * size; L.push([CM.ball(r, r * (0.8 + 0.3 * rnd(s, i + 30)), r, { seg: 9, rows: 7, lump: r * 0.12, f: 2.2, seed: i + s }), { x: Math.cos(a) * Math.cos(b) * d, y: Math.sin(b) * d, z: Math.sin(a) * Math.cos(b) * d }]); } return CM.join(L); },
};
Object.assign(Flatlay.prototype, {
  // A group of parts with one place: g.put({ x, y, z, ry, ... }) moves all of them, each keeps its own o.
  group(list) { const C = this, g = { all: list.map((l) => l[0]), on(v) { g.all.forEach((p) => (p.on = v)); return g; }, put(o) { const M = (g.m = Array.isArray(o) ? o : CM.mat(o)); for (const [p, a, flat] of list) { const m = a ? CM.mul(M, Array.isArray(a) ? a : CM.mat(a)) : M; p.m = flat ? CM.mul(m, Flatlay.flat) : m; } return g; } }; return g; },
  spoon(o = {}) {
    const C = this, wood = { mat: 'wood', col: o.col ?? '#d9a767', col2: o.col2 ?? '#a86c34', rough: 0.55, gloss: 0.55, q: 3, sv: 0.8 }, L = o.len ?? 21;
    const head = CM.ball(5.3, 1.45, 4.3, { seg: 40, rows: 26, lump: 0 }), arm = CM.roll([[3.6, 0.1, 0], [6, 0.35, 0], [9, 0.5, 0], [14, 0.5, 0], [L - 1, 0.45, 0], [L, 0.45, 0]], (u) => mix(1.15, 0.78, clamp(u * 5)) + 0.2 * clamp(u * 2 - 1), { lump: 0, seg: 16, steps: 8 });
    const body = C.part(CM.join([[head], [arm]]), wood), hole = C.part(FT.disc(0.36, 0, 24), { col: '#4a2a10', rough: 0.9, gloss: 0 }), eye = () => C.part(CM.box(1, 0.3, 1, 0.14, { lump: 0, sub: 3 }), { col: '#24110a', rough: 0.25, gloss: 0.9 }), E = [eye(), eye()];
    const s = { body, all: [body, hole, ...E], on(v) { s.all.forEach((p) => (p.on = v)); return s; },
      // Pose. yaw 0: head up in the picture; positive turns to the right. lift: head up from the table; look [x, z]; open 0..1; mood: slant of the eyes (positive: worried); wide: size of the eyes; squint.
      put(q) {
        const M = CM.mul(CM.mat({ x: q.x, y: (q.y ?? 0) + 1.45, z: q.z, ry: -(q.yaw ?? 0), rx: q.pitch ?? 0, rz: q.roll ?? 0, s: q.s ?? 1 }), CM.mat({ ry: -90 })); s.m = M; body.m = M; hole.m = CM.mul(M, CM.mat({ x: L - 1.2, y: 1.44, z: 0 }));
        const [lx, lz] = q.look ?? [0, 0], op = clamp(q.open ?? 1, 0.09, 1.4), wd = q.wide ?? 1; E.forEach((e, i) => { const sd = i ? 1 : -1, X = sd * 1.28 * (1 - 0.1 * Math.abs(lx)) + lx * 0.95, Z = -0.35 + lz * 1.1, y = 1.45 * Math.sqrt(Math.max(0.05, 1 - (X / 4.3) ** 2 - (Z / 5.3) ** 2)), nx = (X / 4.3 ** 2) * 1.45 * 1.45 / y, nz = (Z / 5.3 ** 2) * 1.45 * 1.45 / y; e.m = CM.mul(M, CM.mul(CM.mat({ ry: 90 }), CM.mul(CM.mat({ x: X, y: y + 0.02, z: Z, rz: (-Math.atan(nx) * 180) / Math.PI, rx: (Math.atan(nz) * 180) / Math.PI }), CM.mat({ ry: -sd * (q.mood ?? 0), sx: 0.95 * wd * (op < 0.3 ? 1.35 : 1), sz: 2.7 * op * wd })))); });
        return s; },
      // A point of the spoon in the room: [across, up, along]; along 0 is the head, 21 the end of the handle.
      at: (x, y, z) => CM.point(s.m, [z, y, -x]),
    };
    return s;
  },
  // A cursor's blink, now and then: 1 open, 0 shut. Own rhythm per seed.
  blink(t, seed = 1, every = 2.3) { const k = Math.floor(t / every), a = (k + 0.15 + 0.7 * rnd(k, seed)) * every, d = t - a; return d > 0 && d < 0.13 ? 0 : 1; },
  // R: radius at the rim, H: height. inner: colour inside; rim: colour of the edge; speck: speckled enamel.
  bowl(R, H, o = {}) {
    const f = o.foot ?? R * 0.5, w = o.wall ?? 0.42, out = FT.curve([[f, 0], [f * 1.25, H * 0.06], [R * 0.86, H * 0.42], [R, H]]), inn = FT.curve([[R - w, H], [R * 0.86 - w, H * 0.45], [f * 1.1, H * 0.12], [0, H * 0.09]]), M = { mat: o.mat ?? 'plain', col: o.col ?? '#f6f3ea', col2: o.col2 ?? '#2b4aa8', rough: 0.2, gloss: 1, q: R };
    const a = this.part(FT.turned([[0, 0], ...out]), M), b = this.part(FT.turned(inn), { ...M, col: o.inner ?? o.col ?? '#f6f3ea' }), c = this.part(FT.hoop(R - w / 2, w * 0.62), { col: o.rim ?? '#2445a0', rough: 0.2, gloss: 1 }); const G = this.group([[a], [b], [c, { y: H }]]); G.R = R; G.H = H; G.level = (h) => { const u = h / H; return (u < 0.45 ? mix(f * 1.1, R * 0.86 - w, clamp((u - 0.12) / 0.33)) : mix(R * 0.86 - w, R - w, (u - 0.45) / 0.55)) + 0.05; }; return G;
  },
  // A paper tag on a string. text: one line or several split at "|". Its string starts at the hole on the left and goes to "to" [x, z] (cm from the middle of the tag). o.hole: "r" puts the hole on the right, false leaves it out.
  tag(text, size = 1.75, o = {}) {
    const g = (Flatlay.ruler ||= document.createElement('canvas').getContext('2d')); g.font = `${o.wght ?? 680} 100px G`; g.letterSpacing = '-2px'; const L = text.split('|'), z = L.map((_, i) => (i ? size * (o.small ?? 0.8) : size)), w0 = Math.max(...L.map((l, i) => (g.measureText(l).width / 100) * z[i])), hole = o.hole === false ? 0 : 2.1, pad = o.pad ?? 1.15, w = w0 + 2 * pad + hole, lh = z.reduce((a, b) => a + b, 0) * 0.72 + (L.length - 1) * size * 0.5, h = lh + 2 * pad, ink = o.ink ?? '#14213d';
    const R = o.hole === 'r', hx = R ? w - 1.52 : 1.52, off = Flatlay.even(L, z, size * 0.5, g), p = this.sheet(w, h, (P) => { P.fill(o.col ?? '#fdf3dc'); let y = pad; L.forEach((l, i) => { y += z[i] * 0.72; P.text(l, pad + (R ? 0 : hole) + (w - 2 * pad - hole) / 2, y + off, z[i], { align: 'c', wght: i ? 540 : 680, col: i ? '#4b5568' : ink }); y += size * 0.5; }); if (hole) { P.rect(hx - 0.5, h / 2 - 0.5, 1, 1, 0.5, '#c9a86a'); P.rect(hx - 0.3, h / 2 - 0.3, 0.6, 0.6, 0.3, '#33281a'); } }, { r: 0.55, ...o.paper });
    const list = [[p, { y: 0.35 }, 1]]; if (hole) { const [tx, tz] = o.to ?? [-w / 2 - 3.5, -2.5], a = [hx - w / 2, 0.5, 0], s = this.part(CM.roll([a, [mix(a[0], tx, 0.35), 0.9, tz * 0.1 + 0.8], [mix(a[0], tx, 0.72), 0.8, tz * 0.72 + 0.5], [tx, 0.7, tz]], 0.1, { lump: 0, seg: 8, steps: 8 }), { col: '#b98a4a', rough: 0.9, gloss: 0.1 }); list.push([s]); } const G = this.group(list); Object.assign(G, { w, h, p }); return G;
  },
  // Linen, laid over something round: h(x, z) is the height of what is under it.
  towel(w, h, under, o = {}) { const n = 46, m = CM.grid(n, n, (u, v) => { const x = (u - 0.5) * w, z = (v - 0.5) * h, e = Math.min(u, 1 - u, v, 1 - v), f = 0.28 * Math.sin(x * 0.55 + z * 0.28 + 1) + 0.2 * Math.sin(z * 0.8 - x * 0.2) + 0.16 * Math.sin((x + z) * 1.1); return [x + 0.5 * Math.sin(z * 0.45) * (1 - 2 * Math.abs(u - 0.5)), 0.35 + Math.max(0, under(x, z)) + Math.max(0, f + 0.25) * (0.45 + (e < 0.06 ? 0.3 : 0)), z + 0.45 * Math.sin(x * 0.4 + 2)]; }); return this.part(CM.normals(m), { mat: 'linen', col: '#f7f1e3', col2: '#2445a0', q: 9.2, rough: 0.95, gloss: 0.15, ...o }); },
  // A preserving jar seen from the front (it stands on a shelf that lies on the table): w wide, h high, with a label.
  jar(text, w, h, o = {}) {
    const R = w / 2, glass = this.part(FT.turned(FT.curve([[R * 0.86, 0], [R, 0.5], [R, h * 0.35], [R, h * 0.74], [R * 0.8, h * 0.88], [R * 0.78, h * 0.92]], 5), 40), { col: o.fill ?? '#d8b06a', mat: o.mat ?? 'crumb', col2: o.fill2 ?? '#a8783a', r: 1.6, q: w, sv: 1, sh: 0.5, rough: 0.22, gloss: 1.2 }), lid = this.part(FT.turned([[0, 0], [R * 0.86, 0], [R * 0.9, 0.16], [R * 0.9, h * 0.13], [R * 0.84, h * 0.15], [0, h * 0.15]], 40), { col: o.lid ?? '#b93a22', rough: 0.3, gloss: 1 });
    const L = text.split('|'), size = o.size ?? 1.4, lw = o.lw ?? w * 0.94, lh = L.length * size * 1.3 + 1.35, g = (Flatlay.ruler ||= document.createElement('canvas').getContext('2d')), off = Flatlay.even(L, L.map(() => size), 0, g, o.font), lab = this.sheet(lw, lh, (P) => { P.fill('#fdf6e6'); L.forEach((l, i) => P.text(l, lw / 2, lh / 2 + (i - (L.length - 1) / 2) * size * 1.3 + size * 0.36 + off, size, { align: 'c', wght: 660, font: o.font, col: '#14213d' })); }, { r: 0.3 });
    return Object.assign(this.group([[glass, { rx: -90, sz: 0.55, z: h / 2, y: R * 0.55 }], [lid, { rx: -90, sz: 0.55, z: h / 2 - h * 0.9, y: R * 0.55 }], [lab, { y: R * 1.13, z: h * 0.13 }, 1]]), { w, h, lab });
  },
  // A heap of popcorn as one mesh: n pieces within radius R, rising to H in the middle.
  heap(n, R, H, o = {}) { const L = []; for (let i = 0; i < n; i++) { const r = R * Math.sqrt((i + 0.5) / n), a = i * 2.39996, y = H * (1 - (r / R) ** 2) + 0.5 * rnd(i, 7); L.push([FT.corn(i % 14, o.size ?? 1), { x: Math.cos(a) * r, y, z: Math.sin(a) * r, rx: rnd(i, 1) * 360, ry: rnd(i, 2) * 360, rz: rnd(i, 3) * 360, s: 0.9 + 0.35 * rnd(i, 4) }]); } return this.part(CM.join(L), this.corny()); },
  corny: () => ({ mat: 'crumb', col: '#fff3d2', col2: '#f0b440', r: 0.75, q: 2, sv: 0.75, sh: 0.7, rough: 0.8, gloss: 0.25 }),
});

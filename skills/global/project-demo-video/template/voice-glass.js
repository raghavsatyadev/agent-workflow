// "room" (a beat type of the "glass" look): panes of frosted glass live in a real room and act on spoken words. Drawn by voice-glass-gl.js.
//   plate:  "src/plate/{n}.jpg", track: [[scale, x, y], ...]   the frames of a clip and how the camera moved, against frame 1
//   shots:  [{ at, frames: [{ at, f, ease }], cam: [{ at, x, y, z, w }], blur, img, px, lamp, door }]   a place. "at": when the door covers the frame; door: { dir, d } or false for a cut
//   light:  [{ at, d, amb, sun, sky: [r, g, b], x, y, slant, soft }]   the light of the day; x, y, slant place the window's patch of light
//   panes:  { id, in: shot number, seat: "chair" | "row" | none, w, h, r, img, x, y, s, moves, parts }, see glPane. pointer: [{ at, x, y, o }]
const GLK = { x: 0, y: 0, s: 1, yaw: 0, pitch: 0, roll: 0, bend: 0, head: 0, lift: 0, op: 1, life: 1, scroll: 0 };

LOOKS.glass = {
  vars: (o) => ({ bg: dark ? '#1d2530' : '#cfc4b4', card: dark ? '#1b222c' : '#ffffff', ink: dark ? '#f4f1ea' : '#2a1d12', pop: dark ? '#ffd09c' : '#7a2a05', ...(o[dark ? 'dark' : 'light'] || {}) }),
  type: { wght: 520, wdth: 100, rond: 0, track: -0.03 }, dev: { b: 8, r: 1 },
  text: { right: [48, 340, 60, 'l', 220], left: [900, 340, 60, 'l', 220], top: [0, 1120, 72, 'c', 110], mid: [0, 1100, 100, 'c', 200], cap: [0, 1100, 60, 'c', 700] },
};
GROUND.glass = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };

// Gestures lie on top of the pose. Angles in degrees; positive pitch leans to the viewer, positive bend slouches.
const GLG = {
  hop(p, g, t) { const d = g.d ?? 0.34, n = g.n ?? 1, u = (t - g.t) / d; if (u <= 0) return; if (u >= n) return GLG.land(p, { t: g.t + n * d, a: g.a ?? 7 }, t); const v = u % 1; p.y += (g.h ?? 34) * 4 * v * (1 - v); p.roll += (g.lean ?? 3) * Math.sin(Math.PI * v) * (Math.floor(u) % 2 ? -1 : 1); if (u > 1) p.bend += 5 * Math.exp(-v * 9); },
  land(p, g, t) { const u = t - g.t; if (u > 0 && u < 1.4) { p.bend += (g.a ?? 9) * Math.exp(-u * 5) * Math.cos(u * 17); p.y -= 3 * Math.exp(-u * 12); } },
  nod(p, g, t) { const d = g.d ?? 0.7, u = (t - g.t) / d; if (u > 0 && u < 1) { const k = Math.abs(Math.sin(u * Math.PI * (g.n ?? 2))); p.bend += (g.a ?? 11) * k; p.pitch += 3 * k; } },
  shake(p, g, t) { const d = g.d ?? 0.8, u = (t - g.t) / d; if (u > 0 && u < 1) p.head += (g.a ?? 14) * Math.sin(u * 6.283 * (g.n ?? 2)) * Math.sin(Math.PI * u); },
  fidget(p, g, t) { const d = g.d ?? 0.9, u = (t - g.t) / d; if (u > 0 && u < 1) { const k = Math.sin(Math.PI * u); p.roll += (g.a ?? 2.4) * k * Math.sin(u * 6.283 * (g.n ?? 2)); p.x += 4 * k * Math.sin(u * 6.283 * (g.n ?? 2) + 0.6); } },
  shiver(p, g, t) { const d = g.d ?? 0.6, u = (t - g.t) / d; if (u > 0 && u < 1) { const k = Math.sin(Math.PI * u); p.x += 1.8 * k * Math.sin(t * 71); p.roll += 0.5 * k * Math.sin(t * 57); } },
  bow(p, g, t) { const d = g.d ?? 1.1, u = (t - g.t) / d; if (u > 0 && u < 1) { const k = smooth(u / 0.35) * (1 - smooth((u - 0.65) / 0.35)); p.bend += (g.a ?? 34) * k; p.pitch += 9 * k; } },
  hit(p, g, t) { const u = t - g.t; if (u > 0 && u < 1.2) { const k = Math.exp(-u * 5) * Math.cos(u * 15); p.pitch -= (g.a ?? 8) * k; p.bend -= 6 * k; } },
};
const glKeys = (list, t, get) => { let i = list.findLastIndex((k) => t >= k.t); if (i < 0) i = 0; const a = list[i], b = list[i + 1]; return b ? get(a, b, clamp((t - a.t) / (b.t - a.t))) : get(a, a, 0); };
const glLin = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), glHex = (h) => glLin([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));

// A point of a pane on the frame: the same sums as the vertex shader.
function glPoint(A, x, y, out = 0) {
  const H = A.H, t = y / H, p = A.turn[1], k = A.turn[3], a = p + k * t; let Y, Z; if (Math.abs(k) < 0.002) { Y = y * Math.cos(p); Z = y * Math.sin(p); } else { Y = (H / k) * (Math.sin(a) - Math.sin(p)); Z = (H / k) * (Math.cos(p) - Math.cos(a)); }
  Y -= out * Math.sin(a); Z += out * Math.cos(a); const q = clamp((t - 0.15) / 0.85), w = A.turn[0] + A.more[0] * q * q * (3 - 2 * q), c = Math.cos(w), s = Math.sin(w), X = x * c + Z * s; Z = -x * s + Z * c; const cr = Math.cos(A.turn[2]), sr = Math.sin(A.turn[2]);
  const W = (GL_D - Z * A.at[2] - A.at[3]) / GL_D; return [A.at[0] + ((X * cr + Y * sr) * A.at[2]) / W, A.at[1] - ((-X * sr + Y * cr) * A.at[2]) / W];
}
const glBox = (A, x, y, hw, hh, out) => { const P = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]].map(([u, v]) => glPoint(A, x + u * hw, y + v * hh, out)), X = P.map((q) => q[0]), Y = P.map((q) => q[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
const glProxy = (b, name) => { const e = el('', b.root); e.dataset.ck = 'pic:' + name; e.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; return e; };
const glShow = (e, B) => { if (!e) return; if (!B || B[2] < 0 || B[0] > 1280 || B[3] < 0 || B[1] > 800) return hide(e); Object.assign(e.style, { visibility: 'inherit', left: B[0] + 'px', top: B[1] + 'px', width: B[2] - B[0] + 'px', height: B[3] - B[1] + 'px' }); };

// moves: { at, x, y, s, yaw, pitch, roll, bend, head, lift, op, life, scroll, w: speed, z: bounce, img, do, walk: x to go to in n hops, tap: [x, y], glint }
// parts: { id, img, x, y (from the lower edge, middle of the part), w, h, r, at, until, out, how: "stamp", view: px of its height that show, scroll moves as above, frost, tint }
function glPane(a, i, b, use) {
  const im = a.img && IMG[a.img], A = { ...a, i, W: a.w, H: a.h, P: {}, g: [], v: [{ t: -99, img: a.img }], walks: [], taps: [], glints: [] }; if (a.img) use(a.img);
  for (const k in GLK) A.P[k] = new Pose(a[k] ?? GLK[k]);
  for (const m of a.moves || []) {
    const t = when(m.at); for (const k in GLK) if (m[k] !== undefined) A.P[k].to(t, m[k], m.w ?? 7, m.z ?? 0.72); if (m.img) { use(m.img); A.v.push({ t, img: m.img, d: m.d ?? 0.18 }); }
    if (m.walk !== undefined) { const n = m.n ?? 3, d = m.d ?? 0.3; A.walks.push({ t, to: m.walk, n, d }); A.g.push({ do: 'hop', t, n, d, h: m.h ?? 30, a: m.a }); if (!m.quiet) for (let j = 1; j <= n; j++) CUES.tock.push(t + j * d, j === n ? 0.55 : 0.28); }
    if (m.do) { if (!GLG[m.do]) throw Error(`room: unknown move "${m.do}"`); A.g.push({ ...m, t }); if (m.do === 'hop' && !m.quiet) for (let j = 1; j <= (m.n ?? 1); j++) CUES.tock.push(t + j * (m.d ?? 0.34), 0.45); }
    if (m.tap) { A.taps.push({ t, p: m.tap }); CUES.click.push(t); } if (m.glint) A.glints.push({ t, d: m.glint }); if (m.cue) CUES[m.cue].push(t);
  }
  A.parts = (a.parts || []).map((p, j) => { const q = { ...p, ...glPane({ ...p, w: p.w, h: 1, parts: undefined, s: 1 }, i * 10 + j, b, use) }, m = IMG[p.img]; q.full = (p.w * m.height) / m.width; q.h = p.view ?? q.full; q.on = when(p.at ?? -99); q.off = p.until !== undefined ? when(p.until) : 1e9; if (p.at !== undefined && !p.quiet) (p.how === 'stamp' ? CUES.land : CUES.pop).push(q.on); return q; });
  A.box = a.ghost ? null : glProxy(b, 'pane ' + (a.id || i + 1)); return A;
}
const glFace = (A, t) => { const i = Math.max(0, A.v.findLastIndex((v) => t >= v.t)), v = A.v[i], k = i ? clamp((t - v.t) / v.d) : 1; return k >= 1 ? { a: v.img, mix: 0 } : { a: A.v[i - 1].img, b: v.img, mix: smooth(k) }; };

PRIM.room = {
  rect: () => undefined, textBox: () => [48, 0, 340, 60, 'l', 220],
  init(b) {
    const names = new Set(), use = (n) => names.add(n), S = (b.S = {});
    S.shots = b.shots.map((s, i) => { const o = { ...s, t: i ? when(s.at) : -99 }; for (const k of ['frames', 'cam']) if (s[k]) o[k] = s[k].map((x, j) => ({ ...x, t: j ? when(x.at) : -99 })); if (s.img) use(s.img); if (i && s.door !== false) CUES.whoosh.push(o.t); return o; });
    S.light = (b.light.light ? b.light[dark ? 'dark' : 'light'] : b.light).map((l, i) => ({ ...l, t: i ? when(l.at) : -99 }));
    S.plates = {}; const box = el('', b.root); box.style.display = 'none'; for (const s of S.shots) if (s.frames) { const f = s.frames.map((k) => k.f); for (let n = Math.floor(Math.min(...f)); n <= Math.min(b.track.length, Math.ceil(Math.max(...f)) + 1); n++) if (!S.plates[n]) { const m = new Image(); m.src = url(b.plate.replace('{n}', String(n).padStart(3, '0'))); box.append(m); S.plates[n] = m; } }
    S.panes = b.panes.map((p, i) => glPane(p, i, b, use)); S.doors = S.shots.map((s, i) => (i && s.door !== false ? glPane({ id: 'door', ghost: true, w: 1640, h: 1000, r: 26 }, 90 + i, b, use) : null));
    if (b.pointer) { S.ptr = { x: new Pose(b.pointer[0].x), y: new Pose(b.pointer[0].y), o: new Pose(0) }; for (const k of b.pointer) for (const n of ['x', 'y', 'o']) if (k[n] !== undefined) S.ptr[n].to(when(k.at), k[n], k.w ?? 5, 1); }
    const k = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; cv.dataset.ck = 'none'; b.root.prepend(cv);
    S.gl = glassGL(cv, Object.fromEntries([...names].map((n) => [n, IMG[n]])));
    if (S.ptr) { S.cur = el('', b.root, '<svg viewBox="0 0 24 24" width="54"><path d="M5 2.5v17l4.6-4 2.9 6.4 2.9-1.3-2.9-6.3 6.1-.6z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>'); S.cur.style.cssText = 'position:absolute;left:0;top:0;filter:drop-shadow(0 5px 7px #0006)'; }
  },
  draw(b, t) {
    const S = b.S, si = S.shots.findLastIndex((s) => t >= s.t), s = S.shots[si], U = {}, tr = (f) => { const i = clamp(Math.floor(f), 1, b.track.length) - 1, j = Math.min(i + 1, b.track.length - 1); return b.track[i].map((v, n) => mix(v, b.track[j][n], f - Math.floor(f))); };
    // The day.
    const L = {}, li = Math.max(0, S.light.findLastIndex((l) => t >= l.t)), l1 = S.light[li], l0 = S.light[Math.max(0, li - 1)], lk = li ? (l1.linear ? clamp((t - l1.t) / l1.d) : smooth((t - l1.t) / (l1.d ?? 3))) : 1; for (const k of ['amb', 'sun', 'sky']) L[k] = l1[k].map((v, n) => mix(l0[k][n], v, lk)); for (const k of ['x', 'y', 'slant', 'soft']) L[k] = mix(l0[k], l1[k], lk);
    // The place: how px of its picture come to the frame.
    const c = s.cam ? glKeys(s.cam, t, (p, q, k) => ({ x: mix(p.x, q.x, smooth(k)), y: mix(p.y, q.y, smooth(k)), z: mix(p.z, q.z, smooth(k)) })) : null; let room, G = [1, 0, 0], cam;
    if (s.img) { G = [s.px ?? 1, 0, 0]; cam = [c.x, c.y, c.z]; const m = IMG[s.img]; room = { a: s.img, b: s.img, u: { uMix: 0, uFa: G, uFb: G, uSize: [m.width, m.height], uClip: 0 } }; }
    else { const f = glKeys(s.frames, t, (p, q, k) => mix(p.f, q.f, q.ease ? smooth(k) : k)), n = Math.floor(f); G = tr(f); cam = c ? [c.x, c.y, c.z * 0.740741] : [960, 540, 0.740741]; if (c) { cam[0] = clamp(cam[0], 640 / cam[2], 1920 - 640 / cam[2]); cam[1] = clamp(cam[1], 400 / cam[2], 1080 - 400 / cam[2]); } room = { a: S.plates[n], b: S.plates[n + 1] ?? S.plates[n], u: { uMix: f - n, uFa: b.track[n - 1], uFb: b.track[Math.min(n, b.track.length - 1)], uSize: [1920, 1080], uClip: 1 } }; }
    const lamp = (Array.isArray(s.lamp) ? s.lamp : s.lamp?.[dark ? 'dark' : 'light']) ?? [900, 330, 520, 0]; Object.assign(room.u, { uCam: [...cam, 0], uFt: G, uBlur: s.blur ?? 0, uAmb: L.amb, uSun: L.sun, uSky: L.sky, uPatch: [L.x + (s.shift ?? 0), L.y, L.slant, L.soft], uLamp: lamp });
    const onFrame = (x, y) => [(x * G[0] + G[1] - cam[0]) * cam[2] + 640, (y * G[0] + G[2] - cam[1]) * cam[2] + 400];
    const list = [], drawn = [], sunMax = Math.max(...L.sun, 0.4), sun = L.sun.map((v) => v / sunMax), glass = glHex(dark ? '#4a5a70' : '#fffaf2'), rim = dark ? [0.55, 0.66, 0.82] : [1, 0.985, 0.95], shade = glHex(dark ? '#05070b' : '#2a1608');
    const hits = (B) => drawn.some((q) => B[0] < q[2] + 24 && B[2] > q[0] - 24 && B[1] < q[3] + 24 && B[3] > q[1] - 24);
    const put = (A, x, y, hw, hh, r, o, face, crop, extra = {}) => { const B = glBox(A, x, y, hw, hh, o.out ?? 0), cp = hits(B); if (cp) drawn.length = 0; drawn.push(B); const z = o.out ?? 0, base = { uAt: A.at, uTurn: A.turn, uRect: [x, y, hw, hh], uR: r, uPad: 3, uMore: [...A.more, z], uKind: 0, uOp: o.op };
      const runs = []; if (o.shadow) runs.push({ uKind: 2, uPad: o.soft * 2.2, uSoft: o.soft, uGlass: shade, uOp: o.op * o.shadow, uAt: [A.at[0] + (o.sx ?? 14), A.at[1] + (o.sy ?? 16), A.at[2], A.at[3]], uMore: [...A.more, z - 2] });
      if (o.thick) for (let n = o.thick; n >= 1; n--) runs.push({ uKind: 1, uPad: 3, uMore: [...A.more, z - n * 1.7], uOp: o.op * 0.55, uRim: rim.map((v, q) => v * (dark ? 0.42 : 0.62) * [0.86, 1, 0.97][q]), uAt: A.at }); runs.push({ uKind: 0, uPad: 3, uMore: [...A.more, z], uOp: o.op, uGlass: A.glass ? glHex(A.glass[dark ? 1 : 0]) : glass, uRim: rim, uAt: A.at });
      list.push({ copy: cp, a: face.a, b: face.b, runs, u: { ...base, uMix: face.mix ?? 0, uCropA: crop ?? [0, 1, face.a ? 1 : 0], uCropB: crop ?? [0, 1, face.a ? 1 : 0], uFrost: o.frost ?? 15, uTint: o.tint ?? (dark ? 0.30 : 0.60), uSun: sun, uDark: dark ? 1 : 0, uFade: o.fade ?? 0, uTap: [0, 0, 1, 0], uGlint: [0, 1, 0, 0], uUnit: A.at[2], ...extra } }); return B; };
    const tapOf = (A, w, h) => { const T = A.taps.findLast((q) => t > q.t - 0.13 && t < q.t + 0.45); if (!T) return {}; const d = t - T.t; return { uTap: [(T.p[0] - 0.5) * w, (0.5 - T.p[1]) * h, 30 * mix(1.7, 1, clamp((d + 0.13) / 0.12)) + 26 * clamp(d / 0.4), clamp((d + 0.13) / 0.08) * (1 - clamp((d - 0.05) / 0.1))] }; };
    for (const A of S.panes) {
      if (A.in !== si) { if (A.box) hide(A.box); A.parts.forEach((q) => q.box && hide(q.box)); continue; }
      const p = {}; for (const k in A.P) p[k] = A.P[k].at(t); let prev = p.x; for (const w of A.walks) { const u = (t - w.t) / w.d; if (u <= 0) break; const n = Math.min(w.n, Math.floor(u)); p.x = mix(prev, w.to, clamp((n + smooth(u - n)) / w.n)); if (u < w.n) break; prev = w.to; }
      const bx = p.x; p.x = 0; for (const g of A.g) GLG[g.do](p, g, t); const v = p.life; p.pitch += v * 0.5 * Math.sin(t * 1.5 + A.i * 2.1); p.bend += v * 0.9 * Math.sin(t * 1.15 + A.i * 1.3); p.yaw += v * 0.8 * Math.sin(t * 0.7 + A.i * 1.7);
      let at; const sc = p.s; if (A.seat === 'chair') { const k = G[0] * cam[2] / 0.740741, q = onFrame(961, 834); at = [q[0] + (bx + p.x) * k, q[1] - p.y * k, sc * k, p.lift]; } else if (A.seat === 'row') { const k = cam[2] * 2 * 0.918, q = onFrame((1130 + 860 * bx) / G[0], 2430 / G[0]); at = [q[0] + p.x * k, q[1] - p.y * k, sc * k, p.lift]; } else { if (!A.seat) p.y += v * 2.5 * Math.sin(t * 0.8 + A.i); at = [bx + p.x, p.yy ?? (A.yb ?? 0) - p.y, sc, p.lift]; }
      A.at = at; A.turn = [rad(p.yaw), rad(p.pitch), rad(p.roll), rad(p.bend)]; A.more = [rad(p.head), A.H]; if (p.op < 0.01) { glShow(A.box); continue; }
      const G1 = A.glints.findLast((q) => t > q.t && t < q.t + q.d), gl = G1 ? { uGlint: [mix(-A.W * 0.5, A.H + A.W * 0.5, smooth((t - G1.t) / G1.d)), 70, 0, Math.sin(Math.PI * clamp((t - G1.t) / G1.d))] } : {};
      const crop = A.full ? [p.scroll * (1 - A.H / A.full), A.H / A.full, 1] : undefined;
      const B = A.hold ? glBox(A, 0, A.H / 2, A.W / 2, A.H / 2) : put(A, 0, A.H / 2, A.W / 2, A.H / 2, A.r ?? 26, { op: p.op, shadow: A.shade ?? (dark ? 0.55 : 0.38), soft: A.seat ? 15 : 26, sx: A.seat ? 15 : 10, sy: A.seat ? 10 : 24, thick: 4, frost: A.frost, tint: A.tint, fade: A.fade }, glFace(A, t), crop, { ...gl, ...tapOf(A, A.W, A.H) }); glShow(A.box, B);
      for (const q of A.parts) {
        const k0 = t - q.on, off = smooth((t - q.off) / 0.22); if (k0 <= 0 || off >= 1) { hide(q.box); continue; } const st = q.how === 'stamp', k = st ? clamp(k0 / 0.15) ** 2.4 : step(k0, 11, 0.72), z = q.P.scroll.at(t), sz = st ? mix(2.1, 1, k) : mix(0.8, 1, k), f = { ...glFace(q, t) };
        const e = q.P, B2 = put({ ...A, turn: A.turn }, e.x.at(t), e.y.at(t), (q.w / 2) * sz, (q.h / 2) * sz, (q.r ?? 24) * sz, { op: p.op * clamp(k0 / 0.1) * (1 - off), out: (st ? mix(160, q.out ?? 5, k) : (q.out ?? 26) * k) , shadow: q.shade ?? 0.32, soft: 10, sx: 5, sy: 9, thick: st ? 0 : 2, frost: q.frost ?? 9, tint: q.tint, fade: q.fade }, f, q.view ? [z * (1 - q.h / q.full), q.h / q.full, 1] : [0, 1, 1], tapOf(q, q.w, q.h)); glShow(q.box, B2);
      }
    }
    // A door of frosted glass slides over the frame; the place behind it changes while it covers everything.
    let cover = 0; S.doors.forEach((A, i) => { if (!A) return; const o = S.shots[i], dr = o.door || {}, d = dr.d ?? 1.0, u = (t - o.t) / d, dir = dr.dir === 'right' ? 1 : -1; if (Math.abs(u) >= 0.75) return; const q = u * (0.72 + 0.62 * u * u) * 2.05, x = 640 + dir * q * 1560; if (x + 820 < -10 || x - 820 > 1290) return; A.at = [x, 900, 1, 20]; A.turn = [0, 0, 0, 0]; A.more = [0, 1000]; drawn.push([0, 0, 1280, 800]); if (1218 > x - 820 && 1218 < x + 820) cover = 1;
      put(A, 0, 500, 820, 500, 26, { op: 1, shadow: 0.5, soft: 40, sx: 0, sy: 0, thick: 6, frost: 30, tint: dark ? 0.16 : 0.22 }, {}); for (const e of [-1, 1]) put(A, e * 770, 480, 7, 95, 7, { op: 1, out: 16, shadow: 0.35, soft: 9, tint: 0.75, frost: 4, thick: 3 }, {}); });
    S.gl.render({ t, room, list, mark: [1218, 667, 25, s.img || c ? 1 : Math.max(cover, dark ? 0.55 : 0)] });
    if (S.ptr) { const o = S.ptr.o.at(t); S.cur.style.visibility = o > 0.01 ? 'inherit' : 'hidden'; S.cur.style.opacity = clamp(o); S.cur.style.transform = `translate(${S.ptr.x.at(t) - 11}px,${S.ptr.y.at(t) - 5}px)`; }
  },
};

// "cabin" (a beat type): a film shot in the front of a car. Loaded after voice-studio.js, whose Pose, turn, by and GESTURE it uses. Drawn by voice-cabin-gl.js.
// { type: "cabin", shots: [...], drive: [...], brake: {...}, actors: [...], visitor: {...}, thread: {...}, label: {...}, caption, say, steps }. Lengths are cm, turns are degrees.
// shots: what the camera sees from the word "at" on, with "fade" seconds of dissolve from the shot before:
//   { at, film: { type: "footage", src, start, dur, px }, push, dim: [{ at, to, d }] }   a real clip over the whole frame
//   { at, lens: true, open: "word" }                                                     the camera of the old phone, close up; it opens on the word
//   { at, x, y, z, dist, yaw, pitch, fov, ap, push, to: [{ at, dist, ..., w }] }          the car. push: cm a second that the camera goes forward; park: true shows a driveway and a house instead of the road
// drive: [{ at, v, d }]   speed of the car (m/s), reached in d seconds. A hard stop throws the camera, the phone and all loose things forward.
const CAB_MAX = 22, CAB_CH = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 's'];
const cabCol = (x) => hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

// The way of the car as a table of 240 steps a second: distance, speed, and a spring that the braking pulls forward (stiff for a phone, soft for a head).
function cabinRoad(drive, total) {
  const n = Math.ceil((total + 1) * 240), v = new Float32Array(n), s = new Float32Array(n), a = [new Float32Array(n), new Float32Array(n)], keys = (drive || [{ v: 14 }]).map((k) => ({ ...k, t: k.at === undefined ? -9 : when(k.at) }));
  const at = (t) => { let c = keys[0].v; for (const k of keys.slice(1)) if (t > k.t) c = mix(c, k.v, k.d ? clamp((t - k.t) / k.d) : 1); return c; };
  const st = [[0, 0], [0, 0]], W = [[7, 0.42], [15, 0.24]];
  for (let i = 1; i < n; i++) { v[i] = at(i / 240); const cut = keys.some((k) => !k.d && Math.abs(i / 240 - k.t) < 0.01); s[i] = s[i - 1] + v[i] / 240; const dv = cut ? 0 : (v[i] - v[i - 1]) * 240; st.forEach((q, j) => { const [w, z] = W[j]; if (cut) q[0] = q[1] = 0; q[1] += (-w * w * q[0] - 2 * w * z * q[1] - w * w * dv * 0.03) / 240; q[0] += q[1] / 240; a[j][i] = q[0]; }); }
  const get = (A) => (t) => { const q = clamp(t * 240, 0, n - 1.001), i = Math.floor(q); return mix(A[i], A[i + 1], q - i); };
  return { v: get(v), s: get(s), head: get(a[0]), hand: get(a[1]) };
}

const cabSlab = (o) => ({ pos: [...o.p, o.r], half: [...o.h, o.bev ?? 0.06], rot: o.R, mat: o.mat || [0, 0, 0, 0], scr: o.scr || [0, 0, 0, 0], col: [...(o.col || [0.02, 0.02, 0.02]), o.cr ?? 0], fx: o.fx || [0, 0.5, 0, 0] });
const CAB_PHONE = { old: { w: 7.3, d: 1.15, r: 0.95, side: 0.42, top: 1.62, chin: 1.95, cr: 0.03, col: '#2c2b2a', gloss: 0.55 }, new: { w: 7.15, d: 0.78, r: 1.12, side: 0.17, top: 0.17, chin: 0.17, cr: 0.95, col: '#b9bcc4', gloss: 1.15 } };

function cabinActor(a, b, lay) {
  const A = { ...a, K: a.kind || 'print' }, m = (a.moves || []).map((x) => ({ ...x, t: when(x.at) })), phone = CAB_PHONE[A.K];
  A.P = Object.fromEntries(CAB_CH.map((k) => [k, new Pose(a[k] ?? (k === 's' ? 1 : 0))])); A.amber = new Pose(0); A.mask = new Pose(0); A.lit = new Pose(a.lit ?? 1); A.g = [];
  for (const x of m) {
    for (const k of CAB_CH) if (x[k] !== undefined) A.P[k].to(x.t, x[k], x.cut ? Infinity : x.w ?? 6, x.damp ?? 0.86);
    if (x.amber !== undefined) A.amber.to(x.t, x.amber, 9, 1); if (x.mask !== undefined) A.mask.to(x.t, x.mask, 7, 1); if (x.lit !== undefined) A.lit.to(x.t, x.lit, x.lw ?? 9, 1);
    if (x.do) { if (!GESTURE[x.do]) throw Error(`cabin: unknown move "${x.do}"`); A.g.push(x); }
    if (x.cue) (CUES[x.cue] ||= []).push(x.t);
  }
  if (phone) {
    const im = IMG[a.shot], sw = phone.w - 2 * phone.side, sh = (sw * im.height) / im.width; Object.assign(A, phone, { h: sh + phone.top + phone.chin, sh, sw, sy: (phone.chin - phone.top) / 2 }); A.lin = cabCol(phone.col);
    A.views = [{ t: -99, k: lay(a.shot, 0) }, ...m.filter((x) => x.shot).map((x) => ({ t: x.t, d: x.dur ?? 0.35, k: lay(x.shot, 0) }))].sort((p, q) => p.t - q.t); A.lifts = m.filter((x) => x.lift).map((x) => ({ ...x, z: x.until ? when(x.until) : 1e9 }));
  } else { A.w = a.w ?? 6.4; A.h = a.h ?? 3.84; A.pic = lay(a.img, 1); }
  A.on = a.from !== undefined ? when(a.from) : -99; A.off = a.until !== undefined ? when(a.until) : 1e9;
  A.box = el('', b.root); A.box.dataset.ck = `pic:${phone ? 'device' : 'print'} ${a.id || ''}`; A.box.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0';
  return A;
}

// The pieces of one actor at time t. "way": the road table.
function cabinSlabs(A, t, way, b) {
  if (t < A.on || t >= A.off) return [];
  const p = Object.fromEntries(CAB_CH.map((k) => [k, A.P[k].at(t)])), out = []; for (const g of A.g) GESTURE[g.do](p, g, t);
  const v = way.v(t), sh = (v / 14) * (b.calm ?? 1), buzz = sh * (0.05 * Math.sin(t * 61) + 0.035 * Math.sin(t * 83 + 1)); if (p.s < 0.01) return [];
  if (CAB_PHONE[A.K]) {
    const jolt = way.hand(t) * (b.calm ?? 1), held = A.K === 'old', R = turn(p.yaw + 0.25 * sh * Math.sin(t * 1.3), p.pitch - jolt * (held ? 46 : 12) + buzz * 2.4 + 0.3 * sh * Math.sin(t * 2.1), p.roll + buzz * 1.6 + jolt * (held ? 9 : 0)), c = [p.x, p.y + buzz * 0.4, p.z], at = (x, y, z, B = R) => by(B, x, y, z).map((q, i) => q + c[i]), blk = (x, y, z, h, r, col, gl = 0.5) => out.push(cabSlab({ p: at(x, y, z), h, r, R, col, fx: [0, gl, 0, 0], bev: 0.12 }));
    let w = A.views[0], n = null; for (const x of A.views) if (t >= x.t) { n = x; if (t >= x.t + (x.d ?? 0)) w = x; } const u = n && n !== w ? smooth((t - n.t) / n.d) : 0; let dim = 1;
    const lifts = []; for (const L of A.lifts) { const k = t < L.t ? 0 : t < L.z ? step(t - L.t, 6, 1) : 1 - smooth((t - L.z) / 0.3); if (k < 0.004) continue; dim = Math.min(dim, 1 - (L.dim ?? 0.5) * clamp(k)); const [x, y, bw, bh] = L.lift, z = mix(1, L.zoom ?? 1.1, k); lifts.push(cabSlab({ p: at((x + bw / 2 - 0.5) * A.sw + (L.dx ?? 0) * k, (0.5 - y - bh / 2) * A.sh + A.sy + (L.dy ?? 0) * k, A.d / 2 + 0.05 + (L.out ?? 1.1) * k), h: [(bw * A.sw * z) / 2, (bh * A.sh * z) / 2, 0.05], r: Math.min((L.radius ?? 0.05) * A.sw * z, ((bh * A.sh * z) / 2) * 0.98), R, mat: [3, (n || w).k, 0, 0], col: [x, y, bw], cr: bh, fx: [0, 0.4, 0, 0], bev: 0.02 })); }
    out.push(cabSlab({ p: c, h: [A.w / 2, A.h / 2, A.d / 2], r: A.r, R, bev: held ? 0.2 : 0.12, mat: [1, w.k, (n || w).k, u], scr: [A.sw / 2, A.sh / 2, A.sy, dim * clamp(A.lit.at(t))], col: A.lin, cr: A.cr, fx: [held ? 1 : 0, A.gloss, 0, 0] })); out.push(...lifts);
    if (held && A.mount !== false) {                                                       // Its holder: two jaws and a foot that move with it, an arm, a ball and a base that stay.
      const grip = A.grip ? step(t - when(A.grip), 16, 0.6) : 1, gx = A.w / 2 + 0.24 + 0.9 * (1 - grip), M = b.mount || [p.x, 11.6, p.z], keep = [...c]; if (A.grip) { const k = smooth((grip - 0.55) / 0.45); for (let i = 0; i < 3; i++) c[i] = mix(M[i], c[i], k); }
      const D = [0.024, 0.024, 0.026]; blk(gx, -1.6, 0.05, [0.26, 1.35, 0.95], 0.2, D); blk(-gx, -1.6, 0.05, [0.26, 1.35, 0.95], 0.2, D); blk(0, -1.6, -A.d / 2 - 0.45, [gx, 0.75, 0.3], 0.3, D); blk(0, -A.h / 2 - 0.22, 0.1, [1.5, 0.2, 0.9], 0.15, D); c.splice(0, 3, ...keep);
      const ball = [M[0], M[1] - 1.6, M[2] - 1.9], foot = [M[0], 0.7, M[2] - 5.2], d = ball.map((q, i) => q - foot[i]), l = Math.hypot(...d), y = d.map((q) => q / l), xx = [1, 0, 0], z = [y[1] * 0 - y[2] * 0, y[2] * 1, -y[1] * 1], Q = [...xx, ...y, -z[0], -z[1], -z[2]], I = turn(0, -90, 0);
      out.push(cabSlab({ p: ball.map((q, i) => (q + foot[i]) / 2), h: [0.42, l / 2, 0.42], r: 0.4, R: Q, col: [0.03, 0.03, 0.032], fx: [0, 0.9, 0, 0], bev: 0.2 })); out.push(cabSlab({ p: [foot[0], 0.35, foot[2]], h: [2.9, 2.9, 0.4], r: 2.88, R: I, col: D, fx: [0, 0.7, 0, 0], bev: 0.25 }));
    }
    return out;
  }
  const slide = A.loose === false ? 0 : 0, R = turn(p.yaw, p.pitch, p.roll), h = [(A.w / 2) * p.s, (A.h / 2) * p.s, 0.035], low = Math.abs(R[1]) * h[0] + Math.abs(R[4]) * h[1] + Math.abs(R[7]) * h[2], k = A.mask.at(t);
  const up = by(R, 0, h[1], 0); out.push(cabSlab({ p: [p.x + up[0] + slide, p.y + low + (p.y > -0.5 ? 0.02 : 0), p.z + up[2]], h, r: 0.10, R, bev: 0.03, mat: [2, A.pic, 0, 0], scr: [clamp(k), clamp(A.amber.at(t)), 0.24, 0], col: (A.face || [0.5, 0.45, 0.2]).slice(0, 3), cr: A.face?.[3], fx: [0, 0.3, 0, 0] })); return out;
}

PRIM.cabin = {
  rect: () => undefined,
  textBox: (b) => [0, 0, 1080, 40, 'c', b.caption ?? 736],
  init(b) {
    const tex = [[], []], lay = (n, i) => { let k = tex[i].indexOf(n); return k < 0 ? tex[i].push(n) - 1 : k; }; document.documentElement.style.setProperty('--ink', '#fdf8f0'); b.way = cabinRoad(b.drive, W.at(-1)[2] + 4);
    if (b.sounds) for (const s of b.sounds) (CUES.scene ||= []).push({ ...s, t: when(s.at), z: s.until ? when(s.until) : undefined }); CUES.road = Array.from({ length: Math.ceil((W.at(-1)[2] + 4) * 10) }, (_, i) => { const t = i / 10, s = b.shots.findLast((x) => t >= (x.at === undefined ? -9 : when(x.at))); return (b.way.v(t) / 14) * (s?.lens || s?.quiet ? 0 : 1); });
    b.A = (b.actors || []).map((a) => cabinActor(a, b, lay)); const k = Math.min(b.res ?? 1.5, window.devicePixelRatio || 1), cv = (b.gl = document.createElement('canvas')); cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; b.root.append(cv);
    b.R = cabinGL(cv, tex[0].map((n) => IMG[n]), tex[1].map((n) => IMG[n]), b.tex); cabinShots(b);
    if (b.label) b.lab = cabinLabel(b.label, b.root); b.night = el('', b.root); b.night.dataset.ck = 'none'; b.night.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0'; b.scrim = el('', b.root); b.scrim.dataset.ck = 'none'; b.scrim.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${986 - (b.caption ?? 736)}px;background:linear-gradient(transparent,rgba(0,0,0,${dark ? 0.5 : 0.62}))`;
    b.mark = el('', b.root); b.mark.dataset.ck = 'pic:sparkle mark'; b.mark.style.cssText = 'position:absolute;left:1176px;top:638px;width:84px;height:60px;visibility:hidden'; const vz = b.visitor; if (vz) { vz.T = Object.fromEntries(['x', 'y', 'eyes', 'turn'].map((n) => [n, new Pose(vz[n] ?? 0)])); (vz.moves || []).forEach((m) => { for (const n in vz.T) if (m[n] !== undefined) vz.T[n].to(when(m.at), m[n], m.w ?? 3, 1); }); vz.a = when(vz.at); vz.z = vz.until ? when(vz.until) : 1e9; }
  },
  draw(b, t) {
    const i = Math.max(0, b.S.findLastIndex((s) => t >= s.t)), s = b.S[i], prev = b.S[i - 1], f = s.fade && prev ? clamp((t - s.t) / s.fade) : 1, set = [[s, 1]]; if (f < 1) set.unshift([prev, 1]);
    b.S.forEach((x) => { if (x.e) x.e.style.visibility = 'hidden'; }); b.gl.style.visibility = 'hidden'; let mark = false;
    set.forEach(([x], n) => { const o = n === set.length - 1 ? smooth(f) : 1; if (x.film) { cabinClip(x, t, o, n); mark = true; } else if (x.lens) cabinLens(x, t, o, n); else { b.gl.style.visibility = 'inherit'; b.gl.style.opacity = o; b.gl.style.zIndex = n; cabinCar(b, x, t); } });
    b.mark.style.visibility = mark && f >= 1 && s.film ? 'inherit' : 'hidden'; if (!set.some(([x]) => !x.film && !x.lens)) b.A.forEach((a) => hide(a.box));
    let k = 0; for (const x of set.map((q) => q[0])) for (const d of x.dims) if (t > d.t) k = mix(k, d.to, smooth((t - d.t) / (d.d ?? 1))); b.night.style.cssText = `position:absolute;inset:0;background:#000;opacity:${k};z-index:4`; { const c = s.C ? Math.max(smooth((45 - s.C.dist.at(t)) / 18), clamp(s.C.foot.at(t))) : 0, a = mix(dark ? 0.5 : 0.62, 0.975, c); b.scrim.style.background = `linear-gradient(transparent ${20 * c}%,rgba(8,6,5,${a * mix(0.62, 0.99, c)}) ${mix(62, 66, c)}%,rgba(4,3,3,${a}))`; b.scrim.style.zIndex = 5; }   // Close to a screen the foot under the words gets dense. b.mark.style.zIndex = 5;
    if (b.lab) cabinLabelAt(b.lab, s.film && s.label ? s : null, t);
  },
};

// Everything the camera of a car shot needs at time t; "x" is the shot.
function cabinCar(b, x, t) {
  b.calm = Math.min(1, x.C.dist.at(t) / 50) ** 1.7; const way = b.way, sh = 0.5 / 60, cam = (q) => { const c = Object.fromEntries(Object.entries(x.C).map(([k, v]) => [k, v.at(q)])), h = way.head(q) * b.calm, v = (way.v(q) / 14) * b.calm; c.dist -= (x.push ?? 0.35) * (x.C.dist.at(q) / 55) * (q - x.t); const a = rad(c.yaw + 0.35 * b.calm * Math.sin(q * 0.41)), e = rad(c.pitch - h * 7 + 0.12 * b.calm * Math.sin(q * 0.33 + 1) + v * 0.035 * Math.sin(q * 11));
    const z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], l = Math.hypot(z[2], z[0]), X = [z[2] / l, 0, -z[0] / l], Y = [z[1] * X[2], z[2] * X[0] - z[0] * X[2], -z[1] * X[0]], j = v * 0.03 * Math.sin(q * 13.7); return { x: X, y: Y, z, eye: [c.x + z[0] * c.dist, c.y + z[1] * c.dist + j, c.z + z[2] * c.dist - h * 22], tan: Math.tan(rad(c.fov / 2)), ap: c.ap, focus: c.dist, h }; };
  const T = b.thread, th = (q) => { if (!T) return [[0, 0, 0, 0], [0, 0, 0, 0]]; const p = (id) => { const a = b.A.find((n) => n.id === id); return ['x', 'y', 'z'].map((k) => a.P[k].at(q)); }, A = p(T.a), B = p(T.b), k = T.tight ? step(q - when(T.tight), 13, 0.42) : 0; return [[A[0] + 3.7, A[1] + 0.6, A[2], mix(T.sag ?? 1.6, 0.04, k)], [B[0] - 3.6, B[1] + 0.6, B[2], clamp(k)]]; };
  const br = b.brake, bt = br ? when(br.at) : 1e9, bz = br ? (br.until ? when(br.until) : 1e9) : 0, near = br ? mix(br.far ?? 46, br.near ?? 7.5, smooth((t - bt) / (br.d ?? 1.1))) : 9, vz = b.visitor, vis_ = vz && t > vz.a && t < vz.z, lampS = (way.s(t) % 21) / 21, stop = way.v(t) < 0.3, gust = dark ? 0 : 0.5 + 0.5 * Math.sin(way.s(t) * 0.23) * Math.sin(way.s(t) * 0.071 + 1);
  const passing = Math.exp(-(((lampS - 0.5) / 0.16) ** 2)), sun = dark ? [0.05, 0.075, 0.15] : [2.1, 1.45, 0.82].map((q) => q * (x.sun ?? 1) * mix(0.55, 1, gust)), lamp = dark ? [0.5, 0.29, 0.12].map((q) => q * (stop ? 0.5 : passing)) : [0, 0, 0], red = br && t > bt && t < bz ? smooth((t - bt) / 0.12) : 0; lamp[0] += red * (dark ? 0.26 : 0.16); lamp[1] += red * 0.02;
  const nx = b.S[b.S.indexOf(x) + 1]?.t ?? 1e9; b.R.render((k) => { const q = clamp(t + (k - 0.5) * 2 * sh, Math.min(t, x.t + 1e-3), Math.max(t, nx - 1e-3)), c = cam(q), [A, B] = th(q); return { slabs: b.A.flatMap((a) => cabinSlabs(a, q, way, b)).slice(0, CBN), cam: c, s: way.s(q), dive: [0, -c.h * 0.16 + (x.horizon ?? 0)], th0: A, th1: B }; }, b.passes ?? 20,
    { t, dark: dark ? 1 : 0, s: way.s(t), blur: x.blur ?? 0.02, sunK: x.sun ?? 1, park: x.park ? 1 : 0, brake: [near, red, br?.x ?? 0, br && t > bt - 2.2 && t < bz ? smooth((t - bt + 2.2) / 1.6) : 0], cat: vis_ ? [vz.T.x.at(t), vz.T.y.at(t), 1, vz.T.eyes.at(t)] : [0, 0, 0, 0], head: [vis_ ? vz.T.turn.at(t) : 0, t], sun, lamp, thread: [T ? smooth((t - when(T.at)) / (T.d ?? 0.9)) * 1.04 * (T.until ? 1 - smooth((t - when(T.until)) / 0.3) : 1) : 0] });
  const c = cam(t); for (const a of b.A) { const S = cabinSlabs(a, t, way, b).filter((q) => q.mat[0] > 0.5); if (!S.length) { hide(a.box); continue; } const q = S.flatMap((e) => [-1, 1].flatMap((X) => [-1, 1].map((Y) => onFrame(c, by(e.rot, X * e.half[0], Y * e.half[1], e.half[2]).map((v, n) => v + e.pos[n]))))), X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), tp = Math.min(...Y); Object.assign(a.box.style, { visibility: 'inherit', left: l + 'px', top: tp + 'px', width: Math.max(...X) - l + 'px', height: Math.max(...Y) - tp + 'px' }); }
}

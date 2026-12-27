// "crew" (a beat type of the "studio" look): people without faces, a wire that bends into numbers, a watch on a wrist, a phone that shows the set live, and the photos it takes.
// { type: "crew", people: [...], wire: {...}, props: [...], snaps: [...], shots: [...], still: [{ from, to }], flash: [at], steps }. Lengths are decimetres. See references/voice-film.md.
// shots: { at, cam: { x, y, z, dist, yaw, pitch, fov, ap }, keys: [{ at, ...cam, w }], wire: { x, y, z, h, yaw } | false, hide: [ids], bare: true (people are only a soft background) }. A shot starts with a hard cut.
const CAM0 = { x: 0, y: 9, z: 0, dist: 60, yaw: 0, pitch: 2, fov: 24, ap: 0 };
const camTracks = (c) => Object.fromEntries(Object.entries({ ...CAM0, ...c }).map(([k, v]) => [k, new Pose(v)]));

function makeProp(p, i, lin, lay) {
  const A = { ...p, i, on: p.from === undefined ? -99 : when(p.from), off: p.until === undefined ? 1e9 : when(p.until), P: Object.fromEntries(CHAN.map((k) => [k, new Pose(p[k] ?? (k === 's' ? 1 : 0))])), views: [], taps: [], lifts: [], g: [] };
  for (const m of p.moves || []) { const t = when(m.at); for (const k of CHAN) if (m[k] !== undefined) A.P[k].to(t, m[k], m.w, m.damp); if (m.tap) { A.taps.push({ t, tap: m.tap }); CUES.click.push(t); } if (m.lift) { A.lifts.push({ ...m, t, z: when(m.until) }); CUES.pop.push(t); }
    if (m.shot) A.views.push({ t, k: lay(m.shot), d: m.d ?? 0.16 }); if (m.run) m.run.forEach((n, j) => { const a = when(m.at), z = when(m.until), d = (z - a) / m.run.length; A.views.push({ t: a + d * j, k: lay(n.shot), d: j ? d : 0.12 }); }); if (m.do) A.g.push({ ...m, t }); if (m.cue) CUES[m.cue].push(t, ...(m.cue === 'tock' ? [m.loud ?? 0.5] : [])); }
  if (p.shot) A.views.unshift({ t: -99, k: lay(p.shot), d: 0 }); A.live = p.live === undefined ? null : when(p.live); A.col = lin((dark && p.dark) || p.color || '#ffffff'); return A;
}
const poseOf = (A, t) => { const p = Object.fromEntries(CHAN.map((k) => [k, A.P[k].at(t)])); for (const g of A.g) if (g.do === 'buzz') { const u = t - g.t; if (u > 0 && u < 0.34) { p.x += 0.02 * Math.sin(u * 190) * (1 - u / 0.34); p.roll += 1.5 * Math.sin(u * 170) * (1 - u / 0.34); } } else GESTURE[g.do](p, g, t); return p; };
const SLAB = { r: 0.1, bevel: 0.03, a: -1, b: -1, gloss: 0.2, uv: [0, 0, 1, 1], edge: [0, 0, 0], dim: 0, rev: [0.5, 0.5, 0, -1], tap: [0, 0, 0, 0] };

// The slabs (and, for the wrist, the limbs) of one prop at time t.
function propAt(A, t, out, L, G) {
  if (t < A.on || t >= A.off) return; const p = poseOf(A, t), s = p.s, R = turn(p.yaw, p.pitch, p.roll), P = [p.x, p.y, p.z], T = (x, y, z) => V3.add(P, by(R, x * s, y * s, z * s)), box = (c, h, o) => out.push({ ...SLAB, pos: T(...c), rot: R, half: h.map((v) => v * s), ...o });
  const tp = A.taps.find((x) => t > x.t - 0.3 && t < x.t + 0.45), td = tp ? t - tp.t : 0, ring = tp ? [tp.tap[0], tp.tap[1], 0.075 * mix(1.5, 1, clamp((td + 0.3) / 0.28)) + 0.05 * clamp(td / 0.4), clamp((td + 0.3) / 0.12) * (1 - clamp((td - 0.08) / 0.35))] : [0, 0, 0, 0];
  if (A.kind === 'block') { const h = [A.w / 2, A.h / 2, A.d / 2]; box([0, h[1], 0], h, { kind: 4, r: (A.r ?? 0.1) * s, bevel: A.bevel ?? 0.06, edge: A.col, gloss: A.gloss ?? 0.1 });
    if (A.bag) { box([0, A.h * 0.36, h[2] + 0.07], [h[0] * 0.66, A.h * 0.24, 0.12], { kind: 4, r: 0.12 * s, bevel: 0.08, edge: A.col.map((v) => v * 0.8), gloss: 0.1 }); const a = L.length, y = A.h - 0.03, c = A.col.map((v) => v * 0.55), q = [[-0.22, y], [-0.2, y + 0.18], [0, y + 0.27], [0.2, y + 0.18], [0.22, y]]; for (let i = 0; i < 4; i++) L.push(limbOf(T(...q[i], 0), 0.045 * s, T(...q[i + 1], 0), 0.045 * s, c)); G.push(ballOf(L, a, L.length)); } }
  if (A.kind === 'phone') { const h = [A.w / 2, A.h / 2, 0.042], k = A.live === null ? 0 : smooth((t - A.live) / 0.5); box([0, h[1], 0], h, { kind: 7, r: 0.12 * s, bevel: 0.02, edge: A.col, gloss: 0.35, rev: [...(A.at0 || [0.5, 0.5]), k * 1.3, 0], tap: ring }); }
  if (A.kind === 'print') box([0, A.h / 2, 0], [A.w / 2, A.h / 2, 0.012], { kind: 0, r: 0.02 * s, bevel: 0.006, a: A.layer, edge: [0.8, 0.78, 0.74], gloss: 0.1 });
  if (A.kind === 'wrist') {
    let i = A.views.findLastIndex((v) => t >= v.t); const v = A.views[i], o = A.views[i - 1] || v, u = v.d ? clamp((t - v.t) / v.d) : 1, scr = { a: o.k, rev: [0.5, 0.5, u, v.k] }, c = [0, 0, 0.06];
    box(c, [0.64, 0.64, 0.12], { kind: 6, r: 0.64 * s, bevel: 0.05, gloss: 0.6, edge: A.col, tap: ring, ...scr }); box([0.67, 0.0, 0.03], [0.05, 0.1, 0.06], { kind: 4, r: 0.03 * s, edge: A.col, gloss: 0.6 });
    for (const d of [1, -1]) { for (const [y, z, a, hh] of [[0.67, -0.04, 38, 0.16], [0.78, -0.3, 78, 0.2]]) out.push({ ...SLAB, kind: 4, pos: T(0, d * y, z), rot: turn(p.yaw, p.pitch + d * a, p.roll), half: [0.27 * s, hh * s, 0.045 * s], r: 0.05 * s, edge: A.band, gloss: 0.12 }); }
    const a = L.length, C = A.sleeve, S = A.skin; L.push(limbOf(T(-5.8, 1.2, -0.85), 0.58 * s, T(-1.2, 0.04, -0.52), 0.46 * s, C), limbOf(T(-1.12, 0.02, -0.52), 0.5 * s, T(-0.98, 0.01, -0.52), 0.495 * s, C.map((q) => q * 0.84)), limbOf(T(-0.9, 0, -0.5), 0.42 * s, T(0.95, 0, -0.5), 0.4 * s, S), limbOf(T(1.3, 0, -0.5), 0.47 * s, T(1.85, -0.02, -0.5), 0.47 * s, S));
    for (const y of [0.33, 0.11, -0.12, -0.34]) L.push(limbOf(T(2.1, y, -0.3), 0.165 * s, T(2.42 - Math.abs(y) * 0.25, y, -0.6), 0.155 * s, S)); L.push(limbOf(T(1.3, 0.36, -0.3), 0.2 * s, T(1.95, 0.5, -0.1), 0.165 * s, S)); G.push(ballOf(L, a, L.length));
    for (const l of A.lifts) { if (t < l.t - 0.02) continue; const k = t < l.z ? step(t - l.t, 11, 0.78) : 1 - smooth((t - l.z) / 0.22); if (k < 0.02) continue; const [x, y, w, H] = l.lift, r = 0.64 * 0.93, z = mix(1, l.zoom ?? 1.5, k); out.push({ ...SLAB, kind: 2, pos: T((x + w / 2 - 0.5) * 2 * r + (l.dx ?? 0) * k, (0.5 - y - H / 2) * 2 * r + (l.dy ?? 0) * k, 0.2 + (l.out ?? 0.35) * k), rot: R, half: [w * r * z * s, H * r * z * s, 0.014], r: Math.min((l.radius ?? 0.07) * 2 * r, H * r) * z * s, bevel: 0.01, a: v.k, uv: [x, y, w, H], edge: [0.75, 0.73, 0.76], gloss: 0.08 }); }
  }
}

function crewScene(S, t, o = {}) {
  const slabs = [], limbs = [], groups = [], life = S.life(t), sh = S.shots.findLast((s) => t >= s.t) || S.shots[0], hide = new Set(o.hide || sh.hide || []); S.pos = {};
  for (const A of S.props) if (!o.photo && !hide.has(A.id) && (!sh.only || sh.only.includes(A.id))) propAt(A, t, slabs, limbs, groups);
  for (const P of S.people) { const from = P.from === undefined ? -99 : P.from0; if (t >= from && !hide.has(P.id)) S.pos[P.id] = person(P, t, life, limbs, groups); }
  if (!o.photo && S.wire && sh.wire !== false) wire(S.wire, t, { x: -13, y: 0, z: -3, h: 19, yaw: 0, ...sh.wire }, limbs, groups);
  if (o.thumb) { const a = limbs.length; limbs.push(limbOf(o.thumb, 0.42, V3.add(o.thumb, [-1.1, 1.5, 0]), 0.5, S.lin('#c98d6b'))); groups.push(ballOf(limbs, a, limbs.length)); }
  let flash = o.flash ?? 0; if (o.flash === undefined) for (const f of S.flash) if (t >= f) flash = Math.max(flash, Math.exp(-(t - f) * 9)); return { slabs, limbs, groups, sh, flash, floor: S.floor, wall: S.wall };
}

PRIM.crew = {
  rect: () => undefined, textBox: () => [84, 0, 520, 84, 'l', 400],
  init(b) {
    const names = [], S = (b.S = { b }), o = LK.o || {}, lin = (S.lin = (x) => hex3(full6(x)).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))), lay = (n) => { let k = names.indexOf(n); if (k < 0) k = names.push(n) - 1; return k; };
    CUES.shutter ||= []; CUES.buzz ||= []; CUES.hush ||= []; const st = (b.still || []).map((s) => [when(s.from), when(s.to)]); S.life = (t) => st.reduce((v, [a, z]) => Math.min(v, Math.max(1 - smooth((t - a) / 0.35), smooth((t - z) / 0.5))), 1);
    S.people = b.people.map((p, i) => { const P = makePerson(p, i, lin); P.wc = lin('#15181f'); P.wf = lin('#fbf7fb'); P.sc = lin(p.scarf || '#ffffff'); P.from0 = p.from === undefined ? -99 : when(p.from); return P; });
    S.props = (b.props || []).map((p, i) => { const A = makeProp(p, i, lin, lay); A.band = lin(p.band || '#1b2130'); A.sleeve = lin(p.sleeve || '#ffffff'); A.skin = lin(p.skin || '#d99c77'); return A; }); S.wire = b.wire ? makeWire(b.wire, lin) : null;
    S.shots = b.shots.map((s) => { const cam = camTracks(s.cam); for (const k of s.keys || []) for (const n in cam) if (k[n] !== undefined) cam[n].to(when(k.at), k[n], k.w ?? 4, k.damp ?? 1); return { ...s, t: when(s.at), cam }; });
    S.flash = (b.flash || []).map((f) => when(f)); CUES.shutter.push(...S.flash); for (const h of b.hush || []) CUES.hush.push(when(h.from), when(h.to));
    S.floor = lin(LK.v.floor); S.wall = lin(LK.v.wall); const L = o.lamp || {}, th = (v, d) => (Array.isArray(v) || typeof v === 'number' ? v : v?.[dark ? 'dark' : 'light']) ?? d;
    S.set = { lamp: L.pos || [46, 40, 52], light: [th(L.key, 0.95), th(L.fill, 0.5), L.size ?? 3, th(o.shine, 0)], pool: [0, 2, 60, 0.8], sweep: [b.depth ?? -26, 14], accent: lin(F.acc), sun: th(L.sun, [1.12, 1, 0.84]), sky: th(L.sky, [0.9, 0.98, 1.1]) };
    const cv = (S.cv = document.createElement('canvas')), k = window.devicePixelRatio || 1; cv.width = 1280 * k; cv.height = 800 * k; cv.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px'; b.root.prepend(cv); S.P = b.passes ?? 24;
    S.eye = camTracks(b.phoneCam || { x: 2.8, y: 9.4, z: 0, dist: 40, pitch: 1, fov: 26 }); S.wh = el('', b.root); S.wh.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0'; S.pen = el('', b.root); S.pen.style.cssText = 'position:absolute;inset:0;visibility:hidden';
    S.start = () => { const cards = b.snaps?.length ? takeSnaps(S, b) : [document.createElement('canvas')]; S.props.forEach((A) => { if (A.kind === 'print') { A.layer = b.snaps.findIndex((s) => s.id === A.snap); if (A.layer < 0) throw Error(`crew: no snap "${A.snap}"`); } });
    S.gl = crewGL(cv, cards, [1800, 1350], names.map((n) => IMG[n]), [908, 908]); };   // On the first picture: the print needs the font.
    S.box = [...S.props.filter((A) => A.kind !== 'block'), ...S.people].map((A) => { const e = el('', b.root); e.dataset.ck = A.kind ? `pic:${A.kind === 'print' ? 'photo' : 'device'} ${A.id}` : `pic:person ${A.id}`; e.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; return [A, e]; });
  },
  draw(b, t) {
    const S = b.S; if (!S.gl) S.start();
    const sh = 0.5 / 60, now = S.shots.findLast((s) => t >= s.t) || S.shots[0], cam = (q) => cameraAt({ cam: now.cam, b: { drift: (now.drift ?? 0.35) * S.life(q) } }, Math.max(q, now.t)), ph = S.props.find((A) => A.kind === 'phone' && A.live !== null && t >= A.live && t < A.off);
    const set = (c, z = now.cam.z.v) => ({ ...S.set, lamp: [S.set.lamp[0], S.set.lamp[1], S.set.lamp[2] + z], pool: [c.tx, 2, 60, 0.8] });   // The lamp goes with the shot: things near the viewer are lit like the people.
    if (ph && !(now.hide || []).includes(ph.id)) { const e = cameraAt({ cam: S.eye, b: { drift: 0 } }, 0); S.gl.see(() => ({ ...crewScene(S, t, { photo: true }), cam: e }), 6, set(e, 0)); }
    const end = S.shots[S.shots.indexOf(now) + 1]?.t ?? 1e9;   // The shutter never stays open over a cut.
    S.gl.render((k) => { const q = Math.min(end - 1e-4, Math.max(now.t, t + k * sh)); return { ...crewScene(S, q), cam: cam(q) }; }, S.P, set(cam(t)));
    const f = S.flash.reduce((v, x) => (t >= x ? Math.max(v, 0.96 * Math.exp(-(((t - x) / 0.16) ** 2))) : v), 0); S.wh.style.opacity = f;
    const c = cam(t), put = (e, q) => { const X = q.map((v) => v[0]), Y = q.map((v) => v[1]), l = Math.min(...X), T = Math.min(...Y); Object.assign(e.style, { visibility: 'inherit', left: l + 'px', top: T + 'px', width: Math.max(...X) - l + 'px', height: Math.max(...Y) - T + 'px' }); };
    for (const [A, e] of S.box) { hide(e); const s = [], L = [], G = []; if ((now.hide || []).includes(A.id) || (now.only && A.kind && !now.only.includes(A.id))) continue;
      if (A.kind) { propAt(A, t, s, L, G); const w = A.kind === 'wrist' ? s.filter((v) => v.kind === 6 || v.kind === 2) : s; if (w.length) put(e, w.flatMap((v) => [-1, 1].flatMap((x) => [-1, 1].map((y) => onFrame(c, V3.add(v.pos, by(v.rot, x * v.half[0], y * v.half[1], v.half[2]))))))); }
      else if (!now.bare && t >= A.from0) { person(A, t, 0, L, G); if (L[0][2] < c.eye[2] - 6) put(e, L.flatMap((v) => [0, 4].flatMap((o) => [-1, 1].map((d) => onFrame(c, [v[o] + d * v[o + 3], v[o + 1] + d * v[o + 3], v[o + 2]]))))); } }
    drawPen(S, b, t, c);
  },
};

// The photos: the set as the phone saw it at a word, on paper with a white edge.
function takeSnaps(S, b) {
  const W = 1680, H = 1050, c0 = document.createElement('canvas'); c0.width = W; c0.height = H; const g = crewGL(c0, [document.createElement('canvas')], [4, 4], [document.createElement('canvas')], [4, 4]);
  return b.snaps.map((s) => { const t = when(s.at), cam = camTracks({ ...b.snapCam, ...s.cam }), e = cameraAt({ cam, b: { drift: 0 } }, 0); g.render(() => ({ ...crewScene(S, t, { photo: true, flash: s.flash ?? 0, hide: s.hide || [], thumb: s.thumb }), cam: e }), 40, { ...S.set, pool: [e.tx, 2, 60, 0.8] });
    const c = document.createElement('canvas'); c.width = 1800; c.height = 1350; const x = c.getContext('2d'); x.fillStyle = s.old ? '#f3ead6' : '#fffdf9'; x.fillRect(0, 0, 1800, 1350); if (s.old) x.filter = 'sepia(.5) saturate(.62) contrast(.86) brightness(1.1)'; x.drawImage(c0, 60, 60); x.filter = 'none';
    if (s.sign) { const m = IMG[F.logo]; x.save(); x.beginPath(); x.roundRect(66, 1146, 168, 168, 40); x.clip(); x.drawImage(m, 66, 1146, 168, 168); x.restore(); x.fillStyle = '#14203a'; x.textBaseline = 'alphabetic'; x.font = '700 92px G'; x.fillText(F.name, 268, 1226); x.font = '560 62px G'; x.fillText(s.sign, 268, 1306); if (s.note) { x.textAlign = 'right'; x.font = '500 58px G'; x.fillText(s.note, 1734, 1222); } }
    return c; });
}
// A pen ring around one head in the last photo.
function drawPen(S, b, t, c) {
  const p = (b.pens || []).findLast((x) => t >= when(x.at) && !(x.until && t >= when(x.until))); if (!p) return hide(S.pen); const t0 = when(p.at), A = S.props.find((x) => x.id === p.on), k = smooth((t - t0) / (p.d ?? 0.5)); if (t < t0 || !A) return hide(S.pen); const q = poseOf(A, t), R = turn(q.yaw, q.pitch, q.roll), at = (u, v) => onFrame(c, V3.add([q.x, q.y, q.z], by(R, (u - 0.5) * A.w * q.s, (A.h - v * A.h) * q.s, 0.02))), [u, v] = [(60 + p.x * 1680) / 1800, (60 + p.y * 1050) / 1350], o = at(u, v), r = Math.abs(at(u + p.r, v)[0] - o[0]);
  if (!S.pen.firstChild) S.pen.innerHTML = `<svg width="1280" height="800" style="overflow:visible"><path fill="none" stroke="#ba191e" stroke-linecap="round"/></svg>`; const e = S.pen.querySelector('path'); let d = ''; for (let i = 0; i <= 60; i++) { const a = -2.2 + (i / 60) * 6.9, w = 1 + 0.07 * Math.sin(a * 2.1) + 0.05 * (i / 60); d += `${i ? 'L' : 'M'}${(o[0] + r * w * Math.cos(a)).toFixed(1)} ${(o[1] + r * (p.ry ?? 1.12) * w * Math.sin(a)).toFixed(1)}`; }
  e.setAttribute('d', d); e.setAttribute('stroke', (dark && p.dark) || p.color || '#ba191e'); const l = e.getTotalLength(); e.setAttribute('stroke-width', p.sw ?? 6); e.setAttribute('stroke-dasharray', l); e.setAttribute('stroke-dashoffset', l * (1 - k)); S.pen.style.visibility = 'inherit';
}

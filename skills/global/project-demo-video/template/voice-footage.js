// "footage" (a beat type or a layer): a clip in a shape, sought to the exact frame. "talk" (a beat type): two speakers in turn.

// { type: "footage", src, shape: "window" | "circle" | "strip" | "full", x, y, w, h, radius, start, dur, rate, crop, focus, reverse, hold, grade, push, art, moves }.
// voice_film.py cuts the clip and sets clipKey, or "missing": true when the file is not there; then "art" (a picture) stands in, or a plain scene.
// hold: a word where the picture stops. grade: a CSS filter, or a number for brightness. moves: [{ at, x, y, w, h, r, dim }].
const SHAPES = { window: [640, 330, 1000, 470, 26], circle: [900, 400, 560, 560, 280], strip: [640, 330, 1280, 480, 0], full: [640, 400, 1280, 800, 0] };
PRIM.footage = {
  rect: () => undefined,
  init(b) {
    const S = SHAPES[b.shape || 'window']; if (!S) throw Error(`footage: unknown shape "${b.shape}"`);
    const round = b.shape === 'circle', w = b.w ?? S[2], h = b.h ?? (round ? w : S[3]), v0 = { x: b.x ?? S[0], y: b.y ?? S[1], w, h, r: b.radius ?? (round ? w / 2 : S[4]), dim: 0 };
    b.T = Object.fromEntries(Object.entries(v0).map(([k, v]) => [k, new Track(v, true)]));
    for (const m of b.moves || []) for (const k in b.T) if (m[k] !== undefined) b.T[k].to(when(m.at), m[k]);
    b.box = el('', b.root); b.box.dataset.ck = 'pic:footage'; b.box.style.cssText = 'position:absolute;overflow:hidden;background:var(--card)';
    b.C = b.clipKey && CLIPS[b.clipKey]; const art = b.artImg && IMG[b.artImg];
    if (b.C) { b.cv = document.createElement('canvas'); b.cv.width = b.C.im[0].width; b.cv.height = b.C.im[0].height; b.ar = b.cv.width / b.cv.height; }
    else if (art) { b.cv = document.createElement('img'); b.cv.src = url(b.artImg); b.ar = art.width / art.height; }
    else { b.cv = el('', b.box); b.cv.style.background = `radial-gradient(circle at 70% 34%,color-mix(in srgb,var(--accent) 26%,#ffe2b0) 0 7%,transparent 7.4%),linear-gradient(color-mix(in srgb,var(--accent) 30%,${dark ? '#1a2030' : '#f4e6d2'}) 58%,color-mix(in srgb,var(--accent) 55%,${dark ? '#0b0e16' : '#8d7a62'}) 58.3%)`; b.ar = 16 / 9; }
    b.cv.style.cssText += ';position:absolute;display:block'; b.box.append(b.cv);
    b.edge = el('', b.root); b.edge.dataset.ck = 'none'; b.edge.style.cssText = 'position:absolute;pointer-events:none';
    b.holdT = b.hold ? when(b.hold) : 1e9; b.grey = b.grade === undefined ? (dark ? 'brightness(.85)' : '') : typeof b.grade === 'number' ? `brightness(${b.grade})` : b.grade;
    b.host = { footage: { e: b.box, w, h, k: 1, ink: '#fff' } }; b.from ??= b.t0 < 0 ? 0 : b.t0;
  },
  draw(b, t) {
    const [x, y, w, h, r0, dim] = ['x', 'y', 'w', 'h', 'r', 'dim'].map((k) => b.T[k].at(t)), r = Math.min(r0, w / 2, h / 2), full = b.shape === 'full', bar = b.shape === 'strip';
    if (b.C) {                                         // One frame of the source for one time, forwards or backwards. After the last frame it holds.
      const n = b.C.im.length, i = clamp(Math.floor(Math.max(0, Math.min(t, b.holdT) - b.from) * b.C.fps + 1e-6), 0, n - 1), f = b.reverse ? n - 1 - i : i;
      if (b.cv.F !== f) { b.cv.getContext('2d').drawImage(b.C.im[f], 0, 0); b.cv.F = f; }
    }
    const a = b.tr || b.t0 < 0 || bar || full ? REST : arrival(t - b.t0), pos = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;border-radius:${r}px;`;
    const k = Math.max(w / b.ar, h) * (1 + ((b.push ?? 1) - 1) * clamp((t - b.from) / Math.max(1, (b.end > 1e8 ? b.from + 6 : b.end) - b.from))), cw = k * b.ar, [fx, fy] = b.focus || [0.5, 0.5];
    b.box.style.cssText = `position:absolute;overflow:hidden;background:var(--card);${pos}transform:${arriveTf(a)};opacity:${a.o};` + (LK?.flat || full || bar ? '' : `box-shadow:0 ${34 + 90 * AIR}px 80px -34px rgba(0,0,0,.6)`);
    Object.assign(b.cv.style, { width: cw + 'px', height: k + 'px', left: (w - cw) * fx + 'px', top: (h - k) * fy + 'px', filter: [b.grey, dim > 0.004 ? `brightness(${1 - 0.9 * clamp(dim)})` : ''].filter(Boolean).join(' ') });
    b.edge.style.cssText = `position:absolute;pointer-events:none;${pos}transform:${arriveTf(a)};opacity:${a.o};box-shadow:` + (full ? 'none' : LK?.dev.ink ? '0 0 0 2px var(--ink)' : `inset 0 0 0 1.5px rgba(255,255,255,${dark ? 0.28 : 0.4})`);
  },
};

// talk: { a: { x, y, w, align, color, pic: { device, shot, x, y, h } }, b: { ... }, lines: [{ by: "a", say: ["Are you", "*awake?*"], at }] }.
// Turned into a normal beat with steps before the times are read, so the words, the order and the layout check are the same as everywhere.
function expandTalk(b) {
  const place = { a: { x: 760, y: 560, w: 440, align: 'l', size: 58, ...b.a }, b: { x: 84, y: 200, w: 520, align: 'l', size: 58, ...b.b } };
  if (!b.lines?.length) throw Error('talk: needs "lines"');
  b.who = { a: { ...b.a }, b: { ...b.b } };
  const one = (l) => { const p = place[l.by]; if (!p) throw Error(`talk: "by" is "a" or "b", not "${l.by}"`); return { by: l.by, at: l.at, say: l.say ?? l.k, place: { x: p.x, y: p.y, w: p.w, align: p.align, size: l.size ?? p.size }, color: p.color || (l.by === 'b' ? 'var(--pop,var(--accent))' : undefined) }; };
  const L = b.lines.map(one); b.turns = L; b.at ??= L[0].at;
  Object.assign(b, { say: L[0].say, place: L[0].place, color: L[0].color, steps: L.slice(1), lines: undefined, a: undefined, b: undefined });
}
PRIM.talk = {
  rect: () => undefined,
  init(b) {
    b.S2 = ['a', 'b'].map((key) => {
      const w = b.who[key], p = w.pic, lit = new Track(0, true);
      // Whoever speaks is bright, the other one waits in the dark. on / off: words that switch the picture itself.
      const T = b.turns.map((l) => ({ by: l.by })); b.lits = (b.lits || []).concat({ key, lit, T });
      if (!p) return { key, lit };
      const g = size(p.device, p.shot, 1), k = (p.h ?? 420) / g[1], views = [{ shot: p.shot, t: p.on ? when(p.on) : -9, d: 0.4 }, ...(p.views || []).map((v) => ({ d: 0.5, ...v, t: when(v.at) }))];
      const m = makeMini(b.root, { device: p.device, shot: p.shot, k, views }); m.root.dataset.ck = 'pic:device'; return { key, lit, m, p, off: p.off ? when(p.off) : 1e9 };
    });
  },
  draw(b, t) {
    if (!b.ready) { b.ready = true; const ts = [b, ...b.steps]; b.S2.forEach((s) => { ts.forEach((x, i) => s.lit.to(i ? x.t - 0.12 : b.t0, b.turns[i].by === s.key ? 1 : 0)); }); }
    b.S2.forEach((s) => { if (!s.m) return; const l = clamp(s.lit.at(t)), off = tween(t - s.off, 0.6); s.m.draw(t, s.p.x, s.p.y); s.m.root.style.filter = `brightness(${(mix(0.42, 1, l) * (1 - 0.94 * off)).toFixed(3)})`; });
  },
};

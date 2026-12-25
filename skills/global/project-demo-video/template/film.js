// Every frame is a pure function of time: window.seek(t). Config comes from window.CFG.
// Spring, blur-swap and stretch techniques follow AbubakrChan/product-launch-motion (MIT).
const $ = (s) => document.querySelector(s), W = 1280, H = 800;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const step = (tau, { w, z }) => {
  if (tau <= 0) return 0;
  if (z >= 1) return 1 - Math.exp(-w * tau) * (1 + w * tau);
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(d * tau) + ((z * w) / d) * Math.sin(d * tau));
};
class Track {
  constructor(v) { this.v0 = this.cur = v; this.ev = []; }
  to(t, v, s = MORPH) { if (v !== this.cur) { this.ev.push([t, v - this.cur, s]); this.cur = v; } return this; }
  at(t) { return this.ev.reduce((v, [ti, d, s]) => v + d * step(t - ti, s), this.v0); }
}
const MORPH = { w: 9.5, z: 0.84 }, CAM = { w: 5.2, z: 1 }, HAND = { w: 8.5, z: 0.95 }, PUSH = { w: 11, z: 0.95 };
// Blur in on a spring, leave short and early so old and new text never overlap.
const vis = (t, a, b) => {
  const e = step(t - a, { w: 13, z: 1 }), x = b == null ? 0 : clamp((t - b) / 0.2) ** 2;
  return { o: e * (1 - x), b: (1 - e) * 12 + x * 10, y: (1 - e) * 26 - x * 14 };
};
const paint = (el, v) => {
  el.style.opacity = v.o; el.style.visibility = v.o < 0.004 ? 'hidden' : '';
  el.style.filter = v.b > 0.15 ? `blur(${v.b.toFixed(2)}px)` : ''; el.style.transform = `translateY(${v.y.toFixed(2)}px)`;
};
const el = (cls, parent, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), no); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });
const smooth = (q) => { q = clamp(q); return q * q * q * (q * (q * 6 - 15) + 10); };
const words = (h, text) => text.split(' ').map((w) => { const s = el('w', h, 'span'); s.textContent = w; h.append(' '); return s; });

async function build(C) {
  document.documentElement.classList.toggle('dark', C.theme === 'dark');
  const root = document.documentElement.style; root.setProperty('--accent', C.accent);
  $('#b1').style.background = `radial-gradient(closest-side,${C.accent},transparent)`;
  $('#b2').style.background = `radial-gradient(closest-side,${C.accent2 || C.accent},transparent)`;
  const kind = C.device || 'phone', wide = kind === 'desktop' || kind === 'tv', S = C.scenes;
  $('#stage').classList.toggle('wide', wide);
  $('#logo').src = C.logo; await load(C.logo);
  $('#brand h1').textContent = C.name; $('#brand p').textContent = C.tagline; $('#brand small').textContent = C.url;

  // Media: stills, or clips already split into frames by render.py.
  const screen = $('#screen'), caps = [];
  let aspect = 0;
  for (const s of S) {
    s.layer = el('layer', screen); s.zoom = el('zoom', s.layer);
    if (s.frames) {
      s.imgs = await Promise.all(s.frames.map(load));
      s.canvas = el('', s.zoom, 'canvas'); s.canvas.width = s.imgs[0].naturalWidth; s.canvas.height = s.imgs[0].naturalHeight;
      s.ctx = s.canvas.getContext('2d'); aspect ||= s.canvas.width / s.canvas.height;
    } else { const i = await load(s.shot); s.zoom.append(i); aspect ||= i.naturalWidth / i.naturalHeight; }
    const c = el('cap', $('#stage')), h = el('', c, 'h2'); s.words = words(h, s.title);
    s.body = el('', c, 'p'); s.body.textContent = s.text || ''; caps.push(c); s.cap = c;
  }
  const portal = el('', screen), sheen = el('', screen); portal.id = 'portal'; sheen.id = 'sheen';
  await document.fonts.ready;

  // Device geometry.
  const pad = { phone: 11, watch: 16, desktop: 8, tv: 10 }[kind];
  let dw, dh;
  if (wide) { dw = 1000; dh = dw / aspect; if (dh > 570) { dh = 570; dw = dh * aspect; } }
  else if (kind === 'watch') dw = dh = 470;
  else { dh = 690; dw = dh * aspect; if (dw > 440) { dw = 440; dh = dw / aspect; } }
  const cx = wide ? W / 2 : 905, cy = wide ? 188 + (570 + pad * 2) / 2 : H / 2, rad = { phone: 50, watch: 300, desktop: 18, tv: 14 }[kind];

  // Timeline.
  const INTRO = 1.7, OUTRO = 2.3; let t0 = INTRO;
  for (const s of S) { s.t = t0; s.dur = s.dur || 2.8; t0 += s.dur; }
  const END = t0, TOTAL = END + OUTRO, LOGO = { x: W / 2, y: 268, s: 176, r: 44 };
  const T = {}; for (const k of 'x y w h r p tilt'.split(' ')) T[k] = new Track({ x: LOGO.x, y: LOGO.y, w: LOGO.s, h: LOGO.s, r: LOGO.r, p: 0, tilt: 0 }[k]);
  const morph = (t, x, y, w, h, r, p) => { T.x.to(t, x); T.y.to(t + 0.03, y); T.w.to(t, w); T.h.to(t + 0.05, h); T.r.to(t, r); T.p.to(t, p); };
  morph(INTRO - 0.35, cx, cy, dw + pad * 2, dh + pad * 2, rad, pad);
  morph(END - 0.05, LOGO.x, LOGO.y, LOGO.s, LOGO.s, LOGO.r, 0);
  S.forEach((s, i) => T.tilt.to(s.t - 0.1, (i % 2 ? 1 : -1) * (wide ? 1.6 : 5), CAM)); T.tilt.to(END - 0.2, 0, CAM);

  // Inner camera, hand and progress pill.
  const px = new Track(0.8), py = new Track(1.12);
  S.forEach((s) => {
    const f = s.focus || { x: 0.5, y: 0.5, z: 1 }; s.f = f;
    s.z = new Track(1).to(s.t + (s.hold ?? 0.55), f.z || 1, CAM);
    if (s.tap) { s.tapAt = s.t + s.dur - 0.32; px.to(s.tapAt - 0.85, s.tap.x, HAND); py.to(s.tapAt - 0.85, s.tap.y, HAND); }
  });
  const taps = S.filter((s) => s.tap), dots = S.map(() => el('dot', $('#stage')));
  const pill = el('', $('#stage')); pill.id = 'pill';
  const dotW = 26, gap = 8, span = S.length * (dotW + gap) - gap, dx0 = wide ? (W - span) / 2 : 88, dy = wide ? 34 : 0;
  const pl = new Track(dx0), pr = new Track(dx0 + dotW);
  S.forEach((s, i) => { const x = dx0 + i * (dotW + gap); pl.to(s.t, x, { w: 9, z: 1 }); pr.to(s.t, x + dotW, { w: 18, z: 0.9 }); });
  S.forEach((s) => { const h = s.cap.offsetHeight; s.cap.style.top = (wide ? 62 : H / 2 - h / 2) + 'px'; });
  const dotY = wide ? dy : Math.min(...S.map((s) => H / 2 - s.cap.offsetHeight / 2)) - 44;
  $('#brand').style.top = '404px';

  window.INFO = { total: TOTAL, changes: [...S.map((s) => s.t), END], taps: taps.map((s) => s.tapAt), marks: S.flatMap((s) => [s.t + 0.12, s.t + s.dur * 0.6]), 
    overflow: S.filter((s) => s.cap.offsetHeight > (wide ? 118 : 560)).map((s) => s.title) };

  window.seek = (t) => {
    const a = (t / TOTAL) * Math.PI * 2;
    $('#b1').style.transform = `translate(${cx + 120 * Math.cos(a)}px,${220 + 70 * Math.sin(a)}px)`;
    $('#b2').style.transform = `translate(${180 - 110 * Math.cos(a)}px,${700 + 60 * Math.sin(a)}px)`;
    const w = T.w.at(t), h = T.h.at(t), x = T.x.at(t), y = T.y.at(t), p = Math.max(0, T.p.at(t)), r = Math.max(0, Math.min(T.r.at(t), w / 2, h / 2));
    const sh = $('#shape').style, sc = screen.style;
    // Orbit: half a turn, content changes while the device is edge-on.
    let tilt = T.tilt.at(t), pulse = 0, turn = 0;
    S.forEach((s, i) => {
      if (!i) return;
      const d = t - s.t; pulse = Math.max(pulse, d < 0 ? Math.exp(-((d / 0.18) ** 2)) : Math.exp(-((d / 0.55) ** 2)));
      if (s.enter === 'orbit') { const q = smooth((d + 0.35) / 1.1); tilt += q < 0.5 ? q * 180 : q * 180 - 180; if (q > 0 && q < 1) { turn = Math.sin(q * Math.PI); pulse = Math.max(pulse, turn); } }
    });
    sh.boxShadow = `0 2px 6px #0002,0 40px 90px -20px #0007,0 0 ${20 + 90 * pulse}px color-mix(in srgb,${C.accent} ${70 * pulse}%,transparent)`;
    sh.width = w + 'px'; sh.height = h + 'px'; sh.borderRadius = r + 'px';
    sh.transform = `translate(${x - w / 2}px,${y - h / 2}px) rotateY(${tilt}deg) scale(${1 - 0.05 * pulse - (wide ? 0.24 : 0.04) * turn})`;
    sc.left = sc.top = p + 'px'; sc.width = w - 2 * p + 'px'; sc.height = h - 2 * p + 'px'; sc.borderRadius = Math.max(0, r - p) + 'px';
    const lo = Math.max(1 - step(t - INTRO + 0.35, { w: 15, z: 1 }), step(t - END - 0.05, { w: 11, z: 1 }));
    $('#logo').style.opacity = lo; sc.visibility = lo > 0.995 ? 'hidden' : ''; $('#logo').style.borderRadius = r + 'px';

    // Brand text leaves, then returns at the end, so the last frame equals the first.
    const out = vis(t, -9, INTRO - 0.6), back = vis(t, END + 0.28, null), B = t < (INTRO + END) / 2 ? out : back; paint($('#brand'), B);

    portal.style.display = 'none';
    S.forEach((s, i) => {
      const n = S[i + 1], k = i === 0 ? 1 : step(t - s.t, PUSH), gone = n ? step(t - n.t, PUSH) : 0, L = s.layer.style, how = s.enter || 'push';
      const nIn = n && (n.enter || 'push'), on = (i === 0 || t >= s.t + (how === 'orbit' ? 0.2 : 0)) && !(n && t >= n.t + (nIn === 'orbit' ? 0.2 : 1.3)); L.display = on ? '' : 'none';
      if (on) {
        let tx = 0, ty = 0, sc2 = 1, o = 1, mask = '', bl = 0;
        if (i > 0 && how === 'depth') { const q = smooth((t - s.t) / 0.85); sc2 = mix(0.72, 1, q); o = clamp(q * 1.8); bl = 14 * (1 - q); }
        else if (how === 'push') tx = (1 - k) * 100; else if (how === 'up') ty = (1 - k) * 100;
        else if (how === 'fade') { o = clamp(k * 1.4); sc2 = mix(1.05, 1, k); }
        else if (how === 'reveal' && k < 0.999) {
          const from = (S[i - 1] && S[i - 1].tap) || { x: 0.5, y: 0.5 }, q = clamp((t - s.t) / 0.9), e = q * q * (3 - 2 * q), R = Math.hypot(dw, dh) * 1.05 * e;
          if (q < 1) mask = `radial-gradient(circle at ${from.x * 100}% ${from.y * 100}%,#000 ${Math.max(0, R - 30)}px,transparent ${R + 1}px)`;
          if (q < 1) portal.style.cssText = `left:${from.x * 100}%;top:${from.y * 100}%;width:${2 * R}px;height:${2 * R}px;margin:${-R}px 0 0 ${-R}px;opacity:${Math.sin(q * Math.PI)}`;
        }
        if (n && gone) { if (nIn === 'depth') { const q = smooth((t - n.t) / 0.7); sc2 *= 1 + 0.9 * q; o *= 1 - q; bl += 16 * q; }
          else if (nIn === 'push') tx -= gone * 28; else if (nIn === 'up') sc2 *= 1 - 0.06 * gone; }
        L.transform = `translate(${tx}%,${ty}%) scale(${sc2})`; L.opacity = o; L.filter = bl > 0.2 ? `blur(${bl.toFixed(2)}px)` : ''; L.zIndex = nIn === 'depth' && t >= n.t ? 2 : 1; L.maskImage = L.webkitMaskImage = mask;
        s.zoom.style.transformOrigin = `${s.f.x * 100}% ${s.f.y * 100}%`; s.zoom.style.transform = `scale(${s.z.at(t)})`;
        if (s.imgs) s.ctx.drawImage(s.imgs[clamp(Math.floor((t - s.t) * 30), 0, s.imgs.length - 1)], 0, 0);
      }
      const end = s.t + s.dur - 0.16, base = vis(t, s.t, end); s.cap.style.visibility = base.o < 0.004 ? 'hidden' : '';
      s.words.forEach((wd, j) => paint(wd, vis(t, s.t + 0.05 + j * 0.045, end))); paint(s.body, vis(t, s.t + 0.26, end));
      dots[i].style.cssText = `left:${dx0 + i * (dotW + gap)}px;top:${dotY}px;width:${dotW}px;opacity:${0.16 * vis(t, INTRO, END - 0.1).o}`;
    });
    const L = pl.at(t), R = pr.at(t); pill.style.cssText = `left:${L}px;top:${dotY}px;width:${Math.max(8, R - L)}px;opacity:${vis(t, INTRO, END - 0.1).o}`;

    // A band of light crosses the glass after every change.
    const last = [...S].reverse().find((s) => t >= s.t), q = last ? clamp((t - last.t - 0.1) / 1.1) : 0;
    sheen.style.cssText = `opacity:${Math.sin(q * Math.PI) * 0.5};transform:translateX(${mix(-120, 120, smooth(q))}%) skewX(-18deg)`;

    // Hand: arrow on desktop, soft touch dot elsewhere. Follows the zoomed content.
    const cur = [...S].reverse().find((s) => t >= s.t) || S[0], z = cur.z.at(t), f = cur.f;
    const at = (u, v, Z = z) => [x - w / 2 + p + (f.x + (u - f.x) * Z) * (w - 2 * p), y - h / 2 + p + (f.y + (v - f.y) * Z) * (h - 2 * p)];
    let press = 0, ring = -1, near = 0, tapS = null;
    for (const s of taps) { press = Math.max(press, Math.exp(-(((t - s.tapAt) / 0.06) ** 2))); const d = t - s.tapAt; if (d >= 0 && d < 0.55) { ring = d / 0.55; tapS = s; }
      near = Math.max(near, step(t - s.tapAt + 0.7, { w: 14, z: 0.9 }) * (1 - clamp((d - 0.16) / 0.2))); }
    const [hx, hy] = at(px.at(t), py.at(t)), arrow = kind === 'desktop' && taps.length;
    // The arrow stays between two tap scenes in a row, and leaves soon after a tap otherwise.
    const shown = Math.max(0, ...taps.map((s) => { const n = S[S.indexOf(s) + 1], off = n && n.tap ? n.tapAt : s.tapAt + 0.6;
      return step(t - s.tapAt + 0.95, { w: 12, z: 1 }) * (1 - clamp((t - off) / 0.25)); }));
    const live = shown * (1 - clamp((t - END + 0.1) / 0.2)) * (1 - clamp(turn * 6));
    $('#cursor').style.cssText = arrow ? `opacity:${live};transform:translate(${hx - 5}px,${hy - 3}px) scale(${1 - 0.16 * press})` : 'display:none';
    $('#touch').style.cssText = !arrow && kind !== 'tv' ? `opacity:${near * 0.95};transform:translate(${hx}px,${hy}px) scale(${mix(1.35, 1, near) - 0.22 * press})` : 'display:none';
    if (ring >= 0 && kind !== 'tv') { const zz = tapS.z.at(tapS.tapAt), ff = tapS.f, rx = x - w / 2 + p + (ff.x + (tapS.tap.x - ff.x) * zz) * (w - 2 * p), ry = y - h / 2 + p + (ff.y + (tapS.tap.y - ff.y) * zz) * (h - 2 * p);
      $('#ring').style.cssText = `opacity:${0.75 * (1 - ring) ** 1.5};transform:translate(${rx}px,${ry}px) scale(${0.3 + 0.75 * (1 - (1 - ring) ** 3)})`; } else $('#ring').style.cssText = 'display:none';
  };
  window.seek(0); return window.INFO;
}

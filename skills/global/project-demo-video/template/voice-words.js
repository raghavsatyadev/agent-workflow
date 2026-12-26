// P1 effect tables: "words" (how each spoken word enters and leaves), "logo" (the logo beat) and "end" (closing card layouts).
// Each effect is a function of t only. Missing "style" keys keep the old fade-and-rise.

// Sets one word's look. o: opacity, tf: transform, fl: filter, vis: visible or not.
const putWord = (c, { o = 1, tf = '', fl = '', vis = true, clip = '', ls = '', bg = '', deco = '' }) => {
  c.style.visibility = vis && o > 0.004 ? 'visible' : 'hidden'; c.style.opacity = o; c.style.transform = tf; c.style.filter = fl;
  c.style.clipPath = clip; c.style.letterSpacing = ls; c.style.background = bg; c.style.textDecoration = deco;
};
const inK = (t, ts, d) => clamp((t - ts) / d), outK = (t, out, d) => clamp((t - out) / d);

const WORDS = {
  deal: (c, t, ts, out) => { const k = step(t - ts, 9.5, 0.86), x = outK(t, out, 0.22);
    putWord(c, { vis: t >= ts - 0.02, o: 1 - x, tf: `translateX(${140 * (1 - k)}px) rotate(${9 * (1 - k)}deg) translateY(${40 * x}px)` }); },
  lyric: (c, t, ts, out) => { const k = inK(t, ts, 0.25), x = outK(t, out, 0.22);
    putWord(c, { o: (0.28 + 0.72 * k) * (1 - x), tf: `translateY(${-60 * x}px)` }); },
  slam: (c, t, ts, out) => { const s = inK(t, ts, 0.09), sh = t > ts + 0.09 && t < ts + 0.21 ? 2 * Math.sin((t - ts) * 180) : 0;
    putWord(c, { vis: t >= ts - 0.02 && t < out, tf: `scale(${mix(1.5, 1, smooth(s))}) translateX(${sh}px)` }); },
  type: (c, t, ts, out) => { const k = inK(t, ts, 0.18), x = outK(t, out, 0.18);
    putWord(c, { vis: t >= ts - 0.02, clip: x > 0 ? `inset(0 ${x * 100}% 0 0)` : `inset(0 ${(1 - k) * 100}% 0 0)`, deco: '' });
    c.style.borderRight = k > 0 && k < 1 ? '3px solid var(--accent)' : ''; },
  rise: (c, t, ts, out) => { const k = step(t - ts, 9.5, 0.86), x = outK(t, out, 0.2);
    putWord(c, { vis: t >= ts - 0.02, o: k * (1 - x), tf: `translateY(${(1 - k) * 0.9 * 60 - x * 54}px)` }); },
  draw: (c, t, ts, out) => { const k = inK(t, ts, 0.3), x = outK(t, out, 0.22);
    putWord(c, { vis: t >= ts - 0.02, clip: `inset(0 ${(1 - k) * 100}% 0 ${x * 100}%)` }); },
  sub: (c, t, ts, out) => putWord(c, { vis: t >= ts - 0.02, o: inK(t, ts, 0.15) * (1 - outK(t, out, 0.22)) }),
  flap: (c, t, ts, out) => { const k = inK(t, ts, 0.25), x = outK(t, out, 0.25);
    putWord(c, { vis: t >= ts - 0.02, tf: `rotateX(${(1 - k) * 90 + x * 90}deg)`, o: x > 0.5 ? 0 : 1 }); },
  tick: (c, t, ts, out) => { const k = inK(t, ts + 0.12, 0.12), x = outK(t, out, 0.2);
    putWord(c, { vis: t >= ts - 0.02, o: k * (1 - x), tf: `translateX(${80 * x}px)` }); },
  focus: (c, t, ts, out) => { const k = inK(t, ts, 0.25), x = outK(t, out, 0.22);
    putWord(c, { vis: t >= ts - 0.02, fl: `blur(${(1 - k) * 16 + x * 16}px)`, o: 1 - x }); },
  caret: (c, t, ts, out) => { const k = inK(t, ts, 0.2), x = outK(t, out, 0.3);
    putWord(c, { vis: t >= ts - 0.02, o: k * (x < 0.5 ? 1 : 0), tf: `translateX(${-14 * (1 - k)}px)`, bg: x > 0 && x < 0.5 ? 'var(--accent)' : '' }); },
  hud: (c, t, ts, out) => { const k = inK(t, ts, 0.5), x = outK(t, out, 0.04);
    putWord(c, { vis: t >= ts - 0.02, ls: `${mix(0.4, 0.06, smooth(k))}em`, o: 1 - x }); },
  osd: (c, t, ts, out) => { const k = inK(t, ts, 0.3), x = outK(t, out, 0.25);
    putWord(c, { vis: t >= ts - 0.02, o: k * (1 - x), tf: `translateX(${-120 * (1 - k) - 120 * x}px) translateY(${40 * (1 - k)}px)` }); },
};
// Plain fade-and-rise (no "words" key), the old look.
const wordsName = () => F.style?.words ?? MV?.words;
function showWord(c, t, ts, out) { const name = wordsName(); if (!name || name === 'fade') return show(c, vis(t, ts, out)); WORDS[name](c, t, ts, out); }

// The icon that fills its tile: an empty rim in the file is cut off, and a round icon colours the tile, so no second border shows.
function logoTile(im) {
  const n = 100, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n);
  const at = (x, y) => g.getImageData(x, y, 1, 1).data, rim = Array.from({ length: 15 }, (_, i) => i).find((i) => at(50, i)[3] > 200) ?? 0;
  const p = rim > 1 ? rim : 0, k = 100 / (100 - 2 * p), round = !p && at(9, 9)[3] < 20, col = round ? at(50, 4) : null;
  return `<img src="${url(F.logo)}" style="position:absolute;left:${-p * k}%;top:${-p * k}%;width:${100 * k}%;height:${100 * k}%;object-fit:cover${col ? `;background:rgb(${col[0]},${col[1]},${col[2]})` : ''}">`;
}

// Logo beat: the logo's own move in, from the logo beat's start.
const LOGO = {
  turn: (k) => ({ tf: `rotateY(${-(1 - k) * 180}deg)`, o: k > 0.5 ? 1 : k * 2 }),
  label: (k) => ({ tf: `rotate(${(1 - k) * 720}deg)`, o: 1 }),
  bounce: (k, s) => ({ tf: `translateY(${-(1 - s) * 420}px)`, o: 1 }),
  collapse: (k) => ({ tf: `scaleY(${mix(3, 1, k)})`, o: k }),
  arrive: (k) => ({ tf: `scale(${mix(1.25, 1, k)})`, o: k }),
  squash: (k) => ({ tf: `scaleY(${k})`, o: 1 }),
  press: (k, s, p) => ({ tf: `scale(${1 - 0.1 * Math.sin(Math.PI * p)})`, o: 1 }),
  join: (k) => ({ tf: `translateX(${mix(-300, 0, k)}px)`, o: k }),
  deck: (k) => ({ tf: `translateY(${mix(60, 0, k)}px) scale(${mix(0.8, 1, k)}) rotate(${mix(-6, 0, k)}deg)`, o: k }),
  aperture: (k) => ({ clip: `circle(${mix(0, 75, k)}% at 50% 50%)`, o: 1 }),
  caret: (k) => ({ clip: `inset(0 ${(1 - k) * 100}% 0 0)`, o: 1 }),
  approach: (k, s) => ({ tf: `scale(${mix(0.05, 1, s)})`, o: 1 }),
  lastlight: (k) => ({ o: 1 }),
};
// Applied after the normal logo fade, once per frame.
function logoFx(t) {
  const name = F.style?.logo, b = B.find((x) => x.type === 'logo');
  if (!name || !b?.L) return;
  if (!LOGO[name]) throw Error(`style.logo: unknown effect "${name}"`);
  const on = t >= b.t0 - 0.1 && t < b.end + 0.1;
  if (name === 'lastlight') q('#stage').style.filter = on ? `brightness(${1 - 0.85 * smooth(clamp((t - b.t0) / 0.5))})` : '';
  if (!on) return;
  const s = step(t - b.t0, name === 'bounce' ? 11 : 9.5, name === 'bounce' ? 0.6 : 0.86), k = name === 'approach' ? s : smooth(clamp((t - b.t0) / 0.5)), p = clamp((t - b.t0) / 0.3);
  const o = LOGO[name](k, s, p), e = b.L.firstElementChild || b.L;
  e.style.opacity = o.o ?? 1; e.style.transform = o.tf || ''; e.style.clipPath = o.clip || ''; e.style.transformOrigin = '50% 50%';
}

// End card layouts: the shape (rect), the text box (text), where the logo sits when it must not fill the shape (logo: left, top, size) and a backdrop decoration drawn on #back (deco).
const END = {
  receipt: { rect: [640, 330, 420, 560, 8, 2], text: { x: 640, y: 380, w: 360, align: 'c' } },
  disc: { rect: [400, 400, 520, 520, 260, 0], text: { x: 720, y: 400, w: 360, align: 'l' } },
  scoreboard: { rect: [640, 400, 1040, 360, 20, 0], text: { x: 440, y: 400, w: 670, align: 'l' }, logo: [60, 70, 220] },
  list: { rect: [640, 400, 760, 480, 28, 0], text: { x: 520, y: 400, w: 560, align: 'l' } },
  bridge: { rect: [640, 400, 1100, 280, 24, 0], text: { x: 640, y: 400, w: 900, align: 'c' } },
  baseline: { rect: [640, 330, 1040, 100, 0, 0], text: { x: 640, y: 300, w: 1000, align: 'c' },
    deco: (c, p) => { c.globalAlpha = 0.6; c.fillStyle = p.ink; c.fillRect(120, 420, 1040, 2); c.globalAlpha = 1; } },
  lightsoff: { rect: [1040, 600, 180, 360, 28, 0], text: { x: 640, y: 690, w: 700, align: 'c' },
    deco: (c, p) => { c.fillStyle = '#000'; c.globalAlpha = 0.4; c.fillRect(0, 0, 1280, 800); c.globalAlpha = 1; } },
  gate: { rect: [640, 400, 1280, 800, 0, 0], text: { x: 640, y: 400, w: 900, align: 'c' },
    deco: (c, p) => { c.globalAlpha = 0.14; c.fillStyle = p.acc; c.fillRect(0, 0, 640, 800); c.globalAlpha = 1; } },
  checklist: { rect: [640, 400, 760, 440, 24, 0], text: { x: 560, y: 400, w: 600, align: 'l' } },
  polaroid: { rect: [640, 380, 360, 440, 6, 0], text: { x: 640, y: 560, w: 340, align: 'c' } },
  signature: { rect: [640, 400, 1040, 200, 0, 0], text: { x: 200, y: 400, w: 960, align: 'l' } },
  roadsign: { rect: [640, 380, 520, 320, 40, 0], text: { x: 640, y: 380, w: 440, align: 'c' },
    deco: (c, p) => { c.globalAlpha = 0.1; c.fillStyle = p.ink; c.fillRect(0, 560, 1280, 240); c.globalAlpha = 1; } },
  tv: { rect: [640, 380, 760, 470, 36, 0], text: { x: 640, y: 380, w: 400, align: 'c' } },
};
const endLayout = () => (F.style?.end ? END[F.style.end] || (() => { throw Error(`style.end: unknown layout "${F.style.end}"`); })() : null);
function endDeco(c, p) { const L = endLayout(); L?.deco?.(c, p); }

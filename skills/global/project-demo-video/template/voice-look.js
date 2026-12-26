// Looks: "look": "<name>" or { name, ... }. A look sets colours, ground, type, where text stands, device frame, shadow and camera angle.
// Brand colour, logo and pictures still come from the film; "style" keys win over the look. Loaded after voice-style.js.
let LK = null;                                         // The film's look, or null.

// Colour helpers on #rrggbb.
const hex3 = (x) => { const s = x.length === 4 ? '#' + [...x.slice(1)].map((c) => c + c).join('') : x; return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const lum = (x) => { const [r, g, b] = hex3(x).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, r) => r - p); return (x + 0.05) / (y + 0.05); };
const readable = (bg) => (contrast('#ffffff', bg) >= contrast('#16171c', bg) ? '#ffffff' : '#16171c');
// The colour itself, or as little as needed darker or lighter to reach a contrast on bg.
function legible(col, bg, min = 4.5) { const goal = readable(bg); for (let k = 0; k <= 1; k += 0.05) { const c = mixHex(full6(col), goal, k); if (contrast(c, bg) >= min) return c; } return goal; }
const full6 = (x) => '#' + hex3(x).map((v) => v.toString(16).padStart(2, '0')).join('');

// vars(o, acc): bg ground, hi its lighter part, card paper and tiles, ink text, pop the *accent* words, flood a statement's colour.
// text[place]: [x, width, size, align, y] of the text beside a device (right, left, top), alone (mid), under a clip (cap).
const LOOKS = {
  paper: {
    vars: (o, acc) => (dark ? { bg: '#1c1a17', card: '#2a2723', ink: '#f0e8d8' } : { bg: '#f3ead9', card: '#fdf8ec', ink: '#221e18' }),
    type: { wght: 480, wdth: 96, track: -0.018 }, dev: { b: 3, r: 0.8, ink: true }, flat: true, k: 0.94,
    text: { right: [92, 500, 50, 'l', 190], left: [700, 490, 50, 'l', 190], top: [92, 1096, 42, 'l', 84], mid: [92, 1000, 60, 'l', 200], cap: [92, 1096, 42, 'l', 690] },
  },
  night: {
    vars: (o, acc) => (dark ? { bg: '#090a10', card: '#1c1e29', ink: '#f1f1f7' } : { bg: '#a9b4c6', card: '#e9edf4', ink: '#10141f' }),
    type: { wght: 620, wdth: 100, track: -0.03 }, dev: { b: 9, r: 1, glow: true },
    text: { right: [84, 560, 78, 'l', 610], left: [640, 560, 78, 'l', 610], top: [84, 1112, 58, 'l', 82], mid: [0, 1100, 96, 'c', 620], cap: [84, 1100, 58, 'l', 706] },
  },
  desk: {
    vars: (o, acc) => (dark ? { bg: '#33261d', card: '#211913', ink: '#f8eee0' } : { bg: '#dcbf97', card: '#fffdf7', ink: '#2a1c10' }),
    type: { wght: 560, wdth: 88, rond: 100, track: -0.015 }, dev: { b: 10, r: 1, contact: true }, tilt: [6, 0, -1.4], k: 0.96,
    text: { right: [88, 520, 64, 'l', 400], left: [700, 500, 64, 'l', 400], top: [0, 1120, 54, 'c', 82], mid: [0, 1100, 84, 'c', 400], cap: [0, 1100, 54, 'c', 700] },
  },
  field: {
    vars: (o, acc) => { const bg = full6((dark && o.dark) || o.color || (dark ? mixHex(full6(acc), '#07090c', 0.62) : full6(acc))), ink = readable(bg); return { bg, ink, card: dark ? '#1d1f26' : '#ffffff', pop: o.pop || o.second || mixHex('#ffd34d', ink, 0.12), flood: o.second || ink }; },
    type: { wght: 850, wdth: 122, track: -0.045 }, dev: { b: 8, r: 0.9 }, flat: true, k: 1.1,
    text: { right: [60, 660, 128, 'l', 400], left: [620, 610, 128, 'l', 400], top: [60, 1160, 84, 'l', 82], mid: [0, 1180, 190, 'c', 400], cap: [60, 1160, 84, 'l', 690] },
  },
  draft: {
    vars: (o, acc) => (dark ? { bg: '#0f141c', card: '#161d28', ink: '#dfe8f4' } : { bg: '#f1f4f7', card: '#ffffff', ink: '#1a2430' }),
    type: { wght: 420, wdth: 110, track: -0.01 }, dev: { b: 2, r: 0.9, ink: true }, flat: true, k: 0.98,
    text: { right: [112, 420, 40, 'l', 250], left: [760, 420, 40, 'l', 250], top: [112, 1050, 36, 'l', 88], mid: [112, 1000, 54, 'l', 250], cap: [112, 1050, 36, 'l', 690] },
  },
  // A coloured sweep under product light. floor, wall: { light, dark }; lamp: { pos, key, fill, size }, pool, shine, passes: see voice-studio.js.
  studio: {
    vars: (o, acc) => { const c = (v, d) => full6((typeof v === 'string' ? v : v?.[dark ? 'dark' : 'light']) || d), floor = c(o.floor, dark ? mixHex(full6(acc), '#08090c', 0.8) : mixHex(full6(acc), '#ffffff', 0.72)), wall = c(o.wall, floor); return { bg: c(o.text, wall), floor, wall, card: dark ? '#1b1e22' : '#ffffff', ink: readable(wall) === '#ffffff' ? '#f7f7f4' : '#17181b' }; },
    type: { wght: 640, wdth: 104, rond: 100, track: -0.035 }, dev: { b: 7, r: 1 },
    text: { right: [84, 540, 84, 'l', 400], left: [680, 520, 84, 'l', 400], top: [0, 1120, 66, 'c', 84], mid: [0, 1100, 104, 'c', 400], cap: [0, 1100, 62, 'c', 700] },
  },
  real: {
    vars: (o, acc) => { const g = o.ground || mixHex(full6(acc), dark ? '#14161b' : '#eef0f2', dark ? 0.86 : 0.86); return { bg: g, card: dark ? '#22252c' : '#ffffff', ink: readable(g) === '#ffffff' ? '#f5f6f8' : '#1b1d22' }; },
    type: { wght: 540, wdth: 100, track: -0.025 }, dev: { b: 9, r: 1 },
    text: { right: [96, 540, 68, 'l', 400], left: [680, 520, 68, 'l', 400], top: [0, 1120, 54, 'c', 82], mid: [0, 1100, 84, 'c', 400], cap: [0, 1100, 54, 'c', 690] },
  },
};

// Before the page is built: names, type and camera. The colours follow in lookColours(), once the clips are loaded ("real" reads one).
function setupLook() {
  LK = null; const o = typeof F.look === 'string' ? { name: F.look } : F.look;
  if (!o) return;
  const L = LOOKS[o.name];
  if (!L) throw Error(`look: unknown name "${o.name}"`);
  LK = { ...L, ...o, o, name: o.name, dev: L.dev, text: L.text };
  if (typeof o.tilt === 'number') LK.tilt = [o.tilt, 0, -o.tilt * 0.23];
  applyType({ ...L.type, ...(F.style?.type || {}) });
  for (const [n, d] of Object.entries(DEV)) { if (n !== 'watch') d.r *= LK.dev.r; d.b = n === 'window' ? (LK.dev.ink ? LK.dev.b : 0) : n === 'watch' && !LK.dev.ink ? d.b : LK.dev.b; }
}
function lookColours(css, acc) {
  if (!LK) return;
  if (LK.name === 'real' && !LK.o.ground) { const c = Object.values(CLIPS)[0]?.im?.[0]; if (c) LK.o.ground = mixHex(meanColour(c), dark ? '#101216' : '#f4f3f1', dark ? 0.72 : 0.7); }
  const v = LK.vars(LK.o, acc); LK.v = v;
  v.pop = v.pop && contrast(v.pop, v.bg) >= 3 ? v.pop : legible(acc, v.bg, 4.5);
  v.flood ??= acc; v.onFlood = v.flood === acc ? F.onAccent || readable(full6(acc)) : legible(v.bg, v.flood, 4.5); v.cink = readable(v.card) === '#ffffff' ? (LK.name === 'field' || LK.name === 'real' ? '#f3f3f8' : v.ink) : LK.name === 'field' || LK.name === 'real' ? '#1b1d22' : v.ink;
  v.cpop = legible(acc, v.card, 4.5);
  for (const [k, x] of Object.entries({ bg: v.bg, hi: v.bg, card: v.card, ink: v.ink, sh: LK.flat ? 'transparent' : dark ? '#000' : '#1a120a88', cink: v.cink, pop: v.pop, cpop: v.cpop })) css.setProperty('--' + k, x);
  const st = document.createElement('style'), line = `1.5px color-mix(in srgb,var(--cink) ${LK.dev.ink ? 85 : 14}%,transparent)`;
  st.textContent = `.tile,.cardlbl,.sat,.lay,.sheet{color:var(--cink)}.sat{color:var(--cpop)}` + (LK.flat ? `.tile,.sat{box-shadow:0 0 0 ${line}!important}` : '');
  LK.line = `0 0 0 ${line}`; document.head.append(st);
}
function meanColour(im) { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 1, 1); return '#' + [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''); }

const popCol = () => LK?.v?.pop ?? F.acc;               // Colour of *accent* words on the ground.
const floodCol = () => LK?.v?.flood ?? F.acc, onFlood = () => LK?.v?.onFlood ?? (F.onAccent || '#fff');
const frameCol = (watch) => (LK ? (LK.dev.ink ? 'var(--ink)' : watch && dark ? '#34363f' : dark ? '#2b2d35' : '#1c1d23') : null);
// Frame and shadow of a device: b px of frame, w its width. AIR: how high it still is ("weight").
function frameShadow(b, w) {
  const col = frameCol(false), air = airShadow(AIR), k = mix(0.6, 1, clamp(w / 900)), L = LK.dev;
  const s = L.glow ? `0 0 0 ${b + 1}px #ffffff${dark ? '2b' : '55'},0 0 ${150 * k}px ${10 * k}px color-mix(in srgb,var(--accent) ${dark ? 42 : 30}%,transparent)`
    : L.contact ? `${3 * k}px ${5 * k}px ${6 * k}px ${b}px #0000004d,${10 * k}px ${22 * k}px ${34 * k}px ${b - 6}px #00000059` : LK.flat ? '' : `0 ${46 * k}px ${100 * k}px -${28 * k}px #0008,0 2px 6px #0003`;
  return [`0 0 0 ${b}px ${col}`, s, air].filter(Boolean).join(',');
}
// Text place for a beat, or null for the engine's own.
function lookText(b, x) {
  if (!LK || b.count) return null;
  const T = LK.text, st = b.type, key = st === 'screen' || st === 'cards' || st === 'compare' ? (b.side === 'top' || (st === 'cards' && !b.side && b.layout === 'shelf') ? 'top' : b.side === 'left' ? 'left' : 'right') : { logo: 'mid', footage: 'cap', split: 'top', words: 'cap' }[st];
  if (st === 'statement') { const [px, w, size, al] = T.mid; return [px, 0, w, size, al, 400]; }
  if (!key) return null;
  let [px, w, size, al, y] = T[key];
  if (LK.o.curtain && al === 'l' && px < 124) { w -= 124 - px; px = 124; }                // Clear of the cloth at the side.
  const cut = LK.name === 'field' && LK.o.split && LK.o.split.dir !== 'h' ? 1280 * (LK.o.split.at ?? 0.5) : 0;   // Text stays on its own side of the split.
  if (cut && key === 'right') w = Math.min(w, cut - px - 28);
  if (cut && key === 'left') { w = px + w - Math.max(px, cut + 28); px = Math.max(px, cut + 28); }
  return [px, 0, w, size, al, y];
}

// The ground, in #back. What stands still is painted once.
const PAINTED = {};
function painted(c, key, fn) {
  if (!PAINTED[key]) { const v = document.createElement('canvas'); v.width = 2560; v.height = 1600; const g = v.getContext('2d'); g.scale(2, 2); fn(g); PAINTED[key] = v; }
  c.drawImage(PAINTED[key], 0, 0, 1280, 800);
}
const GROUND = {
  // rule: "none", "lines" or "table" (columns: [x, ...]). border: true, or { open: "word" }: the notice border opens there.
  paper(c, t, o, p) {
    painted(c, 'paper', (g) => {
      g.fillStyle = p.bg; g.fillRect(0, 0, 1280, 800); g.strokeStyle = p.ink; g.lineWidth = 0.7;
      for (let i = 0; i < 1500; i++) { const x = rnd(i, 1) * 1280, y = rnd(i, 2) * 800, a = rnd(i, 3) * 6.3, l = 4 + rnd(i, 4) * 12; g.globalAlpha = 0.025 + 0.05 * rnd(i, 5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.7) * l * 1.6, y + Math.sin(a + 0.7) * l * 1.6); g.stroke(); }
      g.lineWidth = 1; g.globalAlpha = 0.11;
      if (o.rule === 'lines') { for (let y = 44; y < 800; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); } g.globalAlpha = 0.5; g.strokeStyle = LK.v.pop; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 800); g.stroke(); }
      if (o.rule === 'table') { g.globalAlpha = 0.2; for (const x of o.columns || [64, 720, 1216]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 800); g.stroke(); } g.lineWidth = 2; for (const y of [140, 146]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); } }
      g.globalAlpha = 1;
    });
    if (!o.border) return;
    const k = o.border.open ? 1 - tween(t - when(o.border.open), 1.1) : 1;
    c.strokeStyle = p.ink; c.lineCap = 'butt';
    for (const [d, w] of [[26, 7], [38, 1.5]]) { const L = 2 * (1280 - 2 * d + 800 - 2 * d); if (k < 0.003) continue; c.lineWidth = w; c.setLineDash(k < 1 ? [L * k, L] : []); c.beginPath(); c.moveTo(640, 800 - d); c.lineTo(1280 - d, 800 - d); c.lineTo(1280 - d, d); c.lineTo(d, d); c.lineTo(d, 800 - d); c.lineTo(640, 800 - d); c.lineDashOffset = 0; c.stroke(); }
    c.setLineDash([]);
  },
  // lights: [{ x, y, r, color, on, off, moves: [{ at, x, y, r, v }] }], curtain: true or a colour.
  night(c, t, o, p) {
    c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800);
    const fl = c.createLinearGradient(0, 600, 0, 800); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, `rgba(0,0,0,${dark ? 0.55 : 0.22})`); c.fillStyle = fl; c.fillRect(0, 600, 1280, 200);
    LK.lamps ??= (o.lights || [{ x: 930, y: 330, r: 640 }, { x: 180, y: 120, r: 420, v: 0.45 }]).map((l) => {
      const T = Object.fromEntries(['x', 'y', 'r', 'v'].map((k) => [k, new Track(k === 'v' && l.on ? 0 : l[k] ?? { v: 1, r: 520 }[k], true)]));
      if (l.on) T.v.to(when(l.on), l.v ?? 1); for (const m of l.moves || []) for (const k in T) if (m[k] !== undefined) T[k].to(when(m.at), m[k]); if (l.off) T.v.to(when(l.off), 0);
      return { T, col: hex3(l.color || (dark ? '#ffcf8f' : '#fff4dc')).join() };
    });
    for (const { T, col } of LK.lamps) {
      const [x, y, r, v] = ['x', 'y', 'r', 'v'].map((k) => T[k].at(t)), a = clamp(v) * (dark ? 0.34 : 0.85); if (a < 0.004) continue;
      const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.45, `rgba(${col},${a * 0.42})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, 1280, 800);
    }
    if (o.curtain) painted(c, 'curtain', (g) => { drawCloth(g, 0, 0, 92, 800, o.curtain === true ? null : o.curtain, 5); drawCloth(g, 1188, 0, 92, 800, o.curtain === true ? null : o.curtain, 5); });
  },
  // wood: false for plain felt, lamp: [x, y] or false.
  desk(c, t, o, p) {
    painted(c, 'desk', (g) => {
      const wood = o.wood !== false, base = wood ? p.bg : full6(o.color || (dark ? '#22302b' : '#b9cbbd')); g.fillStyle = base; g.fillRect(0, 0, 1280, 800);
      if (wood) for (let i = 0; i < 5; i++) {
        const y0 = i * 160; g.fillStyle = i % 2 ? '#000' : '#fff'; g.globalAlpha = 0.035; g.fillRect(0, y0, 1280, 160); g.strokeStyle = dark ? '#000' : '#5a3412';
        for (let j = 0; j < 22; j++) { const y = y0 + 4 + j * 7.2, a = 3 + 7 * rnd(i, j), f = 0.0025 + 0.004 * rnd(j, i + 9); g.globalAlpha = (dark ? 0.12 : 0.05) + 0.07 * rnd(i * 31 + j, 4); g.lineWidth = 0.6 + 1.5 * rnd(j, i + 3); g.beginPath(); for (let x = 0; x <= 1280; x += 16) { const Y = y + a * Math.sin(x * f + i * 2 + j * 0.16) * Math.sin(x * 0.0021 + i); x ? g.lineTo(x, Y) : g.moveTo(x, Y); } g.stroke(); }
        g.globalAlpha = dark ? 0.5 : 0.3; g.fillStyle = '#2a1606'; g.fillRect(0, y0, 1280, 1.6);
      } else { g.fillStyle = p.ink; for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.05 * rnd(i, 8); g.fillRect(rnd(i, 1) * 1280, rnd(i, 2) * 800, 1.4, 1.4); } }
      g.globalAlpha = 1;
      if (o.lamp === false) return;
      const [x, y] = o.lamp || [200, 40], l = g.createRadialGradient(x, y, 0, x, y, 1350);
      l.addColorStop(0, `rgba(255,236,196,${dark ? 0.3 : 0.55})`); l.addColorStop(0.4, 'rgba(255,236,196,0.08)'); l.addColorStop(1, `rgba(20,8,0,${dark ? 0.5 : 0.24})`); g.fillStyle = l; g.fillRect(0, 0, 1280, 800);
    });
  },
  // color, dark, second; split: { dir: "v" | "h", at: 0.5 }, strip: { h, color, side: "bottom" }: a second flat colour.
  field(c, t, o, p) {
    c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); const two = full6(o.splitColor || (dark ? mixHex(p.bg, '#ffffff', 0.09) : mixHex(p.bg, '#000000', 0.14))); c.fillStyle = two;
    if (o.split) { const s = o.split, at = s.at ?? 0.5; s.dir === 'h' ? c.fillRect(0, 800 * at, 1280, 800) : c.fillRect(1280 * at, 0, 1280, 800); }
    if (o.strip) { c.fillStyle = o.strip.color || two; const h = o.strip.h ?? 72; c.fillRect(0, o.strip.side === 'top' ? 0 : 800 - h, 1280, h); }
  },
  // grid: px of one square, or false. corners: false hides the finder corners.
  draft(c, t, o, p) {
    painted(c, 'draft', (g) => {
      g.fillStyle = p.bg; g.fillRect(0, 0, 1280, 800); g.strokeStyle = p.ink; g.lineWidth = 0.8; const n = o.grid ?? 20;
      if (n) { g.globalAlpha = dark ? 0.085 : 0.085; for (let x = 0; x <= 1280; x += n) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 800); g.stroke(); } for (let y = 0; y <= 800; y += n) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); } g.globalAlpha = 0.16; for (let x = 0; x <= 1280; x += n * 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 800); g.stroke(); } for (let y = 0; y <= 800; y += n * 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(1280, y); g.stroke(); } }
      if (o.corners !== false) { g.globalAlpha = 0.8; g.lineWidth = 2; for (const [x, y, sx, sy] of [[36, 36, 1, 1], [1244, 36, -1, 1], [36, 764, 1, -1], [1244, 764, -1, -1]]) { g.beginPath(); g.moveTo(x, y + 44 * sy); g.lineTo(x, y); g.lineTo(x + 44 * sx, y); g.stroke(); } }
      g.globalAlpha = 1;
    });
  },
  // Under the 2D blocks: the same sweep, painted. A "stage" beat covers it with the real one.
  studio(c, t, o, p) { painted(c, 'studio', (g) => { const v = LK.v, l = g.createLinearGradient(0, 0, 0, 800); l.addColorStop(0, v.wall); l.addColorStop(0.62, v.wall); l.addColorStop(1, v.floor); g.fillStyle = l; g.fillRect(0, 0, 1280, 800); const r = g.createRadialGradient(600, 330, 60, 640, 400, 900); r.addColorStop(0, `rgba(255,255,255,${dark ? 0.09 : 0.34})`); r.addColorStop(0.5, 'rgba(255,255,255,0)'); r.addColorStop(1, `rgba(0,0,0,${dark ? 0.42 : 0.13})`); g.fillStyle = r; g.fillRect(0, 0, 1280, 800); }); },
  real(c, t, o, p) { const g = c.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, mixHex(p.bg, '#ffffff', dark ? 0.04 : 0.25)); g.addColorStop(1, mixHex(p.bg, '#000000', dark ? 0.2 : 0.05)); c.fillStyle = g; c.fillRect(0, 0, 1280, 800); },
};
// Hanging cloth with folds (stage sides and the "gate" curtain).
function drawCloth(g, x, y, w, h, col, folds) {
  const base = full6(col || mixHex(full6(F.acc), '#3a0a12', 0.72)); g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = 0; i < folds; i++) { const fx = x + (i * w) / folds, l = g.createLinearGradient(fx, 0, fx + w / folds, 0); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(0.45, 'rgba(255,255,255,.16)'); l.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = l; g.fillRect(fx, y, w / folds + 0.5, h); }
}

// draft: a thin arrow from the text to the device it speaks about.
function drawLeader(c, t) {
  if (LK?.name !== 'draft' || LK.o.arrows === false) return;
  const b = t < LOOP && B.findLast((k) => t >= k.t0); if (b?.type !== 'screen' || b.side === 'top') return;
  const e = N.texts.findLast((k) => k.beat === b && t > k.lines[0].ts[0] && t < k.out); if (!e) return;
  const w = Math.max(...e.lines.map((l) => { const z = l.lastElementChild; return z.offsetLeft + z.offsetWidth; })), left = b.side === 'left', y = e.offsetTop + e.offsetHeight + 26, x0 = e.offsetLeft, end = left ? b.r[0] + b.r[2] / 2 + 14 : b.r[0] - b.r[2] / 2 - 14, k = tween(t - e.lines[0].ts[0], 0.45);
  const a = left ? x0 + w : x0, x1 = mix(a, end, k), s = left ? -1 : 1; c.strokeStyle = LK.v.pop; c.lineWidth = 1.6; c.globalAlpha = 1 - clamp((t - e.out + 0.2) / 0.2); c.beginPath(); c.moveTo(a, y); c.lineTo(x1, y); c.moveTo(x1 - 9 * s, y - 5); c.lineTo(x1, y); c.lineTo(x1 - 9 * s, y + 5); c.stroke(); c.globalAlpha = 1;
}

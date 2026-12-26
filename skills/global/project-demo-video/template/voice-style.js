// P1: the film's own look (ease, type, backdrops on #back, text position). Loaded after voice.js.
// Film key: "style": { ease, enter, words, type, backdrop, logo, end, sfx }. Missing keys keep the old look.
let BACK_CTX = null;                                   // Set by buildDom() only when a film has a backdrop or an end layout.
const AMB = document.createElement('canvas');
AMB.width = 64; AMB.height = 40;
let BACK_SHIFT = 0;                                    // Horizon offset from the "pan" transition (P2).

function setupStyle() {
  const S = F.style || {};
  setupMotion(); setupLook();
  // google-sans-flex-latin.woff2 has no capital A (a system font fills in). Old films keep it as it was; new ones take the complete file.
  if (MV || LK || F.signoff || F.beats.some((b) => b.signoff || ['sheet', 'talk', 'footage'].includes(b.type))) { const f = document.createElement('style'); f.textContent = '@font-face{font-family:G;src:url(google-sans-flex-wide.woff2);font-weight:100 1000}'; document.head.append(f); }
  Object.assign(EASE, S.ease || {});
  if (S.type && !LK) applyType(S.type);
  if (S.backdrop && !BACKS[S.backdrop.kind]) throw Error(`style.backdrop: unknown kind "${S.backdrop.kind}"`);
  if (S.words && S.words !== 'fade' && !WORDS[S.words]) throw Error(`style.words: unknown effect "${S.words}"`);
  if (S.end) { const L = endLayout(); F.beats.forEach((b) => { if (b.type === 'end' && !b.text) b.text = L.text; }); }
  buildDom(S);
  BACK_SHIFT = 0;
}

// Extra elements, added only for films that use them, so an old film's page is unchanged:
// #back (backdrop, end decoration), #under/#over (film layers), #stage + #cover (transitions, dip, lastlight).
function buildDom(S) {
  const body = document.body, persp = q('#persp'), txt = q('#txt'), mk = (id, css) => { const e = document.createElement('div'); e.id = id; e.style.cssText = css; return e; };
  const needStage = F.loop === 'dip' || !!S.enter || F.beats.some((b) => b.enter) || S.logo === 'lastlight';
  const needLayers = needStage || (F.layers || []).length > 0;
  if (S.backdrop || S.end || LK) {
    const c = document.createElement('canvas'); c.id = 'back'; c.width = 2560; c.height = 1600;
    c.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px';
    body.insertBefore(c, persp); BACK_CTX = c.getContext('2d');
  }
  if (needLayers) {
    body.insertBefore(mk('under', 'position:absolute;inset:0;pointer-events:none'), persp);
    body.append(mk('over', 'position:absolute;inset:0;pointer-events:none'));
  }
  if (needStage) {
    const st = mk('stage', 'position:absolute;inset:0');
    body.insertBefore(st, persp); st.append(persp, txt);
    st.after(mk('cover', 'position:absolute;inset:0;pointer-events:none'));
    initEnterDOM();
  }
  BACK_SHIFT = 0;
}

// "type": weight, width, roundness, slant and tracking for every big line, from the wide font GX.
function applyType(ty) {
  const wg = ty.wght ?? 700, wd = ty.wdth ?? 100, css = document.createElement('style');
  css.textContent = `@font-face{font-family:GX;src:url(google-sans-flex-wide.woff2);font-weight:1 1000;font-stretch:25% 151%}.big{font-family:GX,G,sans-serif;font-weight:${wg};font-stretch:${wd}%;` +
    `font-variation-settings:"wght" ${wg},"wdth" ${wd},"ROND" ${ty.rond ?? 0},"slnt" ${ty.slnt ?? 0};` +
    `letter-spacing:${ty.track ?? -0.045}em;text-transform:${ty.caps ? 'uppercase' : 'none'}}`;
  document.head.append(css);
}

// Text box position for "text": {x, y, w, align, size, rot}. x is the left edge, or the centre when align is "c".
function textPos(box, T, b) {
  const c = T.align === 'c' || T.align === 'center';
  box.g = [T.x, 0, T.w, T.h ?? box.g[3], c ? 'c' : 'l', T.y];
  box.cx = T.x;
  if (T.size) box.size = T.size;
  if (T.rot) box.style.transform = `rotate(${T.rot}deg)`;
}

// Colours for the backdrop, from the theme.
const pal = () => ({ ink: LK?.v.ink ?? (dark ? '#f3f3f8' : '#1c1d23'), bg: LK?.v.bg ?? (dark ? '#0d0e13' : '#efeef6'), acc: F.acc });

// Value of a list of {at, v} keys over time, starting at v0 (a Track per call).
function sweep(list, v0, t) { const tr = new Track(v0); (list || []).forEach((k) => tr.to(when(k.at), k.v, 9.5, 0.9)); return tr.at(t); }

function drawBack(t) {
  if (!BACK_CTX) return;
  const c = BACK_CTX, eb = F.beats.find((b) => b.type === 'end');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 2560, 1600);
  const bd = F.style?.backdrop, endOn = eb && endLayout() && t >= (eb.t0 ?? 0) - 0.2;
  if (!bd && !endOn && !LK) return;
  c.setTransform(2, 0, 0, 2, 0, 0); c.save();
  if (bd) BACKS[bd.kind](c, t, bd, pal()); else if (LK) { GROUND[LK.name](c, t, LK.o, pal()); c.globalAlpha = 1; drawLeader(c, t); }
  if (endOn) endDeco(c, pal());
  c.restore();
}

// Each backdrop is drawn in a 1280x800 space and moved only by t.
const BACKS = {};
BACKS.felt = (c, t, o, p) => {
  c.globalAlpha = o.tint ?? 0.1; c.fillStyle = p.acc; c.fillRect(0, 0, 1280, 800); c.globalAlpha = 1;
  const g = c.createRadialGradient(640, 280, 0, 640, 280, 760); g.addColorStop(0, `rgba(255,255,255,${dark ? 0.06 : 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 1280, 800);
  c.globalAlpha = 0.05; c.fillStyle = p.ink; for (let y = 9; y < 800; y += 18) for (let x = 9; x < 1280; x += 18) c.fillRect(x, y, 2, 2);
  c.globalAlpha = 1;
};
BACKS.paper = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// stops: [{at, colors: [a, b, c]}]. Colours blend from the previous stop over 1.2 s, then hold.
BACKS.palette = (c, t, o, p) => {
  const stops = (o.stops || []).map((s) => ({ t: when(s.at), colors: s.colors })).sort((a, b) => a.t - b.t);
  const cur = stops.filter((s) => s.t <= t).at(-1) || { colors: [p.acc, p.ink, p.bg], t: -9 };
  const prev = stops[stops.indexOf(cur) - 1] || cur, k = smooth((t - cur.t) / 1.2);
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.filter = 'blur(120px)';
  cur.colors.forEach((col, i) => {
    const a = t * 0.3 + i * 2.1, pc = prev.colors[i] || col;
    c.globalAlpha = 0.55; c.fillStyle = mixHex(pc, col, k); c.beginPath(); c.arc(640 + 260 * Math.sin(a), 400 + 160 * Math.cos(t * 0.25 + i * 1.7), 420, 0, 7); c.fill(); });
  c.filter = 'none'; c.globalAlpha = 1;
};
// Blend two #rrggbb colours by k (0..1).
function mixHex(a, b, k) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), A = h(a), B2 = h(b);
  return '#' + A.map((v, i) => Math.round(mix(v, B2[i], k)).toString(16).padStart(2, '0')).join(''); }
BACKS.stripes = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800);
  for (let i = 0; i < 8; i++) { const x0 = i * 160 - 40, x1 = x0 + 160; c.globalAlpha = i % 2 ? 0 : 0.04; c.fillStyle = p.ink;
    c.beginPath(); c.moveTo(x0, 800); c.lineTo(x1, 800); c.lineTo(640 + (x1 - 640) * 0.3, 300); c.lineTo(640 + (x0 - 640) * 0.3, 300); c.fill(); }
  c.globalAlpha = 1;
};
BACKS.ruled = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.strokeStyle = p.ink; c.globalAlpha = 0.08; c.lineWidth = 1;
  const off = (t * (o.scroll ?? 0)) % 44;
  for (let y = -44 + off; y < 800; y += 44) { c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); }
  c.globalAlpha = 0.5; c.strokeStyle = p.acc; c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 800); c.stroke(); c.globalAlpha = 1;
};
BACKS.horizon = (c, t, o, p) => {
  const n = Math.max(1, B.length - 1), k = Math.max(0, B.findLastIndex((b) => t >= b.t0)), kb = B[k] || B[0];
  const fk = k / n, fp = Math.max(0, k - 1) / n, f = mix(fp, fk, step(t - (kb.t0 ?? 0), EASE.w, EASE.z));
  const g = c.createLinearGradient(0, 0, 2560, 0); g.addColorStop(0, o.warm || p.acc); g.addColorStop(1, o.cool || '#4a7bd0');
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.save(); c.translate(-f * 1280 + BACK_SHIFT * 0.4, 0); c.fillStyle = g; c.globalAlpha = 0.35; c.fillRect(0, 0, 2560, 800); c.restore();
  c.globalAlpha = 1;
};
BACKS.grid = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.strokeStyle = p.ink; c.globalAlpha = 0.09; c.lineWidth = 1;
  for (let i = 0; i < 10; i++) { const x = 128 + 1024 * Math.log10(i + 1); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 800); c.stroke(); }
  for (let i = 0; i < 7; i++) { const y = 120 + 560 * Math.log10(i + 1) / Math.log10(7 + 1); c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); }
  c.globalAlpha = 1;
};
BACKS.room = (c, t, o, p) => {
  const v = sweep(o.light, 0, t);
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.fillStyle = p.ink; c.globalAlpha = 0.04; c.fillRect(0, 0, 1280, 560); c.globalAlpha = 1;
  const g = c.createRadialGradient(640, 330, 0, 640, 330, 620); g.addColorStop(0, p.acc); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = 0.25 * v; c.fillStyle = g; c.fillRect(0, 0, 1280, 800); c.globalAlpha = 1;
};
BACKS.halves = (c, t, o, p) => {
  const d = sweep(o.open, 0, t) * 40; c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800);
  c.globalAlpha = 0.05; c.fillStyle = p.ink; c.fillRect(0, 0, 640 - d, 800); c.fillRect(640 + d, 0, 640 - d, 800); c.globalAlpha = 1;
};
BACKS.lanes = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.globalAlpha = 0.05; c.fillStyle = p.ink;
  c.fillRect(60, 0, 550, 800); c.fillRect(670, 0, 550, 800); c.globalAlpha = 1;
};
BACKS.finder = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.strokeStyle = p.ink; c.lineWidth = 3; c.globalAlpha = 0.5;
  for (const [x, y, sx, sy] of [[40, 40, 1, 1], [1240, 40, -1, 1], [40, 760, 1, -1], [1240, 760, -1, -1]]) { c.beginPath(); c.moveTo(x, y + 60 * sy); c.lineTo(x, y); c.lineTo(x + 60 * sx, y); c.stroke(); }
  c.globalAlpha = 0.07; c.lineWidth = 1; for (const x of [427, 853]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 800); c.stroke(); }
  for (const y of [267, 533]) { c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); }
  // Camera battery mark: body, tip and three of four bars.
  c.globalAlpha = 0.5; c.lineWidth = 3; c.beginPath(); c.roundRect(1150, 706, 56, 26, 6); c.stroke(); c.fillStyle = p.ink; c.beginPath(); c.roundRect(1209, 714, 5, 10, 2); c.fill();
  for (let i = 0; i < 3; i++) c.fillRect(1156 + i * 11.5, 712, 9, 14); c.globalAlpha = 1;
};
BACKS.road = (c, t, o, p) => {
  // speed: a number, or [{at, v}] changing by word.
  const v = (s) => (typeof o.speed === 'number' || o.speed === undefined ? o.speed ?? 1 : o.speed.filter((k) => when(k.at) <= s).at(-1)?.v ?? 1);
  let D = 0; for (let s = 0; s < t; s += 0.05) D += v(s) * 0.05;
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); c.fillStyle = p.ink; c.globalAlpha = 0.12;
  for (let i = 0; i < 12; i++) { const z = ((((i - D) % 12) + 12) % 12) + 0.5, y = 330 + 470 / z; c.fillRect(640 - 7 / z, y, 14 / z, 60 / z); }
  c.globalAlpha = 1;
};
BACKS.ambient = (c, t, o, p) => {
  c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800);
  const k = Math.max(0, B.findLastIndex((b) => t >= b.t0)), src = B[k]?.shot, im = src && IMG[src];
  if (!im) return;
  const a = AMB.getContext('2d'); a.drawImage(im, 0, 0, 64, 40); c.globalAlpha = 0.35; c.imageSmoothingEnabled = true; c.drawImage(AMB, 0, 0, 1280, 800); c.globalAlpha = 1;
};

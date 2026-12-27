// Voice-led film: one shape that never cuts, and every move keyed to a spoken word.
// Frames are a pure function of time: seek(t). Data: film (JSON), words ([word, start, end]), theme.
const LEAD = 0.6, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (q) => { q = clamp(q); return q * q * q * (q * (q * 6 - 15) + 10); };
const step = (t, w = 10, z = 0.86) => { if (t <= 0) return 0; if (w === Infinity) return 1; if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); };
class Track { constructor(v, soft) { this.v = this.c = v; this.e = []; this.soft = soft; } to(t, v, w = 9.5, z = 0.86) { if (v !== this.c) this.e.push([t, v - this.c, w, z]); this.c = v; return this; } snap(t, v) { this.e.push([t, v - this.c, Infinity, 1]); this.c = v; return this; } at(t) { return this.e.reduce((s, [a, d, w, z]) => s + d * prog(t - a, w, z, d, this.soft), this.v); } }
const q = (s) => document.querySelector(s), cam = q('#cam'), txt = q('#txt');
const el = (cls, p, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; p.append(e); return e; };
const vis = (t, a, b = 1e9) => { const e = step(t - a, EASE.text, 1), x = clamp((t - b) / 0.22) ** 2; return { o: e * (1 - x), b: (1 - e) * 12 + x * 10, y: (1 - e) * 28 - x * 16 }; };
const show = (e, v) => { e.style.visibility = v.o < 0.004 ? 'hidden' : 'visible'; e.style.opacity = v.o; e.style.filter = v.b > 0.15 ? `blur(${v.b.toFixed(2)}px)` : ''; e.style.transform = `translateY(${v.y.toFixed(2)}px)`; };
const url = (n) => 'media/' + n.replaceAll('../', '__up/');
const HI = 2, hide = (e) => { e.style.visibility = 'hidden'; }, hideP = (e) => { hide(e); hide(e.S); };
const flat = (v, c, z) => c + ((v - c) * (1500 - z)) / 1499; // Where to put something at depth z so it shows at v: the finger and cursor stand above the screen.
const put = (e, cx, cy, z, sc, op, dy, bl, sp, al) => { const n = (1500 - z) / 1499, X = 640 + (cx - 640) * n, Y = 400 + (cy - 400) * n, { S, G: [, , W, H] } = e; e.style.visibility = 'visible'; e.style.opacity = op; e.style.transform = `translate3d(${X - (W * HI) / 2}px,${Y - (H * HI) / 2}px,${z}px) scale(${(sc * n) / HI})`; S.style.visibility = al * op > 0.004 ? 'visible' : 'hidden'; S.style.opacity = al * op; S.style.filter = bl > 0.3 ? `blur(${(bl / 2).toFixed(1)}px)` : ''; S.style.transform = `translate3d(${cx - W / 2}px,${cy - H / 2 + dy}px,${e.SZ}px) scale(${(sc * Math.max(0.2, W - 2 * sp)) / W},${(sc * Math.max(0.2, H - 2 * sp)) / H})`; };

// Engine hooks: voice-*.js files add PRIM[type] = { rect(b), init(b, api), draw(b, t, api) }.
const PRIM = {}, rnd = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
let CUES = {}, HAS_PRIM = false, EASE = { w: 9.5, z: 0.86, text: 13 };
const api = { get cues() { return CUES; }, get F() { return F; }, get dark() { return dark; }, when: (r) => when(r), url: (n) => url(n), rnd, img: (n) => IMG[n],
  piece: (...a) => makePiece(...a), mini: (...a) => makeMini(...a) };
let F, W, dark, B, N, IMG, CLIPS, TOTAL, LOOP;
const norm = (x) => x.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']/gu, '');
// "sync", "one#2" (second use), "sync-0.2" (0.2 s earlier), or a number of seconds of the voice file.
const when = (r) => { if (typeof r === 'number') return r + LEAD; const m = /^(.+?)(?:#(\d+))?([+-]\d*\.?\d+)?$/.exec(r), hit = W.filter((v) => norm(v[0]) === norm(m[1]))[(m[2] || 1) - 1];
  if (!hit) throw Error(`"${r}": this word is not in the voice`); return hit[1] + LEAD + (+m[3] || 0); };
// Shown text: "*accent*", "13=thirteen" (show 13 on "thirteen"), "~word" (not spoken, follows the word before it).
let ptr = 0; const speak = (say) => (Array.isArray(say) ? say : [say]).map((line) => { let acc = false; return line.split(' ').filter(Boolean).map((k) => {
  const on = k.startsWith('*') || acc; if (k.startsWith('*')) { acc = true; k = k.slice(1); } if (k.endsWith('*')) { acc = false; k = k.slice(0, -1); }
  if (k[0] === '~') return { s: k.slice(1), acc: on }; const [s, v = s] = k.includes('=') ? k.split('=') : [k], i = W.findIndex((x, j) => j >= ptr && norm(x[0]) === norm(v));
  if (i < 0) throw Error(`"${v}" in "${line}" is not spoken after "${W[Math.max(0, ptr - 1)][0]}"`); ptr = i + 1; return { s, acc: on, t: W[i][1] + LEAD }; }); });
const DEV = { phone: { h: 624, r: 50, b: 11 }, desktop: { w: 880, r: 18, b: 11 }, tv: { w: 940, r: 12, b: 9 }, watch: { h: 430, r: 215, b: 16 }, window: { w: 1060, r: 20, b: 0 } };
const size = (d, src, k = 1) => { const g = DEV[d], im = IMG[src], ar = im.width / im.height; const w = (g.w || g.h * ar) * k, h = (g.h || g.w / ar) * k; return [w, h]; };

// Lowest pixel of the text above a device ("side": "top"): the block with the most lines, at the place fit() gives it.
const round = (d, w) => (d === 'phone' ? Math.min(DEV.phone.r, 0.118 * w) : DEV[d].r); // A small phone has smaller corners, so they never cut the clock.
const textUnder = (b) => Math.max(...[b, ...(b.steps || [])].filter((x) => x.say).map((x) => { const n = [].concat(x.say).length * (x.size || b.size || (LK ? LK.text.top[2] : 72)); return Math.max(32, 82 - n / 2) + n; }), 0);
function rect(b) {                                                    // Where the shape sits in each beat.
  if (PRIM[b.type]) return PRIM[b.type].rect?.(b) ?? [640, 400, 300, 300, 40, 0];
  if (b.type === 'end' && F.style?.end) return END[F.style.end].rect;
  if (b.pos) { const [w0, h0] = size(b.device, b.shot), g = DEV[b.device]; return [b.pos.x, b.pos.y, (b.pos.h * w0) / h0, b.pos.h, round(b.device, (b.pos.h * w0) / h0), g.b]; }
  if (b.type === 'pill') return [640, 400, 460, 78, 39, 0]; if (b.type === 'wall') return [580, 688, 232, 48, 15, 0];
  if (b.type === 'logo' || b.type === 'ring') return [640, 330, 176, 176, 44, 0]; if (b.type === 'statement') return [640, 400, 1600, 1100, 40, 0];
  if (b.type === 'end') return [640, 262, 190, 190, 48, 0];
  const d = b.device, top = b.side === 'top', side = b.side === 'left' ? 340 : b.side === 'right' ? 940 : 640; let k = b.scale || (d === 'phone' && !top && LK?.k) || 1, [w, h] = size(d, b.shot, k);
  // Two or more lines above a device push it down, and make it smaller when it no longer fits.
  const under = top ? textUnder(b) + 22 + DEV[d].b : 0, low = under > 152, room = 784 - under - (d === 'desktop' ? 44 : 0);
  const max = top ? 624 : 690; if (h > max) { w *= max / h; h = max; }
  if (b.pair) { let ph = h * 0.95; const y = low ? Math.max(458, under + ph / 2) : 458; if (low && y + ph / 2 > 772) ph = 2 * (772 - y); if (low && y - ph / 2 < under) { ph = 772 - under; return [985, under + ph / 2, (w * ph) / h, ph, round(d, (w * ph) / h), DEV[d].b]; } return [985, y, (w * ph) / h, ph, round(d, (w * ph) / h), DEV[d].b]; }
  if (low) { if (h > room) { w *= room / h; h = room; } return [side, under + h / 2, w, h, round(d, w), DEV[d].b]; }
  return [side, top ? Math.min(146 + h / 2 + (d === 'desktop' ? 8 : 0), 784 - h / 2) : 400, w, h, d === 'watch' && !b.square ? w / 2 : round(d, w), DEV[d].b]; }

async function build(film, words, theme, clips) {
  F = film; W = words.filter((x) => x[0][0] !== '['); dark = theme === 'dark'; CLIPS = clips || {}; N = {}; ptr = 0;
  setupStyle();
  const css = document.documentElement.style, acc = (dark && F.accentDark) || F.accent; for (const [k, v] of Object.entries(dark ? { ink: '#f3f3f8', bg: '#0d0e13', hi: '#1d1f29', card: '#262833', sh: '#000' } : { ink: '#1c1d23', bg: '#efeef6', hi: '#fff', card: '#fff', sh: '#14184666' })) css.setProperty('--' + k, v); css.setProperty('--accent', acc); F.acc = acc; if (dark && F.onAccentDark) F.onAccent = F.onAccentDark;
  const th = (s) => s.replaceAll('{theme}', theme), names = new Set([F.logo]); B = F.beats;
  const walk = (o) => { for (const k in o) { const v = o[k]; if (['shot', 'img', 'artImg'].includes(k) && typeof v === 'string') { o[k] = th(v); names.add(o[k]); } else if (v && typeof v === 'object') walk(v); } }; walk(B); walk(F.layers || []);
  IMG = {}; await Promise.all([...names].map(async (n) => { const i = new Image(); i.src = url(n); await i.decode().catch(() => { throw Error('cannot open ' + n); }); IMG[n] = i; }));
  for (const c of Object.values(CLIPS)) c.im = await Promise.all(Array.from({ length: c.n }, async (_, i) => { const m = new Image(); m.src = `${c.dir}/${String(i + 1).padStart(4, '0')}.jpg`; await m.decode(); return m; }));
  lookColours(css, acc);
  // Times. A beat starts when its first shown word is spoken, unless "at" says otherwise.
  const texts = [], cues = { click: [], whoosh: [], pop: [], hit: [], land: [], tick: [], sync: [], lock: [], tock: [] }; CUES = cues;
  B.forEach((b) => { if (b.type === 'talk') expandTalk(b); else if (b.type === 'curve') b.more = b.lines; });      // "lines" becomes the spoken text below.
  B.forEach((b, i) => { b.lines = b.say ? speak(b.say) : null; const first = b.lines?.flat().find((x) => x.t)?.t; b.t = b.at !== undefined && !Array.isArray(b.at) ? when(b.at) : i ? first : 0; /* An array "at" is a position (cards), not a time. */ if (b.t === undefined) throw Error(`beat ${i + 1} (${b.type}) needs "at" or a spoken "say"`);
    b.t0 = i ? b.t - ({ statement: 0.34, logo: 0.5, end: 0.3 }[b.type] ?? 0.3) : -9; b.steps = (b.steps || []).map((s) => { if (dark && s.liftDark) s.lift = s.liftDark; s.lines = s.say ? speak(s.say) : null; s.t = s.at !== undefined ? when(s.at) : s.lines?.flat().find((x) => x.t)?.t; if (s.t === undefined) throw Error(`a step of beat ${i + 1} needs "at" or a spoken "say"`); return s; }); });
  HAS_PRIM = B.some((b) => PRIM[b.type]);
  B.forEach((b, i) => planEnter(b, i, B));
  LOOP = W.at(-1)[2] + LEAD + 1.2; TOTAL = LOOP + 1.2 + (F.tail || 0); if (F.loop === false || (F.loop === undefined && (F.signoff || B.at(-1).signoff))) LOOP = TOTAL + 1; // "loop": false holds the end card instead of going back to the first beat.
  B.forEach((b, i) => { b.end = B[i + 1]?.t0 ?? LOOP; if (b.end <= b.t0) throw Error(`beat ${i + 2} starts before beat ${i + 1}`); });
  // Shape and camera tracks.
  const T = (N.T = {}), r0 = rect(B[0]); 'xywhrb'.split('').forEach((k, i) => (T[k] = new Track(r0[i], true))); const C = (N.C = {}); for (const [k, v] of Object.entries({ k: 1, px: 0, py: 0, rx: LK?.tilt?.[0] ?? 0, ry: 0, rz: LK?.tilt?.[2] ?? 0 })) C[k] = new Track(v, true);
  const go = (t, r, w = EASE.w, z = EASE.z, snap = false) => { const m = snap ? 'snap' : 'to'; T.x[m](t, r[0], w, z); T.y[m](snap ? t : t + 0.02, r[1], w, z); T.w[m](t, r[2], w, z); T.h[m](snap ? t : t + 0.04, r[3], w, z); T.r[m](t, r[4], w, 1); T.b[m](t, r[5], 12, 1); };
  const look = (t, c, r, snap = false) => { const z = c.z || 1, tl = c.tilt || LK?.tilt || [0, 0, 0], X = c.x === undefined ? 0 : (r[0] + (c.x - 0.5) * r[2] - 640) * z, Y = c.y === undefined ? 0 : (r[1] + (c.y - 0.5) * r[3] - 400) * z; [['k', z], ['px', -X + (c.dx || 0)], ['py', -Y + (c.dy || 0)], ['rx', tl[0]], ['ry', tl[1]], ['rz', tl[2]]].forEach(([k, v]) => C[k][snap ? 'snap' : 'to'](t, v, c.speed || 6, 1)); };
  B.forEach((b, i) => { b.r = rect(b); if (!i) return; const wide = b.type === 'statement'; if (b.pair) { const c = [...b.r]; c[0] = 640; go(b.t0, c); go(when(b.pair.at) - 0.16, b.r, 8.5); } else go(b.t0, b.r, wide ? 8.5 : EASE.w, wide ? 1 : EASE.z, !!b.tr);
    look(b.t0, b.cam ??= b.pos?.tilt ? { tilt: b.pos.tilt } : {}, b.r, !!b.tr); if (b.type === 'statement' || b.type === 'end' || b.type === 'logo') cues.hit.push(b.t); pushWhoosh(b); b.steps.forEach((s) => s.cam && look(s.t - 0.2, s.cam, b.r)); });
  go(LOOP, r0); look(LOOP, {}, r0); cues.whoosh.push(LOOP);
  // Layers inside the shape, and things around it.
  let nP = 0; N.back = el('', cam); N.s = el('', cam); N.s.style.overflow = 'hidden'; const seen = {}, img = (n) => `<img src="${url(n)}">`;
  const lay = (parent, o) => { const e = el('lay', parent); if (o.clip) { const c = CLIPS[o.clipKey], cv = document.createElement('canvas'); cv.width = c.im[0].width; cv.height = c.im[0].height; e.append(cv); e.C = c; } else e.innerHTML = img(o.shot); return e; };
  B.forEach((b, i) => {
    const cue = (s, k) => cues[k].push(s);
    if (PRIM[b.type]) { b.root = el('', cam); b.root.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px;display:none'; PRIM[b.type].init(b, api); }
    if (b.layers) b.layers.forEach((o) => makeLayer(o, cam));
    if (b.type === 'pill') { b.L = el('lay', N.s, `<div style="position:absolute;left:32px;top:22px;font-size:25px;font-weight:500;white-space:nowrap">${b.text}</div><div style="position:absolute;right:9px;top:9px;height:60px;border-radius:30px;background:${acc};color:${F.onAccent || '#fff'};font:600 21px/60px G;padding:0 30px">${b.button || 'Go'}</div>`); b.click = b.t0 < 0 ? B[i + 1].t0 - 0.12 : b.end - 0.12; cue(b.click, 'click'); }
    else if (b.type === 'wall') { const it = b.items, html = (x) => (x.img ? img(x.img) : '') + `<span>${x.label}</span>`; b.L = el('lay', N.s, `<div class="tile" style="box-shadow:none;background:none">${html(it[0])}</div>`); b.tiles = []; for (let r = 0; r < 11; r++) for (let c = -1; c < 7; c++) { if (r === 9 && c === 2) continue; const e = el('tile', N.back, html(it[(r * 5 + (c + it.length) * 3) % it.length])); e.style.position = 'absolute'; e.X = 640 + (c - 2.5) * 246 + (r % 2 ? 60 : -60); e.Y = 400 + (r - 5) * 72; e.D = Math.hypot(e.X - 640, e.Y - 400); e.k = r; b.tiles.push(e); } }
    else if (['logo', 'ring', 'end'].includes(b.type)) { const endReceipt = b.type === 'end' && F.style?.end === 'receipt', tile = b.type === 'end' && END[F.style?.end]?.logo; b.L = seen[b.type === 'end' ? 'end' : 'logo'] ||= el('lay', N.s, endReceipt ? `<img src="${url(F.logo)}" style="position:absolute;left:50%;top:54px;transform:translateX(-50%);width:128px;height:128px;border-radius:30px;object-fit:cover;box-shadow:0 10px 26px -10px var(--sh)"><div style="position:absolute;left:36px;right:36px;top:216px;border-top:2px dashed color-mix(in srgb,var(--ink) 18%,transparent)"></div>` : tile ? `<img src="${url(F.logo)}" style="position:absolute;left:${tile[0]}px;top:${tile[1]}px;width:${tile[2]}px;height:${tile[2]}px;border-radius:${tile[2] * 0.235}px;object-fit:cover;box-shadow:0 10px 26px -10px var(--sh)">` : logoTile(IMG[F.logo])); if (b.type === 'ring') { const a = when(b.from ?? b.t - LEAD), z = when(b.until), n = b.items.length; b.sats = b.items.map((x, j) => { const e = el('sat' + (x.img ? '' : ' wide'), cam, x.img ? img(x.img) : x.label); e.t = a + ((z - a) * j) / Math.max(1, n - 1) - 0.1; cue(e.t, 'pop'); return e; }); } }
    else if (b.type === 'statement') { b.L = null; if (b.icon === 'lock') { b.lock = el('', txt, `<svg width="104" height="120" viewBox="0 0 104 120" style="overflow:visible"><path d="M27 58V36a25 25 0 0 1 50 0v22" fill="none" stroke="${onFlood()}" stroke-width="12" stroke-linecap="round"/><rect x="8" y="54" width="88" height="62" rx="18" fill="${onFlood()}"/><circle cx="52" cy="85" r="9" fill="${floodCol()}"/></svg>`); b.lock.style.cssText = 'position:absolute;left:588px;top:166px'; b.snap = when(b.snapAt || W.at(-1)[1]); cue(b.snap, 'lock'); } }
    else if (b.type === 'screen') { b.L = el('lay', N.s); b.L.style.cssText += 'right:auto;bottom:auto;transform-origin:0 0;background:var(--card)'; b.L.style.width = b.r[2] + 'px'; b.L.style.height = b.r[3] + 'px'; b.views = [Object.assign(lay(b.L, b), { t: b.t0 })]; b.parts = [];
      const im = IMG[b.shot]; let live = b.shot; const piece = (s, box, kind) => { const [x, y, w, h] = box, r = b.r, src = s.src || live, pim = IMG[src] || im, ih = (r[2] * pim.height) / pim.width, W = w * r[2], H = h * ih, rad = s.radius ?? 14, S = el('', cam), e = el('piece', cam); N.s.after(S); S.style.cssText = `left:0;top:0;width:${W}px;height:${H}px;border-radius:${rad}px;background:${dark ? '#000' : '#141846'};visibility:hidden`; e.style.cssText = `left:0;top:0;width:${W * HI}px;height:${H * HI}px;border-radius:${rad * HI}px;background-image:url("${url(src)}");background-size:${r[2] * HI}px auto;background-position:${-x * r[2] * HI}px ${-y * ih * HI}px${kind === 'lift' ? `;box-shadow:0 0 0 ${HI}px #8883` : ''};visibility:hidden`; Object.assign(e, { K: kind, s, t: s.t, S, SZ: 1.15 + (nP++ % 16) * 0.02, G: [r[0] - r[2] / 2 + x * r[2], r[1] - r[3] / 2 + y * ih, W, H] }); b.parts.push(e); return e; };
      if (b.count) { b.num = el('big', txt); b.ca = when(b.count.at) - 0.06; b.cz = when(b.count.end) - 0.02; cues.tick.push(b.ca, b.cz - b.ca); cue(b.ca, 'hit'); }
      b.steps.forEach((s) => { stepExtras(b, s); if (s.shot || s.clip) { const v = lay(b.L, s); v.t = s.t; v.from = s.from; b.views.push(v); if (s.shot) live = s.shot; } if (s.tap) { s.tt = s.tapAt ? when(s.tapAt) : s.t - 0.06; cue(s.tt, 'click'); } if (s.lift) { piece(s, s.lift, 'lift'); cue(s.t, 'pop'); } if (s.drop) { const [x, y, w, h] = s.drop, ih = b.r[2] * im.height / im.width; s.mask = el('', b.L); s.mask.style.cssText = `position:absolute;left:${x * b.r[2] - 2}px;top:${y * ih - 2}px;width:${w * b.r[2] + 4}px;height:${h * ih + 4}px;background:${th(String((dark && s.coverDark) || s.cover || 'var(--card)'))}`; piece(s, s.drop, 'drop'); cue(s.t, 'land'); } });
      if (b.pair) { const p = b.pair, g = size(p.device, p.shot, p.device === 'desktop' || p.device === 'tv' ? 0.7 : 0.9); p.g = g; p.t = when(p.at) - 0.16; p.e = el('', N.back); p.e.style.cssText = `position:absolute;width:${g[0]}px;height:${g[1]}px`; if (p.device === 'desktop') p.e.innerHTML = `<div class="stand" style="position:absolute;left:50%;margin-left:-130px;width:260px;height:52px;top:${g[1] + 5}px"><i></i><i></i></div>`; const in_ = el('lay', p.e); in_.style.cssText += `border-radius:${Math.min(round(p.device, g[0]), g[1] / 2)}px;box-shadow:${LK ? frameShadow(LK.dev.b, g[0]) : '0 0 0 9px #1c1d23,0 40px 80px -24px var(--sh)'};background:var(--card)`; p.a = lay(in_, p); if (p.after) { p.z = lay(in_, { shot: th(p.after) }); names.add(th(p.after)); p.tz = when(p.afterAt) + 0.3; cues.sync.push(p.tz - 0.3, p.tz); } p.dots = [0, 1, 2, 3, 4].map(() => el('dot', cam)); cue(p.t, 'whoosh'); } }
    // Text blocks: the beat, then each step that says something.
    const blocks = [b, ...b.steps].filter((x) => x.lines); blocks.forEach((x, j) => { const from = x.lines.flat().find((y) => y.t).t, next = blocks[j + 1] ? blocks[j + 1].lines.flat().find((y) => y.t).t - (b.type === 'overprint' || b.type === 'glow' ? 0.14 : 0.32) : endOf(b, i);
      const push = b.steps.find((s) => s.cam && (s.cam.z || 1) > 1.1 && s.t > from); texts.push(place(b, x, Math.min(next, push ? push.t - 0.1 : 1e9, x.until !== undefined && (x !== b || ['stage', 'crew', 'overprint', 'glow'].includes(b.type)) ? when(x.until) : 1e9))); });   // A camera push needs the room.
  });
  N.texts = texts; N.stand = el('stand', cam, '<i></i><i></i>'); N.tap = el('', cam); N.tap.id = 'tap';
  N.cur = el('', cam, '<svg viewBox="0 0 24 24" width="30"><path d="M5 2.5v17l4.6-4 2.9 6.4 2.9-1.3-2.9-6.3 6.1-.6z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>'); N.cur.id = 'cur';
  initFilmLayers(); initSignoffs(txt);
  await document.fonts.load('700 40px G'); await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); texts.forEach(fit); fitSignoffs(); B.forEach((b, i) => b.type === 'cards' && cardRoom(b, texts.filter((e) => e.beat === b))); seek(0); return { TOTAL, CUTS: B.flatMap((b) => [...(b.tr ? [b.tr.tb] : []), ...(['crew', 'lounge'].includes(b.type) ? b.shots.filter((x) => b.type === 'crew' || x.at !== undefined).map((x) => when(x.at)) : [])]), CUES: { ...cues, main: F.drop ? when(F.drop) : cues.hit.length ? (cues.tick[0] ?? cues.hit[1] ?? cues.hit[0]) : 1, calm: F.calm ? when(F.calm) : B.filter((b) => b.type === 'statement').at(-1)?.t ?? B.at(-1).t, end: B.at(-1).t, loop: LOOP } };
}

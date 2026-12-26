// Voice-led film: one shape that never cuts, and every move keyed to a spoken word.
// Frames are a pure function of time: seek(t). Data: film (JSON), words ([word, start, end]), theme.
const LEAD = 0.6, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (q) => { q = clamp(q); return q * q * q * (q * (q * 6 - 15) + 10); };
const step = (t, w = 10, z = 0.86) => { if (t <= 0) return 0; if (w === Infinity) return 1; if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); };
class Track { constructor(v) { this.v = this.c = v; this.e = []; } to(t, v, w = 9.5, z = 0.86) { if (v !== this.c) this.e.push([t, v - this.c, w, z]); this.c = v; return this; } snap(t, v) { this.e.push([t, v - this.c, Infinity, 1]); this.c = v; return this; } at(t) { return this.e.reduce((s, [a, d, w, z]) => s + d * step(t - a, w, z), this.v); } }
const q = (s) => document.querySelector(s), cam = q('#cam'), txt = q('#txt');
const el = (cls, p, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; p.append(e); return e; };
const vis = (t, a, b = 1e9) => { const e = step(t - a, EASE.text, 1), x = clamp((t - b) / 0.22) ** 2; return { o: e * (1 - x), b: (1 - e) * 12 + x * 10, y: (1 - e) * 28 - x * 16 }; };
const show = (e, v) => { e.style.visibility = v.o < 0.004 ? 'hidden' : 'visible'; e.style.opacity = v.o; e.style.filter = v.b > 0.15 ? `blur(${v.b.toFixed(2)}px)` : ''; e.style.transform = `translateY(${v.y.toFixed(2)}px)`; };
const url = (n) => 'media/' + n.replaceAll('../', '__up/');
const HI = 2, hide = (e) => { e.style.visibility = 'hidden'; }, hideP = (e) => { hide(e); hide(e.S); };
const flat = (v, c, z) => c + ((v - c) * (1500 - z)) / 1499; // Where to put something at depth z so it shows at v: the finger and cursor stand above the screen.
const put = (e, cx, cy, z, sc, op, dy, bl, sp, al) => { const n = (1500 - z) / 1499, X = 640 + (cx - 640) * n, Y = 400 + (cy - 400) * n, { S, G: [, , W, H] } = e; e.style.visibility = 'visible'; e.style.opacity = op; e.style.transform = `translate3d(${X - (W * HI) / 2}px,${Y - (H * HI) / 2}px,${z}px) scale(${sc / HI})`; S.style.visibility = al * op > 0.004 ? 'visible' : 'hidden'; S.style.opacity = al * op; S.style.filter = bl > 0.3 ? `blur(${(bl / 2).toFixed(1)}px)` : ''; S.style.transform = `translate3d(${X - W / 2}px,${Y - H / 2 + dy}px,${e.SZ}px) scale(${(sc * Math.max(0.2, W - 2 * sp)) / W},${(sc * Math.max(0.2, H - 2 * sp)) / H})`; };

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
const textUnder = (b) => Math.max(...[b, ...(b.steps || [])].filter((x) => x.say).map((x) => { const n = [].concat(x.say).length * (x.size || b.size || 72); return Math.max(32, 82 - n / 2) + n; }), 0);
function rect(b) {                                                    // Where the shape sits in each beat.
  if (PRIM[b.type]) return PRIM[b.type].rect?.(b) ?? [640, 400, 300, 300, 40, 0];
  if (b.type === 'end' && F.style?.end) return END[F.style.end].rect;
  if (b.pos) { const [w0, h0] = size(b.device, b.shot), g = DEV[b.device]; return [b.pos.x, b.pos.y, (b.pos.h * w0) / h0, b.pos.h, round(b.device, (b.pos.h * w0) / h0), g.b]; }
  if (b.type === 'pill') return [640, 400, 460, 78, 39, 0]; if (b.type === 'wall') return [580, 688, 232, 48, 15, 0];
  if (b.type === 'logo' || b.type === 'ring') return [640, 330, 176, 176, 44, 0]; if (b.type === 'statement') return [640, 400, 1600, 1100, 40, 0];
  if (b.type === 'end') return [640, 262, 190, 190, 48, 0];
  const d = b.device, top = b.side === 'top', side = b.side === 'left' ? 340 : b.side === 'right' ? 940 : 640; let k = b.scale || 1, [w, h] = size(d, b.shot, k);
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
  const walk = (o) => { for (const k in o) { const v = o[k]; if (['shot', 'img'].includes(k) && typeof v === 'string') { o[k] = th(v); names.add(o[k]); } else if (v && typeof v === 'object') walk(v); } }; walk(B); walk(F.layers || []);
  IMG = {}; await Promise.all([...names].map(async (n) => { const i = new Image(); i.src = url(n); await i.decode().catch(() => { throw Error('cannot open ' + n); }); IMG[n] = i; }));
  for (const c of Object.values(CLIPS)) c.im = await Promise.all(Array.from({ length: c.n }, async (_, i) => { const m = new Image(); m.src = `${c.dir}/${String(i + 1).padStart(4, '0')}.jpg`; await m.decode(); return m; }));
  // Times. A beat starts when its first shown word is spoken, unless "at" says otherwise.
  const texts = [], cues = { click: [], whoosh: [], pop: [], hit: [], land: [], tick: [], sync: [], lock: [] }; CUES = cues;
  B.forEach((b, i) => { b.lines = b.say ? speak(b.say) : null; const first = b.lines?.flat().find((x) => x.t)?.t; b.t = b.at !== undefined && !Array.isArray(b.at) ? when(b.at) : i ? first : 0; // An array "at" is a position (cards), not a time. if (b.t === undefined) throw Error(`beat ${i + 1} (${b.type}) needs "at" or a spoken "say"`);
    b.t0 = i ? b.t - ({ statement: 0.34, logo: 0.5, end: 0.3 }[b.type] ?? 0.3) : -9; b.steps = (b.steps || []).map((s) => { if (dark && s.liftDark) s.lift = s.liftDark; s.lines = s.say ? speak(s.say) : null; s.t = s.at !== undefined ? when(s.at) : s.lines?.flat().find((x) => x.t)?.t; if (s.t === undefined) throw Error(`a step of beat ${i + 1} needs "at" or a spoken "say"`); return s; }); });
  HAS_PRIM = B.some((b) => PRIM[b.type]);
  B.forEach((b, i) => planEnter(b, i, B));
  LOOP = W.at(-1)[2] + LEAD + 1.2; TOTAL = LOOP + 1.2; if (F.loop === false) LOOP = TOTAL + 1; // "loop": false holds the end card instead of going back to the first beat.
  B.forEach((b, i) => { b.end = B[i + 1]?.t0 ?? LOOP; if (b.end <= b.t0) throw Error(`beat ${i + 2} starts before beat ${i + 1}`); });
  // Shape and camera tracks.
  const T = (N.T = {}), r0 = rect(B[0]); 'xywhrb'.split('').forEach((k, i) => (T[k] = new Track(r0[i]))); const C = (N.C = {}); for (const [k, v] of Object.entries({ k: 1, px: 0, py: 0, rx: 0, ry: 0, rz: 0 })) C[k] = new Track(v);
  const go = (t, r, w = EASE.w, z = EASE.z, snap = false) => { const m = snap ? 'snap' : 'to'; T.x[m](t, r[0], w, z); T.y[m](t + 0.02, r[1], w, z); T.w[m](t, r[2], w, z); T.h[m](t + 0.04, r[3], w, z); T.r[m](t, r[4], w, 1); T.b[m](t, r[5], 12, 1); };
  const look = (t, c, r, snap = false) => { const z = c.z || 1, tl = c.tilt || [0, 0, 0], X = c.x === undefined ? 0 : (r[0] + (c.x - 0.5) * r[2] - 640) * z, Y = c.y === undefined ? 0 : (r[1] + (c.y - 0.5) * r[3] - 400) * z; [['k', z], ['px', -X + (c.dx || 0)], ['py', -Y + (c.dy || 0)], ['rx', tl[0]], ['ry', tl[1]], ['rz', tl[2]]].forEach(([k, v]) => C[k][snap ? 'snap' : 'to'](t, v, c.speed || 6, 1)); };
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
    else if (b.type === 'statement') { b.L = null; if (b.icon === 'lock') { b.lock = el('', txt, `<svg width="104" height="120" viewBox="0 0 104 120" style="overflow:visible"><path d="M27 58V36a25 25 0 0 1 50 0v22" fill="none" stroke="${F.onAccent || '#fff'}" stroke-width="12" stroke-linecap="round"/><rect x="8" y="54" width="88" height="62" rx="18" fill="${F.onAccent || '#fff'}"/><circle cx="52" cy="85" r="9" fill="${acc}"/></svg>`); b.lock.style.cssText = 'position:absolute;left:588px;top:166px'; b.snap = when(b.snapAt || W.at(-1)[1]); cue(b.snap, 'lock'); } }
    else if (b.type === 'screen') { b.L = el('lay', N.s); b.L.style.cssText += 'right:auto;bottom:auto;transform-origin:0 0;background:var(--card)'; b.L.style.width = b.r[2] + 'px'; b.L.style.height = b.r[3] + 'px'; b.views = [Object.assign(lay(b.L, b), { t: b.t0 })]; b.parts = [];
      const im = IMG[b.shot]; let live = b.shot; const piece = (s, box, kind) => { const [x, y, w, h] = box, r = b.r, src = s.src || live, pim = IMG[src] || im, ih = (r[2] * pim.height) / pim.width, W = w * r[2], H = h * ih, rad = s.radius ?? 14, S = el('', cam), e = el('piece', cam); N.s.after(S); S.style.cssText = `left:0;top:0;width:${W}px;height:${H}px;border-radius:${rad}px;background:${dark ? '#000' : '#141846'};visibility:hidden`; e.style.cssText = `left:0;top:0;width:${W * HI}px;height:${H * HI}px;border-radius:${rad * HI}px;background-image:url("${url(src)}");background-size:${r[2] * HI}px auto;background-position:${-x * r[2] * HI}px ${-y * ih * HI}px${kind === 'lift' ? `;box-shadow:0 0 0 ${HI}px #8883` : ''};visibility:hidden`; Object.assign(e, { K: kind, s, t: s.t, S, SZ: 1.15 + (nP++ % 16) * 0.02, G: [r[0] - r[2] / 2 + x * r[2], r[1] - r[3] / 2 + y * ih, W, H] }); b.parts.push(e); return e; };
      if (b.count) { b.num = el('big', txt); b.ca = when(b.count.at) - 0.06; b.cz = when(b.count.end) - 0.02; cues.tick.push(b.ca, b.cz - b.ca); cue(b.ca, 'hit'); }
      b.steps.forEach((s) => { stepExtras(b, s); if (s.shot || s.clip) { const v = lay(b.L, s); v.t = s.t; v.from = s.from; b.views.push(v); if (s.shot) live = s.shot; } if (s.tap) { s.tt = s.tapAt ? when(s.tapAt) : s.t - 0.06; cue(s.tt, 'click'); } if (s.lift) { piece(s, s.lift, 'lift'); cue(s.t, 'pop'); } if (s.drop) { const [x, y, w, h] = s.drop, ih = b.r[2] * im.height / im.width; s.mask = el('', b.L); s.mask.style.cssText = `position:absolute;left:${x * b.r[2] - 2}px;top:${y * ih - 2}px;width:${w * b.r[2] + 4}px;height:${h * ih + 4}px;background:${th(String((dark && s.coverDark) || s.cover || 'var(--card)'))}`; piece(s, s.drop, 'drop'); cue(s.t, 'land'); } });
      if (b.pair) { const p = b.pair, g = size(p.device, p.shot, p.device === 'desktop' || p.device === 'tv' ? 0.7 : 0.9); p.g = g; p.t = when(p.at) - 0.16; p.e = el('', N.back); p.e.style.cssText = `position:absolute;width:${g[0]}px;height:${g[1]}px`; if (p.device === 'desktop') p.e.innerHTML = `<div class="stand" style="position:absolute;left:50%;margin-left:-130px;width:260px;height:52px;top:${g[1] + 5}px"><i></i><i></i></div>`; const in_ = el('lay', p.e); in_.style.cssText += `border-radius:${Math.min(round(p.device, g[0]), g[1] / 2)}px;box-shadow:0 0 0 9px #1c1d23,0 40px 80px -24px var(--sh);background:var(--card)`; p.a = lay(in_, p); if (p.after) { p.z = lay(in_, { shot: th(p.after) }); names.add(th(p.after)); p.tz = when(p.afterAt) + 0.3; cues.sync.push(p.tz - 0.3, p.tz); } p.dots = [0, 1, 2, 3, 4].map(() => el('dot', cam)); cue(p.t, 'whoosh'); } }
    // Text blocks: the beat, then each step that says something.
    const blocks = [b, ...b.steps].filter((x) => x.lines); blocks.forEach((x, j) => { const from = x.lines.flat().find((y) => y.t).t, next = blocks[j + 1] ? blocks[j + 1].lines.flat().find((y) => y.t).t - 0.24 : endOf(b, i);
      const push = b.steps.find((s) => s.cam && (s.cam.z || 1) > 1.1 && s.t > from); texts.push(place(b, x, push ? Math.min(next, push.t - 0.1) : next)); });   // A camera push needs the room.
  });
  N.texts = texts; N.stand = el('stand', cam, '<i></i><i></i>'); N.tap = el('', cam); N.tap.id = 'tap';
  N.cur = el('', cam, '<svg viewBox="0 0 24 24" width="30"><path d="M5 2.5v17l4.6-4 2.9 6.4 2.9-1.3-2.9-6.3 6.1-.6z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>'); N.cur.id = 'cur';
  initFilmLayers();
  await document.fonts.load('700 40px G'); await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); texts.forEach(fit); B.forEach((b, i) => b.type === 'cards' && cardRoom(b, texts.filter((e) => e.beat === b))); seek(0); return { TOTAL, CUES: { ...cues, main: cues.hit.length ? (F.drop ? when(F.drop) : cues.tick[0] ?? cues.hit[1] ?? cues.hit[0]) : 1, calm: F.calm ? when(F.calm) : B.filter((b) => b.type === 'statement').at(-1)?.t ?? B.at(-1).t, end: B.at(-1).t, loop: LOOP } };
}

// Default text position per beat; "size" on a beat or step overrides the size.
function place(b, x, out) { const st = b.type, box = el('big', txt), side = b.side; box.beat = b; box.stop = B[B.indexOf(b) + 1]?.tr?.tb ?? 1e9; box.lines = x.lines.map((l) => { const e = el('', box, l.map((k) => `<span${k.acc && st !== 'statement' ? ` style="color:${F.acc}"` : ''}>${k.s}</span>`).join('')); let last; e.ts = l.map((k, i) => (last = k.t ?? (last ?? (x.t || b.t) + 0.25) + 0.1 * (i > -1))); return e; });
  let last = 0; box.lines.forEach((e) => (e.ts = e.ts.map((t) => (last = Math.max(last, t)))));
  const cardG = st === 'cards' ? (side === 'top' || (!side && b.layout === 'shelf') ? [0, 0, 1140, 70, 'c', 124] : side === 'left' ? [680, 0, 530, 88, 'l', 400] : [72, 0, 480, 88, 'l', 400]) : null;
  const g = cardG || { wall: [0, 0, 1180, 210, 'c', 400], logo: [0, 0, 1180, 92, 'c', 530], ring: [0, 0, 1180, 74, 'c', 690], statement: [0, 0, 1160, 116, 'c', b.icon ? 440 : 400], end: [0, 0, 1180, 124, 'c', 500], pill: [0, 0, 1100, 64, 'c', 250], dial: [700, 0, 520, 84, 'l', b.count?.length && b.count.at(-1).v ? 560 : 400], split: [0, 0, 1180, 72, 'c', 104] }[st] || (side === 'top' ? [0, 0, 1180, 72, 'c', 82] : side === 'left' ? [620, 0, 600, 100, 'l', 400] : [84, 0, 560, 100, 'l', 400]);
  const from = b.t0 + (b.tr ? 0.1 : 0.15); if (b.t0 > 0) box.lines.forEach((e) => (e.ts = e.ts.map((t) => Math.max(t, from)))); // No word before its own beat is on screen.
  box.g = g; box.out = out; box.size = x.size || b.size || g[3]; if (b.count && st === 'screen' && x === b) box.g = [84, 0, 560, 84, 'l', 560], (box.size = x.size || 84); if (b.text && typeof b.text === 'object') textPos(box, b.text, b); box.style.color = st === 'statement' ? F.onAccent || '#fff' : ''; if (st === 'end') box.lines.forEach((e, i) => i && (e.style.cssText = `font-size:${i === 1 ? 0.38 : b.link ?? 0.2}em;font-weight:500;letter-spacing:-.02em;margin-top:${i === 1 ? 0.55 : 0.9}em${i > 1 ? `;color:${F.acc}` : ''}`)); if (st === 'logo') box.lines.forEach((e, i) => i && (e.style.cssText = 'font-size:.42em;font-weight:500;letter-spacing:-.02em;margin-top:.4em;opacity:.75')); return box; }
function fit(e) { const [x, , w, , al, cy] = e.g; e.style.fontSize = e.size + 'px'; e.style.textAlign = al === 'c' ? 'center' : 'left'; const k = Math.min(1, w / e.offsetWidth); e.style.fontSize = e.size * k + 'px'; const cx = e.cx ?? 640; e.style.left = al === 'c' ? cx - e.offsetWidth / 2 + 'px' : x + 'px'; e.style.top = (al === 'c' && cy < 180 ? Math.max(32, cy - e.offsetHeight / 2) : cy - e.offsetHeight / 2) + 'px'; }

function seek(t) {
  afterSeek(t);
  const { T, C } = N, x = T.x.at(t), y = T.y.at(t), w = Math.max(2, T.w.at(t)), h = Math.max(2, T.h.at(t)), r = clamp(T.r.at(t), 0, Math.min(w, h) / 2), bz = Math.max(0, T.b.at(t));
  cam.style.transform = `translate(${C.px.at(t)}px,${C.py.at(t)}px) scale(${C.k.at(t)}) rotateX(${C.rx.at(t)}deg) rotateY(${C.ry.at(t)}deg) rotateZ(${C.rz.at(t)}deg)`;
  let blue = 0, tap = null, cur = null; const idx = t >= LOOP ? 0 : Math.max(0, B.findLastIndex((b) => t >= b.t0));
  B.forEach((b) => { if (b.type === 'statement') blue = Math.max(blue, clamp((t - b.t0) / 0.35) * (1 - clamp((t - b.end - 0.1) / 0.3))); });
  N.s.style.cssText = `overflow:hidden;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;border-radius:${r}px;background:color-mix(in srgb,${F.acc} ${blue * 100}%,var(--card));transform:translateZ(1px);box-shadow:0 0 0 ${bz}px ${dark ? '#34363f' : '#1c1d23'},0 1px 3px #0002,0 ${mix(18, 50, clamp(w / 900))}px ${mix(44, 110, clamp(w / 900))}px -${mix(18, 34, clamp(w / 900))}px var(--sh)`;
  if (HAS_PRIM) {
    const ab = B[idx], isPrim = !!PRIM[ab?.type];
    let sop = isPrim ? 0 : 1;
    if (!ab?.tr && t < LOOP) {
      if (isPrim && idx > 0) sop = 1 - clamp((t - ab.t0) / 0.16);
      else if (!isPrim && idx > 0 && PRIM[B[idx - 1]?.type]) sop = clamp((t - ab.t0) / 0.16);
    }
    N.s.style.opacity = sop;
    N.s.style.visibility = sop > 0.004 ? 'visible' : 'hidden';
  }
  const used = new Map(); let stand = 0;
  B.forEach((b, i) => {
    const again = i === 0 && t >= LOOP, cutIn = !!b.tr, cutOut = !!B[i + 1]?.tr;
    const a = again ? LOOP + 0.12 : i ? (cutIn ? b.t0 : b.t0 + 0.1) : -9, z = again ? 1e9 : cutOut ? b.end : b.end + 0.02;
    const on = again || (t >= (cutIn ? b.t0 : b.t0 - 0.1) && t < (cutOut ? b.end : b.end + 0.7));
    if (PRIM[b.type]) {
      const primOn = i === idx;
      b.root.style.display = primOn ? '' : 'none';
      b.root.style.visibility = primOn ? 'visible' : 'hidden';
      b.root.style.opacity = primOn ? 1 : 0;
      if (primOn) PRIM[b.type].draw(b, t, api);
    }
    if (b.layers) drawLayers(b.layers, t, cutIn || cutOut ? i === idx : on);
    if (b.L) {
      let v;
      if (cutIn || cutOut) {
        const active = again || (t >= b.t0 && t < b.end);
        v = active ? (cutIn ? { o: 1, b: 0, y: 0 } : vis(t, a, 1e9)) : (!cutOut && t >= b.end && t < b.end + 0.35 ? vis(t, a, z) : { o: 0, b: 0, y: 0 });
      } else v = vis(t, a, z);
      v.y *= b.type === 'screen' || b.type === 'pill' ? 0 : 0.4;
      const p = used.get(b.L); if (!p || v.o > p.o) used.set(b.L, v);
    }
    if (b.tiles) { const nx = B[i + 1] ? rect(B[i + 1]) : [640, 400]; b.tiles.forEach((e, j) => { if (cutOut && t >= b.end) return hide(e); const s = step(t - b.t0 - e.D * 0.0009, 8.5, 0.8), g = smooth((t - b.end - (700 - e.D) * 0.0003) / 0.5), k = s * (1 - g); if (s < 0.002 || g > 0.995) return hide(e); e.style.visibility = 'visible'; const X = mix(640, e.X + (t - Math.max(0, b.t0)) * (e.k === 9 ? 0 : e.k % 2 ? 11 : -11), k), Y = mix(mix(400, nx[1], g), e.Y, k); e.style.left = X - 116 + 'px'; e.style.top = Y - 24 + 'px'; e.style.opacity = clamp(s * 3) * (1 - clamp((g - 0.75) * 4)) * (Math.abs(e.Y - 400) < 210 ? mix(0.24, 0.75, smooth((Math.abs(X - 640) - 500) / 90)) : 0.75); e.style.transform = `translateZ(${-1 - 160 * (1 - k)}px) rotate(${(1 - k) * (j % 2 ? 40 : -40) * g}deg) scale(${mix(0.35, 1, k)})`; }); }
    if (b.sats) b.sats.forEach((e, j) => { if (cutOut && t >= b.end) return hide(e); const s = step(t - e.t, 13, 0.7), g = smooth((t - b.end + 0.1 - j * 0.02) / 0.55); if (s < 0.002 || g > 0.99) return hide(e); const n = b.sats.length, an = (j / n) * Math.PI * 2 - Math.PI / 2 + (t - b.t0) * 0.42, R = 410 * (1 - g) * mix(0.35, 1, s), X = 640 + R * Math.cos(an), Z = R * Math.sin(an) * 0.55, Y = 330 + R * 0.36 * Math.sin(an) - 60 * Math.sin(g * Math.PI); e.style.visibility = 'visible'; e.style.left = X - e.offsetWidth / 2 + 'px'; e.style.top = Y - 33 + 'px'; e.style.opacity = clamp(s * 2) * (1 - clamp((g - 0.8) * 5)); e.style.transform = `translateZ(${Z < 0 ? Z - 5 : Z + 5}px) scale(${mix(0.3, 1, s) * mix(1, 0.6, g)})`; e.style.filter = Z < 0 ? `blur(${(-Z / 110).toFixed(2)}px)` : ''; });
    if (b.lock) { show(b.lock, cutOut && t >= b.end ? { o: 0, b: 0, y: 0 } : vis(t, b.t + 0.1, b.end)); b.lock.querySelector('path').setAttribute('transform', `translate(0 ${-13 * (1 - step(t - b.snap, 22, 0.55))})`); }
    if (b.type === 'pill' && !again && t < b.end + 0.3) cur = { x: new Track(930).to(b.click - 0.75, 800, 9, 1).at(t), y: new Track(560).to(b.click - 0.75, 404, 9, 1).at(t), o: 1 - clamp((t - b.click - 0.15) / 0.2), c: b.click };
    if (b.type !== 'screen') return;
    if (b.num) { show(b.num, on ? vis(t, b.ca, (b.steps[0]?.lines ? b.steps[0].t : b.end) - 0.2) : { o: 0, b: 0, y: 0 }); const c = b.count, v = Math.round(mix(c.from || 0, c.to, smooth((t - b.ca) / (b.cz - b.ca + 0.08)))); b.num.textContent = (c.prefix || '') + v.toLocaleString('en-US') + (c.suffix || ''); if (!b.nf) { b.num.style.fontSize = '260px'; const o = b.num.textContent; b.num.textContent = (c.prefix || '') + c.to.toLocaleString('en-US') + (c.suffix || ''); b.nf = Math.min(260, (260 * 540) / b.num.offsetWidth); b.num.textContent = o; } b.num.style.cssText += `;font-size:${b.nf}px;left:78px;top:${480 - b.nf}px;font-variant-numeric:tabular-nums;letter-spacing:-.06em`; }
    if (!on) { b.extras?.forEach((k) => k.hide()); b.parts.forEach(hideP); if (b.pair) { hide(b.pair.e); b.pair.dots.forEach(hide); } return; }
    b.L.style.transform = `scale(${w / b.r[2]})`; b.extras?.forEach((k) => k.draw(t, [x, y, w, h])); const act = i === idx && t < b.end;
    b.views.forEach((v, j) => { const k = j ? smooth((t - v.t) / 0.6) : 1, o = v.from || [0.5, 0.5]; v.style.visibility = k > 0 ? 'inherit' : 'hidden'; v.style.clipPath = j && k < 1 ? `circle(${k * 1.25 * Math.hypot(b.r[2], b.r[3])}px at ${o[0] * 100}% ${o[1] * 100}%)` : ''; if (v.C && k > 0) { const f = clamp(Math.floor(clipTime(v.C, t - v.t) * v.C.fps), 0, v.C.im.length - 1), cv = v.firstChild; if (cv.F !== f) { cv.getContext('2d').drawImage(v.C.im[f], 0, 0); cv.F = f; } } });
    let dim = 0; const lifts = b.parts.filter((e) => e.K === 'lift');
    b.parts.forEach((e) => { const s = e.s, G = e.G; if (e.K === 'drop') { const u = step(t - e.t + 0.22, 11, 0.8), d = u > 0.004 && t < e.t + 0.9; s.mask.style.visibility = t < e.t + 0.9 ? 'inherit' : 'hidden'; if (!d || t > b.end) return hideP(e); const f = 1 - u, fz = Math.max(0, f); put(e, G[0] + G[2] / 2, G[1] + G[3] / 2 + f * 230, 1.5 + 60 * fz, mix(0.82, 1, u), clamp(u * 1.6), 22 * fz, 44 * fz, 10 * fz, (dark ? 0.5 : 0.3) * fz); return; }
      const li = lifts.indexOf(e), nxt = lifts[li + 1], stop = s.until ? when(s.until) : nxt && !s.keep ? nxt.t - 0.05 : b.end, u0 = step(t - e.t + 0.16, 6.5, 0.9), d = smooth((t - stop) / 0.35); if (u0 < 0.002 || d >= 1) return hideP(e); dim = Math.max(dim, u0 * (1 - d)); const to = s.to === null || s.to === 'here' ? null : s.to || [0.5, 0.5], u = to ? u0 : u0 * (1 - d), uz = Math.max(0, u), k = s.zoom || Math.min(1.5, (b.r[2] * 0.96) / G[2], b.side === 'left' || b.side === 'right' ? 520 / G[2] : 9), x0 = G[0] + G[2] / 2, y0 = G[1] + G[3] / 2, X = to ? b.r[0] - b.r[2] / 2 + to[0] * b.r[2] : x0, Y = to ? b.r[1] - b.r[3] / 2 + to[1] * b.r[3] : y0; put(e, mix(x0, X, u), mix(y0, Y, u), 1.5 + ((to ? 90 : 40) + li * 2) * uz, mix(1, k, u) * (to ? 1 - 0.15 * d : 1), clamp(u0 * 3.5) * (1 - d), 38 * uz, 76 * uz, 18 * uz, (dark ? 0.68 : 0.4) * uz); });
    b.L.dim = dim; if (b.device === 'desktop' && !b.pair) stand = Math.max(stand, step(t - b.t0 - 0.12, 11, 1) * (1 - clamp((t - b.end) / 0.16)));
    b.steps.forEach((s) => { if (!s.tap) return; const d = t - s.tt, px = x - w / 2 + s.tap[0] * w, py = y - h / 2 + s.tap[1] * h; if (b.device === 'desktop' || b.device === 'window') { if (d > -0.9 && d < 0.6) { const k = step(d + 0.85, 8, 0.95); cur = { x: mix(px + 170, px, k), y: mix(py + 130, py, k), o: clamp((d + 0.85) / 0.2) * (1 - clamp((d - 0.3) / 0.25)), c: s.tt }; } } if (d > -0.4 && d < 0.4 && act) tap = { x: px, y: py, d, o: clamp((d + 0.4) / 0.2) * (1 - clamp((d - 0.12) / 0.25)) }; });
    if (b.pair) { const p = b.pair, u = step(t - p.t, 8.5, 0.86), o = clamp((t - b.end - 0.05) / 0.25); if (t < p.t || o >= 1) { hide(p.e); p.dots.forEach(hide); } else { const cx = mix(640, p.x || 400, u); p.e.style.visibility = 'visible'; p.e.style.left = cx - p.g[0] / 2 + 'px'; p.e.style.top = 440 - p.g[1] / 2 + 'px'; p.e.style.opacity = clamp(u * 2.2) * (1 - o); p.e.style.transform = `translateZ(-2px) scale(${mix(0.42, 1, u)})`; if (p.z) { const k = smooth((t - p.tz) / 0.5), f = p.from || [0.5, 0.5]; p.z.style.clipPath = `circle(${k * 1.25 * Math.hypot(...p.g)}px at ${f[0] * 100}% ${f[1] * 100}%)`; }
        const L0 = (p.x || 400) + p.g[0] / 2 + 14, R0 = b.r[0] - b.r[2] / 2 - 25; p.dots.forEach((e, j) => { const a = clamp((t - p.t - 0.5) / 0.25) * (1 - clamp((t - b.end) / 0.2)), k = p.tz ? (t - p.tz + 0.3) / 0.3 : -1, hot = k > 0 && k < 1.4 ? Math.exp(-(((p.flow === 'out' ? k : 1 - k) * 4 - j) ** 2) / 0.9) : 0; e.style.visibility = a ? 'visible' : 'hidden'; e.style.left = mix(L0, R0, j / 4) + 'px'; e.style.top = '435px'; e.style.opacity = a * (0.22 + 0.78 * hot); e.style.transform = `translateZ(1px) scale(${0.75 + 0.9 * hot})`; }); } }
  });
  used.forEach((v, e) => { show(e, v); if (e.dim) e.style.filter = `blur(${(v.b + e.dim * 4).toFixed(2)}px) brightness(${1 - e.dim * (dark ? 0.35 : 0.06)})`; if (e.style.width && e.style.width !== '100%') { const b = B.find((k) => k.L === e); e.style.transform = `scale(${Math.max(w / b.r[2], h / b.r[3])})`; } });
  logoFx(t);
  N.stand.style.cssText =`position:absolute;left:${x - 150}px;top:${y + h / 2 + bz - 8 - 40 * (1 - stand)}px;opacity:${stand};visibility:${stand > 0.01 ? 'visible' : 'hidden'}`;
  N.texts.forEach((e) => { const on = t > e.lines[0].ts[0] - 0.12 && t < Math.min(e.out + 0.3, e.stop); e.style.visibility = on ? 'visible' : 'hidden'; if (on) e.lines.forEach((l) => [...l.children].forEach((c, i) => showWord(c, t, l.ts[i] - 0.09, e.out))); else e.lines.forEach((l) => [...l.children].forEach(hide)); });
  N.tap.style.visibility = tap ? 'visible' : 'hidden'; if (tap) { N.tap.style.left = flat(tap.x, 640, 100) + 'px'; N.tap.style.top = flat(tap.y, 400, 100) + 'px'; N.tap.style.opacity = tap.o; N.tap.style.transform = `translateZ(100px) scale(${mix(1.5, 1, clamp((tap.d + 0.4) / 0.35)) - 0.25 * Math.exp(-((tap.d / 0.07) ** 2))})`; }
  N.cur.style.visibility = cur && cur.o > 0.01 ? 'visible' : 'hidden'; if (cur) { N.cur.style.opacity = cur.o; N.cur.style.transform = `translate3d(${flat(cur.x, 640, 101) - 5}px,${flat(cur.y, 400, 101) - 3}px,101px) scale(${1 - 0.18 * Math.exp(-(((t - cur.c) / 0.07) ** 2))})`; }
}

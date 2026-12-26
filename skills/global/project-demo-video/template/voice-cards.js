// P3 "cards" (a beat type) and P10 "fly" (a screen or split step). Loaded after voice.js.

// Source time of a clip dt seconds after it starts. "ramp" [[s, rate], ...] is the sum of (segment length x rate).
function clipTime(C, dt) {
  if (!C.ramp) return dt;
  let s = 0;
  C.ramp.forEach(([a, r], i) => { const b = C.ramp[i + 1]?.[0] ?? Infinity; if (dt > a) s += (Math.min(dt, b) - a) * r; });
  return s;
}

// A crop of a picture, drawn at 2x and scaled down so it stays sharp. crop = [x, y, w, h] as 0..1 of the picture.
function makePiece(src, crop = [0, 0, 1, 1], w = 300, parent = cam) {
  const im = IMG[src], [x, y, cw, ch] = crop, fw = w / cw, fh = (fw * im.height) / im.width, h = ch * fh;
  const e = el('piece', parent);
  e.style.cssText = `position:absolute;left:0;top:0;width:${w * HI}px;height:${h * HI}px;border-radius:${14 * HI}px;` +
    `background-image:url("${url(src)}");background-size:${fw * HI}px ${fh * HI}px;background-position:${-x * fw * HI}px ${-y * fh * HI}px;` +
    `transform-origin:50% 50%;transform:scale(${1 / HI})`;
  e.W = w; e.H = h; e.hi = HI;
  if (seeThrough(im, crop)) e.art = im;
  return e;
}

// Flat art with see-through corners: it is drawn without a card behind it, and its shadow follows its own shape.
function seeThrough(im, [x, y, w, h]) {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true }), at = (u, v) => { g.clearRect(0, 0, 1, 1); g.drawImage(im, Math.min(im.width - 1, u * im.width), Math.min(im.height - 1, v * im.height), 1, 1, 0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data[3]; };
  return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].some(([u, v]) => at(u, v) < 20);
}

// The shot showing at time t in a screen beat: the last step with a shot that has started.
function liveShot(b, t) { return b.steps.filter((s) => s.shot && s.t <= t).at(-1)?.shot ?? b.shot; }

// Called for each screen step before its own work: creates the step's fly and loupe, if any.
function stepExtras(b, s) { if (s.fly) makeFly(b, s); if (s.loupe) makeLoupe(b, s); }

// ---- P10 fly: a piece of the screen (or a coin) flies from one place to another, then the number counts.
function makeFly(b, s) {
  const f = s.fly, t0 = s.t, crop = f.crop;
  const e = f.icon === 'coin' || !crop ? el('fly coin', cam) : makePiece(liveShot(b, t0), crop, 120, cam);
  if (e.className.includes('coin')) e.style.cssText = `position:absolute;left:0;top:0;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6,var(--accent));box-shadow:0 0 0 2px var(--accent)`;
  e.style.visibility = 'hidden';
  const cnt = s.count ? el('', cam, '') : null;
  if (cnt) cnt.style.cssText = 'position:absolute;background:var(--card);visibility:hidden;display:grid;align-items:center;justify-items:start;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap';
  const p = { f, s, e, t0, cnt };
  b.extras = (b.extras || []).concat({ draw: (t, box) => drawFly(p, t, box, b.end), hide: () => { e.style.display = 'none'; e.style.visibility = 'hidden'; if (cnt) { cnt.style.display = 'none'; cnt.style.visibility = 'hidden'; } } });
  CUES.land.push(t0 + 0.55);
  if (s.count) CUES.tick.push(t0 + 0.55, 0.5);
}
function drawFly(p, t, box, end) {
  const { f, s, e, t0, cnt } = p, [x, y, w, h] = box, from = f.from || [0.5, 0.5], to = f.to || [0.5, 0.5];
  const A = [x - w / 2 + from[0] * w, y - h / 2 + from[1] * h], Bp = [x - w / 2 + to[0] * w, y - h / 2 + to[1] * h];
  const u = clamp((t - t0) / 0.55), v = tween(t - t0, 0.55), dist = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), arc = f.arc ?? 0.35;
  const C = [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2 - arc * dist];
  const X = (1 - v) ** 2 * A[0] + 2 * (1 - v) * v * C[0] + v * v * Bp[0], Y = (1 - v) ** 2 * A[1] + 2 * (1 - v) * v * C[1] + v * v * Bp[1];
  const sc = v < 0.5 ? mix(1, 1.15, v / 0.5) : mix(1.15, 0.6, (v - 0.5) / 0.5), W = e.W ?? 34, H = e.H ?? 34, hi = e.hi || 1;
  const flying = u > 0 && u < 1;
  e.style.display = flying ? '' : 'none';
  e.style.visibility = flying ? 'visible' : 'hidden';
  e.style.transform = `translate(${X - (W * hi) / 2}px,${Y - (H * hi) / 2}px) scale(${sc / hi})`;
  e.style.transformOrigin = '50% 50%';
  if (cnt) {
    const c = f.count || s.count, bx = c.box || [0.05, 0.24, 0.5, 0.05], L = x - w / 2 + bx[0] * w, T = y - h / 2 + bx[1] * h, BW = bx[2] * w, BH = bx[3] * h;
    const on = t >= t0 - 0.05 && t < end;
    const val = Math.round(mix(c.from || 0, c.to, smooth(clamp((t - (t0 + 0.55)) / 0.5))));
    cnt.style.display = on ? 'grid' : 'none';
    cnt.style.visibility = on ? 'visible' : 'hidden';
    Object.assign(cnt.style, { left: L + 'px', top: T + 'px', width: BW + 'px', height: BH + 'px', fontSize: BH * 0.8 + 'px' });
    cnt.textContent = (c.prefix || '') + val.toLocaleString('en-US') + (c.suffix || '');
  }
}

// ---- P3 cards: a row or stack of pictures, labels or logos that arrive, pick, move and leave.
const CARD_CSS = `.cardlbl{background:var(--card);border-radius:18px;display:grid;place-items:center;font:700 26px G;box-shadow:0 1px 2px #0002,0 14px 30px -12px var(--sh);white-space:nowrap;position:absolute;left:0;top:0}`;
let cardCSS = false;

// Cards under a text move down, and shrink if they must, until they clear the lowest line of the beat. Called once the text is laid out.
function cardRoom(b, boxes) {
  if (cardRegion(b).mode !== 'bottom' || !boxes.length) return;
  const top = Math.max(...boxes.map((e) => e.offsetTop + e.offsetHeight)) + 28, H = Math.max(...b.items.map((e) => e.H)), cy = 525;
  if (cy - H / 2 >= top) return;
  const k = Math.min(1, (772 - top) / H);
  if (k < 0.45) throw Error(`cards: ${boxes.length > 1 ? 'the text leaves' : 'this much text leaves'} no room for the cards; split "say" with "steps"`);
  b.room = { cy: Math.max(top + (H * k) / 2, Math.min(cy, 772 - (H * k) / 2)), k };
}

// Region where cards sit so they never overlap on-screen `say` text.
function cardRegion(b) {
  if (b.room) return { cx: 640, cy: b.room.cy, maxW: 1160, mode: 'bottom', k: b.room.k };
  if (Array.isArray(b.at)) return { cx: b.at[0], cy: b.at[1], maxW: 1160, mode: 'custom' };
  const hasSay = !!(b.say || b.steps?.some((s) => s.say));
  if (!hasSay) return { cx: 640, cy: 400, maxW: 1160, mode: 'full' };
  const P = b.place || (typeof b.text === 'object' && b.text);
  if (P) {
    if (P.y < 260) return { cx: 640, cy: 525, maxW: 1160, mode: 'bottom' };
    if (P.x >= 560 && P.align !== 'c') return { cx: 330, cy: 400, maxW: 580, mode: 'left' };
    return { cx: 930, cy: 400, maxW: 600, mode: 'right' };
  }
  const layout = b.layout || 'fan';
  if (b.side === 'top' || (!b.side && layout === 'shelf')) return { cx: 640, cy: 525, maxW: 1160, mode: 'bottom' };
  if (b.side === 'left') return { cx: 330, cy: 400, maxW: 580, mode: 'left' };
  return { cx: 930, cy: 400, maxW: 600, mode: 'right' };
}

// "at" of a cards beat is a place [x, y] or a spoken word; only the first one says where the cards go.
const spot = (b) => (Array.isArray(b.at) ? b.at : []);

const LAYOUT = {
  // Fan: cards on an arc in the region opposite on-screen text, each flies in from the top right and turns into place.
  fan(b, e, t, s) {
    const reg = cardRegion(b), n = b.items.length, gap = b.gap ?? 9;
    const maxA = ((n - 1) / 2) * gap, maxR = (maxA * Math.PI) / 180;
    let R = reg.maxW < 800 ? 480 : 900, sc = 1;
    const span0 = 2 * R * Math.sin(maxR) + e.W * Math.cos(maxR) + e.H * Math.sin(maxR);
    if (span0 > reg.maxW) { const k = reg.maxW / span0; R *= k; sc = clamp(k, 0.55, 1); }
    const a = (e.i - (n - 1) / 2) * gap, r = (a * Math.PI) / 180, drop = R * (1 - Math.cos(maxR));
    const x = reg.cx + R * Math.sin(r), y = reg.cy - drop * 0.4 + R * (1 - Math.cos(r));
    return { x: mix(reg.cx + 520, x, s), y: mix(reg.cy - 480, y, s), rot: mix(40, a, s), sc: sc * (reg.k ?? 1) };
  },
  // Shelf: a row of covers with the focused one in the middle, the others turn away ("turn" degrees per place, 64 at most).
  shelf(b, e, t, s) {
    const reg = cardRegion(b), d = e.i - (b.focusT?.at(t) ?? 0), W = e.W;
    const maxSpan = (b.items.length - 1) * 0.78 * W + W;
    const sc0 = reg.maxW < maxSpan ? clamp(reg.maxW / maxSpan, 0.55, 1) : 1, k = reg.k ?? 1;
    const x = reg.cx + d * 0.78 * W * sc0 * k;
    let op = 1;
    if (reg.mode === 'right') op = clamp((x - (e.W * sc0) / 2 - 570) / 60);
    else if (reg.mode === 'left') op = clamp((690 - (x + (e.W * sc0) / 2)) / 60);
    return { x, y: reg.cy, rotY: clamp(-(b.turn ?? 32) * d, -64, 64), sc: k * sc0 * (1 - 0.14 * Math.min(Math.abs(d), 2)), z: -Math.abs(d), op };
  },
  // Pile: items fall into a box and stack in columns.
  pile(b, e, t, s) {
    const [bx, by, bw, bh] = b.box, cols = Math.max(1, Math.floor(bw / (e.W + 10))), c = e.i % cols;
    const y = by + bh - (e.stackH ?? 0) - e.H / 2;
    return { x: bx + c * (e.W + 10) + e.W / 2, y: mix(y - 500, y, s), rot: (rnd(e.i, 3) * 2 - 1) * 7 * s, sc: 1 };
  },
  // River: rows move up at a constant speed; a row's picture opens when it reaches the middle.
  river(b, e, t, s) {
    const sp = b.speed ?? 90, rh = e.H + 16, span = b.items.length * rh, cy = spot(b)[1] ?? 400;
    const y = cy + ((((e.i * rh - (t - b.t0) * sp) % span) + span) % span) - span / 2;
    return { x: spot(b)[0] ?? 640, y, rot: 0, sc: 1 };
  },
  // Rows: stacked under each other.
  rows(b, e, t, s) {
    const n = b.items.length, rh = e.H + (b.gap ?? 9), cy = spot(b)[1] ?? 400;
    return { x: spot(b)[0] ?? 640, y: cy + (e.i - (n - 1) / 2) * rh, sc: 1, rot: 0 };
  },
  // Lanes: two columns; an item that moves crosses to the right and the left ones close the gap.
  lanes(b, e, t, s) {
    const cx = spot(b)[0] ?? 640, cy = spot(b)[1] ?? 400, rh = e.H + (b.gap ?? 9), moved = e.moveT !== undefined && t >= e.moveT;
    const left = b.items.filter((o) => o.moveT === undefined || t < o.moveT), idx = left.indexOf(e);
    const top = cy - (b.items.length / 2) * rh;
    if (!moved) return { x: cx - e.W * 0.6, y: top + (idx >= 0 ? idx : 0) * rh, sc: 1, rot: 0 };
    const right = b.items.filter((o) => o.moveT !== undefined && t >= o.moveT), k = right.indexOf(e);
    return { x: cx + e.W * 0.6, y: top + k * rh, sc: 1, rot: 0 };
  },
  // Fall: a grid; out = free fall into a counter at the bottom.
  fall(b, e, t, s) {
    const n = b.items.length, cols = Math.ceil(Math.sqrt(n)), cx = spot(b)[0] ?? 640, cy = spot(b)[1] ?? 360;
    const c = e.i % cols, r = Math.floor(e.i / cols), x = cx + (c - (cols - 1) / 2) * (e.W + 16), y = cy + (r - (Math.ceil(n / cols) - 1) / 2) * (e.H + 16);
    const dt = e.outT !== undefined ? Math.max(0, t - e.outT) : 0;
    return { x: x + (e.outT !== undefined ? rnd(e.i, 5) * 80 * dt : 0), y: y + 1300 * dt * dt, rot: e.outT !== undefined ? (rnd(e.i, 7) * 2 - 1) * 90 * dt : 0, sc: 1 };
  },
  // Sleeve: a cover over a record; out slides the record out and turns it, stop brings it back.
  sleeve(b, e, t, s) { const reg = cardRegion(b); return { x: reg.cx, y: reg.cy, sc: 1, rot: 0 }; },
};

PRIM.cards = {
  rect: () => undefined,
  init(b) {
    const W0 = b.w ?? 300, layout = b.layout || 'fan';
    if (!LAYOUT[layout]) throw Error(`cards: unknown layout "${layout}"`);
    if (!cardCSS) { const st = document.createElement('style'); st.textContent = CARD_CSS; document.head.append(st); cardCSS = true; }
    b.focusT = new Track(b.focus?.[0]?.i ?? 0); (b.focus || []).forEach((f) => b.focusT.to(when(f.at), f.i, 9.5, 0.86));
    const colH = [], src = [...b.items]; b.items = b.items.map((it, i) => {
      let e;
      if (it.img) e = makePiece(it.img, it.crop || [0, 0, 1, 1], W0, b.root);
      else if (it.logo) e = makePiece(F.logo, [0, 0, 1, 1], W0, b.root);
      else { e = el('cardlbl', b.root, it.label); e.W = W0; e.H = it.h ?? Math.round(W0 * 0.62); e.style.width = W0 + 'px'; e.style.height = e.H + 'px'; }
      e.style.borderRadius = e.art ? 0 : (it.r ?? 18) * (e.hi || 1) + 'px';
      e.style.transformOrigin = '50% 50%';
      e.shadow = e.art ? `drop-shadow(0 ${3 * HI}px ${4 * HI}px #0002) drop-shadow(0 ${16 * HI}px ${18 * HI}px color-mix(in srgb,var(--sh) 55%,transparent))` : '';
      e.style.boxShadow = e.art || e.className.includes('cardlbl') ? '' : `0 ${2 * (e.hi || 1)}px ${4 * (e.hi || 1)}px #0002,0 ${16 * (e.hi || 1)}px ${34 * (e.hi || 1)}px -${12 * (e.hi || 1)}px var(--sh)`;
      if (LK?.flat && e.className.includes('cardlbl')) e.style.boxShadow = LK.line;
      e.lie = e.style.boxShadow;
      Object.assign(e, { i, inT: it.in !== undefined ? when(it.in) : b.t0 + 0.1 + i * 0.08, outT: it.out !== undefined ? when(it.out) : undefined, moveT: it.move !== undefined ? when(it.move) : undefined });
      const col = i % Math.max(1, Math.floor((b.box?.[2] ?? 1e9) / (W0 + 10)));
      if ((it.states || []).some((st) => st.face)) { e.back = el('', e); e.back.style.cssText = 'position:absolute;inset:0;border-radius:inherit;visibility:hidden;background:linear-gradient(var(--card) 14%,color-mix(in srgb,var(--ink) 78%,var(--card)) 14% 34%,var(--card) 34%)'; }
      e.stackH = colH[col] ?? 0; colH[col] = e.stackH + e.H + 10;
      for (const k of ['grey', 'face', 'o', 'rot']) { const tr = new Track(k === 'o' ? 1 : 0); (it.states || []).forEach((st) => st[k] !== undefined && tr.to(when(st.at), st[k], 9.5, 0.86)); e['T' + k] = tr; }
      CUES.pop.push(e.inT); CUES.land.push(e.inT + landAt(0.35));
      b.items[i] = e; return e;
    });
    cardExtras(b, src);
    if (b.pick) { b.pick.t = when(b.pick.at); CUES.whoosh.push(b.pick.t); }
    if (b.count) { b.cnt = el('big', b.root); b.cnt.style.cssText += ';left:560px;top:620px;width:160px;text-align:center;font-size:72px'; }
  },
  draw(b, t) {
    const layout = LAYOUT[b.layout || 'fan'], reg = cardRegion(b);
    b.items.forEach((e) => {
      const s = prog(t - e.inT, 9.5, 0.86, 480), v = cardMoves(b, e, t, layout(b, e, t, MV && b.layout !== 'pile' ? 1 : s)), g = e.Tgrey.at(t), face = e.Tface.at(t), o0 = e.To.at(t), rot0 = e.Trot.at(t);
      let { x, y, rot = 0, sc = 1, rotY = 0, z = 0, op = 1 } = v;
      if (b.pick && e.i === b.pick.i) { const q = tween(t - b.pick.t, 0.5, true); x = mix(x, b.pick.to?.[0] ?? reg.cx, q); y = mix(y, b.pick.to?.[1] ?? reg.cy - 30, q); sc = mix(sc, b.pick.scale ?? 1.35, q); rot = mix(rot, 0, q); z += 10 * q; }
      else if (b.pick) { const q = tween(t - b.pick.t, 0.5); y += 260 * q; op *= 1 - q; } // Half-clear cards would show each other's labels.
      const vis = t >= e.inT - 0.05 && (e.outT === undefined || t < e.outT + 0.6), hi = e.hi || 1;
      e.style.visibility = vis ? 'visible' : 'hidden';
      e.style.opacity = op * o0;
      e.style.filter = [g > 0.01 ? `grayscale(${g})` : '', e.shadow].filter(Boolean).join(' ');
      e.style.transform = `translate(${x - (e.W * hi) / 2}px,${y - (e.H * hi) / 2}px) perspective(1200px) rotateY(${rotY + 180 * face}deg) rotate(${rot + rot0}deg) scale(${sc / hi})`;
      if (MV && !e.art) e.style.boxShadow = v.air > 0.002 ? [airShadow(v.air, e.hi || 1), LK?.flat && e.lie].filter(Boolean).join(',') : e.lie;
      if (e.rec) drawRecord(b, e, t, { ...v, op: op * o0 }, vis);
      e.style.zIndex = Math.round(1000 + z * 10);
      if (e.back) e.back.style.visibility = vis && Math.cos(((rotY + 180 * face) * Math.PI) / 180) < 0 ? 'inherit' : 'hidden'; // A turned card shows its plain back, not a mirrored front.
    });
    if (b.cnt) { const n = b.items.filter((e) => t >= e.inT).length; b.cnt.style.visibility = 'visible'; b.cnt.textContent = (b.count.prefix || '') + n; }
  },
};

// Where the text of a beat stands (place, fit) and one frame of the film (seek). Loaded after voice.js.

// Default text position per beat; "size" on a beat or step overrides the size.
function place(b, x, out) { const st = b.type, box = el('big', txt), side = b.side, onPaper = st === 'sheet'; box.beat = b; box.stop = B[B.indexOf(b) + 1]?.tr?.tb ?? 1e9; box.lines = x.lines.map((l) => { const e = el('', box, l.map((k) => `<span${k.acc && st !== 'statement' ? ` style="color:${onPaper ? 'var(--cpop)' : popCol()}"` : ''}>${k.s}</span>`).join('')); let last; e.ts = l.map((k, i) => (last = k.t ?? (last ?? (x.t || b.t) + 0.25) + 0.1 * (i > -1))); return e; });
  let last = 0; box.lines.forEach((e) => (e.ts = e.ts.map((t) => (last = Math.max(last, t)))));
  const cardG = st === 'cards' ? (side === 'top' || (!side && b.layout === 'shelf') ? [0, 0, 1140, 70, 'c', 124] : side === 'left' ? [680, 0, 530, 88, 'l', 400] : [72, 0, 480, 88, 'l', 400]) : null;
  const g = lookText(b, x) || PRIM[st]?.textBox?.(b) || cardG || { wall: [0, 0, 1180, 210, 'c', 400], logo: [0, 0, 1180, 92, 'c', 530], ring: [0, 0, 1180, 74, 'c', 690], statement: [0, 0, 1160, 116, 'c', b.icon ? 440 : 400], end: [0, 0, 1180, 124, 'c', 500], pill: [0, 0, 1100, 64, 'c', 250], dial: [700, 0, 520, 84, 'l', b.count?.length && b.count.at(-1).v ? 560 : 400], split: [0, 0, 1180, 72, 'c', 104] }[st] || (side === 'top' ? [0, 0, 1180, 72, 'c', 82] : side === 'left' ? [620, 0, 600, 100, 'l', 400] : [84, 0, 560, 100, 'l', 400]);
  const from = b.t0 + (b.tr ? 0.1 : 0.15); if (b.t0 > 0) box.lines.forEach((e) => (e.ts = e.ts.map((t) => Math.max(t, from)))); // No word before its own beat is on screen.
  box.g = g; box.out = out; box.size = x.size || b.size || g[3]; if (b.count && st === 'screen' && x === b) box.g = [84, 0, 560, 84, 'l', 560], (box.size = x.size || 84); if (b.text && typeof b.text === 'object') textPos(box, b.text, b); const P = x.place || b.place; if (P) textPos(box, P, b); box.style.color = x.color || (st === 'statement' ? onFlood() : onPaper ? 'var(--cink)' : ''); if (st === 'end') box.lines.forEach((e, i) => i && (e.style.cssText = `font-size:${i === 1 ? 0.38 : b.link ?? 0.2}em;font-weight:500;letter-spacing:-.02em;margin-top:${i === 1 ? 0.55 : 0.9}em${i > 1 ? `;color:${popCol()}` : ''}`)); if (st === 'logo') box.lines.forEach((e, i) => i && (e.style.cssText = 'font-size:.42em;font-weight:500;letter-spacing:-.02em;margin-top:.4em;opacity:.75')); return box; }
function fit(e) { const [x, , w, , al, cy] = e.g; e.style.fontSize = e.size + 'px'; e.style.textAlign = al === 'c' ? 'center' : 'left'; const k = Math.min(1, w / e.offsetWidth); e.style.fontSize = e.size * k + 'px'; const cx = e.cx ?? 640; e.style.left = al === 'c' ? cx - e.offsetWidth / 2 + 'px' : x + 'px'; e.style.top = (al === 'c' && cy < 180 ? Math.max(32, cy - e.offsetHeight / 2) : cy - e.offsetHeight / 2) + 'px'; }

// Where a tap lands: on the screen, or on the lifted piece that carries the button now.
function tapAt(b, [u, v], x, y, w, h) { const px = x - w / 2 + u * w, py = y - h / 2 + v * h, e = b.parts.findLast((p) => p.K === 'lift' && p.at && p.style.visibility === 'visible' && px >= p.G[0] && px <= p.G[0] + p.G[2] && py >= p.G[1] && py <= p.G[1] + p.G[3]); return e ? [e.at[0] + (px - e.G[0] - e.G[2] / 2) * e.at[2], e.at[1] + (py - e.G[1] - e.G[3] / 2) * e.at[2]] : [px, py]; }
function seek(t) {
  afterSeek(t);
  const { T, C } = N, x = T.x.at(t), y = T.y.at(t), w = Math.max(2, T.w.at(t)), h = Math.max(2, T.h.at(t)), r = clamp(T.r.at(t), 0, Math.min(w, h) / 2), bz = Math.max(0, T.b.at(t));
  cam.style.transform = `translate(${C.px.at(t)}px,${C.py.at(t)}px) scale(${C.k.at(t)}) rotateX(${C.rx.at(t)}deg) rotateY(${C.ry.at(t)}deg) rotateZ(${C.rz.at(t)}deg)${beatArrival(t < LOOP && B.findLast((b) => t >= b.t0), t)}`;
  let blue = 0, tap = null, cur = null; const idx = t >= LOOP ? 0 : Math.max(0, B.findLastIndex((b) => t >= b.t0));
  B.forEach((b) => { if (b.type === 'statement') blue = Math.max(blue, (b.tr && (LK || MV) && t >= b.t0 ? 1 : clamp((t - b.t0) / 0.35)) * (1 - clamp((t - b.end - 0.1) / 0.3))); });
  const shade = LK ? frameShadow(bz, w) : [`0 0 0 ${bz}px ${dark ? '#34363f' : '#1c1d23'},0 1px 3px #0002,0 ${mix(18, 50, clamp(w / 900))}px ${mix(44, 110, clamp(w / 900))}px -${mix(18, 34, clamp(w / 900))}px var(--sh)`, airShadow(AIR)].filter(Boolean).join(',');
  N.s.style.cssText = `overflow:hidden;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;border-radius:${r}px;background:color-mix(in srgb,${floodCol()} ${blue * 100}%,var(--card));transform:translateZ(1px);box-shadow:${shade}`;
  if (HAS_PRIM) {
    const ab = B[idx], isPrim = !!PRIM[ab?.type];
    let sop = isPrim ? 0 : 1;
    if (!ab?.tr && t < LOOP) {
      if (isPrim && idx > 0 && !ab.same) sop = 1 - clamp((t - ab.t0) / 0.16);
      else if (!isPrim && idx > 0 && PRIM[B[idx - 1]?.type]) sop = clamp((t - ab.t0) / 0.16);
    }
    N.s.style.opacity = sop;
    N.s.style.visibility = sop > 0.004 ? 'visible' : 'hidden';
  }
  const used = new Map(); let stand = 0;
  B.forEach((b, i) => {
    const again = i === 0 && t >= LOOP, cutIn = !!b.tr, cutOut = !!B[i + 1]?.tr;
    const a = again ? LOOP + 0.12 : i ? (cutIn ? b.t0 : PRIM[B[i - 1].type] ? b.t0 - 1 : b.t0 + 0.1) : -9, z = again ? 1e9 : cutOut ? b.end : b.end + 0.02;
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
    if (b.tiles) { const nx = B[i + 1] ? rect(B[i + 1]) : [640, 400]; b.tiles.forEach((e, j) => { if (cutOut && t >= b.end) return hide(e); const s = prog(t - b.t0 - e.D * 0.0009, 8.5, 0.8, 150, true), g = smooth((t - b.end - (700 - e.D) * 0.0003) / 0.5), k = s * (1 - g); if (s < 0.002 || g > 0.995) return hide(e); e.style.visibility = 'visible'; const X = mix(640, e.X + (t - Math.max(0, b.t0)) * (e.k === 9 ? 0 : e.k % 2 ? 11 : -11), k), Y = mix(mix(400, nx[1], g), e.Y, k); e.style.left = X - 116 + 'px'; e.style.top = Y - 24 + 'px'; e.style.opacity = clamp(s * 3) * (1 - clamp((g - 0.75) * 4)) * (Math.abs(e.Y - 400) < 210 ? mix(0.24, 0.75, smooth((Math.abs(X - 640) - 500) / 90)) : 0.75); e.style.transform = `translateZ(${-1 - 160 * (1 - k)}px) rotate(${(1 - k) * (j % 2 ? 40 : -40) * g}deg) scale(${mix(0.35, 1, k)})`; }); }
    if (b.sats) b.sats.forEach((e, j) => { if (cutOut && t >= b.end) return hide(e); const s = prog(t - e.t, 13, 0.7, 150, true), g = smooth((t - b.end + 0.1 - j * 0.02) / 0.55); if (s < 0.002 || g > 0.99) return hide(e); const n = b.sats.length, an = (j / n) * Math.PI * 2 - Math.PI / 2 + (t - b.t0) * 0.42, R = 410 * (1 - g) * mix(0.35, 1, s), X = 640 + R * Math.cos(an), Z = R * Math.sin(an) * 0.55, Y = 330 + R * 0.36 * Math.sin(an) - 60 * Math.sin(g * Math.PI); e.style.visibility = 'visible'; e.style.left = X - e.offsetWidth / 2 + 'px'; e.style.top = Y - 33 + 'px'; e.style.opacity = clamp(s * 2) * (1 - clamp((g - 0.8) * 5)); e.style.transform = `translateZ(${Z < 0 ? Z - 5 : Z + 5}px) scale(${mix(0.3, 1, s) * mix(1, 0.6, g)})`; e.style.filter = Z < 0 ? `blur(${(-Z / 110).toFixed(2)}px)` : ''; });
    if (b.lock) { show(b.lock, cutOut && t >= b.end ? { o: 0, b: 0, y: 0 } : vis(t, b.t + 0.1, b.end)); b.lock.querySelector('path').setAttribute('transform', `translate(0 ${-13 * (1 - step(t - b.snap, 22, 0.55))})`); }
    if (b.type === 'pill' && !again && t < b.end + 0.3) cur = { x: new Track(930).to(b.click - 0.75, 800, 9, 1).at(t), y: new Track(560).to(b.click - 0.75, 404, 9, 1).at(t), o: 1 - clamp((t - b.click - 0.15) / 0.2), c: b.click };
    if (b.type !== 'screen') return;
    if (b.num) { show(b.num, on ? vis(t, b.ca, (b.steps[0]?.lines ? b.steps[0].t : b.end) - 0.2) : { o: 0, b: 0, y: 0 }); const c = b.count, v = Math.round(mix(c.from || 0, c.to, smooth((t - b.ca) / (b.cz - b.ca + 0.08)))); b.num.textContent = (c.prefix || '') + v.toLocaleString('en-US') + (c.suffix || ''); if (!b.nf) { b.num.style.fontSize = '260px'; const o = b.num.textContent; b.num.textContent = (c.prefix || '') + c.to.toLocaleString('en-US') + (c.suffix || ''); b.nf = Math.min(260, (260 * 540) / b.num.offsetWidth); b.num.textContent = o; } b.num.style.cssText += `;font-size:${b.nf}px;left:78px;top:${480 - b.nf}px;font-variant-numeric:tabular-nums;letter-spacing:-.06em`; }
    if (!on) { b.extras?.forEach((k) => k.hide()); b.parts.forEach(hideP); if (b.pair) { hide(b.pair.e); b.pair.dots.forEach(hide); } return; }
    b.L.style.transform = `scale(${w / b.r[2]})`; b.extras?.forEach((k) => k.draw(t, [x, y, w, h])); const act = i === idx && t < b.end;
    b.views.forEach((v, j) => { const k = j ? tween(t - v.t, 0.6) : 1, o = v.from || [0.5, 0.5]; v.style.visibility = k > 0 ? 'inherit' : 'hidden'; v.style.clipPath = j && k < 1 ? `circle(${k * 1.25 * Math.hypot(b.r[2], b.r[3])}px at ${o[0] * 100}% ${o[1] * 100}%)` : ''; if (v.C && k > 0) { const f = clamp(Math.floor(clipTime(v.C, t - v.t) * v.C.fps), 0, v.C.im.length - 1), cv = v.firstChild; if (cv.F !== f) { cv.getContext('2d').drawImage(v.C.im[f], 0, 0); cv.F = f; } } });
    let dim = 0; const lifts = b.parts.filter((e) => e.K === 'lift');
    b.parts.forEach((e) => { const s = e.s, G = e.G; if (e.K === 'drop') { const u = prog(t - e.t + lead(0.22), 11, 0.8, 230), d = u > 0.004 && t < e.t + 0.9; s.mask.style.visibility = t < e.t + 0.9 ? 'inherit' : 'hidden'; if (!d || t > b.end) return hideP(e); const f = 1 - u, fz = Math.max(0, f); put(e, G[0] + G[2] / 2, G[1] + G[3] / 2 + f * 230, 1.5 + 60 * fz, mix(0.82, 1, u), clamp(u * 1.6), 22 * fz, 44 * fz, 10 * fz, (dark ? 0.5 : 0.3) * fz); return; }
      const li = lifts.indexOf(e), nxt = lifts[li + 1], stop = s.until ? when(s.until) : nxt && !s.keep ? nxt.t - 0.05 : b.end, u0 = prog(t - e.t + 0.16, 6.5, 0.9, 150, true), d = smooth((t - stop) / 0.35); if (u0 < 0.002 || d >= 1) return hideP(e); dim = Math.max(dim, u0 * (1 - d)); const to = s.to === null || s.to === 'here' ? null : s.to || [0.5, 0.5], u = to ? u0 : u0 * (1 - d), uz = Math.max(0, u), k = s.zoom || Math.min(1.5, (b.r[2] * 0.96) / G[2], b.side === 'left' || b.side === 'right' ? 520 / G[2] : 9), x0 = G[0] + G[2] / 2, y0 = G[1] + G[3] / 2, z0 = mix(1, k, u * (to ? 1 - d : 1)), X = to ? b.r[0] - b.r[2] / 2 + to[0] * b.r[2] : x0, Y = to ? b.r[1] - b.r[3] / 2 + to[1] * b.r[3] : y0; e.at = [mix(x0, X, u), mix(y0, Y, u), z0]; put(e, mix(x0, X, u), mix(y0, Y, u), 1.5 + ((to ? 90 : 40) + li * 2) * uz, z0, clamp(u0 * 3.5) * (1 - d), 38 * uz, 76 * uz, 18 * uz, (dark ? 0.68 : 0.4) * uz); });
    b.L.dim = dim; if (b.device === 'desktop' && !b.pair) stand = Math.max(stand, step(t - b.t0 - 0.12, 11, 1) * (1 - clamp((t - b.end) / 0.16)));
    b.steps.forEach((s) => { if (!s.tap) return; const d = t - s.tt, [px, py] = tapAt(b, s.tap, x, y, w, h); if (b.device === 'desktop' || b.device === 'window') { if (d > -0.9 && d < 0.6) { const k = step(d + 0.85, 8, 0.95); cur = { x: mix(px + 170, px, k), y: mix(py + 130, py, k), o: clamp((d + 0.85) / 0.2) * (1 - clamp((d - 0.3) / 0.25)), c: s.tt }; } } if (d > -0.4 && d < 0.4 && act) tap = { x: px, y: py, d, o: clamp((d + 0.4) / 0.2) * (1 - clamp((d - 0.12) / 0.25)) }; });
    if (b.pair) { const p = b.pair, u = prog(t - p.t, 8.5, 0.86, 240, true), o = clamp((t - b.end - 0.05) / 0.25); if (t < p.t || o >= 1) { hide(p.e); p.dots.forEach(hide); } else { const cx = mix(640, p.x || 400, u); p.e.style.visibility = 'visible'; p.e.style.left = cx - p.g[0] / 2 + 'px'; p.e.style.top = 440 - p.g[1] / 2 + 'px'; p.e.style.opacity = clamp(u * 2.2) * (1 - o); p.e.style.transform = `translateZ(-2px) scale(${mix(0.42, 1, u)})`; if (p.z) { const k = smooth((t - p.tz) / 0.5), f = p.from || [0.5, 0.5]; p.z.style.clipPath = `circle(${k * 1.25 * Math.hypot(...p.g)}px at ${f[0] * 100}% ${f[1] * 100}%)`; }
        const L0 = (p.x || 400) + p.g[0] / 2 + 14, R0 = b.r[0] - b.r[2] / 2 - 25; p.dots.forEach((e, j) => { const a = clamp((t - p.t - 0.5) / 0.25) * (1 - clamp((t - b.end) / 0.2)), k = p.tz ? (t - p.tz + 0.3) / 0.3 : -1, hot = k > 0 && k < 1.4 ? Math.exp(-(((p.flow === 'out' ? k : 1 - k) * 4 - j) ** 2) / 0.9) : 0; e.style.visibility = a ? 'visible' : 'hidden'; e.style.left = mix(L0, R0, j / 4) + 'px'; e.style.top = '435px'; e.style.opacity = a * (0.22 + 0.78 * hot); e.style.transform = `translateZ(1px) scale(${0.75 + 0.9 * hot})`; }); } }
  });
  used.forEach((v, e) => { show(e, v); if (e.dim) e.style.filter = `blur(${(v.b + e.dim * 4).toFixed(2)}px) brightness(${1 - e.dim * (dark ? 0.35 : 0.06)})`; if (e.style.width && e.style.width !== '100%') { const b = B.find((k) => k.L === e); e.style.transform = `scale(${Math.max(w / b.r[2], h / b.r[3])})`; } });
  logoFx(t); drawSignoffs(t);
  N.stand.style.cssText =`position:absolute;left:${x - 150}px;top:${y + h / 2 + bz - 8 - 40 * (1 - stand)}px;opacity:${stand};visibility:${stand > 0.01 ? 'visible' : 'hidden'}`;
  N.texts.forEach((e) => { const on = t > e.lines[0].ts[0] - 0.12 && t < Math.min(e.out + 0.3, e.stop); e.style.visibility = on ? 'visible' : 'hidden'; if (on) e.lines.forEach((l) => [...l.children].forEach((c, i) => showWord(c, t, l.ts[i] - 0.09, e.out))); else e.lines.forEach((l) => [...l.children].forEach(hide)); });
  N.tap.style.visibility = tap ? 'visible' : 'hidden'; if (tap) { N.tap.style.left = flat(tap.x, 640, 100) + 'px'; N.tap.style.top = flat(tap.y, 400, 100) + 'px'; N.tap.style.opacity = tap.o; N.tap.style.transform = `translateZ(100px) scale(${mix(1.5, 1, clamp((tap.d + 0.4) / 0.35)) - 0.25 * Math.exp(-((tap.d / 0.07) ** 2))})`; }
  N.cur.style.visibility = cur && cur.o > 0.01 ? 'visible' : 'hidden'; if (cur) { N.cur.style.opacity = cur.o; N.cur.style.transform = `translate3d(${flat(cur.x, 640, 101) - 5}px,${flat(cur.y, 400, 101) - 3}px,101px) scale(${1 - 0.18 * Math.exp(-(((t - cur.c) / 0.07) ** 2))})`; }
}

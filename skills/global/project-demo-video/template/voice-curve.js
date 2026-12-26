// P6 "curve" (a beat or a layer), and layers: art pictures and any primitive, at film level or on a beat. Loaded after voice.js.

// Points of a line: x across the box, y from -1 (bottom) to 1 (top).
function curvePath(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// One Track per point; each key moves the points from left to right, 0.02 s apart.
function lineTracks(n, keys) {
  return Array.from({ length: n }, (_, i) => {
    const tr = new Track(0);
    (keys || []).forEach((k) => tr.to(when(k.at) + i * 0.02, k.y[i] ?? 0, 9.5, 0.86));
    return tr;
  });
}

PRIM.curve = {
  rect: () => undefined,
  init(b) {
    const keys = b.keys || [], n = Math.max(8, Math.min(24, (keys[0]?.y || b.target || []).length || 8));
    b.n = n; b.box = b.box || [80, 200, 1120, 380];
    b.pts = lineTracks(n, keys);
    b.target = b.target ? Array.from({ length: n }, (_, i) => b.target[i] ?? 0) : null;
    b.extra = (b.more || (b.steps ? [] : b.lines) || []).map((ln) => ({ tr: lineTracks(n, ln.keys), o: ln.o ?? 0.5, dy: ln.dy ?? 0, ln }));
    // merge: { at, line: 0 }: that line comes to lie on the main one. bracket: [{ at, from, to }]: a time bracket that moves, 0 to 1 of the box.
    if (b.merge) { const m = b.extra[b.merge.line ?? 0]; if (!m) throw Error('curve: "merge" needs a second line in "lines"'); m.join = new Track(0).to(when(b.merge.at), 1); CUES.sync.push(when(b.merge.at), when(b.merge.at) + 0.4); }
    if (b.bracket) { const [k0, ...ks] = [].concat(b.bracket); b.br = { t: when(k0.at), a: new Track(k0.start ?? k0.to, true).to(when(k0.at), k0.from), z: new Track(k0.to, true) }; ks.forEach((k) => { b.br.a.to(when(k.at), k.from); b.br.z.to(when(k.at), k.to); }); }
    b.ampT = new Track(b.amp0 ?? 1); (b.amp || []).forEach((a) => b.ampT.to(when(a.at), a.v, 9.5, 0.86));
    b.spike = b.spike ? { t: when(b.spike.at), h: b.spike.h ?? 0.5 } : null;
    b.svg = el('', b.root);
    b.svg.innerHTML = `<svg width="1280" height="800" viewBox="0 0 1280 800" style="position:absolute;left:0;top:0;overflow:visible">` +
      `<path class="fill" fill="var(--accent)" fill-opacity="0.12"/><path class="tg" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 8" opacity="0.6"/>` +
      `<path class="glow" fill="none" stroke="var(--accent)" stroke-width="16" stroke-linecap="round" opacity="0.18"/><path class="ln" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round"/>` +
      `<path class="lock" fill="none" stroke="var(--accent)" stroke-width="3"/>` +
      `<g class="nodes"></g></svg>`;
    b.lockT = b.lock ? { at: when(b.lock.at), before: b.lock.before ?? 0.6, after: b.lock.after ?? 0.6 } : null;
    b.extraEls = b.extra.map((x) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', x.ln.color || 'var(--accent)'); p.setAttribute('stroke-width', x.ln.sw ?? '3'); if (x.ln.dash) p.setAttribute('stroke-dasharray', '3 11'); if (x.ln.dash) p.setAttribute('stroke-linecap', 'round'); b.svg.querySelector('svg').append(p); return p; });
  },
  draw(b, t) {
    const [bx, by, bw, bh] = b.box, n = b.n, xs = Array.from({ length: n }, (_, i) => bx + (i * bw) / (n - 1));
    const jolt = b.spike && t >= b.spike.t ? b.spike.h * bh * Math.exp(-(((t - b.spike.t) / 0.08) ** 2)) : 0;
    const ys = (tracks) => tracks.map((tr) => by + bh / 2 - tr.at(t) * bh / 2);
    let pts;
    if (b.mode === 'wave') {
      const A = clamp(b.ampT.at(t)); pts = Array.from({ length: 96 }, (_, i) => { const x = bx + (i * bw) / 95, p = i / 95;
        return [x, by + bh / 2 - A * bh / 2 * (0.5 * Math.sin(p * 18 + t * 4) + 0.3 * Math.sin(p * 7 - t * 2) + 0.2 * Math.sin(p * 31 + t * 9))]; });
    } else {
      const yy = ys(b.pts).map((y, i) => y - jolt * (i > n / 3 && i < (2 * n) / 3 ? 1 : 0.4));
      pts = xs.map((x, i) => [x, yy[i]]);
    }
    const ln = b.svg.querySelector('.ln'), glow = b.svg.querySelector('.glow');
    const d = curvePath(pts);
    ln.setAttribute('d', d); glow.setAttribute('d', d);
    if (b.mode === 'timeline') { const dx = -90 * (t - b.t0); ln.setAttribute('transform', `translate(${dx} 0)`); glow.setAttribute('transform', `translate(${dx} 0)`); }
    if (b.target) {
      const tp = b.target.map((v, i) => [xs[i], by + bh / 2 - v * bh / 2]);
      b.svg.querySelector('.tg').setAttribute('d', curvePath(tp));
      b.svg.querySelector('.fill').setAttribute('d', curvePath(pts) + ' ' + curvePath(tp.slice().reverse()).replace(/^M/, 'L') + ' Z');
    }
    b.extra.forEach((x, j) => { const m = x.join ? x.join.at(t) : 0, line = xs.map((xx, i) => [xx, by + bh / 2 - x.tr[i].at(t) * bh / 2 + x.dy]);
      const p = curvePath(x.join ? pts.map(([px, py]) => { const q = ((px - bx) / bw) * (n - 1), i0 = Math.min(n - 2, Math.floor(q)); return [px, mix(mix(line[i0][1], line[i0 + 1][1], q - i0), py, m)]; }) : line);
      b.extraEls[j].setAttribute('d', p); b.extraEls[j].setAttribute('opacity', x.o); });
    if (b.nodes) { const g = b.svg.querySelector('.nodes'); g.innerHTML = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="var(--accent)"/>`).join(''); }
    const lk = b.svg.querySelector('.lock');
    if (b.lockT && t >= b.lockT.at) { const x1 = bx + bw * 0.4, x2 = bx + bw * 0.6, y = by - 30; lk.setAttribute('d', `M${x1} ${y + 14} V${y} H${x2} V${y + 14}`); }
    else if (b.br && t >= b.br.t) { const x1 = bx + bw * b.br.a.at(t), x2 = bx + bw * b.br.z.at(t), y1 = by - 10, y2 = by + bh + 10; lk.setAttribute('d', `M${x1 + 16} ${y1}H${x1}V${y2}H${x1 + 16}M${x2 - 16} ${y1}H${x2}V${y2}H${x2 - 16}`); }
    else lk.setAttribute('d', '');
  },
};

// Art: one flat picture (x, y centre, w width) with moves that change x, y, rot, scale or o on a word.
function makeArt(o, parent) {
  const im = IMG[o.img], w = o.w ?? 200;
  o.root = el('', parent);
  o.root.style.cssText = `position:absolute;width:${w}px;left:0;top:0;transform-origin:50% 50%`;
  o.root.innerHTML = `<img src="${url(o.img)}" style="width:100%;display:block">`;
  o.H = (w * im.height) / im.width;
  const init = { x: o.x ?? 640, y: o.y ?? 400, rot: 0, scale: 1, o: o.o ?? 1 };
  o.T = Object.fromEntries(Object.keys(init).map((k) => [k, new Track(init[k])]));
  for (const m of o.moves || []) for (const k of Object.keys(init)) if (m[k] !== undefined) o.T[k].to(when(m.at), m[k], 9.5, 0.86);
}
function drawArt(o, t) {
  const v = Object.fromEntries(Object.entries(o.T).map(([k, tr]) => [k, tr.at(t)]));
  o.root.style.left = v.x - (o.w ?? 200) / 2 + 'px'; o.root.style.top = v.y - o.H / 2 + 'px';
  o.root.style.transform = `rotate(${v.rot}deg) scale(${v.scale})`; o.root.style.opacity = v.o;
}

// Any layer: art, or a primitive (P3 to P9) drawn with its init and draw. "under" goes behind the beat.
function makeLayer(o, parent) {
  if (o.type && !PRIM[o.type]) throw Error(`layer: unknown type "${o.type}"`);
  if (o.type) { o.root = el('', parent); o.root.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px;display:none'; o.t0 ??= -9; o.end ??= 1e9; PRIM[o.type].init(o, api); }
  else { makeArt(o, parent); o.root.style.display = 'none'; }
  if (o.z === 'under' && parent === cam) cam.prepend(o.root);
  return o;
}

// Film-level layers: kept across beats, drawn in #under (behind the stage) or #over (in front).
let FILM_LAYERS = [];
const rt = (r, d) => (r === undefined ? d : r === 'start' ? -9 : r === 'end' ? 1e9 : when(r));
function initFilmLayers() {
  FILM_LAYERS = (F.layers || []).map((o) => makeLayer(o, o.z === 'under' ? q('#under') : q('#over')));
}
function drawFilmLayers(t) {
  for (const o of FILM_LAYERS) {
    const on = t >= rt(o.from, -9) && t <= rt(o.until, 1e9);
    o.root.style.display = on ? '' : 'none';
    o.root.style.visibility = on ? 'visible' : 'hidden';
    o.root.style.opacity = on ? 1 : 0;
    if (!on) continue;
    if (o.type) PRIM[o.type].draw(o, t, api); else drawArt(o, t);
  }
}
// Beat-level layers: shown while their beat is on.
function drawLayers(list, t, on) {
  for (const o of list) {
    o.root.style.display = on ? '' : 'none';
    o.root.style.visibility = on ? 'visible' : 'hidden';
    o.root.style.opacity = on ? 1 : 0;
    if (!on) continue;
    if (o.type) PRIM[o.type].draw(o, t, api); else drawArt(o, t);
  }
}

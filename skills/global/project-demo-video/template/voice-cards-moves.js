// More moves for "cards": records in sleeves, rows that change places, picks that refuse, hops and card backs. Loaded after voice-cards.js.
// Nothing here runs for a film that uses none of these keys (and no "motion").

// back: "plain", "card" (a bank card), "pattern" (a playing card) or { title, lines: [...] } (the back of a sleeve), on the beat or on one item.
function dressBack(e, spec) {
  if (!e.back) { e.back = el('', e); e.back.style.cssText = 'position:absolute;inset:0;border-radius:inherit;visibility:hidden'; }
  const hi = e.hi || 1, bk = e.back, ink = 'var(--cink,var(--ink))';
  bk.dataset.ck = 'panel:card back'; bk.style.transform = 'scaleX(-1)';                       // Seen from behind, so text must be drawn mirrored.
  if (spec === 'pattern') bk.style.background = `radial-gradient(circle at 50% 50%,#ffffffd0 0 ${2.6 * hi}px,transparent ${3 * hi}px) 0 0/${18 * hi}px ${18 * hi}px,linear-gradient(var(--accent),var(--accent)) center/calc(100% - ${22 * hi}px) calc(100% - ${22 * hi}px) no-repeat,#fff`;
  else if (spec === 'plain') bk.style.background = `color-mix(in srgb,var(--accent) 16%,var(--card))`;
  else if (typeof spec === 'object') {
    bk.style.background = 'color-mix(in srgb,var(--ink) 5%,var(--card))'; bk.style.color = ink;
    const box = el('', bk); box.style.cssText = `position:absolute;left:0;top:0;width:${e.W}px;height:${e.H}px;transform-origin:0 0;transform:scale(${hi});padding:${e.W * 0.085}px;overflow:hidden`;
    if (spec.title) el('srow', box, spec.title).style.cssText = `font-size:${e.W * 0.075}px;font-weight:720;letter-spacing:-.02em;margin-bottom:${e.W * 0.05}px;white-space:nowrap`;
    (spec.lines || []).forEach((s, i) => { const r = el('srow', box, s); r.style.cssText = `font-size:${Math.max(13, e.W * 0.05)}px;font-weight:460;line-height:1.75;white-space:nowrap`; });
  }
}

// A record behind its cover. The label is the middle of the cover.
function makeRecord(e, parent, src) {
  const D = e.W * 0.95, r = D / 2, d = el('', parent), rings = [0.94, 0.86, 0.78, 0.7, 0.62, 0.54, 0.46].map((k) => `<circle cx="${r}" cy="${r}" r="${r * k}" fill="none" stroke="#fff" stroke-opacity="${k > 0.9 ? 0.16 : 0.08}" stroke-width="1"/>`).join('');
  d.dataset.ck = 'pic:record'; d.style.cssText = `position:absolute;left:0;top:0;width:${D}px;height:${D}px;border-radius:50%;background:#131316;box-shadow:0 10px 26px -8px #000a;visibility:hidden`;
  d.innerHTML = `<svg width="${D}" height="${D}" style="position:absolute;inset:0">${rings}<path d="M${r} ${r}L${r * 1.5} ${r * 0.08}A${r} ${r} 0 0 1 ${r * 1.92} ${r * 0.6}Z" fill="#fff" fill-opacity=".09"/><path d="M${r} ${r}L${r * 0.5} ${r * 1.92}A${r} ${r} 0 0 1 ${r * 0.08} ${r * 1.4}Z" fill="#fff" fill-opacity=".07"/></svg>` +
    `<div style="position:absolute;left:32%;top:32%;width:36%;height:36%;border-radius:50%;background:${src ? `url('${url(src)}') center/cover` : 'var(--accent)'};box-shadow:0 0 0 2px #0006"></div><div style="position:absolute;left:48.4%;top:48.4%;width:3.2%;height:3.2%;border-radius:50%;background:#e9e9ee"></div>`;
  return Object.assign(d, { D });
}

function cardExtras(b, src) {
  const layout = b.layout || 'fan';
  b.items.forEach((e, i) => {
    const it = src[i], back = it.back ?? b.back; if (back) dressBack(e, back);
    if (layout === 'sleeve' && it.play) {
      const rec = makeRecord(e, b.root, it.img || (it.logo && F.logo)); e.rec = rec; b.root.insertBefore(rec, e);
      rec.a = when(it.play); rec.z = it.stop ? when(it.stop) : 1e9; rec.T = new Track(0, true).to(rec.a, 1, 6, 0.95); if (it.stop) rec.T.to(rec.z, 0, 6, 0.95);
      CUES.whoosh.push(rec.a); if (it.stop) CUES.land.push(rec.z + 0.4);
    }
  });
  if (b.blend) { b.blendT = new Track(0, true).to(when(typeof b.blend === 'string' ? b.blend : b.blend.at), 1, 4, 1); }
  // Rows: "order": [{ at, order: [2, 0, 1] }] lists the items from the top.
  if (b.order) { b.items.forEach((e) => { e.rank = new Track(e.i, true); e.swaps = []; }); b.order.forEach((o) => { const t = when(o.at); CUES.whoosh.push(t); o.order.forEach((id, pos) => { const e = b.items[id]; if (e.rank.c !== pos) e.swaps.push([t, Math.abs(e.rank.c - pos)]); e.rank.to(t, pos); }); }); }
  if (Array.isArray(b.pick) || b.pick?.refuse || b.pick?.keep || b.pick?.until) { b.picks = [].concat(b.pick).map((p) => ({ ...p, t: when(p.at) })); b.picks.forEach((p, j) => { p.z = p.until ? when(p.until) : b.picks[j + 1] && !p.refuse ? b.picks[j + 1].t : 1e9; CUES[p.refuse ? 'pop' : 'whoosh'].push(p.t); }); b.pick = null; }
  // hop: [{ at, i }] one card jumps, without i all of them, one after another.
  b.hops = [].concat(b.hop || []).map((h) => ({ h: 46, ...h, t: when(h.at) })); b.hops.forEach((h) => CUES.pop.push(h.t));
}

// Changes the place v of card e at time t. Returns { x, y, rot, sc, rotY, z, op, air }.
function cardMoves(b, e, t, v) {
  const o = { rot: 0, sc: 1, rotY: 0, z: 0, op: 1, air: 0, ...v }, reg = cardRegion(b), layout = b.layout || 'fan';
  if (layout === 'rows' && b.say && !spot(b).length && (LK || MV || b.order)) { o.x = reg.cx; o.y += reg.cy - 400; }
  if (e.rank) { const cy = spot(b)[1] ?? (b.say ? reg.cy : 400), rh = e.H + (b.gap ?? 9), n = b.items.length; o.y = cy + (e.rank.at(t) - (n - 1) / 2) * rh; const up = Math.max(0, ...e.swaps.map(([s, d]) => Math.sin(Math.PI * clamp((t - s) / 0.55)) * Math.min(1, d / 2))); o.sc *= 1 + 0.05 * up; o.z += up * 10; }
  if (layout === 'sleeve' && (b.blend || b.items.length > 1 && e.rec)) { const n = b.items.length; o.x = (spot(b)[0] ?? reg.cx) + (e.i - (n - 1) / 2) * e.W * 1.5; }
  else if (layout === 'sleeve' && e.rec) o.x = (spot(b)[0] ?? reg.cx) - e.W * 0.27 * e.rec.T.at(t);
  if (layout === 'sleeve' && spot(b)[1]) o.y = spot(b)[1];
  if (MV && layout !== 'pile' && layout !== 'river') { const a = arrival(t - e.inT); o.x += a.x; o.y += a.y - (a.rot ? 0 : 0); o.rot += a.rot * (e.i % 2 ? 1.6 : -1.6); o.sc *= a.sc; o.op *= a.o; o.air = a.air; }
  for (const h of b.hops) { if (h.i !== undefined && h.i !== e.i) continue; const u = (t - h.t - (h.i === undefined ? e.i * 0.055 : 0)) / 0.34; if (u > 0 && u < 1) { o.y -= h.h * 4 * u * (1 - u); o.air = Math.max(o.air, 0.25 * 4 * u * (1 - u)); } else if (u >= 1 && u < 1.5) o.y += 4 * Math.sin((u - 1) * 2 * Math.PI) * (1.5 - u); }
  for (const p of b.picks || []) {
    const d = t - p.t; if (d <= 0) continue;
    if (p.refuse) {                                    // Comes up a little, shakes its head and drops back.
      if (p.i !== e.i) continue; const n = p.times ?? 1, one = 0.95, k = Math.floor(d / one), u = d - k * one; if (k >= n) continue;
      const up = u < 0.3 ? tween(u, 0.3) : 1 - tween(u - 0.68, 0.16), a = (o.rot * Math.PI) / 180, R = (p.rise ?? 88) * up; o.x += R * Math.sin(a) + (u > 0.3 && u < 0.68 ? 7 * Math.sin((u - 0.3) * 50) : 0); o.y -= R * Math.cos(a); o.z += 6 * up;
    } else {
      const q = tween(d, 0.5, true) * (1 - tween(t - p.z, 0.4)), qf = clamp(q);
      if (p.i === e.i) { o.x = mix(o.x, p.to?.[0] ?? reg.cx, q); o.y = mix(o.y, p.to?.[1] ?? reg.cy - 30, q); o.sc = mix(o.sc, p.scale ?? 1.35, q); o.rot = mix(o.rot, 0, q); o.z += 10 * qf; }
      else if (!p.keep) { o.y += 260 * qf; o.op *= 1 - qf; }
    }
  }
  return o;
}
function drawRecord(b, e, t, v, seen) {
  const r = e.rec, k = r.T.at(t), kb = b.blendT ? clamp(b.blendT.at(t)) : 0, side = b.items.length > 1 ? (e.i ? -1 : 1) : 1;
  const x = v.x + side * e.W * v.sc * (0.56 * k + 0.09 * kb), turn = 200 * Math.max(0, Math.min(t, r.z + 0.5) - r.a);
  r.style.visibility = seen && k > 0.01 ? 'visible' : 'hidden'; r.style.opacity = v.op * (b.blendT && e.i ? mix(1, 0.72, kb) : 1); r.style.zIndex = 900 + e.i;
  r.style.transform = `translate(${x - r.D / 2}px,${v.y - r.D / 2}px) rotate(${turn.toFixed(2)}deg) scale(${v.sc})`;
}

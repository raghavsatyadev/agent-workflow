// Signoff: the maker's line, "Name · link · free, open source", printed on something that is already in the film, large enough for a phone. Nobody speaks it.
// "signoff" on the film (last beat) or on a beat: { link, at, x, y, w, align, size, rot, on, name, note, text, color, do }.
// size: px of a 1280 px frame, 26 unless it must shrink to fit "w" (the room to the frame edge). icon: true or a size puts the app icon before the line.
// on: the thing it is printed on ("sheet", "back:0", "card:0", "footage", "layer:<id>"); it moves with it and x, y are px inside it.
const SIGN = [];

function initSignoffs(parent) {
  SIGN.length = 0;
  if (F.signoff && !B.at(-1).signoff) B.at(-1).signoff = F.signoff;
  B.forEach((b, i) => { if (b.signoff) SIGN.push(makeSignoff(b, b.signoff, i, parent)); });
}
const voiceEnd = () => W.at(-1)[2] + LEAD;             // The last spoken word is over.

function makeSignoff(b, s, i, parent) {
  if (!s.text && !(s.link || F.link)) throw Error('signoff: needs "link"');
  const parts = s.text ? [s.text] : [s.name ?? F.name, s.link || F.link, s.note ?? 'free, open source'].filter(Boolean);
  const host = s.on ? hostOf(b, s.on) : { e: parent, w: 1280, h: 800, k: 1 };
  if (!host) throw Error(`signoff: beat ${i + 1} has no "${s.on}"`);
  const last = i === B.length - 1, stop = voiceEnd() - 0.6, t = s.at === undefined ? Math.min(b.t0 + 0.5, stop) : rt(s.at, 0);
  if (last && !F.tail && t > voiceEnd() - 0.35) throw Error(`signoff: "${s.at}" is too late, the line must stand before the last word ends (${(voiceEnd() - LEAD).toFixed(2)} s of the voice)`);
  const box = el('', host.e), e = el('signoff', box, parts.map((p, j) => `<span${j === 1 ? ' style="font-weight:680"' : ''}>${p}</span>`).join('<span style="margin:0 .5em">·</span>'));
  box.style.cssText = `position:absolute;left:0;top:0;width:${host.w}px;height:${host.h}px;transform-origin:0 0;transform:scale(${host.k});pointer-events:none;z-index:5`;
  const al = s.align || 'l', x = s.x ?? (s.on ? 28 : LK?.name === 'draft' ? 112 : 84), y = s.y ?? host.h - (s.on ? 26 : LK?.name === 'draft' ? 52 : 34);
  e.style.cssText = `position:absolute;left:${x}px;top:${y}px;white-space:nowrap;font:520 ${s.size ?? 26}px/1.2 G,sans-serif;letter-spacing:.005em;color:${s.color || (host.ink ?? 'var(--ink)')};visibility:hidden`;
  if (s.icon) { const k = s.icon === true ? 2.4 : s.icon, m = document.createElement('img'); m.src = url(F.logo); m.style.cssText = `position:absolute;right:calc(100% + .7em);top:50%;transform:translateY(-50%);height:${k}em;border-radius:${k * 0.235}em`; e.append(m); }
  const room = al === 'c' ? 2 * Math.min(x, host.w - x) - 48 : al === 'r' ? x - 24 : host.w - x - 24;
  return Object.assign(e, { b, s, al, t, last, i, room });
}
// Called once the fonts are there: a line wider than "w" gets smaller.
function fitSignoffs() { SIGN.forEach((e) => { const n = e.offsetWidth; e.size = (e.s.size ?? 26) * Math.min(1, (e.s.w ?? e.room) / n); e.style.fontSize = e.size + 'px'; }); }
function drawSignoffs(t) {
  for (const e of SIGN) {
    const on = t >= e.t && t >= e.b.t0 && (e.last ? t < LOOP : t < e.b.end), k = clamp((t - e.t) / 0.3), ax = { c: -50, r: -100 }[e.al] ?? 0, typed = e.s.do === 'type';
    e.style.visibility = on && k > 0 ? 'visible' : 'hidden'; e.style.opacity = typed ? 1 : k;
    e.style.clipPath = typed && t < e.t + 0.9 ? `inset(-20% ${100 - 100 * clamp((t - e.t) / 0.9)}% -20% 0)` : '';
    e.style.transform = `translate(${ax}%,-50%) rotate(${e.s.rot ?? 0}deg)`;
  }
}
// The element a line can be printed on: { e, w, h, k: px of the element per px, ink }.
function hostOf(b, on) {
  const [kind, id] = on.split(':');
  if (kind === 'layer') { const o = [...(b.layers || []), ...FILM_LAYERS].find((l) => l.id === id); return o && { e: o.root, w: o.w ?? 1280, h: o.H ?? 800, k: 1 }; }
  if (kind === 'card' || kind === 'back') { const c = b.items?.[+id || 0]; return c && { e: kind === 'back' ? c.back : c, w: c.W, h: c.H, k: c.hi || 1, ink: 'var(--cink,var(--ink))' }; }
  return b.host?.[kind];
}

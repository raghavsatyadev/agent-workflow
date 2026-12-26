// "sheet" (a beat type): a paper form whose lines write themselves, get a tick, are struck out or stay empty.
// { type: "sheet", look: "diary", box: [x, y, w, h], title, sub, foot, rows: [{ text, at, do, ... }] }. Its "say" stands on the page.
// do: "write", "type", "scribble" (n lines of ink), "tick", "cross", "strike" (fix: new words), "empty", "tap", "question", "tally", "dots", "double".
// tick, cross, strike, tap and question need no text of their own moment: the row is there from the start and "at" is when the mark comes.
// then: [{ at, do, fix }] adds later marks to the same row. note: small text at the right, or the time in a "guide".

// box: page, pad: [left, top], say: size of the spoken lines, rows: where rows start, rh: row height, fs: text size, mark: "left" or "right".
const SHEETS = {
  letter: { box: [150, 40, 980, 800], pad: [118, 62], say: 54, rows: 250, rh: 46, fs: 25, wt: 430, ruled: true, margin: 84, mark: 'left' },
  diary: { box: [40, 28, 1200, 800], pad: [76, 54], say: 46, rows: 252, rh: 44, fs: 24, wt: 440, ruled: true, mark: 'left', holes: true },
  register: { box: [40, 40, 1200, 800], pad: [70, 40], say: 46, rows: 256, rh: 62, fs: 28, wt: 520, table: true, mark: 'right' },
  recipe: { box: [330, 60, 620, 680], pad: [54, 48], say: 42, rows: 262, rh: 50, fs: 23, wt: 460, boxes: true, mark: 'left', band: true },
  leaflet: { box: [150, 50, 980, 700], pad: [64, 52], say: 48, rows: 240, rh: 78, fs: 26, wt: 420, numbers: true, mark: 'right' },
  memo: { box: [340, 90, 600, 620], pad: [52, 50], say: 40, rows: 250, rh: 46, fs: 22, wt: 500, head: true, mark: 'left' },
  guide: { box: [90, 60, 1100, 680], pad: [64, 48], say: 52, rows: 250, rh: 60, fs: 29, wt: 560, times: true, mark: 'right' },
};
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, p, at) => { const e = document.createElementNS(SVGNS, tag); for (const k in at) e.setAttribute(k, at[k]); p.append(e); return e; };
// Pen strokes in a 30x30 square round the middle of a mark.
const PEN = { tick: ['M-11 1C-8 4-6 8-4 11C1 0 7-8 15-14'], cross: ['M-10-10C-3-3 4 4 11 10', 'M11-11C4-3-3 3-10 11'], question: ['M-6-7C-5-15 7-15 7-7C7-1 0-1 0 5', 'M0 12L0.1 12.2'] };
const stroke = (e, k) => { e.setAttribute('stroke-dashoffset', 1 - clamp(k)); e.style.visibility = k > 0 ? 'inherit' : 'hidden'; };
// A wavy line under a word, n px long.
function wavyPath(n, a = 3, l = 13) { let d = 'M0 0'; for (let x = 0, s = 1; x < n; x += l / 2, s = -s) d += `q${l / 4} ${-a * s * 2} ${l / 2} 0`; return d; }

PRIM.sheet = {
  rect: (b) => { const [x, y, w, h] = b.box || (SHEETS[b.look] || SHEETS.letter).box; return [x + w / 2, y + h / 2, w, h, 6, 0]; },
  textBox(b) { const { S, box: [x, y, w] } = b; return [x + S.pad[0], 0, w - 2 * S.pad[0], b.size || S.say, 'l', y + S.pad[1] + S.say * 1.02 * Math.max(1, [].concat(b.say || ' ').length) / 2 + (b.title ? 44 : 0)]; },
  init(b) {
    const S = b.S = { ...SHEETS[b.look || 'letter'] }; if (!S.box) throw Error(`sheet: unknown look "${b.look}"`);
    for (const k of ['rh', 'fs', 'pad', 'mark']) if (b[k] !== undefined) S[k] = b[k];
    if (b.top !== undefined) S.rows = b.top; else if (!b.say && !b.steps?.some((s) => s.say)) S.rows = S.pad[1] + (b.title ? 62 : 10) + (S.head ? 26 : 0);
    const listed = (b.rows || []).filter((r) => r.do !== 'double').length;
    const [x, y, w, h] = (b.box ||= S.box), flat = LK?.flat, night = LK?.name === 'night', L = S.pad[0];
    const page = b.page = el('sheet', b.root); page.dataset.ck = 'panel:page';
    page.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${b.radius ?? (S.band ? 14 : 3)}px;background:var(--card);overflow:hidden;color:var(--cink,var(--ink));transform-origin:50% 50%`;
    page.rest = flat ? '0 0 0 1.5px color-mix(in srgb,var(--cink,var(--ink)) 70%,transparent)' : night ? '0 0 90px -10px color-mix(in srgb,var(--accent) 40%,transparent),0 20px 50px -20px #000' : '0 1px 2px #0003,0 18px 40px -18px #0007';
    const svg = b.svg = svgEl('svg', page, { width: w, height: h, viewBox: `0 0 ${w} ${h}`, style: 'position:absolute;left:0;top:0;overflow:visible' }); svg.dataset.ck = 'none';
    const rule = (x1, y1, x2, y2, o = 0.16, sw = 1.2, col = 'currentColor') => svgEl('path', svg, { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: col, 'stroke-opacity': o, 'stroke-width': sw });
    const base = (i) => S.rows + S.rh * i, nR = Math.floor((h - S.rows) / S.rh);
    if (S.ruled) for (let i = 0; i < nR + 1; i++) rule(S.margin ? 0 : L, base(i) + S.rh * 0.86, S.margin ? w : w - L, base(i) + S.rh * 0.86, 0.13);
    if (S.margin) rule(S.margin, 0, S.margin, h, 0.6, 1.6, 'var(--cpop,var(--accent))');
    if (S.holes) for (const k of [0.18, 0.5, 0.82]) svgEl('circle', svg, { cx: 34, cy: h * k, r: 11, fill: 'currentColor', 'fill-opacity': 0.13 });
    if (S.table) { for (let i = 0; i <= Math.min(nR, listed); i++) rule(L - 26, base(i), w - L + 26, base(i), i ? 0.2 : 0.75, i ? 1.2 : 2.4); for (const cx of [L - 26, w - L - 236, w - L - 96, w - L + 26]) rule(cx, base(0), cx, base(listed), 0.22); }
    if (S.band) { const e = el('', page); e.dataset.ck = 'none'; e.style.cssText = `position:absolute;left:0;top:0;width:100%;height:14px;background:var(--accent)`; }
    if (S.head) { rule(L, S.rows - 26, w - L, S.rows - 26, 0.7, 2); }
    const label = (s, px, top, fs, wt, o = 1, extra = '') => { const e = el('srow', page); e.textContent = s; e.style.cssText = `position:absolute;left:${px}px;top:${top}px;font-size:${fs}px;font-weight:${wt};line-height:1.2;white-space:nowrap;opacity:${o};${extra}`; return e; };
    if (b.title) label(b.title, L, S.pad[1] - 8, 26, 680, 1, 'letter-spacing:.01em;'); if (b.sub) label(b.sub, 0, S.pad[1] - 4, 19, 500, 0.75, `left:auto;right:${L}px;`);
    if (b.foot) label(b.foot, L, h - 44, 16, 500, 0.75);
    // Rows.
    let line = 0; b.R = (b.rows || []).map((r, i) => {
      const act = r.do || 'write', later = ['tick', 'cross', 'strike', 'tap', 'question', 'underline', 'empty'].includes(act), t = r.at === undefined ? (later ? 1e9 : b.t0 + 0.4 + i * 0.25) : rt(r.at, 0), top = base(line), tx = L + (S.numbers ? 64 : S.boxes ? 44 : S.times ? 130 : S.table ? 56 : 0) + (r.indent || 0);
      line += act === 'scribble' ? (r.n ?? 3) : r.h ?? 1;
      const R = { ...r, act, t, top, marks: [], shown: later ? (r.from === undefined ? -9 : rt(r.from, -9)) : t }, mid = top + S.rh * 0.5;
      if ((S.numbers || S.table) && act !== 'double') label(String(i + 1), S.numbers ? L : L - 6, mid - (S.numbers ? 26 : S.fs * 0.6), S.numbers ? 44 : S.fs * 0.8, S.numbers ? 700 : 500, S.numbers ? 1 : 0.7);
      if (S.boxes) svgEl('rect', svg, { x: L, y: mid - 11, width: 22, height: 22, rx: 5, fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.6, 'stroke-width': 2 });
      if (r.text !== undefined) { R.e = label(r.text, tx, mid - S.fs * 0.6, r.size ?? S.fs, r.bold ? 700 : S.wt); R.n = [...r.text].length; }
      if (r.note) { R.note = label(r.note, S.times ? L : 0, mid - S.fs * (S.times ? 0.6 : 0.45), S.times ? S.fs : S.fs * 0.74, S.times ? 700 : 500, 1, S.times ? '' : `left:auto;right:${S.table ? L + 112 : L}px;`); if (S.times) R.note.style.color = 'var(--cpop,var(--accent))'; }
      const mx = r.markX ?? (S.boxes ? L + 13 : S.mark === 'right' ? w - L - (S.table ? 35 : 20) : S.margin ? S.margin / 2 + 4 : L - 32);
      const add = (kind, at, o = {}) => R.marks.push(makeMark(b, svg, { kind, t: at, mx: o.x ?? mx, mid, tx, top, row: R, S, fix: o.fix, n: o.n, w, seed: i + 1, dur: o.dur }));
      if (act !== 'write' && act !== 'type' && act !== 'empty') add(act, t, r);
      (r.then || []).forEach((m) => add(m.do, rt(m.at, 0), m));
      return R;
    });
    b.host = { sheet: { e: page, w, h, k: 1, ink: 'var(--cink,var(--ink))' } };
    b.arrT = b.t0 < 0 ? -9 : b.t0;
  },
  draw(b, t) {
    // With a transition the whole beat arrives by the preset (beatArrival); after "morph" the page comes by itself.
    const a = b.tr || b.t0 < 0 ? REST : MV ? arrival(t - b.arrT) : (() => { const s = step(t - b.arrT, 9.5, 0.86); return { ...REST, y: 60 * (1 - s), o: clamp((t - b.arrT) / 0.2) }; })(), air = a.air || AIR;
    b.page.style.transform = a === REST ? (b.rot ? `rotate(${b.rot}deg)` : '') : arriveTf(a) + (b.rot ? ` rotate(${b.rot}deg)` : '');
    b.page.style.opacity = a.o; b.page.style.boxShadow = [b.page.rest, airShadow(air)].filter(Boolean).join(',');
    for (const r of b.R) {
      if (r.e) {
        const d = t - r.shown, typed = r.act === 'type', dur = Math.max(0.18, r.n * (typed ? 0.035 : 0.026)), k = r.shown < 0 ? 1 : clamp(d / dur);
        r.e.style.visibility = d >= 0 ? 'inherit' : 'hidden';
        r.e.style.clipPath = k >= 1 ? '' : `inset(-20% ${100 - 100 * (typed ? Math.floor(k * r.n) / r.n : k)}% -20% 0)`;
      }
      if (r.note) r.note.style.visibility = t >= r.shown ? 'inherit' : 'hidden';
      r.marks.forEach((m) => m.draw(t));
    }
  },
};

// One mark on a row. Everything is a path, so no glyph has to exist in the font.
function makeMark(b, svg, m) {
  const { kind, t: t0, mx, mid, tx, S, row } = m, col = 'var(--cpop,var(--accent))';
  const path = (d, sw = 3.6, c = col, extra = {}) => svgEl('path', svg, { d, fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1, ...extra });
  if (PEN[kind]) { CUES.tick.push(t0, 0.12); const P = PEN[kind].map((d) => path(d, kind === 'question' ? 4 : 4.2, col, { transform: `translate(${mx} ${mid})` })); return { draw: (t) => P.forEach((p, i) => stroke(p, (t - t0 - i * 0.16) / 0.18)) }; }
  if (kind === 'scribble') {                           // Lines of small handwriting nobody has to read.
    const n = m.n ?? 3, P = Array.from({ length: n }, (_, i) => {
      const y = m.top + S.rh * i + S.rh * 0.62, end = tx + (m.w - tx - S.pad[0]) * (i === n - 1 ? 0.35 + 0.4 * rnd(m.seed, 5) : 0.86 + 0.14 * rnd(i, m.seed)); let d = '', x = tx, j = 0;
      while (x < end) { const word = 26 + 74 * rnd(j, m.seed * 7 + i), stop = Math.min(end, x + word); d += `M${x.toFixed(1)} ${y}`; let q = 0; while (x < stop) { const up = 4 + 11 * rnd(j * 13 + q, m.seed + i) ** 2; d += `q3.4 ${-up} 5 0q1.6 ${(2 + 3 * rnd(q, j)).toFixed(1)} 3.6 0`; x += 8.6; q++; } x += 11; j++; }
      return path(d, 1.9, 'currentColor');
    }), one = m.dur ?? 0.55; return { draw: (t) => P.forEach((p, i) => stroke(p, t0 < 0 ? 1 : (t - t0 - i * one) / one)) };
  }
  if (kind === 'strike' || kind === 'underline') {
    CUES.tick.push(t0, 0.15); let p, fx; if (m.fix) { fx = el('srow', svg.parentElement); fx.textContent = m.fix; fx.style.cssText = `position:absolute;top:${mid - S.fs * 0.6}px;font-size:${S.fs}px;font-weight:${S.wt + 120};line-height:1.2;white-space:nowrap;color:${col}`; }
    return { draw(t) { if (!p) { const n = row.e?.offsetWidth ?? 120; p = path(kind === 'strike' ? `M${tx - 6} ${mid + 3}C${tx + n * 0.3} ${mid - 4} ${tx + n * 0.7} ${mid + 6} ${tx + n + 6} ${mid - 1}` : `M${tx} ${mid + S.fs * 0.66}H${tx + n}`, 3.4); if (fx) fx.style.left = tx + n + 22 + 'px'; } stroke(p, (t - t0) / 0.3); if (fx) { const k = clamp((t - t0 - 0.4) / 0.4); fx.style.visibility = k > 0 ? 'inherit' : 'hidden'; fx.style.clipPath = k < 1 ? `inset(-20% ${100 - 100 * k}% -20% 0)` : ''; } } };
  }
  if (kind === 'tap') { CUES.click.push(t0, t0 + 0.28); const c = svgEl('circle', svg, { cx: mx, cy: mid, r: 9, fill: 'none', stroke: col, 'stroke-width': 3 }); return { draw(t) { const d = t - t0, k = d < 0.28 ? d / 0.28 : (d - 0.28) / 0.45; c.style.visibility = d > 0 && d < 0.73 ? 'inherit' : 'hidden'; c.setAttribute('r', 4 + 13 * clamp(k)); c.setAttribute('opacity', 1 - clamp(k) ** 2); } }; }
  if (kind === 'tally') { const n = m.n ?? 1, P = Array.from({ length: n }, (_, i) => path(i % 5 === 4 ? `M${tx - 2} 10L${tx + 42} -10` : `M${tx + (i % 5) * 11 + 4} -13L${tx + (i % 5) * 11 + 2} 13`, 3.8, col, { transform: `translate(${Math.floor(i / 5) * 62} ${mid})` })); P.forEach((_, i) => CUES.tick.push(t0 + i * 0.16, 0.08)); return { draw: (t) => P.forEach((p, i) => stroke(p, (t - t0 - i * 0.16) / 0.12)) }; }
  if (kind === 'dots') { const n = m.n ?? 3, P = Array.from({ length: n }, (_, i) => { CUES.land.push(t0 + i * 0.28 + landAt(0.3)); return svgEl('circle', svg, { cx: tx + 14 + i * 44, cy: mid + 8, r: 9, fill: 'currentColor' }); }); return { draw: (t) => P.forEach((p, i) => { const d = t - t0 - i * 0.28, k = prog(d, 9.5, 0.86, 170); p.style.visibility = d > 0 ? 'inherit' : 'hidden'; p.setAttribute('transform', `translate(0 ${(-150 * (1 - k)).toFixed(2)})`); }) }; }
  if (kind === 'double') { const P = [0, 7].map((d) => path(`M${S.pad[0] - 26} ${m.top + 10 + d}H${m.w - S.pad[0] + 26}`, 2.6, 'currentColor')); return { draw: (t) => P.forEach((p, i) => stroke(p, (t - t0 - i * 0.25) / 0.4)) }; }
  throw Error(`sheet: unknown "do": "${kind}"`);
}

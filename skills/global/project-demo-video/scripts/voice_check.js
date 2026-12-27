// Layout check for voice films, run by voice_check.py inside the film page after build(). Nothing here changes a film.
// checkText(): text over a picture, card, device, ring or other text, text cut by its own panel, text outside the frame.
// checkLifts(): a "lift" or "drop" box that cuts through letters, icons or rows, or whose radius is not the element's.
const CK = { step: 0.15, hold: 3, edge: 12, gap: 3, bezel: 20 };
const ckCanvas = document.createElement('canvas').getContext('2d');

// Real opacity of an element: its own times all parents'. Hidden counts as 0.
function ckOpacity(e) {
  if (getComputedStyle(e).visibility === 'hidden') return 0;
  let o = 1;
  for (; e && e !== document.body; e = e.parentElement) o *= +getComputedStyle(e).opacity;
  return o;
}

// Every visible word as { s, line, box, r: [left, top, right, bottom] }, r being the ink, not the line box.
function ckWords() {
  const out = [];
  document.querySelectorAll('.big, .srow, .signoff').forEach((box) => {
    if (getComputedStyle(box).display === 'none') return;
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const p = n.parentElement, cs = getComputedStyle(p);
      if (!n.data.trim() || ckOpacity(p) < 0.5) continue;
      if (/blur\((\d+)/.exec(cs.filter)?.[1] > 3) continue;                              // Still coming in or going out.
      if (p.closest('span[style*="overflow:hidden"], span[style*="overflow: hidden"]')) continue; // Rolling digits.
      const line = box.lines?.find((l) => l.contains(p)), re = /\S+/g;
      for (let m; (m = re.exec(n.data));) {
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const q = rg.getBoundingClientRect(); if (!q.width) continue;
        ckCanvas.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const M = ckCanvas.measureText(m[0]), k = q.height / (M.fontBoundingBoxAscent + M.fontBoundingBoxDescent), base = q.top + M.fontBoundingBoxAscent * k;
        out.push({ s: m[0], box, line: (line || box).textContent && [...(line ? line.children : [p])].map((c) => c.textContent).join(' ').trim(), key: line || box,
          r: [q.left, base - M.actualBoundingBoxAscent * k, q.right, base + M.actualBoundingBoxDescent * k] });
      }
    }
  });
  return out;
}

// What a hit element belongs to: [name, kind]. kind: "pic" (never under text), "panel" (text may sit inside, not across its edge).
function ckOwner(e, b) {
  if (!e || e === document.body || e === document.documentElement || e.closest('.big, #bg, #back, #under, #cover, #cur, #tap, .dot, .tile')) return null;
  const tag = e.closest('[data-ck]')?.dataset.ck;                                         // New blocks say what they are: "pic:name", "panel:name" or "none".
  if (e.closest('.srow, .signoff')) return null;
  if (tag) return tag === 'none' ? null : tag.split(':').reverse();
  if (e.id === 'cam' || e.id === 'persp' || e.id === 'txt' || e.id === 'stage' || e.id === 'over') return null;
  if (N.s.contains(e)) {
    if (b.type === 'statement') return ['panel', 'panel'];
    if (b.type === 'end' && F.style?.end) return e.tagName === 'IMG' ? ['logo', 'pic'] : ['end card', 'panel'];
    return [b.type === 'screen' ? 'device' : b.type === 'pill' ? 'pill' : b.type === 'wall' ? 'tile' : 'logo', 'pic'];
  }
  if (N.stand.contains(e)) return ['stand', 'pic'];
  for (const c of B) {
    if (c.parts?.some((p) => p === e)) return ['lifted part', 'pic'];
    if (c.parts?.some((p) => p.S === e)) return null;                                     // Its shadow.
    if (c.sats?.some((p) => p.contains(e))) return ['badge', 'pic'];
    if (c.pair && c.pair.e?.contains(e)) return ['second device', 'pic'];
    if (c.type === 'cards') { const it = c.items.find((p) => p.contains(e)); if (it) return ['card ' + (it.i + 1), 'pic']; }
    if (c.root?.contains(e)) {
      if (c.root === e || (e.offsetWidth >= 1280 && c.type !== 'split')) return null;     // Full-frame wrappers and the flash.
      if (e.tagName.toLowerCase() === 'svg') return null;
      return e.ownerSVGElement ? [c.type === 'dial' ? 'ring' : 'line', 'pic'] : ['device', 'pic'];
    }
  }
  if (e.closest('.loupe')) return ['loupe', 'pic'];
  if (e.closest('#over, .lay')) return ['layer', 'pic'];
  return null;
}

function ckHit(x, y, b) {
  for (const e of document.elementsFromPoint(x, y)) { const o = ckOwner(e, b); if (o && ckOpacity(e) > 0.3 && !ckClear(e, x, y)) return o; }
  return null;
}
// True on a see-through pixel of flat art (only for cards that are not turned, else the box counts).
function ckClear(e, x, y) {
  if (!e.art) return false;
  const q = e.getBoundingClientRect(), im = e.art, c = (im.ck ||= (() => { const v = document.createElement('canvas'); v.width = im.width; v.height = im.height; const g = v.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g; })());
  return c.getImageData(((x - q.left) / q.width) * im.width, ((y - q.top) / q.height) * im.height, 1, 1).data[3] < 20;
}

// Faults at the current frame, one per word and object.
function ckFrame(b) {
  const W2 = ckWords(), out = [], add = (w, what, px) => out.push({ key: w.key, line: w.line, what, word: w.s, px: Math.round(px) });
  for (const w of W2) {
    const [l, t, r, bt] = w.r, off = Math.max(CK.edge - l, CK.edge - t, r - (1280 - CK.edge), bt - (800 - CK.edge));
    if (off > 0) add(w, 'frame edge', off);
    const nx = Math.max(3, Math.ceil((r - l) / 14)), ny = Math.max(3, Math.ceil((bt - t) / 14)), seen = {}; let inPanel = 0, n = 0;
    for (const g of [-1, CK.gap, CK.bezel]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      if (g > 0 && i > 0 && i < nx && j > 0 && j < ny) continue;                          // The outer rings only need their border.
      const o = ckHit(l - g + ((r - l + 2 * g) * i) / nx, t - g + ((bt - t + 2 * g) * j) / ny, b);
      if (g < 0) { n++; if (o?.[1] === 'panel') inPanel++; }
      if (!o || o[1] !== 'pic' || (g === CK.bezel && !/device/.test(o[0]))) continue;
      const s = (seen[o[0]] ||= { n: 0, near: g }); if (g < 0) s.n++;
    }
    for (const [what, s] of Object.entries(seen)) add(w, s.n ? what : `${what} (touching)`, s.n ? (s.n / n) * 100 : 1);
    if (inPanel && inPanel < n) add(w, 'edge of its panel', (1 - inPanel / n) * 100);
    for (const v of W2) if (v.box !== w.box && v.r[0] < r && v.r[2] > l && v.r[1] < bt && v.r[3] > t) add(w, `other text "${v.line}"`, Math.min(r, v.r[2]) - Math.max(l, v.r[0]));
  }
  return out;
}

function checkText() {
  const css = document.createElement('style'); css.textContent = '*{pointer-events:auto!important}'; document.head.append(css);
  const found = [], open = new Map();
  B.forEach((b, i) => {
    const a = (i ? b.t0 : 0) + (b.tr ? b.tr.d / 2 : 0), z = b.end - (B[i + 1]?.tr ? B[i + 1].tr.d / 2 : 0); open.clear();
    for (let t = a + 0.05; t < z; t += CK.step) {
      seek(t); const now = new Set();
      for (const h of ckFrame(b)) {
        const k = h.what + '|' + h.line; let o = open.get(k);
        if (!o) open.set(k, (o = { beat: i + 1, type: b.type, line: h.line, what: h.what, from: t, n: 0, px: 0, at: t, words: new Set() }));
        if (!now.has(k)) { o.n++; o.to = t; now.add(k); }
        o.words.add(h.word); if (h.px >= o.px) { o.px = h.px; o.at = t; }
      }
      for (const [k, o] of open) if (!now.has(k)) { if (o.n >= CK.hold) found.push(o); open.delete(k); }
    }
    for (const o of open.values()) if (o.n >= CK.hold) found.push(o);
  });
  css.remove();
  return found.map((o) => ({ ...o, words: [...o.words].join(' ') }));
}

// The maker's line: on screen before the voice ends, 25 px or more, and inside its host.
function signoffs() {
  return SIGN.map((e) => { const at = Math.min(e.last ? TOTAL - 0.4 : e.b.end - 0.4, Math.max(e.t + 1.2, e.last ? voiceEnd() : 0)); seek(at); const r = e.getBoundingClientRect(), bad = [];
    if (e.last && !F.tail && e.t + 0.3 > voiceEnd()) bad.push('is not fully there when the last word ends');
    if (e.last && TOTAL - Math.max(e.t + 0.3, voiceEnd()) < 2) bad.push('stands less than 2 s after the voice');
    if (e.size < 24.9) bad.push(`is ${e.size.toFixed(1)} px of 1280, want 25 or more so a phone shows it`);
    return { beat: e.i + 1, at, box: [r.left, r.top, r.width, r.height], bad }; });
}

// Lift and drop boxes against the pixels of the screenshot they are cut from.
function checkLifts() {
  const out = [];
  B.forEach((b, i) => (b.parts || []).forEach((e) => {
    const box = e.s[e.K], src = /url\("(.+?)"\)/.exec(e.style.backgroundImage)[1], im = Object.entries(IMG).find(([n]) => url(n) === src)[1];
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const D = g.getImageData(0, 0, im.width, im.height).data, k = im.width / b.r[2], rad = Math.min(e.s.radius ?? 14, e.G[2] / 2, e.G[3] / 2) * k;
    const [x, y, w, h] = [box[0] * im.width, box[1] * im.height, box[2] * im.width, box[3] * im.height], ins = 2.5 * k;
    const px = (X, Y) => { const j = (clamp(Math.round(Y), 0, im.height - 1) * im.width + clamp(Math.round(X), 0, im.width - 1)) * 4; return [D[j], D[j + 1], D[j + 2]]; };
    const dif = (p, r) => Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) + Math.abs(p[2] - r[2]);
    const cuts = (A, Z, m) => { const n = Math.ceil(m), P = Array.from({ length: n + 1 }, (_, j) => px(mix(A[0], Z[0], j / n), mix(A[1], Z[1], j / n))); let q = 0; for (let j = 2; j <= n; j++) if (dif(P[j], P[j - 2]) > 60) q++; return q; };
    const bad = [], sides = { top: [[x + rad, y + ins], [x + w - rad, y + ins], w - 2 * rad], bottom: [[x + rad, y + h - ins], [x + w - rad, y + h - ins], w - 2 * rad], left: [[x + ins, y + rad], [x + ins, y + h - rad], h - 2 * rad], right: [[x + w - ins, y + rad], [x + w - ins, y + h - rad], h - 2 * rad] };
    for (const [nm, [A, Z, m]] of Object.entries(sides)) if (m > 4) { const q = cuts(A, Z, m); if (q > 2) bad.push(`${nm} edge cuts something (${q})`); }
    // Corners: just inside the arc must look like the side it joins; just outside must not, when the element stands out from the page.
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([cx, cy], j) => {
      const ox = cx ? x + w - rad : x + rad, oy = cy ? y + h - rad : y + rad, sx = cx ? 1 : -1, sy = cy ? 1 : -1, at = (r) => px(ox + sx * r * 0.7071, oy + sy * r * 0.7071);
      const edge = px(x + w / 2, cy ? y + h - ins : y + ins), page = px(x + w / 2, cy ? y + h + 3 * k : y - 3 * k), nm = ['top left', 'top right', 'bottom left', 'bottom right'][j];
      if (dif(edge, page) < 12) return;
      if (dif(at(rad - 2.5 * k), page) < 6) bad.push(`${nm} corner: radius too small`); else if (rad * 0.414 > 4 * k && dif(at(rad + 3 * k), edge) < 6) bad.push(`${nm} corner: radius too large`);
    });
    // An element with its own colour must fill the box: a side that shows the page while the others do not has missed it.
    const out4 = { top: [x + w / 2, y + ins, x + w / 2, y - 3 * k], bottom: [x + w / 2, y + h - ins, x + w / 2, y + h + 3 * k], left: [x + ins, y + h / 2, x - 3 * k, y + h / 2], right: [x + w - ins, y + h / 2, x + w + 3 * k, y + h / 2] };
    const flush = Object.entries(out4).filter(([, [a, c1, u, v]]) => dif(px(a, c1), px(u, v)) < 5).map(([n]) => n);
    if (flush.length === 1) bad.push(`${flush[0]} edge misses the element`);
    out.push({ beat: i + 1, kind: e.K, t: e.t, box, src, rad: rad / im.width, bad, peak: Math.min(b.end - 0.1, e.t + (e.K === 'drop' ? 0.5 : 0.75)) });
  }));
  return out;
}

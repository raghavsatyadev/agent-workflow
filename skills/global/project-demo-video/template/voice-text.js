// P7 "words" (a beat type): text that is shown, not spoken, and behaves: edit, list, score, stamp. Loaded after voice.js.
// The beat's "text" is the sentence here, so the generic "text" box position is not used for this type.
PRIM.words = {
  rect: () => undefined,
  init(b) {
    const size = b.size ?? 84, x = b.x ?? 110, y = b.y ?? 380;
    b.wrap = el('big', b.root);
    b.wrap.style.cssText += `;left:${x}px;top:${y - size / 2}px;font-size:${size}px;white-space:nowrap;line-height:1.1`;
    b.last = '';
    if (b.mode === 'edit' && liveEdit(b)) { b.live = true; initEdit(b); }
    else if (b.mode === 'edit') {
      b.toks = b.text.split(' ');
      b.edits = (b.edits || []).map((e) => ({ ...e, t: when(e.at), i: b.toks.findIndex((w) => w.replace(/[^\p{L}\p{N}']/gu, '') === e.find) }));
      b.edits.forEach((e) => { if (e.i < 0) throw Error(`words: "${e.find}" is not in the sentence`); });
    } else if (b.mode === 'list') {
      b.rows = (b.rows || []).map((r, i) => ({ text: r.text, t: when(r.at), i }));
      b.strikes = (b.strike ? [].concat(b.strike) : []).map((s) => ({ t: when(s.at), row: s.row ?? b.rows.length - 1 }));
      b.rowEls = b.rows.map((r) => { const e = el('', b.wrap); e.style.cssText = 'position:relative;height:' + size * 1.25 + 'px'; return e; });
      b.strikeEls = b.strikes.map(() => el('', b.wrap));
    } else if (b.mode === 'score') {
      b.wrap.style.cssText += ';line-height:1;letter-spacing:0;font-variant-numeric:tabular-nums'; // One digit row is exactly 1em.
      b.vals = (b.value || []).map((v) => ({ t: when(v.at), v: v.v }));
      b.shakeT = b.shake ? when(b.shake.at) : null;
      if (b.shakeT !== null) CUES.land.push(b.shakeT);
      b.vals.forEach((v) => CUES.tick.push(v.t, 0.2));
      b.cells = [];
    } else if (b.mode === 'stamp') {
      b.stampT = when(b.stamp.at);
      b.frame = el('big', b.root);
      b.frame.style.cssText += `;left:${x}px;top:${y - size / 2}px;font-size:${size}px;border:7px solid var(--accent);padding:0 .25em;border-radius:14px;color:var(--accent)`;
      b.frame.textContent = b.text;
      b.dust = el('', b.root); b.dust.style.cssText = `position:absolute;left:${x + 160}px;top:${y}px;width:260px;height:260px;margin:-130px;border-radius:50%;border:4px solid var(--accent);visibility:hidden`;
      CUES.hit.push(b.stampT);
    } else throw Error(`words: unknown mode "${b.mode}"`);
  },
  draw(b, t) {
    if (b.live) return drawLiveEdit(b, t);
    if (b.mode === 'edit') return drawEdit(b, t);
    if (b.mode === 'list') return drawList(b, t);
    if (b.mode === 'score') return drawScore(b, t);
    drawStamp(b, t);
  },
};

// Edit: the sentence stays; each edit replaces a word (or marks it with a wavy line, until its fix).
function drawEdit(b, t) {
  const toks = b.toks.map((w, i) => {
    let word = w, mark = false;
    for (const e of b.edits) if (e.i === i) {
      if (e.to !== undefined && t >= e.t) word = e.to;
      if (e.mark && t >= e.t && !(b.edits.some((f) => f.i === i && f.to !== undefined && f.t <= t))) mark = true;
    }
    return { word, mark };
  });
  const key = toks.map((k) => k.word + (k.mark ? '*' : '')).join(' ');
  if (key === b.last) return;
  b.last = key;
  b.wrap.innerHTML = toks.map((k) => `<span style="${k.mark ? 'text-decoration:underline wavy #e5484d;text-decoration-thickness:3px;text-underline-offset:.12em' : ''}">${k.word}</span>`).join(' ');
}

// List: rows are typed one after another; a strike crosses a row out.
function drawList(b, t) {
  b.rows.forEach((r, i) => {
    const n = Math.max(0, Math.floor((t - r.t) / 0.03)), e = b.rowEls[i];
    e.textContent = r.text.slice(0, Math.min(n, r.text.length));
    e.style.visibility = t >= r.t ? 'visible' : 'hidden';
  });
  b.strikes.forEach((s, j) => {
    const e = b.strikeEls[j], k = tween(t - s.t, 0.3), row = b.rowEls[s.row];
    e.style.cssText = `position:absolute;height:4px;background:var(--accent);left:0;top:${row ? row.offsetTop + (b.size ?? 84) * 0.6 : 0}px;width:${k * 100}%;visibility:${k > 0 ? 'visible' : 'hidden'}`;
  });
}

// Score: digits roll, only the ones that change, over 0.22 s; the board shakes once.
function drawScore(b, t) {
  const cur = b.vals.filter((v) => t >= v.t).at(-1) ?? b.vals[0], idx = b.vals.indexOf(cur), prev = b.vals[idx - 1] ?? cur;
  const chars = [...cur.v], pchars = [...prev.v], k = tween(t - cur.t, 0.22);
  b.wrap.innerHTML = chars.map((c, i) => {
    if (!/\d/.test(c)) return c;
    const to = +c, from = /\d/.test(pchars[i]) ? +pchars[i] : to;
    const d = idx === 0 ? to : mix(from, to, k);
    return `<span style="display:inline-block;margin:0;width:.62em;height:1em;line-height:1;overflow:hidden;vertical-align:top"><span style="display:block;text-align:center;transform:translateY(${-d * 1}em)">${[...Array(10).keys()].join('<br>')}</span></span>`;
  }).join('');
  const sh = b.shakeT !== null && t >= b.shakeT ? 14 * Math.sin((t - b.shakeT) * 40) * Math.exp(-(t - b.shakeT) * 9) : 0;
  b.wrap.style.transform = `translateX(${sh}px)`;
}

// Stamp: a framed word hits the frame, turned -8 degrees, then leaves a dust ring.
function drawStamp(b, t) {
  const d = t - b.stampT, s = mix(2.2, 1, smooth(clamp(d / 0.12)));
  b.frame.style.visibility = d > 0 ? 'visible' : 'hidden';
  b.frame.style.transform = `rotate(-8deg) scale(${d < 0 ? 2.2 : s})`;
  b.frame.style.opacity = clamp(d / 0.04);
  const r = clamp((d - 0.12) / 0.3);
  b.dust.style.visibility = r > 0 && r < 1 ? 'visible' : 'hidden';
  b.dust.style.transform = `scale(${0.4 + 0.8 * r})`;
  b.dust.style.opacity = 1 - r;
}

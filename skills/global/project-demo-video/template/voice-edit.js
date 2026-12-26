// "words" with mode "edit", the living version: words change with a slide, a wavy pen line marks one, a full stop falls into place.
// Used when the film has a "motion", or the beat sets "w", "align", "dot", "shake" or an edit of several words. Loaded after voice-text.js.
// edits: [{ at, find: "their", mark: true }, { at, find: "their", to: "they're" }]; shake: { at, find }; dot: { at }: the last full stop.

const plainWord = (w) => w.replace(/[^\p{L}\p{N}']/gu, '');
const liveEdit = (b) => !!(MV || b.w || b.align || b.dot || b.shake || b.edits?.some((e) => e.find.includes(' ')));

function initEdit(b) {
  const words = b.text.split(' '); b.wrap.style.whiteSpace = b.w ? 'normal' : 'nowrap'; if (b.w) b.wrap.style.width = b.w + 'px';
  if (b.align === 'c') { b.wrap.style.textAlign = 'center'; if (!b.w) b.wrap.style.transform = 'translateX(-50%)'; else b.wrap.style.left = (b.x ?? 640) - b.w / 2 + 'px'; }
  const groups = [];                                   // Every edit with the same "find" works on the same group of words.
  for (const e of b.edits || []) {
    const f = e.find.split(' ').map(plainWord), i = words.findIndex((_, j) => f.every((x, k) => plainWord(words[j + k] || '') === x));
    if (i < 0) throw Error(`words: "${e.find}" is not in the sentence`);
    let g = groups.find((x) => x.i === i); if (!g) groups.push((g = { i, n: f.length, states: [{ s: words.slice(i, i + f.length).join(' '), t: -99 }], marks: [] }));
    const t = when(e.at); if (e.to !== undefined) { g.states.push({ s: e.to, t }); CUES.pop.push(t); } if (e.mark) { g.marks.push(t); CUES.tick.push(t, 0.25); }
  }
  b.wrap.innerHTML = ''; b.groups = [];
  for (let i = 0; i < words.length; i++) {
    const g = groups.find((x) => x.i === i), o = document.createElement('span'); o.style.cssText = 'margin:0;position:relative;display:inline-block;white-space:nowrap;text-align:left'; b.wrap.append(o, ' ');
    if (!g) { o.textContent = words[i]; continue; }
    g.o = o; g.states.forEach((st, j) => { st.e = document.createElement('span'); st.e.textContent = st.s; st.e.style.cssText = `display:block;margin:0;${j ? 'position:absolute;left:0;top:0;' : ''}`; o.append(st.e); });
    if (g.marks.length) { g.svg = svgEl('svg', o, { width: 10, height: 16, style: 'position:absolute;left:0;bottom:-.02em;overflow:visible' }); g.svg.dataset.ck = 'none'; g.p = svgEl('path', g.svg, { fill: 'none', stroke: '#e5484d', 'stroke-width': 4, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': '1 1' }); }
    b.groups.push(g); i += g.n - 1;
  }
  if (b.dot) { b.dotT = when(b.dot.at); CUES.land.push(b.dotT + landAt(0.3)); b.dotE = document.createElement('span'); b.dotE.textContent = '.'; b.dotE.style.cssText = 'display:inline-block;margin:0 0 0 -.21em'; b.wrap.append(b.dotE); }
  if (b.shake) b.shakes = [].concat(b.shake).map((s) => ({ ...s, t: when(s.at) }));
}

function drawLiveEdit(b, t) {
  for (const g of b.groups) {
    g.states[0].w ?? g.states.forEach((s) => (s.w = s.e.offsetWidth));
    let w = g.states[0].w;
    g.states.forEach((s, j) => {
      const nx = g.states[j + 1], k = j ? tween(t - s.t, 0.45) : 1, x = nx ? tween(t - nx.t, 0.3) : 0; if (j) w = mix(w, s.w, k);
      s.e.style.visibility = k > 0 && x < 1 ? 'inherit' : 'hidden'; s.e.style.opacity = clamp(k * 1.6 - 0.3 * (j ? 1 : 0)) * (1 - x); s.e.style.transform = `translateY(${(-0.55 * x + (j ? 0.5 * (1 - k) : 0)).toFixed(4)}em)`;
    });
    g.o.style.width = w.toFixed(2) + 'px';
    if (g.p) { const fix = g.states[1]?.t ?? 1e9, m = g.marks[0]; g.d ??= (g.p.setAttribute('d', wavyPath(g.states[0].w)), 1); stroke(g.p, (t - m) / 0.4); g.svg.style.opacity = 1 - clamp((t - fix) / 0.2); }
    const sh = (b.shakes || []).find((s) => (!s.find || g.states[0].s.startsWith(s.find)) && t > s.t && t < s.t + 0.5); g.o.style.transform = sh ? `translateX(${(5 * Math.sin((t - sh.t) * 55) * (1 - (t - sh.t) / 0.5)).toFixed(2)}px)` : '';
  }
  if (b.dotE) { const d = t - b.dotT, k = prog(d, 9.5, 0.86, 170); b.dotE.style.visibility = d > 0 ? 'inherit' : 'hidden'; b.dotE.style.transform = `translateY(${(-170 * (1 - k)).toFixed(2)}px)`; }
}

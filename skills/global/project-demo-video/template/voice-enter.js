// P2: 13 transitions. A beat with "enter" changes at tb; the old and new beat never show together.
// Old beat leaves with p = clamp(2u)^3 in the first half, new arrives with r = (1 - clamp(2u-1))^3 in the second.
const DUR = { flip: 0.5, tuck: 0.6, cut: 0.12, strips: 0.55, pan: 0.6, trace: 0.7, power: 0.45, gate: 0.6, stack: 0.5, iris: 0.5, grow: 0.5, drive: 0.55, channel: 0.3 };

function enterOf(b) {
  const v = b.enter ?? F.style?.enter ?? 'morph', o = typeof v === 'string' ? { mode: v } : v;
  if (o.mode === 'morph') return null;
  if (!DUR[o.mode]) throw Error(`beat "${b.type}": unknown enter "${o.mode}"`);
  return { mode: o.mode, d: o.dur ?? DUR[o.mode], box: Array.isArray(o.at) ? o.at : null };
}

// Sets b.tr and moves the new beat's start to tb. The old beat's last word must be d + 0.4 s before the cue.
function planEnter(b, i, all) {
  b.tr = null;
  if (!i) return;
  const e = enterOf(b);
  if (!e) return;
  e.tb = typeof b.enter === 'object' && typeof b.enter?.at === 'string' ? when(b.enter.at) : b.t - e.d / 2 - 0.05;
  const old = all[i - 1], last = Math.max(0, ...[old, ...old.steps].flatMap((x) => (x.lines || []).flat().filter((y) => y.t).map((y) => y.t)));
  if (last > b.t - e.d - 0.4) throw Error(`beat ${i + 1} (${b.type}) changes too soon after the words before it: its last word must start ${(e.d + 0.4).toFixed(2)} s before its first word`);
  b.tr = e;
  b.t0 = e.tb;
}

// Where the old beat's text starts to leave. It is gone when the new beat shows (tb), so it never lies over the new picture.
function endOf(b, i) { const n = B[i + 1]; return n?.tr ? n.tr.tb - (F.style?.words === 'slam' ? 0 : Math.max(0.16, n.tr.d / 2)) : b.end - 0.02; }

function pushWhoosh(b) {
  const tr = b.tr;
  if (!tr) return CUES.whoosh.push(b.t0);
  if (tr.mode === 'cut') return CUES.click.push(tr.tb);
  CUES.whoosh.push(tr.tb - tr.d / 2);
  if (tr.mode === 'gate' || tr.mode === 'stack') CUES.land.push(tr.tb);
}

function enterState(t) {
  for (const b of B) {
    const e = b.tr;
    if (!e) continue;
    const u = (t - e.tb + e.d / 2) / e.d;
    if (u >= 0 && u <= 1) return { e, p: clamp(2 * u) ** 3, r: (1 - clamp(2 * u - 1)) ** 3, half: u < 0.5 };
  }
  return null;
}

const STAGE = { dirty: true };
// The stage is #stage (persp + text). The cover holds the veils of strips, gate, iris, grow, trace and channel.
function applyEnter(st, t) {
  const S = q('#stage');
  if (!S) return;
  const dip = F.loop === 'dip' ? Math.min(clamp(t / 0.35), 1 - clamp((t - (TOTAL - 0.35)) / 0.35)) : 1;
  if (!st && !STAGE.dirty && dip === 1) return;
  STAGE.dirty = !!st || dip !== 1;
  const under = q('#under'), over = q('#over'), cv = q('#cover');
  cv.querySelectorAll('.cv').forEach((e) => (e.style.visibility = 'hidden'));
  let tf = '', op = 1, fl = '', org = '640px 400px', clip = '', shift = 0, show = null;
  if (st) {
    const { e, p, r, half } = st, x = half ? p : r;
    switch (e.mode) {
      case 'flip': tf = half ? `perspective(1500px) rotateY(${90 * x}deg) scale(${1 - 0.1 * x})` : `perspective(1500px) rotateY(${-90 * x}deg) scale(${1 - 0.1 * x})`; break;
      case 'tuck': if (half) tf = `translateX(${-1280 * x}px) rotate(${-4 * x}deg)`; else { tf = `translateY(${30 * x}px) scale(${1 - 0.06 * x})`; op = 1 - x; } break;
      case 'cut': if (!half) tf = `scale(${1 + 0.05 * x})`; break;
      case 'strips': show = 'strips'; cv.querySelectorAll('.row').forEach((row, k) => {
        const ck = clamp(x * 1.3 - k * 0.04), dir = (k % 2 ? 1 : -1) * (half ? 1 : -1);
        row.style.transform = `translateX(${dir * (1 - ck) * 100}%)`; }); break;
      case 'pan': shift = half ? -1280 * x : 1280 * x; tf = `translateX(${shift}px)`; fl = `blur(${14 * x}px)`; BACK_SHIFT = shift * 0.4; break;
      case 'trace': { const L = half ? p : 1 - r; show = 'trace'; cv.querySelector('.tl').style.left = `${L * 100}%`;
        clip = half ? `inset(0 0 0 ${100 * p}%)` : `inset(0 ${100 * r}% 0 0)`; break; }
      case 'power': if (half) { tf = `scale(${1 - 0.996 * clamp(2 * x - 1)}, ${1 - 0.996 * clamp(2 * x)})`; fl = `brightness(${1 + 2 * clamp(2 * x)})`; }
        else tf = `scale(${0.004 + 0.996 * clamp(2 * (1 - x))}, ${0.004 + 0.996 * clamp(1 - 2 * x)})`; break;
      case 'gate': show = 'gate'; cv.querySelector('.gl').style.width = cv.querySelector('.gr').style.width = `${50 * x}%`; break;
      case 'stack': if (half) { tf = `translateY(${90 * x}px) scale(${1 - 0.14 * x})`; fl = `brightness(${1 - 0.3 * x})`; op = 1 - clamp((x - 0.75) / 0.25); }
        else tf = `translateY(${-820 * x}px)`; break;
      case 'iris': show = 'iris'; cv.querySelector('circle').setAttribute('r', (1 - x) * 1500); break;
      case 'grow': { show = 'grow'; const g = cv.querySelector('[data-m="grow"]'), a = st.e.box || [0.4, 0.4, 0.2, 0.2], A = [a[0] * 1280, a[1] * 800, a[2] * 1280, a[3] * 800];
        const R = half ? A.map((v, i) => mix(v, [0, 0, 1280, 800][i], p)) : [0, 0, 1280, 800];
        Object.assign(g.style, { left: R[0] + 'px', top: R[1] + 'px', width: R[2] + 'px', height: R[3] + 'px', opacity: half ? clamp(p * 6) : r }); break; }
      case 'drive': org = '640px 330px'; fl = `blur(${8 * x}px)`; if (half) { tf = `scale(${1 + 5 * x * x})`; op = 1 - x; } else { tf = `scale(${0.12 + 0.88 * (1 - x)})`; op = clamp((1 - x) * 2.5); } break;
      case 'channel': show = 'channel'; tf = `translateY(${(half ? -800 : 800) * x}px)`; drawNoise(t, 0.6 * x); break;
    }
    if (show) cv.querySelector(`[data-m="${show}"]`).style.visibility = 'visible';
  }
  S.style.transform = tf; S.style.opacity = op * dip; S.style.filter = fl; S.style.clipPath = clip; S.style.transformOrigin = org;
  if (under) under.style.transform = shift ? `translateX(${shift}px)` : '';
  if (over) over.style.transform = shift ? `translateX(${shift}px)` : '';
}

// The cover's markup, once per film.
function initEnterDOM() {
  STAGE.dirty = true;
  const rows = Array.from({ length: 8 }, (_, k) => `<div class="row" style="position:absolute;left:0;right:0;top:${k * 100}px;height:101px;background:var(--card)"></div>`).join('');
  q('#cover').innerHTML =
    `<div class="cv" data-m="strips" style="position:absolute;inset:0;visibility:hidden">${rows}</div>` +
    `<div class="cv" data-m="gate" style="position:absolute;inset:0;visibility:hidden"><div class="gl" style="position:absolute;left:0;top:0;bottom:0;width:0;background:var(--accent)"></div><div class="gr" style="position:absolute;right:0;top:0;bottom:0;width:0;background:var(--accent)"></div></div>` +
    `<svg class="cv" data-m="iris" viewBox="0 0 1280 800" style="position:absolute;left:0;top:0;width:1280px;height:800px;visibility:hidden"><defs><mask id="irisM"><rect width="1280" height="800" fill="#fff"/><circle cx="640" cy="400" r="1500" fill="#000"/></mask></defs><rect width="1280" height="800" fill="#0b0b0f" mask="url(#irisM)"/></svg>` +
    `<div class="cv" data-m="grow" style="position:absolute;background:var(--card);visibility:hidden"></div>` +
    `<div class="cv" data-m="trace" style="position:absolute;inset:0;visibility:hidden"><div class="tl" style="position:absolute;top:0;bottom:0;width:3px;background:var(--accent);box-shadow:0 0 18px 4px var(--accent)"></div></div>` +
    `<canvas class="cv" data-m="channel" width="160" height="100" style="position:absolute;left:0;top:0;width:1280px;height:800px;visibility:hidden"></canvas>`;
}

// Seeded noise for "channel": the same frame for the same t.
function drawNoise(t, a) {
  const c = q('[data-m="channel"]'), x = c.getContext('2d'), seed = Math.floor(t * 30), im = x.createImageData(160, 100);
  for (let i = 0; i < 160 * 100; i++) { const v = rnd(i, seed) * 255; im.data.set([v, v, v, 255], i * 4); }
  x.putImageData(im, 0, 0);
  c.style.opacity = a;
}

function afterSeek(t) {
  BACK_SHIFT = 0;
  applyEnter(enterState(t), t);
  drawBack(t);
  drawFilmLayers(t);
}

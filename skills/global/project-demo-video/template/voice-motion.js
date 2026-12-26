// Motion presets: "motion": "<name>" or { name, w, z, land, steps, speed }. One film, one way to move, for everything that moves:
// the shape and camera, cards, curves, art, devices, lifts, picks, screen changes and transitions. Loaded after voice.js.
// Without "motion" every function here returns the fixed numbers of the old films.
let MV = null;                                         // The film's preset, or null.

// w, z: spring for pictures and lines. soft: spring for what carries readable text (device, camera, lift). trans: transition length.
// words: the default text effect. T: seconds until a thing has arrived. text: how fast plain text fades in.
const MOTIONS = {
  snap: { w: 22, z: 0.8, soft: [22, 0.9], text: 30, trans: 0.7, words: 'slam', T: 0.16, lead: 0.12 },
  glide: { w: 5, z: 1, soft: [5, 1], text: 6, trans: 1.15, words: 'slide', T: 0.9, lead: 0.55 },
  spring: { w: 14, z: 0.42, soft: [13, 0.6], text: 15, trans: 1, words: 'pop', T: 0.22, lead: 0.22 },
  weight: { w: 7, z: 0.92, soft: [7, 0.92], land: 6, text: 13, trans: 1, words: 'drop', T: 0.42, lead: 0.42 },
  string: { w: 11, z: 0.2, soft: [9, 0.6], text: 11, trans: 1.1, words: 'fade', T: 0.3, lead: 0.25 },
  mech: { speed: 1, steps: 0, text: 40, trans: 1, words: 'print', T: 0.4, lead: 0.4 },
};

function setupMotion() {
  MV = null;
  if (!F.motion) return;
  const o = typeof F.motion === 'string' ? { name: F.motion } : F.motion;
  if (!MOTIONS[o.name]) throw Error(`motion: unknown preset "${o.name}"`);
  MV = { ...MOTIONS[o.name], ...o };
  if (o.w || o.z) MV.soft = [o.w ?? MV.soft?.[0], Math.max(0.6, o.z ?? MV.soft?.[1])];
  if (o.name === 'weight') MV.T = MV.lead = 2.94 / MV.w;
  if (o.name === 'mech') MV.T = MV.lead = 0.4 / MV.speed;
  if (!F.style?.ease?.text) EASE.text = MV.text;
}

const stairs = (u) => (MV.steps ? Math.floor(clamp(u) * MV.steps + 1e-6) / MV.steps : clamp(u));
// How far something is on its way dt seconds after it started: 0 to 1, may pass 1 and come back.
// d: the distance in px, so "weight" can settle by a fixed 6 px. soft: it carries text, so it must not swing.
function prog(dt, w, z, d = 150, soft = false) {
  if (!MV || w === Infinity) return step(dt, w, z);
  if (dt <= 0) return 0;
  if (MV.name === 'mech') return stairs(dt / MV.T);
  if (MV.name === 'weight') {                          // Falls faster and faster, stops hard, comes up a few px once and lies still.
    const u = dt / MV.T, v = (dt - MV.T) / 0.24;
    return u < 1 ? u ** 2.4 : v < 1 ? 1 - Math.min(MV.land / Math.max(1, Math.abs(d)), 0.06) * Math.sin(Math.PI * v) : 1;
  }
  return soft ? step(dt, ...MV.soft) : step(dt, MV.w, MV.z);
}
// The same for moves with a fixed length. over: it may pass its goal (a card, not a number or a mask).
function tween(dt, dur, over = false) {
  const u = clamp(dt / dur);
  switch (MV?.name) {
    case 'snap': return 1 - (1 - clamp(dt / (dur * 0.4))) ** 4;
    case 'glide': return smooth(dt / (dur * 1.6));
    case 'spring': return over ? step(dt, MV.w, MV.z) : 1 - (1 - u) ** 3;
    case 'weight': return u ** 2.4;
    case 'string': return over ? step(dt, ...MV.soft) : smooth(u);
    case 'mech': return stairs(u);
    default: return smooth(dt / dur);
  }
}
const lead = (old) => (MV ? MV.lead : old), landAt = (old) => (MV ? MV.T : old);
// Transition halves: p, how far the old beat has left (0 to 1); r, how far the new one still has to come (1 to 0). Both end exactly.
function transCurve(x, y) {
  switch (MV?.name) {
    case 'snap': return { p: x ** 5, r: (1 - y) ** 5 };
    case 'glide': return { p: smooth(x), r: 1 - smooth(y) };
    case 'weight': return { p: x ** 3, r: 1 - y ** 2.4 };
    case 'mech': return { p: stairs(x), r: 1 - stairs(y) };
    default: return { p: x ** 3, r: (1 - y) ** 3 };
  }
}

// How a thing comes to its place dt seconds after its start: px offsets, turn, size, opacity, and "air" (1 high up, 0 lying) for its shadow.
const REST = { x: 0, y: 0, rot: 0, sc: 1, o: 1, air: 0 };
function arrival(dt) {
  if (!MV || dt > 4) return REST;
  const k = prog(dt, 1, 1, 170), s = 1 - k, t = Math.max(0, dt), a = { ...REST };
  switch (MV.name) {
    case 'snap': a.sc = 1 + 0.12 * s; a.o = dt >= 0 ? 1 : 0; break;
    case 'glide': a.y = 56 * s; a.o = clamp(t / 0.6); break;
    case 'spring': a.sc = 1 - 0.3 * s; a.y = 50 * s; a.o = clamp(t / 0.08); break;
    case 'weight': a.y = -170 * s; a.sc = 1 + 0.08 * Math.max(0, s); a.air = clamp(s); a.o = clamp(t / 0.1); break;
    case 'string': a.rot = 5 * Math.cos(8.5 * t) * Math.exp(-2.1 * t); a.y = -24 * Math.exp(-5 * t); a.o = clamp(t / 0.15); break;
    case 'mech': a.x = 150 * s; a.o = dt >= 0 ? 1 : 0; break;
  }
  return a;
}
// As a transform. "string" hangs from a point h px above the middle.
const arriveTf = (a, h = 300) => `translate(${a.x.toFixed(2)}px,${a.y.toFixed(2)}px)` + (a.rot ? ` translateY(${-h}px) rotate(${a.rot.toFixed(3)}deg) translateY(${h}px)` : '') + (a.sc !== 1 ? ` scale(${a.sc.toFixed(4)})` : '');

// After a transition (all but "morph") the shape stands in its place at once: the device arrives by the preset instead.
let AIR = 0;
const OWN_MOVE = ['statement', 'cards', 'curve', 'words', 'talk', 'stage'];
function beatArrival(b, t) {
  AIR = 0;
  if (!MV || !b?.tr || OWN_MOVE.includes(b.type) || b.a?.full || b.b?.full || b.shape === 'full') return '';
  const a = arrival(t - b.tr.tb - (b.tr.d > 0.2 ? b.tr.d * 0.12 : 0));
  AIR = a.air; if (b.side === 'top') { a.y *= 0.3; a.x *= 0.5; }                    // The text above it stays free.
  return a === REST ? '' : ' ' + arriveTf(a);
}
// A shadow for something in the air: wide and soft high up, closed when it lies.
const airShadow = (air, k = 1) => (air > 0.002 ? `0 ${(12 + 130 * air) * k}px ${(10 + 70 * air) * k}px ${-8 * k}px rgba(0,0,0,${(dark ? 0.6 : 0.34) * (1 - 0.45 * air) * clamp(air * 6)})` : '');

// Text effects made for the presets. Text never swings and never passes its place.
Object.assign(WORDS, {
  // A short rise out of a soft fade, one word after another: calm enough to read while things move.
  soft: (c, t, ts, out) => { const k = step(t - ts, 15, 1), x = outK(t, out, 0.18); putWord(c, { vis: t >= ts - 0.02, o: clamp(k * 1.15) * (1 - x), tf: `translateY(${(0.34 * (1 - k)).toFixed(4)}em)` }); },
  slide: (c, t, ts, out) => { const k = step(t - ts, 5.5, 1), x = outK(t, out, 0.22); putWord(c, { vis: t >= ts - 0.02, o: clamp((t - ts) / 0.35) * (1 - x), tf: `translateX(${26 * (1 - k)}px)` }); },
  pop: (c, t, ts, out) => { const k = step(t - ts, 17, 1), x = outK(t, out, 0.18); putWord(c, { vis: t >= ts - 0.02, o: clamp(k * 3) * (1 - x), tf: `translateY(${(1 - k) * 16}px) scale(${mix(0.55, 1, k) * (1 - 0.2 * x)})` }); },
  print: (c, t, ts, out) => { const n = Math.max(1, c.textContent.length), k = Math.ceil(clamp((t - ts) / 0.2) * n) / n; putWord(c, { vis: t >= ts - 0.02 && t < out + 0.1, clip: k < 1 ? `inset(-20% ${(1 - k) * 100}% -20% 0)` : '' }); },
  drop: (c, t, ts, out) => { const u = clamp((t - ts) / 0.2), x = outK(t, out, 0.2); putWord(c, { vis: t >= ts - 0.02, o: clamp(u * 3) * (1 - x), tf: `translateY(${-46 * (1 - u ** 2.2)}px)` }); },
});

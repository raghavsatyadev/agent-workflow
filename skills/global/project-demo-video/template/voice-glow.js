// "look": "glow" and beat type "glow": two real screens as the only light sources in a quiet room.
// WebGL2 (voice-glow-gl.js) renders the architectural room, live screen-sampled light washes, floor Fresnel reflections
// and dust motes; voice-glow-kit.js adds expressive devices, signals, captions and signoff on the crisp 2D layer.
// Scene script registers SCENES.<name> = { init(G, beat), draw(G, t, beat) }. Loaded after voice-glow-gl.js.
LOOKS.glow = {
  vars: (o) => ({
    bg: full6(themed(o.ground) || (dark ? '#07090f' : '#bcc8da')),
    card: dark ? '#161a26' : '#f4f6fa',
    ink: dark ? '#f2f4fa' : '#0f1524',
    pop: full6(themed(o.pop) || (dark ? '#b69cff' : '#5234a8')),
  }),
  type: { wght: 520, wdth: 100, track: -0.022 },
  dev: { b: 0, r: 1 },
  flat: true,
  text: {
    right: [76, 540, 56, 'l', 400],
    left: [664, 540, 56, 'l', 400],
    top: [76, 1128, 52, 'c', 96],
    mid: [76, 1128, 64, 'c', 400],
    cap: [76, 1128, 52, 'c', 696],
  },
};
GROUND.glow = (c, t, o, p) => { c.fillStyle = p.bg; c.fillRect(0, 0, 1280, 800); };
// Words are drawn directly onto the glow overlay canvas for crisp subpixel control and measured margins;
// DOM .big spans remain invisible placeholders for timing & layout checks.
WORDS.glow = (c, t, ts, out) => {
  const u = (t - ts + 0.05) / 0.14, z = (t - out) / 0.12;
  if (u <= 0 || z >= 1) return hide(c);
  c.style.visibility = 'visible';
  c.style.opacity = z > 0 ? 1 - z : 1;
  c.style.transform = c.style.filter = '';
  c.style.webkitTextFillColor = 'transparent';
};

class GlowRoom {
  constructor(b) {
    this.b = b;
    this.k = window.devicePixelRatio || 1;
    this.w = 1280;
    this.h = 800;
    const mkCv = () => {
      const v = document.createElement('canvas');
      v.width = 1280 * this.k;
      v.height = 800 * this.k;
      v.dataset.ck = 'none';
      v.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px';
      b.root.append(v);
      return v;
    };
    this.glCv = mkCv();
    this.gl = glowGL(this.glCv, this.glCv.width, this.glCv.height);
    this.ovCv = mkCv();
    this.c = this.ovCv.getContext('2d');
    this.c.imageSmoothingQuality = 'high';
    this.colCache = new Map();
    this.boxes = [];
    this.log = null;
    this.cam = [0, 0, 1];
  }
  get dark() { return dark; }

  // Sample average emission color [r, g, b] in 0..1 of a real screenshot (cached once per image)
  sample(name) {
    if (!name || !IMG[name]) return dark ? [0.45, 0.55, 0.85] : [0.55, 0.65, 0.90];
    if (this.colCache.has(name)) return this.colCache.get(name);
    const im = IMG[name], cv = document.createElement('canvas');
    cv.width = 16; cv.height = 16;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let r = 0, gr = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
    let res = [r / (n * 255), gr / (n * 255), b / (n * 255)];
    const lum = 0.299 * res[0] + 0.587 * res[1] + 0.114 * res[2];
    res = res.map((v) => clamp(lum + (v - lum) * 1.45, 0.08, 1.0));
    this.colCache.set(name, res);
    return res;
  }

  // Convert virtual room coordinates to screen 1280x800 coordinates given current camera
  toScreen(rx, ry) {
    const [cx, cy, z] = this.cam;
    return [(rx - 640 - cx) * z + 640, (ry - 400 - cy) * z + 400];
  }

  start(cfg, t) {
    this.boxes = [];
    this.cam = [cfg.camX ?? 0, cfg.camY ?? 0, cfg.zoom ?? 1];
    this.horizonY = cfg.horizonY ?? 556;
    const pcC = cfg.pcCol || [0.35, 0.55, 0.95], phC = cfg.phCol || [0.72, 0.62, 1.0];
    this.gl({
      cam: [this.cam[0], this.cam[1], this.cam[2], t],
      pcBox: cfg.pcBox || [330, 380, 420, 262],
      pcCol: [pcC[0], pcC[1], pcC[2], cfg.pcOn ?? 0],
      pcFx: [cfg.pcFlicker ?? 0, cfg.pcLed ?? 0, cfg.pcLedBlue ?? 0, cfg.pcShock ?? 0],
      phBox: cfg.phBox || [960, 420, 210, 468],
      phCol: [phC[0], phC[1], phC[2], cfg.phOn ?? 0],
      phFx: [cfg.phEdge ?? 0, 0, 0, cfg.wifi ?? 0],
      env: [dark ? 1 : 0, cfg.amb ?? 1, this.horizonY, cfg.dusk ?? 0.85],
      pulse: cfg.pulse || [0, 0, 0, 0],
    });
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.ovCv.width, this.ovCv.height);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
  }

  inRoom(fn) {
    const c = this.c, [cx, cy, z] = this.cam;
    c.save();
    c.translate(640, 400);
    c.scale(z, z);
    c.translate(-640 - cx, -400 - cy);
    fn(c);
    c.restore();
  }

  markRoom(name, rx, ry, rw, rh) {
    const [l, t] = this.toScreen(rx, ry), [r, bt] = this.toScreen(rx + rw, ry + rh);
    if (r < 0 || l > 1280 || bt < 0 || t > 800) return;
    this.boxes.push([name, clamp(l, 0, 1280), clamp(t, 0, 800), Math.max(0, Math.min(1280, r) - Math.max(0, l)), Math.max(0, Math.min(800, bt) - Math.max(0, t))]);
  }

  note(name, ink, box) {
    if (this.log) this.log.push([name, ink, box]);
  }
}

PRIM.glow = {
  rect: () => undefined,
  init(b) {
    const S = SCENES[b.scene];
    if (!S) throw Error(`glow: no scene "${b.scene}"; name its file in "scripts"`);
    b.S = S;
    b.G = new GlowRoom(b);
    b.ck = new Map();
    S.init?.(b.G, b);
  },
  draw(b, t) {
    const G = b.G;
    b.S.draw(G, t, b);
    if (typeof checkText !== 'function') return;
    for (const e of b.ck.values()) hide(e);
    G.boxes.forEach(([n, l, T, w, h], i) => {
      let e = b.ck.get(i);
      if (!e) { e = el('', b.root); b.ck.set(i, e); }
      e.dataset.ck = 'pic:' + n;
      e.style.cssText = `position:absolute;visibility:inherit;left:${l}px;top:${T}px;width:${w}px;height:${h}px`;
    });
  },
};

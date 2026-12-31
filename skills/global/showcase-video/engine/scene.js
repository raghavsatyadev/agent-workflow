import {VS, FS, FIN} from './shader.js';

const W = 1280, H = 720, Q = new URLSearchParams(location.search), K = +(Q.get('ss') || 2), D = 1500;
const cv = document.querySelector('canvas'); cv.width = W; cv.height = H;
const gl = cv.getContext('webgl2', {antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
const TL = await (await fetch('/timeline.json')).json();

const APP = Object.assign({
  name: 'App', width: 1280, height: 800, chromeHeight: 36,
  darkBg: '#0c0e14', lightBg: '#f1eef6', darkKey: [18, 20, 27],
  splitX: 440, barRect: [0, 0, 0, 0], revealRect: [0, 0, 0, 0], revealScreen: ''
}, TL.app || {});
const AW = APP.width, AH = APP.height, CH = APP.chromeHeight;
const PH = TL.phone || null;
const PW = PH ? (PH.width || 540) : 540, PHH = PH ? (PH.height || 1205) : 1205;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const whip = x => { x = clamp(x); return x < .5 ? .5 * Math.pow(2 * x, 3.2) : 1 - .5 * Math.pow(2 - 2 * x, 3.2); };
const out = x => { x = clamp(x); return 1 - Math.pow(1 - x, 4); };

// ---- camera -------------------------------------------------------------
function poseAtList(list, i, t) {
  const p = list[i], u = t - (p.t || 0), pu = p.push || [0, 0, 0];
  return {
    f: p.f, s: p.s, z: p.z * Math.exp(pu[0] * u),
    r: [p.r[0] + pu[2] * u, p.r[1] + pu[1] * u, p.r[2]],
    focus: p.focus || [-400, -400, 2100, 1700], dof: p.dof || 0, op: p.op ?? 1
  };
}
function camFrom(list, t) {
  let c = poseAtList(list, 0, t);
  for (let i = 1; i < list.length; i++) {
    const p = list[i], k = whip((t - p.t + (p.d || 0.9) / 2) / (p.d || 0.9));
    if (k <= 0) break;
    const n = poseAtList(list, i, t), m = (a, b) => a.map((v, j) => mix(v, b[j], k));
    c = {
      f: m(c.f, n.f), s: m(c.s, n.s), z: Math.exp(mix(Math.log(c.z), Math.log(n.z), k)),
      r: m(c.r, n.r), focus: m(c.focus, n.focus), dof: mix(c.dof, n.dof, k), op: mix(c.op, n.op, k)
    };
  }
  return c;
}
const poseAt = (i, t) => poseAtList(TL.poses, i, t);
const cam = t => camFrom(TL.poses, t);
const phoneCam = t => (PH && PH.poses && PH.poses.length) ? camFrom(PH.poses, t) : null;

function homo(c, h) {
  const [a, b, g] = c.r.map(v => v * Math.PI / 180);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  const X = [cg * cb, sg * cb, -sb], Y = [cg * sb * sa - sg * ca, sg * sb * sa + cg * ca, cb * sa], Z = [cg * sb * ca + sg * sa, sg * sb * ca - cg * sa, cb * ca], z = c.z;
  const T = [0, 1, 2].map(i => -z * (X[i] * c.f[0] + Y[i] * c.f[1]) + Z[i] * h * z);
  const w = [-z * X[2] / D, -z * Y[2] / D, 1 - T[2] / D];
  return [z * X[0] + c.s[0] * w[0], z * Y[0] + c.s[0] * w[1], T[0] + c.s[0] * w[2],
          z * X[1] + c.s[1] * w[0], z * Y[1] + c.s[1] * w[1], T[1] + c.s[1] * w[2], ...w];
}
function inv(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C);
  return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
}
const ap = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };

// ---- GL -----------------------------------------------------------------
function prog(fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const L = {}; return {p, u: n => L[n] ??= gl.getUniformLocation(p, n)};
}
const P = prog(FS), F = prog(FIN);
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
const AN = gl.getExtension('EXT_texture_filter_anisotropic');
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

function tex(src, o) {
  const t = o || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.MIRRORED_REPEAT);
  if (AN) gl.texParameterf(gl.TEXTURE_2D, AN.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
const acc = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, acc);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W * K, H * K);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, acc, 0);

// ---- assets -------------------------------------------------------------
const ff = new FontFace('GSF', 'url(/assets/font.woff2)', {weight: '100 1000'});
await ff.load(); document.fonts.add(ff);
const img = async n => createImageBitmap(await (await fetch(`/assets/${n}.png`)).blob());
const icon = await img('icon');

function framed(im, light) {
  const sc = im.width / AW, chPx = Math.round(CH * sc);
  const c = new OffscreenCanvas(im.width, im.height + chPx), x = c.getContext('2d');
  if (chPx > 0) {
    x.fillStyle = light ? APP.lightBg : APP.darkBg; x.fillRect(0, 0, im.width, chPx);
    x.imageSmoothingQuality = 'high';
    const ic = Math.round(chPx * .5);
    x.drawImage(icon, Math.round(chPx * .39), Math.round((chPx - ic) / 2), ic, ic);
    x.fillStyle = light ? '#1b1b21' : '#e3e2e9';
    x.font = `500 ${Math.round(chPx * .36)}px GSF`; x.textBaseline = 'middle';
    x.fillText(APP.name, Math.round(chPx * 1.05), Math.round(chPx * .52));
    x.strokeStyle = light ? '#44464f' : '#a9abb8'; x.lineWidth = Math.max(1.2, sc * 1.15);
    const rw = im.width, mid = chPx * .5, r = chPx * .14;
    x.beginPath();
    x.moveTo(rw - chPx * 3.7, mid); x.lineTo(rw - chPx * 3.42, mid);
    x.rect(rw - chPx * 2.44, mid - r, r * 2, r * 2);
    x.moveTo(rw - chPx * 1.16, mid - r); x.lineTo(rw - chPx * .88, mid + r);
    x.moveTo(rw - chPx * .88, mid - r); x.lineTo(rw - chPx * 1.16, mid + r);
    x.stroke();
  }
  x.drawImage(im, 0, chPx);
  return c;
}
const T = {};
await Promise.all([...new Set(TL.screens.map(s => s.n))].map(async n => {
  T[n] = tex(framed(await img(n), n.endsWith('light')));
}));
const PT = {};
if (PH && PH.screens) {
  await Promise.all([...new Set(PH.screens.map(s => s.n))].map(async n => {
    PT[n] = tex(await img(`phone-${n}`));
  }));
}
const tBack = tex(await img('backdrop')), tBok = tex(await img('bokeh'));
const tDummy = Object.values(PT)[0] || tBack;

const cc = new OffscreenCanvas(256, 256), cx = cc.getContext('2d');
cx.scale(8, 8); cx.beginPath();
[[5.2, 3.4], [5.2, 24.2], [10.2, 19.6], [13.4, 27], [17.2, 25.4], [14.1, 18.2], [20.8, 17.8]].forEach((q, i) => i ? cx.lineTo(...q) : cx.moveTo(...q));
cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = 2.6; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#0a0b10'; cx.fill();
const tCur = tex(cc);

// ---- headlines (lines + muted sub + finale pills) -----------------------
const TC = new OffscreenCanvas(2048, 2048), tx = TC.getContext('2d'), tText = gl.createTexture(), HZ = 26;
function pillsWidth(h) {
  if (!h.pills) return 0;
  tx.font = `500 ${h.size * .27}px GSF`;
  const gap = h.size * .18, pad = h.size * .42;
  return h.pills.reduce((a, p) => a + tx.measureText(p).width + pad, 0) + gap * (h.pills.length - 1);
}
TL.heads.forEach(h => {
  let i = 0; TL.poses.forEach((p, j) => { if (p.t <= h.t0 + .6) i = j; });
  const p = TL.poses[i]; h.pose = poseAt(i, p.t + (p.d || 0) / 2 + .2);
  const m = inv(homo(h.pose, HZ));
  tx.font = '500 100px GSF';
  h.lineWs = h.lines.map(l => tx.measureText(l).width / 100 * h.size * .985 + (h.icon ? h.size * 1.28 : 0));
  h.w = Math.max(...h.lineWs);
  if (h.sub) { tx.font = '400 100px GSF'; h.subW = tx.measureText(h.sub).width / 100 * h.size * .37; h.w = Math.max(h.w, h.subW); }
  if (h.pills) { h.pillsW = pillsWidth(h); h.w = Math.max(h.w, h.pillsW); }
  h.h = h.lines.length * h.size * 1.08 + (h.sub ? h.size * .64 : 0) + (h.pills ? h.size * .78 : 0);
  const x = h.center ? h.s[0] - h.w / 2 : h.s[0], y = h.center ? h.s[1] - h.h / 2 : h.s[1];
  const a = ap(m, x, y); h.p = a; h.u = 1 / h.pose.z;
  h.box = [a[0] - 10 * h.u, a[1] - 10 * h.u, (h.w + 40) * h.u, (h.w + 40) * h.u];
});

let last = '';
function drawHead(h, t) {
  const key = h.t0 + ':' + (t < h.t0 + 1.4 || t > h.t1 - .1 ? t.toFixed(5) : 'hold');
  if (key === last) return; last = key;
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, 2048, 2048);
  const s = 2048 / (h.w + 40); tx.scale(s, s); tx.translate(10, 10);
  const n = h.size, lh = n * 1.08; tx.textBaseline = 'alphabetic';
  const row = (y, hh, i, fn) => {
    const a = out((t - h.t0 - i * .085) / .62), b = clamp((t - h.t1 - i * .05) / .32), e = b * b * b;
    tx.save(); tx.beginPath(); tx.rect(-9, y - n * .04, h.w + 38, hh); tx.clip();
    tx.globalAlpha = clamp(a * 1.6) * (1 - e); tx.translate(0, (1 - a) * hh * 1.05 - e * hh * 1.05);
    fn(); tx.restore();
  };
  const g = tx.createLinearGradient(0, 0, h.w, h.h * .4);
  g.addColorStop(0, '#cfd6e4'); g.addColorStop(.45, '#ffffff'); g.addColorStop(1, '#dfe4ee');
  h.lines.forEach((l, i) => row(i * lh, n * 1.2, i, () => {
    let x = h.center ? (h.w - h.lineWs[i]) / 2 : 0;
    if (h.icon) { tx.drawImage(icon, x, n * .02, n * 1.04, n * 1.04); x += n * 1.28; }
    tx.font = `500 ${n}px GSF`; tx.letterSpacing = `${-n * .018}px`; tx.fillStyle = g;
    tx.fillText(l, x, n * .86 + i * lh); tx.letterSpacing = '0px';
  }));
  if (h.sub) row(h.lines.length * lh + n * .1, n * .55, 2.0, () => {
    tx.font = `400 ${n * .37}px GSF`; tx.fillStyle = '#c4cde0';
    const sx = h.center ? (h.w - h.subW) / 2 : 0;
    tx.fillText(h.sub, sx, h.lines.length * lh + n * .46);
  });
  if (h.pills) row(h.lines.length * lh + n * .16, n * .72, 2.2, () => {
    const fs = n * .27, ph = n * .52, gap = n * .18, pad = n * .42, py = h.lines.length * lh + n * .22;
    tx.font = `500 ${fs}px GSF`; let px = h.center ? (h.w - h.pillsW) / 2 : 0;
    for (const p of h.pills) {
      const pw = tx.measureText(p).width + pad;
      tx.beginPath(); tx.roundRect(px, py, pw, ph, ph / 2);
      tx.fillStyle = 'rgba(15,23,42,0.72)'; tx.fill();
      tx.strokeStyle = 'rgba(255,255,255,0.22)'; tx.lineWidth = 1.5; tx.stroke();
      tx.fillStyle = '#edf2fc'; tx.textBaseline = 'middle';
      tx.fillText(p, px + pad / 2, py + ph / 2 + 1); tx.textBaseline = 'alphabetic';
      px += pw + gap;
    }
  });
  tex(TC, tText);
}

// ---- state --------------------------------------------------------------
function cursor(t) {
  const k = TL.cursor || [];
  if (!k.length || t < k[0][0] || t > k.at(-1)[0]) return [0, 0, 0];
  let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]));
  const e = u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2;
  const dx = b[1] - a[1], dy = b[2] - a[2], arc = Math.sin(Math.PI * e) * .06;
  return [mix(a[1], b[1], e) - dy * arc, mix(a[2], b[2], e) + dx * arc, mix(a[3], b[3], sm(u))];
}

function drawSub(t) {
  const c = cam(t), u = P.u, f = (n, v) => gl.uniform1f(u(n), v), M = (n, h) => gl.uniformMatrix3fv(u(n), true, inv(homo(c, h)));
  f('uT', t); f('uZoom', c.z); f('uDof', c.dof); f('uChrome', CH); f('uSplitX', APP.splitX);
  gl.uniform2f(u('uWin'), AW, AH); gl.uniform2f(u('uPWin'), PW, PHH);
  gl.uniform3f(u('uDarkKey'), APP.darkKey[0] / 255, APP.darkKey[1] / 255, APP.darkKey[2] / 255);
  gl.uniform4f(u('uBarRect'), ...APP.barRect);
  gl.uniform4f(u('uRevRect'), ...APP.revealRect);
  gl.uniform4f(u('uFocus'), ...c.focus); gl.uniform2f(u('uSS'), H * K, K);
  M('uI0', 0); M('uIS', -70); M('uIT', HZ); M('uIC', 16);
  gl.uniform2f(u('uPar'), (c.f[0] - AW / 2) * .00010 - (c.s[0] - 640) * .00016 - c.r[1] * .0016 + Math.sin(t * .35) * .006,
                           (c.f[1] - AH / 2) * .00009 - (c.s[1] - 360) * .00014 + c.r[0] * .0012 + Math.cos(t * .28) * .005);
  let i = 0; while (i < TL.screens.length - 1 && t >= TL.screens[i + 1].t) i++;
  const B = TL.screens[i], A = TL.screens[Math.max(0, i - 1)], k = i ? (t - B.t) / B.d : 1;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T[A.n]);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T[B.n]);
  const L = n => n.endsWith('light') ? 1 : 0;
  f('uLightA', L(A.n)); f('uLightB', L(B.n)); f('uTheme', B.sweep ? 1 : 0);
  f('uScroll', B.scroll && k < 1 ? (k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2) : -1);
  const fr = B.from || [0, 0]; gl.uniform2f(u('uFrom'), ...fr);
  f('uSwapR', k >= 1 ? 1e5 : 1750 * Math.pow(clamp(k), 1.7));
  const rev = TL.card ? out(clamp((t - TL.card[0]) / (TL.card[1] - TL.card[0]))) : 1;
  f('uCardA', APP.revealScreen && A.n === APP.revealScreen ? rev : 1);
  f('uCardB', APP.revealScreen && B.n === APP.revealScreen ? rev : 1);
  const br = APP.barRect;
  const barX = (TL.bar && br[2] > 0 && t > TL.bar[0] - .55 && t < TL.bar[1] + .5)
    ? mix(br[0], br[0] + br[2], out((t - TL.bar[0]) / (TL.bar[1] - TL.bar[0]))) : 1e4;
  f('uBar', barX);
  let S = null; for (const s of (TL.sweeps || [])) if (t >= s.t && t <= s.t + s.d) S = s;
  const q = S ? (t - S.t) / S.d : 1;
  f('uSweep', B.sweep && !(S && S.t === B.t) && !S ? 1e5 : mix(-260, AW + 440, S ? mix(q, sm(q), .7) : 1));
  f('uSweepA', S ? S.a * sm(q * 8) * sm((1 - q) * 8) : 0);
  if (B.sweep && S && S.t !== B.t) { f('uTheme', 0); f('uSwapR', 1e5); }
  const act = (TL.lifts || []).filter(l => t > l.t0 && t < l.t1).slice(-2);
  for (let j = 0; j < 2; j++) {
    const l = act[j];
    if (!l) { gl.uniform3f(u(`uLP[${j}]`), 0, 0, 0); continue; }
    const h = Math.min(sm((t - l.t0) / .30), sm((l.t1 - t) / .24));
    gl.uniform3f(u(`uLP[${j}]`), h, l.c, (t - l.t0) / .8);
    gl.uniform4f(u(`uLR[${j}]`), ...l.r); M(`uIL[${j}]`, 20 * h);
  }
  // Companion phone & Wi-Fi sync beam
  const pc = phoneCam(t);
  if (pc && PH && PH.screens && PH.screens.length && pc.op > .001) {
    let pi = 0; while (pi < PH.screens.length - 1 && t >= PH.screens[pi + 1].t) pi++;
    const PB = PH.screens[pi], PA = PH.screens[Math.max(0, pi - 1)];
    const pk = pi ? clamp((t - PB.t) / (PB.d || .45)) : 1;
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, PT[PA.n]);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, PT[PB.n]);
    f('uPhoneOp', clamp(pc.op)); f('uPhoneSwap', pk); f('uPhoneTheme', PB.sweep ? 1 : 0);
    f('uPhoneLightA', L(PA.n)); f('uPhoneLightB', L(PB.n));
    const psw = PB.sweep && S && S.t === PB.t ? mix(-200, PW + PHH * .35 + 220, mix(q, sm(q), .7)) : (PB.sweep && t > PB.t + (PB.d || 1.7) ? 1e5 : -400);
    f('uPhoneSweep', psw);
    gl.uniformMatrix3fv(u('uIP'), true, inv(homo(pc, 0)));
    gl.uniformMatrix3fv(u('uIPS'), true, inv(homo(pc, -60)));
  } else {
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tDummy);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tDummy);
    f('uPhoneOp', 0); f('uPhoneSwap', 1); f('uPhoneTheme', 0); f('uPhoneLightA', 0); f('uPhoneLightB', 0); f('uPhoneSweep', -400);
  }
  let lkOn = 0, lk = [0, 0, 0, 0];
  if (PH && PH.links) {
    for (const l of PH.links) {
      if (t >= l.t0 && t <= l.t1) {
        lkOn = Math.min(sm((t - l.t0) / .35), sm((l.t1 - t) / .35));
        // a0 (desktop px) / a1 (phone px) keep the arc pinned to both devices while they drift
        lk = [...(l.a0 ? ap(homo(c, 0), ...l.a0) : l.p0), ...(l.a1 && pc ? ap(homo(pc, 0), ...l.a1) : l.p1)];
      }
    }
  }
  f('uLinkOn', lkOn); gl.uniform4f(u('uLink'), ...lk);

  const cu = cursor(t); let ps = 0, rp = 0;
  for (const x of (TL.clicks || [])) {
    if (t >= x - .09 && t < x + .16) ps = t < x ? sm((t - x + .09) / .09) : 1 - sm((t - x) / .16);
    if (t >= x && t < x + .6) { rp = (t - x) / .6; const o = cursor(x); gl.uniform2f(u('uRipP'), o[0], o[1]); }
  }
  f('uRip', rp); gl.uniform3f(u('uCurP'), ...cu); if (ps) M('uIC', 16 * (1 - ps));
  const h = TL.heads.find(h => t >= h.t0 && t < h.t1 + .45);
  f('uTextOn', h ? 1 : 0); if (h) gl.uniform4f(u('uTextBox'), ...h.box);
  f('uFade', sm(t / .7) * sm((TL.duration - t) / .55));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function seek(frame) {
  const t = frame / TL.fps;
  const h = TL.heads.find(h => t >= h.t0 && t < h.t1 + .45);
  gl.activeTexture(gl.TEXTURE4); if (h) drawHead(h, t);
  const a = homo(cam(t), 0), b = homo(cam(t + .5 / 60), 0); let mv = 0;
  for (const [x, y] of [[96, 0], [AW - 80, 0], [96, AH - 20], [AW - 80, AH - 20], [AW / 2, AH / 2]]) {
    const p = ap(a, x, y), q = ap(b, x, y); mv = Math.max(mv, Math.hypot(p[0] - q[0], p[1] - q[1]));
  }
  const cA = cursor(t), cB = cursor(t + .5 / 60);
  const sc = TL.screens.some(s => s.scroll && t > s.t && t < s.t + s.d) ? 26 : 0;
  const N = Math.round(clamp(Math.max(sc, mv / 1.3, Math.hypot(cA[0] - cB[0], cA[1] - cB[1]) / 2), 4, 36));
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W * K, H * K);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.p);
  ['uA', 'uB', 'uBack', 'uBokeh', 'uText', 'uCur', 'uPA', 'uPB'].forEach((n, i) => gl.uniform1i(P.u(n), i));
  [[2, tBack], [3, tBok], [4, tText], [5, tCur]].forEach(([i, x]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
  for (let i = 0; i < N; i++) drawSub(t + (i / N - .5) * .55 / TL.fps + 1e-6);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND); gl.useProgram(F.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc);
  gl.uniform1i(F.u('uAcc'), 0); gl.uniform1f(F.u('uN'), N); gl.uniform1f(F.u('uK'), K); gl.uniform1f(F.u('uFrame'), frame % 97);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return N;
}

const buf = new Uint8Array(W * H * 4);
window.seek = seek;
window.send = async (frame, url) => {
  seek(frame); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  const r = await fetch(url, {method: 'POST', body: buf});
  if (!r.ok) throw Error('post ' + r.status);
};
window.layout = t => {
  const c = cam(t), m = homo(c, 0);
  const bb = (mat, x, y, w, h) => {
    const q = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(v => ap(mat, ...v));
    const X = q.map(v => v[0]), Y = q.map(v => v[1]);
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)].map(Math.round);
  };
  const h = TL.heads.find(h => t >= h.t0 + .5 && t < h.t1);
  const l = (TL.lifts || []).find(l => t > l.t0 && t < l.t1);
  const k = cursor(t);
  const corners = [[0, -CH], [AW, -CH], [AW, AH], [0, AH]].map(v => ap(m, ...v).map(Math.round));
  return {t, zoom: +c.z.toFixed(2), win: corners, head: h && bb(homo(c, HZ), h.p[0], h.p[1], h.w * h.u, h.h * h.u), focal: l && bb(m, ...l.r), cur: k[2] ? ap(m, k[0], k[1]).map(Math.round) : null};
};
const di = gl.getExtension('WEBGL_debug_renderer_info');
window.gpu = di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : '?';
window.ready = true;

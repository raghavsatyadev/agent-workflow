// P4 "split" (two devices, one action), P5 "loupe" (a step that looks closer), P8 "dial" and P9 "compare". Loaded after voice.js.

// A device with its screen. Views reveal one after another with the circular reveal from "from" (fractions of the screen).
function makeMini(parent, spec) {
  const g = size(spec.device, spec.shot, spec.k ?? 1), dv = DEV[spec.device], full = !!spec.full;
  const root = el('', parent), body = el('', root), scr = el('', body);
  const [w, h] = full ? [spec.w, spec.h] : g;
  root.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px`;
  body.style.cssText = `position:absolute;inset:0;overflow:hidden;` + (full ? '' : `border-radius:${Math.min(round(spec.device, w), h / 2)}px;box-shadow:${LK ? frameShadow(spec.device === 'watch' ? dv.b : LK.dev.b, w) : `0 0 0 ${spec.device === 'watch' ? dv.b : 9}px ${spec.device === 'watch' && dark ? '#34363f' : '#1c1d23'},0 40px 80px -24px var(--sh)`};background:var(--card)`);
  scr.style.cssText = 'position:absolute;inset:0;overflow:hidden';
  const views = (spec.views || [{ shot: spec.shot, t: -9 }]).map((v) => {
    const e = el('', scr); e.style.cssText = 'position:absolute;inset:0;visibility:hidden';
    e.innerHTML = `<img src="${url(v.shot)}" style="width:100%;height:100%;object-fit:${full ? 'cover' : 'fill'};display:block">`;
    return { e, ...v };
  });
  return {
    root, w, h,
    draw(t, x, y) {
      root.style.left = x - w / 2 + 'px'; root.style.top = y - h / 2 + 'px';
      views.forEach((v, j) => {
        const k = j ? tween(t - v.t, v.d ?? 0.6) : t >= v.t ? 1 : 0, f = v.from || [0.5, 0.5];
        v.e.style.visibility = k > 0 ? 'inherit' : 'hidden';
        v.e.style.clipPath = j && k < 1 ? `circle(${k * 1.25 * Math.hypot(w, h)}px at ${f[0] * 100}% ${f[1] * 100}%)` : '';
      });
    },
  };
}

// Side rectangles of a split beat: [x, y, w, h] for a and b, from the ratio (which may move by "shift").
function splitBoxes(b, ratio) {
  return b.dir === 'column' ? { a: [0, 0, 1280, ratio * 800], b: [0, ratio * 800, 1280, (1 - ratio) * 800] }
    : { a: [0, 0, ratio * 1280, 800], b: [ratio * 1280, 0, (1 - ratio) * 1280, 800] };
}

PRIM.split = {
  rect: () => undefined,
  init(b) {
    const ratio0 = b.ratio ?? 0.5;
    b.ratioT = new Track(ratio0); (b.shift || []).forEach((k) => b.ratioT.to(when(k.at), k.ratio, 9.5, 0.86));
    const boxes = splitBoxes(b, ratio0);
    b.sides = ['a', 'b'].map((key) => {
      const sd = b[key] || {}, box = boxes[key], [bx, by, bw, bh] = box, s = { key, sd, box, parts: [] };
      if (sd.type) { s.sub = { ...sd, t0: b.t0, end: b.end, root: el('', b.root), r: [bx + bw / 2, by + bh / 2, bw, bh, 0, 0] }; PRIM[sd.type].init(s.sub, api); return s; }
      s.pos = sd.pos; s.onDev = !!(sd.pos || LK || b.tapOn === 'device');             // Taps and pulses count on the device, not on its half of the frame.
      const maxH = sd.pos?.h ?? Math.min(sd.h ?? 600, bh - (b.say ? 230 : 80)), g = size(sd.device, sd.shot, 1), k = maxH / g[1];
      s.m = makeMini(b.root, { device: sd.device, shot: sd.shot, k: k * (sd.scale ?? 1), full: sd.full, w: bw, h: bh, views: [{ shot: sd.shot, t: -9 }, ...(sd.steps || []).filter((x) => x.shot).map((x) => ({ shot: x.shot, t: when(x.at), from: x.from }))] });
      s.steps = (sd.steps || []).map((x) => ({ ...x, t: when(x.at), tt: x.tap ? when(x.at) - 0.06 : undefined }));
      s.tapEl = el('', b.root); s.tapEl.id = ''; s.tapEl.style.cssText = 'position:absolute;width:52px;height:52px;margin:-26px;border-radius:50%;background:color-mix(in srgb,var(--accent) 30%,transparent);border:2px solid var(--accent);visibility:hidden';
      s.steps.filter((x) => x.tap).forEach((x) => CUES.click.push(x.tt));
      return s;
    });
    // The answer must not start before the tap has been sent across to the other device.
    (b.pulse || []).forEach((p) => {
      p.t = when(p.at); CUES.whoosh.push(p.t); p.arrive = p.t + 0.28;
      const other = b.sides.find((s) => s.key !== p.from);
      (other?.steps || []).forEach((x) => { if (x.t < p.arrive) throw Error(`split: "${x.at}" starts before the pulse arrives (${p.arrive.toFixed(2)} s)`); });
    });
    b.dot = (b.pulse || []).map(() => el('dot', b.root));
  },
  draw(b, t) {
    const low = b.say ? 80 : 0, R = b.ratioT.at(t), boxes = splitBoxes(b, R);
    b.sides.forEach((s) => {
      const [bx, by, bw, bh] = boxes[s.key];
      if (s.sub) { PRIM[s.sub.type].draw({ ...s.sub, r: [bx + bw / 2, by + bh / 2, bw, bh, 0, 0] }, t, api); return; }
      const mx = s.pos?.x ?? bx + bw / 2, my = s.pos?.y ?? by + bh / 2 + low;
      s.m.draw(t, mx, my); s.at = (p) => (s.onDev ? [mx + (p[0] - 0.5) * s.m.w, my + (p[1] - 0.5) * s.m.h] : [bx + p[0] * bw, by + p[1] * bh]);
      s.tapEl.style.visibility = 'hidden';
      s.steps.filter((x) => x.tap).forEach((x) => {
        const d = t - x.tt, [px, py0] = s.at(x.tap), py = py0 + (s.onDev ? 0 : low);
        if (d > -0.4 && d < 0.4) { s.tapEl.style.visibility = 'visible'; s.tapEl.style.left = px + 'px'; s.tapEl.style.top = py + 'px'; s.tapEl.style.opacity = clamp((d + 0.4) / 0.2) * (1 - clamp((d - 0.12) / 0.25)); }
      });
    });
    (b.pulse || []).forEach((p, j) => {
      const dot = b.dot[j], from = b.sides.find((s) => s.key === p.from), to = b.sides.find((s) => s.key !== p.from);
      const k = clamp((t - p.t) / 0.28), on = t >= p.t && t < p.arrive;
      const [cx, cy] = to.onDev ? to.at([0.5, 0.5]) : [boxes[to.key][0] + boxes[to.key][2] / 2, boxes[to.key][1] + boxes[to.key][3] / 2];
      const tp = from.steps.find((x) => x.tap), [sx, sy] = from.at(tp ? tp.tap : [0.5, 0.5]);
      dot.style.visibility = on ? 'visible' : 'hidden';
      dot.style.left = mix(sx, cx, smooth(k)) - 5 + 'px'; dot.style.top = mix(sy, cy, smooth(k)) - 5 + 'px';
    });
  },
};

// P5: a loupe (glass), a spot (darkens everything but the box) or a line to a label, for one step of a screen beat.
function makeLoupe(b, s) {
  const L = s.loupe, until = s.until ? when(s.until) : b.end, kind = L.kind || 'glass', r = L.r ?? 170, zoom = L.zoom ?? 2.4;
  const e = el('loupe', cam), T = L.boxes && [0, 1, 2, 3].map((i) => L.boxes.reduce((tr, k, j) => (j ? tr.to(when(k.at), k.box[i]) : tr), new Track(L.boxes[0].box[i], true))); // boxes: [{ at, box }]: the spot moves from one to the next.
  e.style.cssText = 'position:absolute;left:0;top:0;display:none;visibility:hidden;pointer-events:none';
  // The old films keep their loupe behind the device; with a look or a motion it lies on the screen, and a spot darkens the screen only.
  const front = !!(LK || MV || T), dimmer = front && kind === 'spot' ? el('loupe', cam) : null; if (dimmer) { dimmer.append(e); dimmer.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none;transform:translateZ(1.12px)'; }
  b.extras = (b.extras || []).concat({
    hide: () => { e.style.display = 'none'; e.style.visibility = 'hidden'; },
    draw(t, [x, y, w, h]) {
      const stop = Math.min(until, b.end - 0.22); // Gone before the next beat stands.
      const on = t >= s.t - 0.1 && t < stop + 0.2 && t < b.end, o = clamp((t - s.t) / 0.2) * (1 - clamp((t - stop) / 0.2));
      e.style.display = on ? '' : 'none';
      e.style.visibility = on ? 'visible' : 'hidden'; e.style.opacity = o;
      if (!on) return;
      const path = L.path || [[0.5, 0.5]], p = smooth(clamp((t - s.t) / Math.max(0.01, until - s.t))) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(p)), f = p - i;
      const P = path.length > 1 ? [mix(path[i][0], path[i + 1][0], f), mix(path[i][1], path[i + 1][1], f)] : path[0];
      const bx = T ? T.map((tr) => tr.at(t)) : L.box ?? [0, 0, 1, 1], left = x - w / 2, top = y - h / 2;
      if (dimmer) {
        Object.assign(dimmer.style, { left: left + 'px', top: top + 'px', width: w + 'px', height: h + 'px', borderRadius: N.s.style.borderRadius });
        Object.assign(e.style, { left: bx[0] * w + 'px', top: bx[1] * h + 'px', width: bx[2] * w + 'px', height: bx[3] * h + 'px', borderRadius: '12px', boxShadow: `0 0 0 3px var(--accent),0 0 0 9999px rgba(8,9,14,${dark ? 0.62 : 0.5})` });
      } else if (kind === 'spot') {
        Object.assign(e.style, { left: left + bx[0] * w + 'px', top: top + bx[1] * h + 'px', width: bx[2] * w + 'px', height: bx[3] * h + 'px', boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)' });
      } else if (kind === 'line') {
        const sx = left + (bx[0] + bx[2]) * w, sy = top + (bx[1] + bx[3] / 2) * h, tx = L.to[0], ty = L.to[1], len = Math.hypot(tx - sx, ty - sy);
        Object.assign(e.style, { left: sx + 'px', top: sy + 'px', width: len + 'px', height: '2px', background: 'var(--accent)', transformOrigin: '0 0', transform: `${front ? 'translateZ(2px) ' : ''}rotate(${Math.atan2(ty - sy, tx - sx)}rad)` });
      } else {
        const src = liveShot(b, t);
        Object.assign(e.style, { left: L.to[0] - r + 'px', top: L.to[1] - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px', borderRadius: '50%', overflow: 'hidden',
          border: '6px solid rgba(255,255,255,0.92)', boxSizing: 'border-box', transform: front ? 'translateZ(2px)' : '', boxShadow: '0 18px 40px -12px var(--sh)', background: `url("${url(src)}") no-repeat`,
          backgroundSize: `${w * zoom}px ${h * zoom}px`, backgroundPosition: `${r - P[0] * w * zoom}px ${r - P[1] * h * zoom}px` });
      }
    },
  });
}

// P9 compare: two pictures of the same size and place; b is clipped at v, with a handle.
PRIM.compare = {
  rect: () => undefined,
  init(b) {
    const d = b.device || 'phone', k = b.k ?? 0.9, g = size(d, b.a.shot, k), ax = b.axis === 'y';
    b.g = g; b.v = new Track(b.at ?? 0.5); (b.handle || []).forEach((h) => b.v.to(when(h.at), h.v, 9.5, 0.86));
    b.box = el('', b.root); b.box.style.cssText = `position:absolute;left:0;top:0;width:${g[0]}px;height:${g[1]}px;border-radius:${Math.min(round(d, g[0]), g[1] / 2)}px;overflow:hidden;box-shadow:${LK ? frameShadow(LK.dev.b, g[0]) : '0 0 0 9px #1c1d23,0 40px 80px -24px var(--sh)'};background:var(--card)`;
    b.box.innerHTML = `<img src="${url(b.a.shot)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill"><img class="bb" src="${url(b.b.shot)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill">`;
    b.hd = el('', b.root); b.hd.style.cssText = `position:absolute;${ax ? 'left:0;right:0;height:3px' : 'top:0;bottom:0;width:3px'};background:#fff;box-shadow:0 0 10px #0006`;
    b.knob = el('', b.root); b.knob.style.cssText = 'position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:#fff;box-shadow:0 6px 16px #0005';
    b.axisY = ax;
  },
  draw(b, t) {
    const v = clamp(b.v.at(t)), [w, h] = b.g, cx = b.say ? 940 : 640, x0 = cx - w / 2, // Beside the text, or alone in the middle.
      y0 = 400 - h / 2;
    b.box.style.left = x0 + 'px'; b.box.style.top = y0 + 'px';
    b.box.querySelector('.bb').style.clipPath = b.axisY ? `inset(0 0 ${(1 - v) * 100}% 0)` : `inset(0 ${(1 - v) * 100}% 0 0)`;
    const hx = x0 + v * w, hy = y0 + v * h;
    if (b.axisY) { b.hd.style.left = x0 + 'px'; b.hd.style.top = hy - 1.5 + 'px'; b.hd.style.width = w + 'px'; b.hd.style.height = '3px'; b.knob.style.left = cx + 'px'; b.knob.style.top = hy + 'px'; }
    else { b.hd.style.left = hx - 1.5 + 'px'; b.hd.style.top = y0 + 'px'; b.hd.style.height = h + 'px'; b.hd.style.width = '3px'; b.knob.style.left = hx + 'px'; b.knob.style.top = 400 + 'px'; }
    if (b.blur === 'a') b.box.querySelector('img').style.filter = 'blur(6px)';
  },
};

// An arc from the top, clockwise, over f (0 to 1) of a circle. A plain path: a dashed circle shows small bumps in Chrome.
function arcPath(cx, cy, r, f) {
  const at = (k) => `${(cx + r * Math.sin(2 * Math.PI * k)).toFixed(3)} ${(cy - r * Math.cos(2 * Math.PI * k)).toFixed(3)}`, F1 = Math.min(f, 1), n = Math.max(1, Math.ceil(F1 * 4));
  return `M${at(0)}` + Array.from({ length: n }, (_, i) => `A${r} ${r} 0 0 1 ${at((F1 * (i + 1)) / n)}`).join('') + (F1 === 1 ? 'Z' : '');
}

// P8 dial: a ring around a real device that empties one step per count word; the number stands beside it, the text below it.
// "center.views" [{shot, at}] changes the device's screen on a word. A last count of 0 takes the number away and centres the text.
PRIM.dial = {
  rect: () => undefined,
  init(b) {
    const c = b.center, g = size(c.device, c.shot, 1), k = (c.h ?? 430) / g[1], [w, h] = [g[0] * k, g[1] * k];
    b.cx = 360; b.cy = 400; b.R = b.ring?.r ?? 268;
    b.m = makeMini(b.root, { device: c.device, shot: c.shot, k, w: w, h: h, views: c.views && [{ shot: c.shot, t: -9 }, ...c.views.map((v) => ({ d: 0.25, ...v, t: when(v.at) }))] });
    b.arc = el('', b.root); b.arc.innerHTML = `<svg width="1280" height="800" viewBox="0 0 1280 800" style="position:absolute;left:0;top:0;overflow:visible"><circle cx="${b.cx}" cy="${b.cy}" r="${b.R}" fill="none" stroke="var(--ink)" stroke-opacity=".1" stroke-width="${b.ring?.w ?? 14}"/><path fill="none" stroke="var(--accent)" stroke-width="${b.ring?.w ?? 14}" stroke-linecap="round"/></svg>`;
    b.ringEl = b.arc.querySelector('path');
    b.num = el('big', b.root); b.num.style.cssText += ';left:690px;top:180px;font-size:300px;font-variant-numeric:tabular-nums';
    b.counts = (b.count || []).map((c2) => ({ t: when(c2.at), v: c2.v }));
    b.v0 = b.counts[0]?.v ?? 1;
    b.counts.filter((c2) => c2.v).forEach((c2) => CUES.tick.push(c2.t, 0.05));
    if (b.flash) { b.fl = el('', b.root); b.fl.style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:800px;background:#fff;visibility:hidden'; b.flT = when(b.flash.at); }
    if (b.fill) b.fillT = new Track(b.fill.from ?? 0); if (b.fill) b.fillT.to(when(b.fill.at), b.fill.to, 9.5, 0.86);
  },
  draw(b, t) {
    b.m.draw(t, b.cx, b.cy);
    const cur = b.counts.filter((c2) => t >= c2.t).at(-1), was = b.counts[b.counts.indexOf(cur) - 1];
    const f = b.fill ? clamp(b.fillT.at(t)) : cur ? mix((was ?? cur).v, cur.v, tween(t - cur.t, 0.3)) / b.v0 : 1;
    b.ringEl.setAttribute('d', arcPath(b.cx, b.cy, b.R, f)); b.ringEl.style.visibility = f > 0.002 ? 'inherit' : 'hidden';
    const shake = b.counts.some((c2) => c2.v && t >= c2.t && t < c2.t + 0.18) ? 3 * Math.sin(t * 2 * Math.PI * 28) : 0;
    b.m.root.style.transform = `translateX(${shake}px)`;
    b.num.textContent = cur?.v || '';
    b.num.style.visibility = cur?.v ? 'visible' : 'hidden';
    if (b.fl) { const d = t - b.flT, o = d < 0 ? 0 : d < 0.05 ? d / 0.05 : Math.max(0, 1 - (d - 0.05) / 0.5); b.fl.style.opacity = o; b.fl.style.visibility = o > 0.004 ? 'visible' : 'hidden'; }
  },
};

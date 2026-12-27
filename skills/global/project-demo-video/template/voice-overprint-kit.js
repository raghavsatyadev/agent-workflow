// Printed things for the "overprint" look: a record, its sleeve, a phone that stands out of a sleeve, a crate label. Loaded after voice-overprint.js.
Object.assign(Press.prototype, {
  // A record. spin: degrees; label: ink of the label; hole 0 to 1: how large the dark middle is (an eye has a large one). glint keeps still while the record turns.
  record(x, y, r, spin = 0, o = {}) {
    const c = this.c, ring = (q) => { const p = new Path2D(); p.arc(0, 0, q, 0, 7); return p; }, L = o.lab ?? 0.36;
    this.at(x, y, 0, r / 100, () => {
      if (dark || o.rim) this.fill(ring(102.4), 'W'); this.fill(ring(100), 'K', { over: false });
      c.globalAlpha = 0.3; for (const q of [94, 87, 80, 73, 66, 59, 52, 45]) if (q > L * 100 + 5) this.line(ring(q), 'W', q === 73 || q === 52 ? 1.5 : 0.7); c.globalAlpha = 1;
      const sh = this.dots('rec-sheen' + L, [-100, -100, 100, 100], (X, Y) => { const d = Math.hypot(X, Y); if (d > 93 || d < L * 100 + 6) return 0; const a = Math.atan2(Y, X) + 0.72, w = Math.min(Math.abs(Math.sin(a)), 1); return clamp(0.85 - w * 3.4) * 0.8; }, { pitch: 5.2, ang: 12 }); this.fill(sh, 'W', { over: false });
      this.at(0, 0, spin, 1, () => {
        this.fill(ring(L * 100), o.label || 'A'); if (o.band !== false) this.line(ring(L * 86), 'W', 1.6);
        const m = new Path2D(); m.arc(0, 0, L * 70, -2.5, -0.65); m.moveTo(-L * 56, L * 26); m.lineTo(L * 56, L * 26); m.moveTo(-L * 34, L * 44); m.lineTo(L * 34, L * 44); if (!o.plain) this.line(m, o.print || 'W', L * 9, { cap: 'butt' });
      });
      this.fill(ring(100 * L * (o.hole ?? 0.12)), o.eye ? 'K' : 'W', { over: false });
    });
  },
  // A square sleeve with a real cover on it (picture layer "photo"), or printed card when there is none.
  cover(img, x, y, s, rot = 0, o = {}) { this.at(x, y, rot, 1, () => { this.layer('photo').at(x, y, rot, 1, () => this.img(img, null, -s / 2, -s / 2, s, s, o.r ?? 3)); this.layer(o.back || 'under'); }); },
  // next, k: a second picture opens over the first, from a point (from: shares of the picture; R: its radius in px) or sideways (slide).
  // The phone: an app picture (a name, or a picture such as a frame of a clip) with round corners and a black frame, w px wide, its top at y. Only "h" px show: the rest is in the sleeve below.
  phone(shot, x, y, w, h, o = {}) {
    const pic = (n) => (typeof n === 'string' ? IMG[n] : n), im = pic(shot), f = im.width / w, b = o.b ?? 11, H = Math.min(h, im.height / f), full = H >= im.height / f - 1, r = w * 0.118, p = new Path2D(), dx = o.rim ?? 2.2;
    this.layer('photo'); const c = this.c; c.save(); c.beginPath(); c.rect(x - w, y - 60, w * 3, H + 60 + (full ? 60 : 0)); c.clip();
    const box = (g, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - g, y - g, w + 2 * g, im.height / f + 2 * g, r + g); c.fill(); }; if (dark) box(b + dx, '#f6ead2'); box(b, '#14110f'); c.restore();
    c.save(); c.beginPath(); c.rect(x - 5, y - 5, w + 10, H + 5 + (full ? 5 : 0)); c.clip(); c.beginPath(); c.roundRect(x, y, w, im.height / f, r); c.clip(); const sc = o.scroll || 0; c.drawImage(im, 0, sc, im.width, im.height - sc, x, y, w, (im.height - sc) / f);
    if (o.next && o.k > 0) { const n = pic(o.next); if (o.k >= 1) c.drawImage(n, x, y, w, n.height / f); else { const q = o.from ? [x + o.from[0] * w, y + (o.from[1] * im.height) / f] : [x + w / 2, y + 200]; if (o.slide) { c.drawImage(n, x + w * (1 - o.k), y, w, n.height / f); } else { c.beginPath(); c.arc(q[0], q[1], o.R ?? o.k * 1.25 * Math.hypot(w, H), 0, 7); c.clip(); c.drawImage(n, x, y, w, n.height / f); } } }
    c.restore(); this.mark('phone', x - b, y - b, w + 2 * b, H + b); this.layer(o.then || 'over');
    return { u: (v) => x + v * w, v: (v) => y + (v * im.height) / f };
  },
  // A tap on the screen: a ring that closes.
  tap(x, y, t, at) { const d = t - at; if (d < -0.35 || d > 0.45) return; this.layer('photo'); const c = this.c, k = d < 0 ? 1 + 1.4 * smooth(-d / 0.35) : 1 + 0.9 * smooth(d / 0.45); c.save(); c.globalAlpha = d < 0 ? clamp((d + 0.35) / 0.15) : 1 - smooth(d / 0.45); c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 24 * k, 0, 7); c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#e4572e'; c.beginPath(); c.arc(x, y, 24 * k, 0, 7); c.stroke(); c.restore(); this.layer('over'); },
});

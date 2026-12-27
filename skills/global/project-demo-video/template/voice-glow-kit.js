// Drawing kit for the "glow" look: minimalist furniture, expressive monitor & phone chassis,
// traveling room signals, local Wi-Fi eaves, speaker-placed captions and signoff plaque.
// Loaded after voice-glow.js.
Object.assign(GlowRoom.prototype, {
  furniture(o = {}) {
    const c = this.c;
    const deskY = o.deskY ?? 528, deskX = o.deskX ?? 70, deskW = o.deskW ?? 530;
    const pcGlow = o.pcOn ?? 0, pcCol = o.pcCol || [0.4, 0.6, 1.0];
    const phGlow = o.phOn ?? 0, phCol = o.phCol || [0.75, 0.65, 1.0];
    this.inRoom(() => {
      const dkTop = dark ? '#161318' : '#73655c', dkLeg = dark ? '#0d0b10' : '#584c45';
      c.fillStyle = dark ? 'rgba(0,0,0,0.62)' : 'rgba(20,26,40,0.22)';
      c.beginPath(); c.ellipse(deskX + deskW * 0.5, deskY + 96, deskW * 0.54, 18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = dkLeg;
      c.beginPath(); c.moveTo(deskX + 36, deskY + 14); c.lineTo(deskX + 50, deskY + 14); c.lineTo(deskX + 38, deskY + 98); c.lineTo(deskX + 26, deskY + 98); c.fill();
      c.beginPath(); c.moveTo(deskX + deskW - 50, deskY + 14); c.lineTo(deskX + deskW - 36, deskY + 14); c.lineTo(deskX + deskW - 26, deskY + 98); c.lineTo(deskX + deskW - 38, deskY + 98); c.fill();
      c.fillStyle = dkTop;
      c.beginPath(); c.roundRect(deskX, deskY, deskW, 18, 5); c.fill();
      if (pcGlow > 0.01) {
        const g = c.createLinearGradient(deskX + 30, deskY, deskX + deskW - 30, deskY);
        const rgb = pcCol.map((v) => Math.round(clamp(v * 255, 0, 255))).join(',');
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(0.5, `rgba(${rgb},${(pcGlow * (dark ? 0.52 : 0.42)).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.fillRect(deskX + 16, deskY, deskW - 32, 3.2);
      }
      const sx = o.sofaX ?? 830, sy = o.sofaY ?? 556, sw = o.sofaW ?? 340;
      c.fillStyle = dark ? 'rgba(0,0,0,0.58)' : 'rgba(20,26,40,0.20)';
      c.beginPath(); c.ellipse(sx + sw * 0.5, sy + 72, sw * 0.52, 16, 0, 0, Math.PI * 2); c.fill();
      const armG = c.createLinearGradient(sx, sy - 8, sx, sy + 72);
      armG.addColorStop(0, dark ? '#1a1c28' : '#7b879c');
      armG.addColorStop(1, dark ? '#0d0f17' : '#586478');
      c.fillStyle = armG;
      c.beginPath(); c.roundRect(sx, sy, sw, 68, [26, 26, 12, 12]); c.fill();
      const phTot = clamp(phGlow + (o.phEdge ?? 0) * 0.65);
      if (phTot > 0.01) {
        const g2 = c.createLinearGradient(sx + 20, sy, sx + sw - 20, sy);
        const rgb2 = phCol.map((v) => Math.round(clamp(v * 255, 0, 255))).join(',');
        g2.addColorStop(0, `rgba(${rgb2},0)`);
        g2.addColorStop(0.48, `rgba(${rgb2},${(phTot * (dark ? 0.45 : 0.35)).toFixed(3)})`);
        g2.addColorStop(1, `rgba(${rgb2},0)`);
        c.fillStyle = g2;
        c.fillRect(sx + 24, sy, sw - 48, 3);
      }
    });
  },

  monitor(o) {
    const { x, y, w, h, shot, next, mix: m = 0, on = 1, rot = 0, nodY = 0, led = 0, ledBlue = 0, shock = 0, mark = true } = o;
    const c = this.c;
    this.inRoom(() => {
      c.save();
      c.translate(x, y + nodY);
      if (rot) c.rotate((rot * Math.PI) / 180);
      const standTop = h * 0.5 + 4, standH = o.standH ?? 54;
      const neckG = c.createLinearGradient(-18, standTop, 18, standTop);
      neckG.addColorStop(0, dark ? '#1b1d26' : '#646b78');
      neckG.addColorStop(0.5, dark ? '#2f3342' : '#9aa3b2');
      neckG.addColorStop(1, dark ? '#181a22' : '#585f6c');
      c.fillStyle = neckG;
      c.fillRect(-13, standTop - 4, 26, standH);
      c.fillStyle = dark ? '#202330' : '#747c8a';
      c.beginPath(); c.roundRect(-78, standTop + standH - 9, 156, 11, 5); c.fill();

      const bz = 10, rad = 14;
      c.save();
      c.shadowColor = dark ? 'rgba(0,0,0,0.85)' : 'rgba(18,24,42,0.34)';
      c.shadowBlur = 32;
      c.shadowOffsetY = 14;
      c.fillStyle = dark ? '#101219' : '#222632';
      c.beginPath(); c.roundRect(-w / 2 - bz, -h / 2 - bz, w + bz * 2, h + bz * 2 + 6, rad); c.fill();
      c.restore();

      c.strokeStyle = dark ? `rgba(180,200,255,${(0.10 + 0.16 * on).toFixed(3)})` : 'rgba(255,255,255,0.42)';
      c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(-w / 2 - bz + 0.7, -h / 2 - bz + 0.7, w + bz * 2 - 1.4, h + bz * 2 + 4.6, rad - 0.5); c.stroke();

      c.save();
      c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 6); c.clip();
      c.fillStyle = '#05070c';
      c.fillRect(-w / 2, -h / 2, w, h);
      if (on > 0.005) {
        c.globalAlpha = clamp(on * (1 - 0.35 * shock));
        if (shot && IMG[shot]) c.drawImage(IMG[shot], -w / 2, -h / 2, w, h);
        if (next && IMG[next] && m > 0.002) {
          c.globalAlpha = clamp(on * m * (1 - 0.35 * shock));
          c.drawImage(IMG[next], -w / 2, -h / 2, w, h);
        }
        c.globalAlpha = 1;
      }
      const sh = c.createLinearGradient(-w / 2, -h / 2, w * 0.25, h * 0.45);
      sh.addColorStop(0, `rgba(255,255,255,${(dark ? 0.055 : 0.09).toFixed(3)})`);
      sh.addColorStop(0.45, 'rgba(255,255,255,0)');
      c.fillStyle = sh;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.restore();

      if (led > 0.01) {
        const ly = h / 2 + bz - 1;
        const col = ledBlue > 0.5 ? `rgba(135,205,255,${led.toFixed(3)})` : `rgba(255,186,88,${led.toFixed(3)})`;
        c.save();
        c.shadowColor = col;
        c.shadowBlur = 16;
        c.fillStyle = col;
        c.beginPath(); c.arc(0, ly, 3.6, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      c.restore();
    });
    if (mark && (on > 0.05 || led > 0.05)) this.markRoom('device monitor', x - w / 2 - 12, y - h / 2 - 12, w + 24, h + 30);
  },

  phone(o) {
    const { x, y, h, shot, next, mix: m = 0, from = [0.5, 0.5], on = 1, profile = 0, edgeGlow = 0, rot = 0, hopY = 0, tap, spot, ring, mark = true } = o;
    const im = shot && IMG[shot] ? IMG[shot] : null;
    const ar = im ? im.width / im.height : 1280 / 2856;
    const fullW = h * ar, visW = mix(fullW, 11, smooth(profile)), bz = mix(8, 2, smooth(profile));
    const rad = mix(Math.min(28, fullW * 0.115), 5.5, smooth(profile)), c = this.c;

    this.inRoom(() => {
      c.save();
      c.translate(x, y + hopY);
      if (rot) c.rotate((rot * Math.PI) / 180);

      c.save();
      c.shadowColor = dark ? 'rgba(0,0,0,0.82)' : 'rgba(18,24,42,0.30)';
      c.shadowBlur = 28;
      c.shadowOffsetY = 12;
      c.fillStyle = dark ? '#141620' : '#242836';
      c.beginPath(); c.roundRect(-visW / 2 - bz, -h / 2 - bz, visW + bz * 2, h + bz * 2, rad + bz * 0.45); c.fill();
      c.restore();

      const rimA = clamp(0.16 + 0.35 * on + 0.85 * edgeGlow);
      c.strokeStyle = edgeGlow > 0.05
        ? `rgba(${dark ? '198,184,255' : '114,88,218'},${rimA.toFixed(3)})`
        : dark ? `rgba(215,220,255,${(0.14 + 0.14 * on).toFixed(3)})` : 'rgba(255,255,255,0.52)';
      c.lineWidth = edgeGlow > 0.05 ? 2.2 : 1.3;
      c.beginPath(); c.roundRect(-visW / 2 - bz + 0.8, -h / 2 - bz + 0.8, visW + bz * 2 - 1.6, h + bz * 2 - 1.6, rad + bz * 0.4); c.stroke();

      if (profile > 0.25 && edgeGlow > 0.01) {
        c.save();
        c.shadowColor = dark ? 'rgba(186,164,255,0.95)' : 'rgba(104,74,205,0.85)';
        c.shadowBlur = 18 * edgeGlow;
        const eg = c.createLinearGradient(0, -h * 0.46, 0, h * 0.46), col = dark ? '228,218,255' : '110,80,215';
        eg.addColorStop(0, `rgba(${col},0)`);
        eg.addColorStop(0.22, `rgba(${col},${(0.92 * edgeGlow).toFixed(3)})`);
        eg.addColorStop(0.5, `rgba(255,250,255,${(0.98 * edgeGlow).toFixed(3)})`);
        eg.addColorStop(0.78, `rgba(${col},${(0.92 * edgeGlow).toFixed(3)})`);
        eg.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = eg;
        c.beginPath(); c.roundRect(-visW / 2 - 1.5, -h * 0.44, 4.2, h * 0.88, 2.1); c.fill();
        c.restore();
      }

      const faceAlpha = clamp(1 - smooth((profile - 0.15) / 0.65)) * clamp(on);
      if (visW > 18 && faceAlpha > 0.01) {
        c.save();
        c.beginPath(); c.roundRect(-visW / 2, -h / 2, visW, h, Math.max(4, rad - 2)); c.clip();
        c.fillStyle = '#07080d';
        c.fillRect(-visW / 2, -h / 2, visW, h);
        c.globalAlpha = faceAlpha;
        if (im) c.drawImage(im, -visW / 2, -h / 2, visW, h);
        if (next && IMG[next] && m > 0.002) {
          c.save();
          if (m < 0.999) {
            const fx = -visW / 2 + from[0] * visW, fy = -h / 2 + from[1] * h;
            c.beginPath(); c.arc(fx, fy, m * 1.3 * Math.hypot(visW, h), 0, Math.PI * 2); c.clip();
          }
          c.globalAlpha = 1;
          c.fillStyle = '#07080d';
          c.fillRect(-visW / 2, -h / 2, visW, h);
          c.globalAlpha = faceAlpha;
          c.drawImage(IMG[next], -visW / 2, -h / 2, visW, h);
          c.restore();
        }
        c.globalAlpha = 1;

        if (spot && spot.a > 0.01) {
          const [sx, sy, sw, sh] = spot.box;
          const bx = -visW / 2 + sx * visW, by = -h / 2 + sy * h, bw = sw * visW, bh = sh * h, br = (spot.r ?? 0.06) * visW;
          c.save();
          c.fillStyle = `rgba(5,7,14,${((dark ? 0.28 : 0.20) * spot.a).toFixed(3)})`;
          c.beginPath(); c.rect(-visW / 2, -h / 2, visW, h); c.roundRect(bx, by, bw, bh, br); c.fill('evenodd');
          c.strokeStyle = spot.col || (dark ? '#b69cff' : '#6344b5');
          c.globalAlpha = spot.a;
          c.lineWidth = 3.2;
          c.beginPath(); c.roundRect(bx, by, bw, bh, br); c.stroke();
          c.restore();
        }
        if (ring && ring.a > 0.01) {
          const rx = -visW / 2 + ring.u * visW, ry = -h / 2 + ring.v * h, col = ring.col || (dark ? '#b69cff' : '#6344b5');
          c.save();
          for (let i = 0; i < 3; i++) {
            const k = (ring.p + i * 0.33) % 1, r = 10 + k * 34;
            c.strokeStyle = col; c.globalAlpha = ring.a * (1 - k) * 0.85; c.lineWidth = 2.2;
            c.beginPath(); c.arc(rx, ry, r, 0, Math.PI * 2); c.stroke();
          }
          c.restore();
        }
        if (tap && tap.a > 0.01) {
          const tx = -visW / 2 + tap.u * visW, ty = -h / 2 + tap.v * h, tr = (15 - 3 * tap.press) * (tap.scale ?? 1);
          c.save();
          c.globalAlpha = tap.a;
          c.fillStyle = dark ? 'rgba(196,174,255,0.42)' : 'rgba(99,68,181,0.32)';
          c.strokeStyle = dark ? 'rgba(235,225,255,0.95)' : 'rgba(82,52,168,0.92)';
          c.lineWidth = 2.4;
          c.beginPath(); c.arc(tx, ty, tr, 0, Math.PI * 2); c.fill(); c.stroke();
          if (tap.ripple > 0.01) {
            c.globalAlpha = tap.a * (1 - tap.ripple) * 0.7;
            c.beginPath(); c.arc(tx, ty, tr + tap.ripple * 24, 0, Math.PI * 2); c.stroke();
          }
          c.restore();
        }
        c.restore();
      }
      c.restore();
    });
    if (mark && (on > 0.05 || edgeGlow > 0.05)) this.markRoom('device phone', x - visW / 2 - bz - 4, y - h / 2 - bz - 4, visW + bz * 2 + 8, h + bz * 2 + 8);
  },

  signal(ax, ay, bx, by, p, col = '#b69cff') {
    if (p <= 0 || p >= 1) return [0, 0, 0];
    const c = this.c, mx = (ax + bx) * 0.5, my = Math.min(ay, by) - 62;
    const pt = (u) => [(1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx, (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by];
    const head = pt(p), env = Math.sin(Math.PI * p);
    this.inRoom(() => {
      c.save();
      c.strokeStyle = col; c.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const u0 = clamp(p - i * 0.022), u1 = clamp(p - (i + 1) * 0.022);
        if (u0 <= u1) continue;
        const p0 = pt(u0), p1 = pt(u1);
        c.globalAlpha = env * (1 - i / 14) * 0.65; c.lineWidth = 4.2 * (1 - i / 16);
        c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
      }
      c.globalAlpha = env; c.shadowColor = col; c.shadowBlur = 18; c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(head[0], head[1], 4.8, 0, Math.PI * 2); c.fill();
      c.restore();
    });
    return [head[0], head[1], env];
  },

  houseWifi(cx, cy, a, t) {
    if (a < 0.01) return;
    const c = this.c, col = dark ? 'rgba(176,196,255,' : 'rgba(62,54,138,';
    this.inRoom(() => {
      c.save();
      c.strokeStyle = col + (0.42 * a).toFixed(3) + ')';
      c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(cx - 210, cy + 12); c.lineTo(cx, cy - 84); c.lineTo(cx + 210, cy + 12); c.stroke();
      for (let i = 0; i < 3; i++) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 3.4 - i * 1.1);
        c.strokeStyle = col + (0.68 * a * pulse).toFixed(3) + ')';
        c.lineWidth = 2.6;
        c.beginPath(); c.arc(cx, cy + 16, 22 + i * 20, -Math.PI * 0.78, -Math.PI * 0.22); c.stroke();
      }
      c.fillStyle = col + (0.85 * a).toFixed(3) + ')';
      c.beginPath(); c.arc(cx, cy + 16, 4.2, 0, Math.PI * 2); c.fill();
      c.restore();
    });
  },

  caption(opts, t) {
    const { lines, x, y, align = 'l', size = 50, speaker = 'phone', from, until, w = 520 } = opts;
    if (t < from - 0.14 || t > until + 0.18) return;
    const fadeOut = 1 - smooth((t - until) / 0.16);
    if (fadeOut < 0.005) return;
    const c = this.c, ink = dark ? '#f3f5fc' : '#0f1628';
    const pop = speaker === 'pc' ? (dark ? '#7cc4ff' : '#1854b8') : speaker === 'narrator' ? (dark ? '#c8b4ff' : '#4f33a8') : (dark ? '#c7b3ff' : '#5636b0');
    const wght = speaker === 'phone' ? 500 : speaker === 'pc' ? 620 : 540, lh = size * 1.24;

    c.save();
    c.font = `${wght} ${size}px G,sans-serif`;
    c.textBaseline = 'alphabetic';
    const measured = lines.map((ln) => {
      const spW = c.measureText(' ').width;
      const parts = ln.map((tk) => { const m = c.measureText(tk.s); return { ...tk, w: m.width }; });
      return { parts, totalW: parts.reduce((s, p, i) => s + p.w + (i ? spW : 0), 0), spW };
    });
    const maxW = Math.max(...measured.map((m) => m.totalW), 1), scale = Math.min(1, w / maxW);
    const fsz = size * scale, flh = lh * scale;
    c.font = `${wght} ${fsz.toFixed(2)}px G,sans-serif`;
    const totH = measured.length * flh, y0 = y - totH * 0.5 + fsz * 0.82;
    let minX = 9e9, minY = 9e9, maxX = -9e9, maxY = -9e9;

    measured.forEach((ln, li) => {
      const lw = ln.totalW * scale;
      let cx = align === 'c' ? x - lw * 0.5 : align === 'r' ? x - lw : x;
      const cy = y0 + li * flh;
      ln.parts.forEach((tk, wi) => {
        if (wi) cx += ln.spW * scale;
        const tw = tk.w * scale, u = clamp((t - (tk.t ?? from) + 0.08) / 0.18), alpha = smooth(u) * fadeOut, dy = (1 - smooth(u)) * 10;
        if (alpha > 0.01) {
          c.save();
          c.globalAlpha = alpha;
          c.shadowColor = dark ? 'rgba(4,6,14,0.88)' : 'rgba(232,238,248,0.82)';
          c.shadowBlur = dark ? 18 : 14;
          c.fillStyle = tk.acc ? pop : ink;
          c.fillText(tk.s, cx, cy + dy);
          c.restore();
        }
        const m = c.measureText(tk.s);
        minX = Math.min(minX, cx - m.actualBoundingBoxLeft);
        maxX = Math.max(maxX, cx + m.actualBoundingBoxRight);
        minY = Math.min(minY, cy - m.actualBoundingBoxAscent);
        maxY = Math.max(maxY, cy + m.actualBoundingBoxDescent);
        cx += tw;
      });
    });
    c.restore();
    if (this.log && fadeOut > 0.35 && t >= from - 0.04 && minX < maxX) {
      this.note(`caption "${lines.map((l) => l.map((k) => k.s).join(' ')).join(' / ')}"`, [minX, minY, maxX, maxY], [0, 0, 1280, 800]);
    }
  },

  signoffCard(o, t) {
    const { at, x, y, logo, name = 'DeskDeck', url = 'github.com/raghavsatyadev/DeskDeck', note = 'free, open source' } = o;
    const u = smooth((t - at) / 0.55);
    if (u < 0.005) return;
    const c = this.c, padX = 24, padY = 24, iconS = 56, gap = 18, nameSz = 31, urlSz = 26, subGap = 8;

    c.save();
    c.font = `680 ${nameSz}px G,sans-serif`;
    const mName = c.measureText(name);
    c.font = `500 ${urlSz}px G,sans-serif`;
    const subLine = `${url} · ${note}`, mSub = c.measureText(subLine);
    const textW = Math.max(mName.width, mSub.width);
    const textH = (mName.actualBoundingBoxAscent + mName.actualBoundingBoxDescent) + subGap + (mSub.actualBoundingBoxAscent + mSub.actualBoundingBoxDescent);
    const cardW = padX * 2 + iconS + gap + textW, cardH = padY * 2 + Math.max(iconS, textH);
    const bx = x - cardW * 0.5, by = y - cardH * 0.5;

    c.globalAlpha = u;
    c.save();
    c.shadowColor = dark ? 'rgba(0,0,0,0.62)' : 'rgba(20,28,48,0.18)';
    c.shadowBlur = 28; c.shadowOffsetY = 10;
    c.fillStyle = dark ? 'rgba(18,21,34,0.86)' : 'rgba(246,248,253,0.92)';
    c.beginPath(); c.roundRect(bx, by, cardW, cardH, 20); c.fill();
    c.restore();

    c.strokeStyle = dark ? 'rgba(196,182,255,0.28)' : 'rgba(86,54,176,0.22)';
    c.lineWidth = 1.4;
    c.beginPath(); c.roundRect(bx + 0.7, by + 0.7, cardW - 1.4, cardH - 1.4, 19.5); c.stroke();

    const ix = bx + padX, iy = by + (cardH - iconS) * 0.5;
    if (logo && IMG[logo]) {
      c.save(); c.beginPath(); c.roundRect(ix, iy, iconS, iconS, 13); c.clip();
      c.drawImage(IMG[logo], ix, iy, iconS, iconS); c.restore();
    }
    const tx = ix + iconS + gap, blockTop = by + (cardH - textH) * 0.5;
    const nameBase = blockTop + mName.actualBoundingBoxAscent;
    const subBase = nameBase + mName.actualBoundingBoxDescent + subGap + mSub.actualBoundingBoxAscent;
    c.fillStyle = dark ? '#f5f6fc' : '#111827';
    c.font = `680 ${nameSz}px G,sans-serif`;
    c.fillText(name, tx, nameBase);
    c.fillStyle = dark ? '#c4b5fd' : '#4c2fa0';
    c.font = `500 ${urlSz}px G,sans-serif`;
    c.fillText(subLine, tx, subBase);
    c.restore();

    if (this.log && u > 0.98) {
      const inkBox = [ix, Math.min(iy, blockTop), tx + textW, Math.max(iy + iconS, blockTop + textH)];
      this.note('signoff plaque', inkBox, [bx, by, bx + cardW, by + cardH]);
      this.note('signoff frame margin', [bx, by, bx + cardW, by + cardH], [0, 0, 1280, 800]);
    }
  },
});

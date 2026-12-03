/* Crater Keep — drawing the world: layers, the aim line, weather and screen effects. */
(function (CK) {
  'use strict';
  const { clamp, lerp, rgba, circle } = CK.util;
  const C = CK.C;
  const D = CK.data;
  const G = CK.Game.prototype;

  function label(ctx, str, x, y, color, size) {
    ctx.font = '900 ' + size + 'px ' + CK.FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.24);
    ctx.strokeStyle = 'rgba(10,8,22,0.9)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const frac = (v) => v - Math.floor(v);

  /* `scale` = canvas pixels per stage unit (window fit x device pixel ratio). */
  G.resize = function (scale) {
    this.viewScale = scale;
    this.canvas.width = Math.round(C.W * scale);
    this.canvas.height = Math.round(C.H * scale);
    this.bg.resize(scale);
  };

  G.render = function () {
    const ctx = this.ctx, s = this.viewScale, t = this.time, pal = this.pal;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.bg.draw(ctx, this.shakeX * 0.35, this.shakeY * 0.35);

    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);
    this.terrain.draw(ctx, s, pal);
    CK.art.drawKeep(ctx, this, pal);
    for (const tw of this.towers) CK.art.drawTower(ctx, tw, t, tw.y);
    if (this.boss) this.boss.draw(ctx);
    const en = this.enemies;
    for (let i = 0; i < en.length; i++) if (en[i].alive) CK.art.drawEnemy(ctx, en[i], this);
    this.terrain.drawWater(ctx, t, pal);
    this.terrain.drawFire(ctx, t);
    for (const fx of this.effects) fx.draw(ctx, t);
    for (const sh of this.eshots) CK.art.drawEShot(ctx, sh, t);
    for (const sh of this.shells) CK.art.drawShell(ctx, sh, t);
    this.particles.drawSolid(ctx);
    this.particles.drawGlow(ctx);
    for (let i = 0; i < en.length; i++) if (en[i].alive) CK.art.drawEnemyOverlay(ctx, en[i]);
    if (this.boss) this.boss.drawOverlay(ctx);
    this.drawTowerHover(ctx);
    this.drawRain(ctx);
    ctx.restore();

    this.drawFog(ctx);
    const acting = this.canAct();
    this.preview = acting ? this.computePreview() : null;
    if (acting && !this.recycleMode) this.drawAim(ctx);
    this.particles.drawTexts(ctx);
    this.particles.drawBits(ctx);
    this.drawScreenFx(ctx);
    if (acting) this.drawCursor(ctx);
  };

  /* ------------------------------------------------------------------ aim line */
  G.drawAim = function (ctx) {
    const pv = this.preview;
    const cn = this.cannon;
    const pts = pv.pts, n = pts.length / 2;
    const col = pv.pod ? D.TOWERS[pv.pod].color : this.over.active ? '#ff9a5c' : pv.am.color;
    const ready = !!pv.pod || cn.reload <= 0;
    const march = frac(this.realTime * 2.2) * 4;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? col : 'rgba(10,8,22,0.6)';
      for (let u = 1 + march; u < n - 1; u += 4) {
        const i = Math.floor(u), fr = u - i, f = u / n;
        let a = ready ? 1 : 0.45;
        if (!pv.land && f > 0.55) a *= 1 - (f - 0.55) / 0.45;
        if (a <= 0.03) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(lerp(pts[i * 2], pts[i * 2 + 2], fr), lerp(pts[i * 2 + 1], pts[i * 2 + 3], fr), 3.7 - 1.4 * f + (pass ? 0 : 1.7), 0, 6.283);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    const land = pv.land;
    if (!land || land.bad) return;
    if (pv.pod) {
      this.drawPodMarker(ctx, land, pv.pod);
      return;
    }
    ctx.lineWidth = 2.5;
    if (this.mods.landMarker && pv.am.r > 0) {
      const r = pv.am.r * this.mods.radius * (this.over.active ? 1.2 : 1);
      ctx.strokeStyle = rgba(col, 0.85);
      ctx.fillStyle = rgba(col, 0.08);
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -this.realTime * 24;
      circle(ctx, land.x, land.y, r);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = 'rgba(10,8,22,0.7)';
    ctx.lineWidth = 5;
    circle(ctx, land.x, land.y, 6);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  /* Where a tower pod will land, and what will happen when it does. */
  G.drawPodMarker = function (ctx, land, type) {
    const v = this.podVerdict(land.x, type);
    const def = D.TOWERS[type];
    const t = this.realTime;
    const col = !v.ok ? '#ff5a4a' : v.kind === 'merge' ? '#ffcf4d' : '#7dff8a';
    let top = land.y - 104;
    if (v.ok) {
      const merge = v.kind === 'merge';
      const tx = merge ? v.target.x : land.x;
      const ty = this.terrain.heightAt(tx);
      const lvl = merge ? Math.min(3, v.target.level + (v.target.merge + 1 >= v.target.level ? 1 : 0)) : 1;
      CK.art.rangeRing(ctx, tx, ty - 26, def.range[lvl - 1], def.color, t, 0.8);
      if (!merge) {
        ctx.globalAlpha = 0.6;
        CK.art.drawTower(ctx, { x: tx, type, level: 1, born: 1, bump: 0, jam: 0, zap: 0, aim: -0.9, ready: true }, t, ty);
        ctx.globalAlpha = 1;
      }
      top = ty - 112;
    }
    ctx.strokeStyle = 'rgba(10,8,22,0.7)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, 24, 8, 0, 0, 6.283);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.stroke();
    label(ctx, v.ok ? v.label : v.msg.toUpperCase(), clamp(land.x, 200, C.W - 170), Math.max(96, top), col, 17);
  };

  G.drawTowerHover = function (ctx) {
    const t = this.realTime;
    if (this.recycleMode) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 7);
      for (const tw of this.towers) {
        ctx.strokeStyle = rgba('#ff8a7a', 0.45 + 0.4 * pulse);
        ctx.lineWidth = 3;
        ctx.setLineDash([9, 7]);
        ctx.lineDashOffset = -t * 26;
        circle(ctx, tw.x, tw.y - 34, 46);
        ctx.stroke();
        ctx.setLineDash([]);
        label(ctx, '+' + Math.floor(tw.spent * 0.6), clamp(tw.x, 150, C.W - 150), tw.y - 96, '#ffcf4d', 16);
      }
      label(ctx, (this.pointer.touch ? 'TAP' : 'CLICK') + ' A TOWER TO RECYCLE IT', C.W / 2, 150, '#ff9a8a', 20);
      return;
    }
    const tw = this.hoverTower;
    if (!tw) return;
    CK.art.rangeRing(ctx, tw.x, tw.y - 26, tw.stat('range'), tw.def.color, t, 0.7);
    const name = tw.def.name.toUpperCase() + '  L' + tw.level + (tw.level < 3 && tw.merge > 0 ? '  (' + tw.merge + '/' + tw.level + ')' : '');
    label(ctx, name, clamp(tw.x, 150, C.W - 150), tw.y - 122, tw.def.color, 16);
    label(ctx, 'X: recycle for ' + Math.floor(tw.spent * 0.6), clamp(tw.x, 150, C.W - 150), tw.y - 102, '#e8ecff', 13);
  };

  /* Custom crosshair. The ring refills as the cannon reloads. */
  G.drawCursor = function (ctx) {
    const p = this.pointer, cn = this.cannon;
    if (p.overUi || (p.touch && !p.down)) return;
    const col = cn.pod ? D.TOWERS[cn.pod].color : cn.slots[cn.sel].def.color;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(10,8,22,0.75)';
    ctx.lineWidth = 6;
    circle(ctx, p.x, p.y, 13);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    const k = cn.reload > 0 ? clamp(1 - cn.reload / cn.reloadMax, 0, 1) : 1;
    ctx.strokeStyle = k >= 1 ? col : '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, -Math.PI / 2, -Math.PI / 2 + k * 6.283);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,8,22,0.75)';
    circle(ctx, p.x, p.y, 4);
    ctx.fill();
    ctx.fillStyle = k >= 1 ? col : '#ffffff';
    circle(ctx, p.x, p.y, 2.4);
    ctx.fill();
  };

  /* ------------------------------------------------------------------ weather */
  G.drawRain = function (ctx) {
    const k = this.rainK;
    if (k <= 0.01) return;
    const t = this.realTime, w = this.wind;
    ctx.strokeStyle = rgba('#d6ecff', 0.34 * k);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const n = Math.round(110 * k);
    for (let i = 0; i < n; i++) {
      const h1 = frac(Math.sin(i * 12.9898) * 43758.5453), h2 = frac(Math.sin(i * 78.233) * 12543.21);
      const y = ((h2 * 1000 + t * (1300 + h1 * 500)) % 1000) - 60;
      const x = h1 * (C.W + 500) - 250 + w * 300 * (y / C.H);
      ctx.moveTo(x, y);
      ctx.lineTo(x - w * 9, y - 28);
    }
    ctx.stroke();
  };

  /* Deep Fog: a low-resolution fog layer with soft holes punched by anything that gives off light. */
  G.drawFog = function (ctx) {
    const k = this.fogK;
    if (k <= 0.01) return;
    const FW = 320, FH = 180, s = FW / C.W;
    if (!this.fogCv) {
      this.fogCv = document.createElement('canvas');
      this.fogCv.width = FW;
      this.fogCv.height = FH;
      this.fogCtx = this.fogCv.getContext('2d');
    }
    const f = this.fogCtx;
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, FW, FH);
    f.fillStyle = rgba(CK.util.mix(this.pal.fog, '#1a2030', 0.55), 0.93 * k);
    f.fillRect(0, 0, FW, FH);
    f.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const gr = f.createRadialGradient(x * s, y * s, r * s * 0.2, x * s, y * s, r * s);
      gr.addColorStop(0, 'rgba(0,0,0,' + a + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = gr;
      f.fillRect((x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s);
    };
    hole(150, 480, 460, 1);
    for (const tw of this.towers) hole(tw.x, tw.y - 30, tw.type === 'beacon' ? tw.stat('range') * 1.35 : 170, 0.95);
    for (const l of this.lights) hole(l.x, l.y, l.r, Math.min(1, l.t / l.max * 1.6));
    for (const sh of this.shells) hole(sh.x, sh.y, 100, 0.85);
    for (const sh of this.eshots) hole(sh.x, sh.y, 70, 0.8);
    for (const fx of this.effects) if (fx.x !== undefined) hole(fx.x, fx.y === undefined ? this.terrain.heightAt(fx.x) : fx.y, 200, 0.9);
    if (this.boss) hole(this.boss.x, this.boss.y - 90, 150, 0.5);
    if (this.terrain.anyFire) {
      const T = this.terrain;
      for (let i = 0; i < T.n; i += 10) if (T.fire[i] > 0.1) hole(i * T.step, T.h[i] - 10, 130, 0.9);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fogCv, 0, 0, C.W, C.H);
  };

  /* Screen-edge tints: damage, frenzy, low health, overdrive, slow motion. */
  G.drawScreenFx = function (ctx) {
    if (!this.vigCv) {
      const cv = this.vigCv = document.createElement('canvas');
      cv.width = 320;
      cv.height = 180;
      const g = cv.getContext('2d');
      const gr = g.createRadialGradient(160, 90, 70, 160, 90, 196);
      gr.addColorStop(0, 'rgba(255,48,32,0)');
      gr.addColorStop(0.6, 'rgba(255,48,32,0.14)');
      gr.addColorStop(1, 'rgba(255,48,32,0.9)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 320, 180);
    }
    const rt = this.realTime;
    if (this.cannon.pod && this.canAct()) {
      ctx.fillStyle = 'rgba(40,70,140,0.13)';
      ctx.fillRect(0, 0, C.W, C.H);
    }
    if (this.over.active) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.2 + 0.06 * Math.sin(rt * 14);
      ctx.drawImage(this.vigCv, 0, 0, C.W, C.H);
      ctx.globalCompositeOperation = 'source-over';
    }
    let a = 0;
    if (this.keep.flash > 0) a = Math.max(a, this.keep.flash * 2.2);
    if (this.frenzyK > 0) a = Math.max(a, this.frenzyK * (0.3 + 0.1 * Math.sin(rt * 4)));
    const low = this.keep.hp / this.keep.maxHp;
    if (low < 0.3 && low > 0 && this.canAct()) a = Math.max(a, (0.3 - low) / 0.3 * (0.4 + 0.2 * Math.sin(rt * 6)));
    if (a > 0.01) {
      ctx.globalAlpha = Math.min(0.9, a);
      ctx.drawImage(this.vigCv, 0, 0, C.W, C.H);
    }
    ctx.globalAlpha = 1;
  };
})(window.CK = window.CK || {});

/* Crater Keep — vector art for the Keep, the cannon, shells and towers. Everything is drawn with
   canvas paths (no image files), so it stays crisp at any size. */
(function (CK) {
  'use strict';
  const { clamp, lerp, rgba, shade, TAU, roundRect, circle, poly, line } = CK.util;
  const C = CK.C;
  const OUT = '#12122a';

  const art = {};

  /* ------------------------------------------------------------------ the Keep */
  const CRACKS = [
    [150, 468, 163, 492, 152, 514, 167, 542],
    [58, 520, 73, 548, 63, 571, 80, 600],
    [97, 328, 88, 356, 101, 380, 92, 404],
    [191, 498, 177, 526, 189, 557, 175, 584]
  ];

  art.drawKeep = function (ctx, game, pal) {
    const keep = game.keep;
    const frac = clamp(keep.hp / keep.maxHp, 0, 1);
    const t = game.realTime;
    const st = pal.stone, hi = pal.stoneHi, lo = pal.stoneLo;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    /* tall tower */
    ctx.fillStyle = st;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    poly(ctx, [36, 442, 44, 300, 124, 300, 132, 442]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(hi, 0.6);
    poly(ctx, [104, 301, 123, 301, 131, 441, 110, 441]);
    ctx.fill();
    ctx.strokeStyle = rgba(lo, 0.55);
    ctx.lineWidth = 2;
    for (let y = 326, r = 0; y < 440; y += 26, r++) {
      line(ctx, 41, y, 127, y);
      for (let x = 52 + (r % 2) * 16; x < 122; x += 32) line(ctx, x, y, x, y + 26);
    }
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    ctx.fillStyle = shade(st, 0.08);
    roundRect(ctx, 31, 282, 106, 22, 4);
    ctx.fill();
    ctx.stroke();
    /* roof */
    ctx.fillStyle = pal.roof;
    poly(ctx, [24, 284, 84, 196, 144, 284]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(pal.roofHi, 0.85);
    poly(ctx, [84, 199, 141, 282, 104, 282]);
    ctx.fill();
    /* flag: it streams with the wind */
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 4;
    line(ctx, 84, 198, 84, 144);
    const w = game.windVis || 0;
    const dir = w >= 0 ? 1 : -1;
    const str = Math.min(1, Math.abs(w) * 2.4 + 0.12);
    const topPts = [], botPts = [];
    for (let i = 0; i <= 5; i++) {
      const x = 84 + dir * i * 9.5 * (0.45 + 0.55 * str);
      const y = 148 + Math.sin(t * (4 + str * 9) - i * 0.9) * (1 + i * 0.9) * (0.4 + str) + (1 - str) * i * 5;
      topPts.push(x, y);
      botPts.push(x, y + 18 - i * 0.8);
    }
    ctx.beginPath();
    ctx.moveTo(topPts[0], topPts[1]);
    for (let i = 2; i < topPts.length; i += 2) ctx.lineTo(topPts[i], topPts[i + 1]);
    for (let i = botPts.length - 2; i >= 0; i -= 2) ctx.lineTo(botPts[i], botPts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = '#ffc94d';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();

    /* main bastion */
    ctx.lineWidth = 3;
    ctx.fillStyle = st;
    poly(ctx, [12, 613, 20, 442, 206, 442, 212, 613]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(hi, 0.6);
    poly(ctx, [186, 443, 205, 443, 211, 612, 190, 612]);
    ctx.fill();
    ctx.fillStyle = rgba(lo, 0.35);
    poly(ctx, [13, 612, 21, 443, 40, 443, 34, 612]);
    ctx.fill();
    ctx.strokeStyle = rgba(lo, 0.55);
    ctx.lineWidth = 2;
    for (let y = 470, r = 0; y < 610; y += 28, r++) {
      const f = (y - 442) / 171;
      const xl = lerp(20, 12, f) + 3, xr = lerp(206, 212, f) - 3;
      line(ctx, xl, y, xr, y);
      for (let x = xl + 14 + (r % 2) * 18; x < xr - 6; x += 36) line(ctx, x, y, x, Math.min(611, y + 28));
    }
    /* battlements */
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    for (let x = 22; x < 150; x += 33) {
      ctx.fillStyle = st;
      roundRect(ctx, x, 422, 21, 22, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba(hi, 0.5);
      ctx.fillRect(x + 13, 424, 6, 17);
    }
    /* gate */
    ctx.fillStyle = '#17121f';
    ctx.beginPath();
    ctx.moveTo(96, 612);
    ctx.lineTo(96, 574);
    ctx.arc(120, 574, 24, Math.PI, 0);
    ctx.lineTo(144, 612);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const glowA = 0.5 + 0.12 * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 11.1);
    ctx.fillStyle = rgba('#ffb04a', glowA * frac + 0.1);
    ctx.beginPath();
    ctx.moveTo(102, 612);
    ctx.lineTo(102, 576);
    ctx.arc(120, 576, 18, Math.PI, 0);
    ctx.lineTo(138, 612);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#17121f', 0.9);
    ctx.lineWidth = 3;
    for (let x = 108; x <= 132; x += 8) line(ctx, x, 560, x, 612);
    line(ctx, 100, 586, 140, 586);
    /* windows */
    const wins = [[84, 340], [84, 396], [56, 506], [168, 506]];
    for (let i = 0; i < wins.length; i++) {
      const wx = wins[i][0], wy = wins[i][1];
      ctx.fillStyle = '#17121f';
      roundRect(ctx, wx - 7, wy - 15, 14, 30, 7);
      ctx.fill();
      ctx.fillStyle = rgba('#ffd98a', (0.75 + 0.2 * Math.sin(t * 4 + i * 2.1)) * (0.35 + 0.65 * frac));
      roundRect(ctx, wx - 4.5, wy - 12, 9, 24, 4.5);
      ctx.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < wins.length; i++) CK.glow(ctx, wins[i][0], wins[i][1], 34, '#ffb04a', 0.3 * (0.4 + 0.6 * frac));
    CK.glow(ctx, 120, 592, 50, '#ffb04a', 0.28 * (0.4 + 0.6 * frac));
    ctx.restore();

    /* battle damage */
    ctx.strokeStyle = rgba('#120e1c', 0.85);
    ctx.lineWidth = 3;
    const shown = frac < 0.25 ? 4 : frac < 0.45 ? 3 : frac < 0.65 ? 2 : frac < 0.85 ? 1 : 0;
    for (let c = 0; c < shown; c++) {
      const p = CRACKS[c];
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.stroke();
    }
    if (keep.flash > 0) {
      ctx.fillStyle = rgba('#ff6a4a', Math.min(0.6, keep.flash * 2.2));
      poly(ctx, [12, 613, 20, 442, 36, 442, 44, 300, 124, 300, 132, 442, 206, 442, 212, 613]);
      ctx.fill();
    }

    /* gun platform */
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    ctx.fillStyle = lo;
    poly(ctx, [154, 444, 158, 414, 216, 414, 222, 426, 212, 444]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(hi, 0.35);
    ctx.fillRect(160, 416, 54, 5);
    art.drawCannon(ctx, game);
  };

  art.drawCannon = function (ctx, game) {
    const cn = game.cannon;
    const od = game.over.active;
    const rc = cn.recoil * 17;
    const col = cn.pod ? CK.data.TOWERS[cn.pod].color : cn.slots[cn.sel].def.color;
    ctx.save();
    ctx.translate(C.CANNON_X, C.CANNON_Y);
    ctx.rotate(cn.angle);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    ctx.fillStyle = od ? '#6a3a2c' : '#2c3150';
    roundRect(ctx, -10 - rc, -10, C.BARREL + 8, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = od ? '#ff9a5c' : '#59628e';
    roundRect(ctx, -6 - rc, -7.5, C.BARREL - 4, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#1b1f36';
    roundRect(ctx, C.BARREL - 13 - rc, -12.5, 13, 25, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(C.BARREL - 24 - rc, -10, 5, 20);
    ctx.restore();
    /* housing */
    ctx.fillStyle = '#3b4166';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    circle(ctx, C.CANNON_X, C.CANNON_Y, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#59628e';
    ctx.beginPath();
    ctx.arc(C.CANNON_X, C.CANNON_Y, 15, Math.PI * 1.05, Math.PI * 1.75);
    ctx.arc(C.CANNON_X, C.CANNON_Y, 10, Math.PI * 1.75, Math.PI * 1.05, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    circle(ctx, C.CANNON_X, C.CANNON_Y, 6.5);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    if (od || cn.flashT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mx = C.CANNON_X + Math.cos(cn.angle) * (C.BARREL - rc);
      const my = C.CANNON_Y + Math.sin(cn.angle) * (C.BARREL - rc);
      if (cn.flashT > 0) CK.glow(ctx, mx, my, 70 * (cn.flashT / 0.09), '#ffe9a8', 0.9);
      if (od) CK.glow(ctx, C.CANNON_X, C.CANNON_Y, 60 + Math.sin(game.realTime * 20) * 6, '#ff8a3c', 0.5);
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------ shells */
  function drawTrail(ctx, s, color, width) {
    const tr = s.trail;
    const n = tr.length;
    if (n < 4) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 2; i < n; i += 2) {
      const f = i / n;
      ctx.globalAlpha = f * 0.55;
      ctx.lineWidth = Math.max(1, width * f);
      ctx.beginPath();
      ctx.moveTo(tr[i - 2], tr[i - 1]);
      ctx.lineTo(tr[i], tr[i + 1]);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = width;
    ctx.moveTo(tr[n - 2], tr[n - 1]);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.restore();
  }

  art.drawShell = function (ctx, s, t) {
    const def = s.ammo;
    const col = def.color;
    const sc = s.scale || 1;
    if (!s.icon) {
      drawTrail(ctx, s, col, (def.trail || 6) * sc);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, s.x, s.y, (def.glow || 24) * sc, col, 0.7);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.scale(sc, sc);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    switch (def.shape) {
      case 'driller':
        ctx.fillStyle = '#3a3f5c';
        roundRect(ctx, -13, -5.5, 18, 11, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        poly(ctx, [5, -6.5, 19, 0, 5, 6.5]);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = rgba('#fff0d0', 0.8);
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const o = ((t * 30 + i * 5) % 14);
          line(ctx, 5 + o, -6 + o * 0.42, 5 + o, 6 - o * 0.42);
        }
        break;
      case 'mound':
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU + t * 5, r = 9 + (i % 2) * 3;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = shade(col, 0.3);
        circle(ctx, -2, -3, 3);
        ctx.fill();
        break;
      case 'cluster':
        ctx.fillStyle = '#3a3f5c';
        roundRect(ctx, -12, -8, 24, 16, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillRect(-6, -7, 4, 14);
        ctx.fillRect(2, -7, 4, 14);
        break;
      case 'bomblet':
        ctx.fillStyle = col;
        circle(ctx, 0, 0, 5.5);
        ctx.fill();
        ctx.stroke();
        break;
      case 'fire':
        ctx.fillStyle = '#9a4a2c';
        circle(ctx, 0, 0, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd24a';
        poly(ctx, [-7, -4, -17 - Math.sin(t * 30) * 3, 0, -7, 4]);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.fillRect(-3, -9, 5, 18);
        break;
      case 'well':
        ctx.fillStyle = '#160c26';
        circle(ctx, 0, 0, 9);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 5, t * 6, 0, TAU);
        ctx.stroke();
        break;
      case 'frost':
        ctx.fillStyle = col;
        poly(ctx, [13, 0, 0, -8, -11, 0, 0, 8]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        poly(ctx, [7, 0, 0, -4, -4, 0, 0, 4]);
        ctx.fill();
        break;
      case 'arc':
        ctx.fillStyle = '#3a3f5c';
        circle(ctx, 0, 0, 9);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-5, -4);
        ctx.lineTo(1, -1);
        ctx.lineTo(-2, 1);
        ctx.lineTo(5, 4);
        ctx.stroke();
        break;
      case 'bouncer':
        ctx.fillStyle = col;
        circle(ctx, 0, 0, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1f6a45';
        ctx.fillRect(-2, -8.5, 4, 17);
        break;
      case 'flare':
        ctx.fillStyle = '#3a3f5c';
        poly(ctx, [14, 0, 2, -6, -12, -4, -12, 4, 2, 6]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = (Math.floor(t * 12) % 2) ? '#ffffff' : col;
        circle(ctx, -2, 0, 3.5);
        ctx.fill();
        break;
      case 'meteor':
        ctx.fillStyle = '#ffe9a8';
        circle(ctx, 0, 0, 15);
        ctx.fill();
        ctx.fillStyle = '#ff8a3c';
        poly(ctx, [-10, -12, -62, 0, -10, 12]);
        ctx.fill();
        break;
      case 'shard':
        ctx.fillStyle = col;
        poly(ctx, [7, 0, -5, -3, -5, 3]);
        ctx.fill();
        break;
      case 'pod': {
        const tc = CK.data.TOWERS[s.pod].color;
        ctx.rotate(t * 7);
        ctx.fillStyle = '#c9cfe2';
        roundRect(ctx, -13, -10, 26, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = tc;
        ctx.fillRect(-4, -9.5, 8, 19);
        ctx.fillStyle = '#3a3f5c';
        circle(ctx, 0, 0, 3.5);
        ctx.fill();
        break;
      }
      default:
        /* mortar */
        ctx.fillStyle = '#3a3f5c';
        poly(ctx, [-11, -5, -15, -9, -8, -5]);
        ctx.fill();
        poly(ctx, [-11, 5, -15, 9, -8, 5]);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-10, -5.5);
        ctx.lineTo(4, -5.5);
        ctx.quadraticCurveTo(14, -4, 15, 0);
        ctx.quadraticCurveTo(14, 4, 4, 5.5);
        ctx.lineTo(-10, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.55);
        ctx.fillRect(-7, -4, 12, 2.4);
    }
    ctx.restore();
  };

  /* Enemy bombs, shells and rockets are always red-hot so they read as threats. */
  art.drawEShot = function (ctx, s, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    CK.glow(ctx, s.x, s.y, 20, '#ff4a3c', 0.65);
    ctx.restore();
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    if (s.kind === 'bomb') {
      ctx.fillStyle = '#23263a';
      circle(ctx, 0, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = (Math.floor(t * 10) % 2) ? '#ff4a3c' : '#ffd24a';
      circle(ctx, 0, -1, 2.6);
      ctx.fill();
    } else if (s.kind === 'beam') {
      /* drawn by the boss itself */
    } else {
      ctx.rotate(Math.atan2(s.vy, s.vx));
      ctx.fillStyle = '#ff8a3c';
      poly(ctx, [-8, -3.5, -20 - Math.sin(t * 40) * 3, 0, -8, 3.5]);
      ctx.fill();
      ctx.fillStyle = '#2a2d44';
      roundRect(ctx, -9, -5, 18, 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff4a3c';
      ctx.fillRect(1, -4.5, 3, 9);
    }
    ctx.restore();
  };

  /* ------------------------------------------------------------------ towers */
  function towerBase(ctx, w, col) {
    ctx.fillStyle = '#2a2e48';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.5;
    poly(ctx, [-w, 2, -w + 5, -10, w - 5, -10, w, 2]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(-w + 6, -7, (w - 6) * 2, 2.5);
  }

  function pips(ctx, level, y) {
    for (let i = 0; i < level; i++) {
      const x = (i - (level - 1) / 2) * 9;
      ctx.fillStyle = '#ffcf4d';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 1.5;
      poly(ctx, [x, y - 4, x + 4, y, x, y + 4, x - 4, y]);
      ctx.fill();
      ctx.stroke();
    }
  }

  const towerArt = {
    tesla(ctx, tw, t) {
      const col = '#fff36b';
      towerBase(ctx, 15, col);
      ctx.fillStyle = '#3a3f5c';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      poly(ctx, [-4, -10, -3, -44, 3, -44, 4, -10]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e09a4a';
      for (let i = 0; i < 3; i++) {
        const y = -18 - i * 9, w = 12 - i * 2;
        roundRect(ctx, -w, y - 3, w * 2, 6, 3);
        ctx.fill();
        ctx.stroke();
      }
      const pulse = 0.5 + 0.5 * Math.sin(t * 9 + tw.x);
      ctx.fillStyle = tw.zap > 0 ? '#ffffff' : col;
      circle(ctx, 0, -50, 7 + tw.zap * 14);
      ctx.fill();
      ctx.stroke();
      if (tw.icon) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, 0, -50, 22 + pulse * 6 + tw.zap * 60, col, 0.5 + tw.zap * 2);
      ctx.restore();
    },
    flak(ctx, tw, t) {
      const col = '#ff9d4a';
      towerBase(ctx, 17, col);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.save();
      ctx.translate(0, -18);
      ctx.rotate(tw.aim);
      const kick = tw.zap * 6;
      ctx.fillStyle = '#23263a';
      roundRect(ctx, 2 - kick, -8, 26, 5, 2);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, 2 - kick, 3, 26, 5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#4a5078';
      circle(ctx, 0, -18, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      circle(ctx, 0, -18, 4);
      ctx.fill();
      if (tw.zap > 0.4) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        CK.glow(ctx, Math.cos(tw.aim) * 30, -18 + Math.sin(tw.aim) * 30, 20, '#ffd9a0', 0.9);
        ctx.restore();
      }
    },
    cryo(ctx, tw, t) {
      const col = '#8fe3ff';
      towerBase(ctx, 15, col);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#d6f4ff';
      roundRect(ctx, -9, -42, 18, 33, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(-8, -30, 16, 5);
      ctx.fillRect(-8, -20, 16, 5);
      ctx.fillStyle = '#3a3f5c';
      roundRect(ctx, -6, -48, 12, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.7);
      ctx.fillRect(-6, -39, 3, 26);
      if (tw.icon) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, 0, -26, 26 + Math.sin(t * 3 + tw.x) * 4, col, 0.3);
      ctx.restore();
    },
    bumper(ctx, tw, t) {
      const col = '#7dffb0';
      const ext = tw.zap * 30;
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#2a2e48';
      roundRect(ctx, -22, -5, 44, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#c9cfe2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const top = -11 - ext;
      for (let i = 0; i <= 4; i++) {
        const y = lerp(-5, top, i / 4), x = (i % 2 ? 9 : -9);
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i === 4 ? 0 : x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = tw.ready ? col : '#5a6a66';
      roundRect(ctx, -20, top - 6, 40, 7, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f6a45';
      poly(ctx, [-4, top - 4.5, 4, top - 2.5, -4, top - 0.5]);
      ctx.fill();
    },
    beacon(ctx, tw, t) {
      const col = '#ff5fa8';
      towerBase(ctx, 13, col);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#3a3f5c';
      poly(ctx, [-3, -10, -2, -56, 2, -56, 3, -10]);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 2;
      line(ctx, -10, -10, 0, -34);
      line(ctx, 10, -10, 0, -34);
      ctx.lineWidth = 2.5;
      const a = t * 1.7 + tw.x;
      ctx.save();
      ctx.translate(0, -62);
      ctx.fillStyle = '#23263a';
      roundRect(ctx, -11, -8, 22, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      circle(ctx, Math.cos(a) * 5, 0, 5);
      ctx.fill();
      ctx.restore();
      if (tw.icon) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, 0, -62, 30 + Math.sin(t * 4) * 5, col, 0.55);
      ctx.restore();
    }
  };

  art.drawTower = function (ctx, tw, t, y) {
    ctx.save();
    ctx.translate(tw.x, y);
    const b = Math.min(1, tw.born / 0.5);
    const sc = (1 + (tw.level - 1) * 0.1) * (0.3 + 0.7 * CK.util.ease.outBack(b)) * (1 + tw.bump * 0.25);
    ctx.scale(sc, sc * (0.4 + 0.6 * b));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (tw.jam > 0) ctx.globalAlpha = 0.55;
    towerArt[tw.type](ctx, tw, t);
    ctx.globalAlpha = 1;
    pips(ctx, tw.level, 9);
    if (tw.jam > 0 && Math.floor(t * 6) % 2) {
      ctx.strokeStyle = '#ff5a4a';
      ctx.lineWidth = 4;
      line(ctx, -8, -78, 8, -62);
      line(ctx, 8, -78, -8, -62);
    }
    ctx.restore();
  };

  /* A small tower drawing for buttons and cards. */
  /* how each tower is framed inside a square icon: [x, baseline y, units that span the box] */
  const ICON_FIT = {
    tesla: [0.5, 0.93, 64], flak: [0.44, 0.86, 50], cryo: [0.5, 0.92, 57], bumper: [0.5, 0.7, 50], beacon: [0.5, 0.95, 78]
  };
  art.towerIcon = function (ctx, type, size) {
    const fit = ICON_FIT[type];
    ctx.save();
    ctx.translate(size * fit[0], size * fit[1]);
    const s = size / fit[2];
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    towerArt[type](ctx, { x: 0, zap: 0, aim: -0.7, ready: true, level: 1, icon: true }, 0.4);
    ctx.restore();
  };

  art.rangeRing = function (ctx, x, y, r, color, t, alpha) {
    ctx.save();
    ctx.strokeStyle = rgba(color, alpha === undefined ? 0.7 : alpha);
    ctx.fillStyle = rgba(color, 0.06);
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 20;
    circle(ctx, x, y, r);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  art.OUT = OUT;
  CK.art = art;
})(window.CK = window.CK || {});

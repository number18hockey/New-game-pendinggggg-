/* Crater Keep — vector art for the Clanker horde. Every enemy has its own silhouette and its own
   accent colour so you can tell what is coming at a glance. */
(function (CK) {
  'use strict';
  const { clamp, lerp, rgba, mix, TAU, roundRect, circle, poly, line } = CK.util;
  const art = CK.art;
  const OUT = '#0b0d1a';

  function scheme(accent, body, hi) {
    return { body: body || '#3f4666', hi: hi || '#737da6', dark: '#1d2138', metal: '#bcc5db', out: OUT, accent, cream: '#f4ead2', white: false };
  }
  const SCHEMES = {
    clanker: scheme('#ffc857'),
    scuttler: scheme('#ff5d5d', '#4d3c5c', '#86709a'),
    ram: scheme('#7fe7ff', '#3a4a68', '#6c84ae'),
    sapper: scheme('#ff7a3d', '#2e3148', '#5c6184'),
    gasbag: scheme('#ef5350', '#3f4666', '#737da6'),
    dart: scheme('#ff5fd2', '#3c3760', '#8076b0'),
    crawler: scheme('#9dff6a', '#3b4d4b', '#688680'),
    burrower: scheme('#ffb04a', '#4d4238', '#887664'),
    nester: scheme('#c79bff', '#413c6a', '#746ca8'),
    brute: scheme('#ff6b4a', '#4d3842', '#866470')
  };
  const WHITE = { body: '#ffffff', hi: '#ffffff', dark: '#ffffff', metal: '#ffffff', out: '#ffffff', accent: '#ffffff', cream: '#ffffff', white: true };
  const ICY = {};
  Object.keys(SCHEMES).forEach((k) => {
    const s = SCHEMES[k];
    ICY[k] = {
      body: mix(s.body, '#8fd4ff', 0.55), hi: mix(s.hi, '#e2f6ff', 0.6), dark: mix(s.dark, '#4f8fc4', 0.5),
      metal: '#e2f6ff', out: OUT, accent: mix(s.accent, '#ffffff', 0.45), cream: '#e2f6ff', white: false
    };
  });

  function eye(ctx, x, y, r, S) {
    ctx.fillStyle = rgba(S.accent, 0.28);
    circle(ctx, x, y, r * 1.8);
    ctx.fill();
    ctx.fillStyle = S.accent;
    ctx.strokeStyle = S.out;
    ctx.lineWidth = 1.8;
    circle(ctx, x, y, r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = S.out;
    circle(ctx, x - r * 0.3, y, r * 0.38);
    ctx.fill();
  }

  const enemyArt = {
    clanker(ctx, e, S) {
      const t = e.animT, atk = e.atkAnim;
      const bob = Math.abs(Math.sin(t * 7)) * 2.5;
      const sw = Math.sin(t * 7);
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 5.5;
      line(ctx, -6, -13 - bob, -6 + sw * 6, -1);
      line(ctx, 6, -13 - bob, 6 - sw * 6, -1);
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      roundRect(ctx, -14, -40 - bob, 28, 28, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      roundRect(ctx, -10, -37 - bob, 20, 6, 3);
      ctx.fill();
      ctx.fillStyle = S.dark;
      circle(ctx, 8, -18 - bob, 1.8);
      ctx.fill();
      circle(ctx, 2, -18 - bob, 1.8);
      ctx.fill();
      eye(ctx, -6, -25 - bob, 5.5, S);
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      line(ctx, 4, -40 - bob, 8, -49 - bob);
      ctx.fillStyle = S.accent;
      circle(ctx, 8, -50 - bob, 2.6);
      ctx.fill();
      ctx.save();
      ctx.translate(-9, -30 - bob);
      ctx.rotate(-0.5 + sw * 0.3 - atk * 1.5);
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 4.5;
      line(ctx, 0, 0, -11, 7);
      ctx.fillStyle = S.metal;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      roundRect(ctx, -21, 1, 11, 13, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },

    scuttler(ctx, e, S) {
      const t = e.animT;
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const ph = Math.sin(t * 16 + i * 2.1) * 3;
        ctx.beginPath();
        ctx.moveTo(-3 - i * 3, -7);
        ctx.lineTo(-8 - i * 3.5 + ph, -12);
        ctx.lineTo(-10 - i * 4 + ph, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(3 + i * 3, -7);
        ctx.lineTo(8 + i * 3.5 - ph, -12);
        ctx.lineTo(10 + i * 4 - ph, 0);
        ctx.stroke();
      }
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.quadraticCurveTo(-11, -18, 0, -18);
      ctx.quadraticCurveTo(11, -18, 12, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      ctx.beginPath();
      ctx.ellipse(1, -14, 6, 2.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(S.accent, 0.3);
      circle(ctx, -7, -9, 6);
      ctx.fill();
      ctx.fillStyle = S.accent;
      circle(ctx, -8.5, -9, 2.7);
      ctx.fill();
      circle(ctx, -3, -8, 2.2);
      ctx.fill();
    },

    ram(ctx, e, S) {
      const t = e.animT;
      const roll = -t * 5;
      for (let w = 0; w < 2; w++) {
        const wx = w ? 13 : -9;
        ctx.fillStyle = S.dark;
        ctx.strokeStyle = S.out;
        ctx.lineWidth = 2.2;
        circle(ctx, wx, -9, 9);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = S.metal;
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const a = roll + k * TAU / 3;
          line(ctx, wx, -9, wx + Math.cos(a) * 6.5, -9 + Math.sin(a) * 6.5);
        }
      }
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      poly(ctx, [-18, -14, -12, -37, 16, -37, 23, -14]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      poly(ctx, [-9, -34, 13, -34, 15, -28, -11, -28]);
      ctx.fill();
      ctx.fillStyle = rgba(S.accent, 0.3);
      roundRect(ctx, -11, -27, 18, 10, 5);
      ctx.fill();
      ctx.fillStyle = S.accent;
      roundRect(ctx, -8, -24, 12, 4, 2);
      ctx.fill();
      ctx.fillStyle = S.metal;
      ctx.strokeStyle = S.out;
      roundRect(ctx, -30, -22, 16, 7, 2);
      ctx.fill();
      ctx.stroke();
      if (e.shieldHp > 0) {
        ctx.fillStyle = e.shieldFlash > 0 ? '#ffffff' : S.metal;
        ctx.strokeStyle = S.out;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-24, -1);
        ctx.quadraticCurveTo(-38, -28, -24, -56);
        ctx.lineTo(-18, -53);
        ctx.quadraticCurveTo(-29, -28, -18, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = S.accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-26.5, -7);
        ctx.quadraticCurveTo(-38, -28, -26.5, -50);
        ctx.stroke();
      } else {
        ctx.fillStyle = S.dark;
        ctx.strokeStyle = S.out;
        ctx.lineWidth = 2;
        poly(ctx, [-24, -3, -28, -19, -22, -13, -19, -4]);
        ctx.fill();
        ctx.stroke();
      }
    },

    sapper(ctx, e, S) {
      const t = e.animT;
      const air = e.state === 'air';
      const comp = air ? -5 : Math.abs(Math.sin(t * 9)) * 4;
      const by = -25 + comp;
      ctx.strokeStyle = S.metal;
      ctx.lineWidth = 2.5;
      for (let s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(s * 5, by + 8);
        for (let i = 1; i <= 4; i++) ctx.lineTo(s * 5 + (i % 2 ? 4 : -4), lerp(by + 8, -1, i / 4));
        ctx.stroke();
      }
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 4;
      line(ctx, -10, -1, -1, -1);
      line(ctx, 1, -1, 10, -1);
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      circle(ctx, 0, by, 12.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.accent;
      ctx.fillRect(-11.5, by + 2, 23, 3.6);
      ctx.fillStyle = S.hi;
      ctx.beginPath();
      ctx.arc(0, by, 9.5, Math.PI * 1.1, Math.PI * 1.6);
      ctx.arc(0, by, 6.5, Math.PI * 1.6, Math.PI * 1.1, true);
      ctx.closePath();
      ctx.fill();
      const blink = Math.sin(t * (e.x < 560 ? 26 : 10)) > 0;
      if (blink) {
        ctx.fillStyle = rgba('#ff3b30', 0.35);
        circle(ctx, -5, by - 3, 8);
        ctx.fill();
      }
      ctx.fillStyle = S.white ? '#ffffff' : (blink ? '#ff3b30' : '#6a1a16');
      circle(ctx, -5, by - 3, 3.3);
      ctx.fill();
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(3, by - 11.5);
      ctx.quadraticCurveTo(8, by - 20, 13, by - 16);
      ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      circle(ctx, 13 + Math.sin(t * 40) * 1.2, by - 16 + Math.cos(t * 33) * 1.2, 2.6);
      ctx.fill();
    },

    gasbag(ctx, e, S) {
      const t = e.animT;
      ctx.rotate(Math.sin(t * 1.6) * 0.06);
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 1.6;
      line(ctx, -13, 3, -7, 16);
      line(ctx, 13, 3, 7, 16);
      ctx.fillStyle = S.cream;
      ctx.beginPath();
      ctx.ellipse(0, -10, 27, 21, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = S.accent;
      ctx.beginPath();
      ctx.ellipse(0, -10, 17.5, 21, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = S.cream;
      ctx.beginPath();
      ctx.ellipse(0, -10, 7.5, 21, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -10, 27, 21, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.beginPath();
      ctx.ellipse(-13, -19, 6, 3.4, -0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = S.body;
      roundRect(ctx, -9, 15, 18, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.white ? '#ffffff' : '#ffd24a';
      circle(ctx, -4, 20, 2.6);
      ctx.fill();
      ctx.strokeStyle = S.metal;
      ctx.lineWidth = 2.6;
      const pl = Math.sin(t * 30) * 7;
      line(ctx, 11.5, 20 - pl, 11.5, 20 + pl);
      ctx.fillStyle = S.dark;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      circle(ctx, 0, 30, 4.2);
      ctx.fill();
      ctx.stroke();
    },

    dart(ctx, e, S) {
      ctx.rotate(e.tiltAir || 0);
      ctx.fillStyle = S.white ? '#ffffff' : '#ff9d4a';
      poly(ctx, [8, -3, 17 + Math.sin(e.animT * 50) * 3, 0, 8, 3]);
      ctx.fill();
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2;
      poly(ctx, [-16, 0, 6, -8.5, 9, -3, 9, 3, 6, 8.5]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba(S.accent, 0.35);
      circle(ctx, -4, 0, 7);
      ctx.fill();
      ctx.fillStyle = S.accent;
      poly(ctx, [-10, 0, 2, -3.6, 2, 3.6]);
      ctx.fill();
    },

    crawler(ctx, e, S) {
      const t = e.animT;
      const rc = e.recoil || 0;
      ctx.fillStyle = S.dark;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.4;
      roundRect(ctx, -37, -18, 74, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.metal;
      for (let i = 0; i < 5; i++) {
        circle(ctx, -27 + i * 13.5, -9, 4.6);
        ctx.fill();
      }
      ctx.strokeStyle = S.hi;
      ctx.lineWidth = 2;
      const off = (t * 22) % 9;
      for (let x = -26 - off; x < 28; x += 9) {
        if (x > -30) line(ctx, x, -17, x + 3, -17);
      }
      ctx.save();
      ctx.translate(2, -38);
      ctx.rotate(-2.3);
      ctx.fillStyle = S.dark;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      roundRect(ctx, -2 - rc * 7, -5, 30, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.metal;
      roundRect(ctx, 23 - rc * 7, -6.5, 7, 13, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.4;
      poly(ctx, [-33, -18, -26, -35, 25, -35, 35, -18]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      poly(ctx, [-23, -32, 22, -32, 25, -27, -25, -27]);
      ctx.fill();
      ctx.fillStyle = rgba(S.accent, 0.3);
      roundRect(ctx, -31, -27, 14, 9, 4);
      ctx.fill();
      ctx.fillStyle = S.accent;
      roundRect(ctx, -28, -25, 8, 4.4, 2);
      ctx.fill();
      ctx.fillStyle = S.body;
      ctx.beginPath();
      ctx.arc(2, -35, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.accent;
      circle(ctx, -3, -40, 2.7);
      ctx.fill();
    },

    burrower(ctx, e, S) {
      const t = e.animT;
      const sw = Math.sin(t * 10) * 4;
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 3.6;
      line(ctx, -6, -6, -8 + sw, 0);
      line(ctx, 8, -6, 10 - sw, 0);
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      roundRect(ctx, -14, -26, 31, 21, 9.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 2;
      line(ctx, -1, -24, -1, -7);
      line(ctx, 7, -24, 7, -7);
      ctx.fillStyle = S.hi;
      roundRect(ctx, -9, -24, 22, 4, 2);
      ctx.fill();
      ctx.fillStyle = S.accent;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.2;
      poly(ctx, [-13, -27, -37, -15.5, -13, -4]);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rgba('#5a3410', 0.85);
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const o = (t * 26 + i * 8) % 24;
        const hw = 11.5 * (1 - o / 24);
        line(ctx, -13 - o, -15.5 - hw, -13 - o, -15.5 + hw);
      }
      ctx.fillStyle = S.white ? '#ffffff' : '#ff5d5d';
      circle(ctx, -6, -18, 2.9);
      ctx.fill();
    },

    nester(ctx, e, S) {
      const t = e.animT;
      const bob = Math.abs(Math.sin(t * 5)) * 2;
      const sw = Math.sin(t * 5);
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 7;
      line(ctx, -8, -12 - bob, -8 + sw * 5, -2);
      line(ctx, 8, -12 - bob, 8 - sw * 5, -2);
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -32 - bob, 20, 23, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      ctx.beginPath();
      ctx.ellipse(-5, -45 - bob, 10, 4.6, -0.3, 0, TAU);
      ctx.fill();
      const pods = [8, -51, 17, -38, 17, -24];
      for (let i = 0; i < 6; i += 2) {
        const pr = 6 + Math.sin(t * 4 + i) * 0.7;
        ctx.fillStyle = S.accent;
        ctx.strokeStyle = S.out;
        ctx.lineWidth = 2;
        circle(ctx, pods[i], pods[i + 1] - bob, pr);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.65);
        circle(ctx, pods[i] - 2, pods[i + 1] - bob - 2, 1.8);
        ctx.fill();
      }
      ctx.fillStyle = S.dark;
      roundRect(ctx, -18, -38 - bob, 17, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = S.accent;
      roundRect(ctx, -16, -36 - bob, 10, 4.6, 2.3);
      ctx.fill();
    },

    brute(ctx, e, S) {
      const t = e.animT, atk = e.atkAnim;
      const bob = Math.abs(Math.sin(t * 3.4)) * 3;
      const sw = Math.sin(t * 3.4);
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 12;
      line(ctx, -11, -24 - bob, -11 + sw * 7, -5);
      line(ctx, 12, -24 - bob, 12 - sw * 7, -5);
      ctx.lineWidth = 10;
      line(ctx, 22, -56 - bob, 30, -31 - bob + sw * 3);
      ctx.fillStyle = S.dark;
      circle(ctx, 31, -27 - bob + sw * 3, 9);
      ctx.fill();
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.6;
      poly(ctx, [-29, -71 - bob, 27, -71 - bob, 20, -24 - bob, -20, -24 - bob]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.hi;
      poly(ctx, [-25, -68 - bob, 23, -68 - bob, 21, -60 - bob, -24, -60 - bob]);
      ctx.fill();
      ctx.fillStyle = S.dark;
      roundRect(ctx, -15, -53 - bob, 23, 19, 4);
      ctx.fill();
      ctx.fillStyle = rgba(S.accent, 0.3);
      roundRect(ctx, -19, -57 - bob, 31, 27, 8);
      ctx.fill();
      ctx.fillStyle = S.accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(-12, -50 - bob + i * 5.6, 17, 3.2);
      ctx.fillStyle = S.body;
      ctx.strokeStyle = S.out;
      ctx.beginPath();
      ctx.arc(-4, -71 - bob, 11.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = S.accent;
      roundRect(ctx, -14, -78 - bob, 13, 4.4, 2.2);
      ctx.fill();
      const ax = -31 - atk * 17, ay = -35 - bob - sw * 3 - atk * 15;
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 11;
      line(ctx, -24, -58 - bob, ax, ay);
      ctx.fillStyle = S.metal;
      ctx.strokeStyle = S.out;
      ctx.lineWidth = 2.4;
      circle(ctx, ax - 2, ay + 3, 12.5);
      ctx.fill();
      ctx.stroke();
    }
  };

  function drawHump(ctx, e, pal) {
    const t = e.animT;
    ctx.fillStyle = pal.dirt;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 21, 10 + Math.sin(t * 15) * 2, 0, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.soilDeep;
    ctx.beginPath();
    ctx.ellipse(-3, 1, 8, 4, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb04a';
    poly(ctx, [-21, -1, -30 - Math.sin(t * 20) * 2, -6, -19, -8]);
    ctx.fill();
    ctx.stroke();
  }

  art.drawEnemy = function (ctx, e, game) {
    const def = e.def;
    const S = e.flash > 0 ? WHITE : (e.frozen > 0 || e.chillT > 0) ? ICY[def.id] : SCHEMES[def.id];
    ctx.save();
    ctx.translate(e.x, e.dy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (e.burrowed) {
      drawHump(ctx, e, game.pal);
      ctx.restore();
      return;
    }
    if (!def.flying) {
      if (e.state === 'air') {
        ctx.translate(0, -e.r);
        ctx.rotate(e.spin);
        ctx.translate(0, e.r);
      } else {
        ctx.rotate(e.tilt);
        if (e.squash > 0) ctx.scale(1 + e.squash * 0.3, 1 - e.squash * 0.35);
      }
    }
    if (e.scale !== 1) ctx.scale(e.scale, e.scale);
    enemyArt[def.id](ctx, e, S);
    ctx.restore();
  };

  /* Health bars, ice blocks and target marks sit on top of every enemy, unrotated. */
  art.drawEnemyOverlay = function (ctx, e) {
    const def = e.def;
    if (e.burrowed) {
      /* a bobbing marker, so a tunnelling Burrower can be spotted (and hit) on any ground colour */
      const by = e.y - 30 + Math.sin(e.game.realTime * 7 + e.phase) * 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(8,8,20,0.85)';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#ffb04a';
      poly(ctx, [e.x - 9, by - 10, e.x + 9, by - 10, e.x, by + 2]);
      ctx.fill();
      ctx.stroke();
      return;
    }
    const top = def.flying ? e.y - e.r - 16 : e.dy - def.h * e.scale - 10;
    const base = def.flying ? e.y + e.r + 6 : e.dy;
    if (e.frozen > 0) {
      const hw = e.r + 6;
      ctx.fillStyle = rgba('#bfeaff', 0.42);
      ctx.strokeStyle = rgba('#ffffff', 0.85);
      ctx.lineWidth = 2;
      poly(ctx, [e.x - hw, base, e.x - hw + 5, top + 8, e.x - 3, top + 2, e.x + hw - 4, top + 7, e.x + hw, base]);
      ctx.fill();
      ctx.stroke();
    }
    if (e.marked) {
      const r = e.r + 6, cy = def.flying ? e.y : e.dy - e.r;
      ctx.strokeStyle = rgba('#ff5fa8', 0.9);
      ctx.lineWidth = 2;
      for (let q = 0; q < 4; q++) {
        const sx = q % 2 ? 1 : -1, sy = q < 2 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(e.x + sx * r, cy + sy * (r - 6));
        ctx.lineTo(e.x + sx * r, cy + sy * r);
        ctx.lineTo(e.x + sx * (r - 6), cy + sy * r);
        ctx.stroke();
      }
    }
    if (e.hp < e.maxHp) {
      const w = clamp(e.r * 2.1, 22, 64);
      const f = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(8,8,20,0.75)';
      roundRect(ctx, e.x - w / 2 - 1.5, top - 1.5, w + 3, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = f > 0.5 ? '#7dff8a' : f > 0.25 ? '#ffd24a' : '#ff5a4a';
      roundRect(ctx, e.x - w / 2, top, Math.max(2, w * f), 4, 2);
      ctx.fill();
    }
    if (e.shieldMax > 0 && e.shieldHp > 0 && e.shieldHp < e.shieldMax) {
      const w = 30, f = e.shieldHp / e.shieldMax;
      ctx.fillStyle = 'rgba(8,8,20,0.75)';
      roundRect(ctx, e.x - w / 2 - 1.5, top - 9.5, w + 3, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#7fe7ff';
      roundRect(ctx, e.x - w / 2, top - 8, Math.max(2, w * f), 3, 1.5);
      ctx.fill();
    }
  };

  /* Stand-alone portrait of an enemy type (used for "new enemy" notices). */
  art.enemyIcon = function (ctx, id, size) {
    const def = CK.data.ENEMIES[id];
    const s = size / (Math.max(def.h, def.r * 2.6, 34) * 1.3);
    ctx.save();
    ctx.translate(size / 2 + (def.flying ? 0 : 4 * s), def.flying ? size / 2 : size * 0.84);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    enemyArt[id](ctx, { animT: 0.35, atkAnim: 0, state: 'walk', x: 900, shieldHp: 1, shieldFlash: 0, recoil: 0, tiltAir: 0 }, SCHEMES[id]);
    ctx.restore();
  };

  art.enemySchemes = SCHEMES;
})(window.CK = window.CK || {});

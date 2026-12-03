/* Crater Keep — particles: smoke, sparks, flying soil, scrap pickups, lightning and floating numbers. */
(function (CK) {
  'use strict';
  const { clamp, rand, pick, rgba, TAU } = CK.util;
  const C = CK.C;

  /* Soft glow sprites are pre-rendered once per colour; drawing an image is far cheaper than
     building a radial gradient every frame. */
  const glowCache = {};
  function glowSprite(color) {
    let s = glowCache[color];
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = 64;
      const g = s.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, rgba(color, 1));
      gr.addColorStop(0.22, rgba(color, 0.6));
      gr.addColorStop(0.55, rgba(color, 0.17));
      gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      glowCache[color] = s;
    }
    return s;
  }
  CK.glow = function (ctx, x, y, r, color, alpha) {
    if (r <= 0 || alpha <= 0) return;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * Math.min(1, alpha);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prev;
  };

  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';
  const SMOKE = 0, CHUNK = 1, DEBRIS = 2;
  const SPARK = 0, PUFF = 1, FLASH = 2, RING = 3, MOTE = 4;
  const FIRE_COLS = ['#fff1a8', '#ffc457', '#ff8a33', '#ff5a1f'];

  class Particles {
    constructor(game) {
      this.game = game;
      this.solid = [];
      this.glows = [];
      this.texts = [];
      this.bolts = [];
      this.bits = [];
    }

    clear() {
      this.solid.length = 0;
      this.glows.length = 0;
      this.texts.length = 0;
      this.bolts.length = 0;
      this.bits.length = 0;
    }

    /* ---------------------------------------------------------------- emitters */
    smoke(x, y, n, o) {
      o = o || {};
      for (let i = 0; i < n && this.solid.length < 520; i++) {
        const r0 = (o.r0 || 8) * rand(0.7, 1.3);
        this.solid.push({
          k: SMOKE, x: x + rand(-1, 1) * (o.spread || 6), y: y + rand(-1, 1) * (o.spread || 6),
          vx: rand(-1, 1) * (o.speed || 24) + (o.vx || 0), vy: -rand(0.3, 1) * (o.rise || 46) + (o.vy || 0),
          life: 0, max: (o.life || 1) * rand(0.7, 1.3), r0, r1: r0 * (o.grow || 2.6),
          color: o.color || '#2a2330', a: o.alpha || 0.45
        });
      }
    }

    sparks(x, y, n, o) {
      o = o || {};
      const sp = o.speed || 380;
      for (let i = 0; i < n && this.glows.length < 560; i++) {
        const a = o.dir !== undefined ? o.dir + rand(-1, 1) * (o.cone || 0.6) : rand(0, TAU);
        const v = sp * rand(0.35, 1);
        this.glows.push({
          k: SPARK, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0),
          life: 0, max: (o.life || 0.5) * rand(0.6, 1.3), color: o.color || pick(FIRE_COLS),
          w: o.w || 2.2, grav: o.grav === undefined ? 700 : o.grav
        });
      }
    }

    puffs(x, y, n, o) {
      o = o || {};
      for (let i = 0; i < n && this.glows.length < 560; i++) {
        const a = rand(0, TAU), v = rand(0, 1) * (o.speed || 80);
        const r0 = (o.r0 || 12) * rand(0.6, 1.3);
        this.glows.push({
          k: PUFF, x: x + Math.cos(a) * (o.spread || 6) * Math.random(), y: y + Math.sin(a) * (o.spread || 6) * Math.random(),
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.rise || 30),
          life: 0, max: (o.life || 0.4) * rand(0.7, 1.3), r0, r1: r0 * (o.shrink === undefined ? 0.2 : o.shrink),
          color: o.color || pick(FIRE_COLS), a: o.alpha || 0.9
        });
      }
    }

    motes(x, y, n, o) {
      o = o || {};
      for (let i = 0; i < n && this.glows.length < 560; i++) {
        const a = rand(0, TAU), v = rand(0.2, 1) * (o.speed || 60);
        this.glows.push({
          k: MOTE, x: x + rand(-1, 1) * (o.spread || 8), y: y + rand(-1, 1) * (o.spread || 8),
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.rise || 0),
          life: 0, max: (o.life || 0.8) * rand(0.6, 1.3), r0: (o.r || 2.4) * rand(0.6, 1.3),
          color: o.color || '#ffffff', grav: o.grav || 0, a: o.alpha || 0.9
        });
      }
    }

    flash(x, y, r, color, dur) {
      this.glows.push({ k: FLASH, x, y, r0: r, life: 0, max: dur || 0.14, color: color || '#fff3c4' });
    }

    ring(x, y, r0, r1, color, dur, lw) {
      this.glows.push({ k: RING, x, y, r0, r1, life: 0, max: dur || 0.3, color: color || '#ffe9b0', w: lw || 4 });
    }

    /* Clods of soil thrown out of a crater. */
    dirt(x, y, n, colors, power) {
      power = power || 300;
      for (let i = 0; i < n && this.solid.length < 520; i++) {
        const a = -Math.PI / 2 + rand(-1.15, 1.15);
        const v = power * rand(0.35, 1.1);
        this.solid.push({
          k: CHUNK, x: x + rand(-10, 10), y: y - rand(0, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          rot: rand(0, TAU), vr: rand(-9, 9), life: 0, max: rand(0.9, 1.8), size: rand(2.2, 6.5),
          color: pick(colors)
        });
      }
    }

    /* Metal bits from a wrecked machine. */
    debris(x, y, n, colors, power) {
      power = power || 260;
      for (let i = 0; i < n && this.solid.length < 520; i++) {
        const a = -Math.PI / 2 + rand(-1.4, 1.4);
        const v = power * rand(0.3, 1.1);
        this.solid.push({
          k: DEBRIS, x: x + rand(-6, 6), y: y + rand(-8, 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          rot: rand(0, TAU), vr: rand(-14, 14), life: 0, max: rand(1, 1.9), size: rand(3, 7),
          color: pick(colors), shape: Math.random() < 0.35 ? 1 : 0, bounced: false
        });
      }
    }

    text(x, y, str, color, size, o) {
      o = o || {};
      if (this.texts.length > 70) this.texts.shift();
      this.texts.push({
        x: x + (o.jitter === 0 ? 0 : rand(-8, 8)), y, vy: o.vy === undefined ? -62 : o.vy,
        str: String(str), color: color || '#ffffff', size: size || 18,
        life: 0, max: o.life || 0.85, delay: o.delay || 0
      });
    }

    bolt(x1, y1, x2, y2, color, width) {
      const d = Math.hypot(x2 - x1, y2 - y1);
      const n = Math.max(2, Math.round(d / 16));
      const nx = -(y2 - y1) / (d || 1), ny = (x2 - x1) / (d || 1);
      const pts = [x1, y1];
      for (let i = 1; i < n; i++) {
        const t = i / n, j = rand(-1, 1) * Math.min(14, d * 0.12);
        pts.push(x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j);
      }
      pts.push(x2, y2);
      if (this.bolts.length > 40) this.bolts.shift();
      this.bolts.push({ pts, color: color || '#fff36b', w: width || 3, life: 0, max: 0.16 });
    }

    /* Scrap pops out of a wreck, hangs for a moment, then flies to the counter in the HUD. */
    scrapBits(x, y, n) {
      for (let i = 0; i < n && this.bits.length < 90; i++) {
        const a = -Math.PI / 2 + rand(-1.2, 1.2), v = rand(120, 300);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, hang: rand(0.28, 0.6), rot: rand(0, TAU), go: 0 });
      }
    }

    /* The standard fireball. `r` is the blast radius it should read as. */
    explosion(x, y, r, o) {
      o = o || {};
      const cols = o.colors || FIRE_COLS;
      const n = clamp(Math.round(r / 5), 6, 26);
      this.flash(x, y, r * 2.3, o.flash || '#fff3c4', 0.15);
      this.ring(x, y, r * 0.3, r * 1.12, o.ring || '#ffe9b0', 0.28, Math.max(3, r * 0.09));
      for (let i = 0; i < Math.round(n * 0.75) && this.glows.length < 560; i++) {
        const a = rand(0, TAU), v = rand(20, r * 2.4);
        const r0 = rand(r * 0.2, r * 0.42);
        this.glows.push({
          k: PUFF, x: x + Math.cos(a) * rand(0, r * 0.3), y: y + Math.sin(a) * rand(0, r * 0.3),
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0, max: rand(0.22, 0.5),
          r0, r1: r0 * 0.15, color: pick(cols), a: 0.9
        });
      }
      this.sparks(x, y, n, { speed: 520 * Math.sqrt(r / 54), up: 120, color: undefined, life: 0.55 });
      if (!o.noSmoke) {
        this.smoke(x, y - r * 0.15, Math.round(n * 0.5), { r0: r * 0.2, grow: 3.2, spread: r * 0.3, rise: 60, life: 1.1, alpha: 0.42, color: o.smoke });
      }
    }

    /* ---------------------------------------------------------------- simulation */
    update(dt) {
      const game = this.game;
      const g = game.gravity || C.GRAVITY;
      const T = game.terrain;
      const windPush = (game.windAccel || 0) * 0.35;

      let a = this.solid;
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.life += dt;
        if (p.life >= p.max) {
          a[i] = a[a.length - 1];
          a.pop();
          continue;
        }
        if (p.k === SMOKE) {
          p.vx += windPush * dt;
          p.vx *= 1 - dt * 0.9;
          p.vy *= 1 - dt * 0.9;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else {
          p.vy += g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
          if (T && p.vy > 0 && p.y >= T.heightAt(p.x)) {
            if (p.k === DEBRIS && !p.bounced) {
              p.bounced = true;
              p.y = T.heightAt(p.x) - 1;
              p.vy *= -0.35;
              p.vx *= 0.5;
              p.vr *= 0.5;
            } else {
              a[i] = a[a.length - 1];
              a.pop();
            }
          }
        }
      }

      a = this.glows;
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.life += dt;
        if (p.life >= p.max) {
          a[i] = a[a.length - 1];
          a.pop();
          continue;
        }
        if (p.k === SPARK) {
          p.vy += p.grav * dt;
          p.vx *= 1 - dt * 1.4;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else if (p.k === PUFF) {
          p.vx *= 1 - dt * 3;
          p.vy *= 1 - dt * 3;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else if (p.k === MOTE) {
          p.vy += p.grav * dt;
          p.vx *= 1 - dt * 1.5;
          p.vy *= 1 - dt * 1.5;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }

      a = this.texts;
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        if (p.delay > 0) {
          p.delay -= dt;
          continue;
        }
        p.life += dt;
        p.y += p.vy * dt;
        p.vy *= 1 - dt * 2.2;
        if (p.life >= p.max) a.splice(i, 1);
      }

      a = this.bolts;
      for (let i = a.length - 1; i >= 0; i--) {
        a[i].life += dt;
        if (a[i].life >= a[i].max) a.splice(i, 1);
      }
    }

    /* Scrap bits run on real time so they still fly home while the action is paused for a draft. */
    updateBits(dt) {
      const a = this.bits;
      if (!a.length) return;
      const game = this.game;
      const tx = game.scrapTarget.x, ty = game.scrapTarget.y;
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.t += dt;
        p.rot += dt * 9;
        if (p.t < p.hang) {
          p.vy += 900 * dt;
          p.vx *= 1 - dt * 2;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else {
          p.go += dt;
          const dx = tx - p.x, dy = ty - p.y;
          const d = Math.hypot(dx, dy);
          const sp = 500 + p.go * 2600;
          if (d < sp * dt + 14) {
            a.splice(i, 1);
            game.onScrapArrive();
            continue;
          }
          p.x += dx / d * sp * dt;
          p.y += dy / d * sp * dt;
        }
      }
    }

    /* ---------------------------------------------------------------- drawing */
    drawSolid(ctx) {
      const a = this.solid;
      for (let i = 0; i < a.length; i++) {
        const p = a[i];
        const t = p.life / p.max;
        if (p.k === SMOKE) {
          ctx.globalAlpha = p.a * (1 - t) * Math.min(1, t * 8);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - (1 - t) * (1 - t)), 0, TAU);
          ctx.fill();
        } else {
          ctx.globalAlpha = t > 0.75 ? (1 - t) * 4 : 1;
          ctx.fillStyle = p.color;
          const c = Math.cos(p.rot) * p.size, s = Math.sin(p.rot) * p.size;
          ctx.beginPath();
          if (p.k === DEBRIS && p.shape === 1) {
            ctx.arc(p.x, p.y, p.size * 0.8, 0, TAU);
            ctx.moveTo(p.x + c * 1.3, p.y + s * 1.3);
            ctx.lineTo(p.x - c * 1.3, p.y - s * 1.3);
          } else {
            ctx.moveTo(p.x + c, p.y + s);
            ctx.lineTo(p.x - s * 0.7, p.y + c * 0.7);
            ctx.lineTo(p.x - c, p.y - s);
            ctx.lineTo(p.x + s * 0.7, p.y - c * 0.7);
            ctx.closePath();
          }
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    drawGlow(ctx) {
      const a = this.glows;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < a.length; i++) {
        const p = a[i];
        const t = p.life / p.max;
        if (p.k === SPARK) {
          ctx.globalAlpha = 1 - t * t;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.w * (1 - t * 0.6);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
        } else if (p.k === PUFF) {
          ctx.globalAlpha = p.a * (1 - t);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.5, p.r0 + (p.r1 - p.r0) * t), 0, TAU);
          ctx.fill();
        } else if (p.k === MOTE) {
          ctx.globalAlpha = p.a * (1 - t);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r0 * (1 - t * 0.5), 0, TAU);
          ctx.fill();
        } else if (p.k === FLASH) {
          ctx.globalAlpha = 1;
          CK.glow(ctx, p.x, p.y, p.r0 * (0.7 + 0.3 * t), p.color, (1 - t) * 0.95);
        } else {
          ctx.globalAlpha = (1 - t) * 0.9;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.6, p.w * (1 - t));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - (1 - t) * (1 - t)), 0, TAU);
          ctx.stroke();
        }
      }
      /* lightning */
      const b = this.bolts;
      ctx.lineJoin = 'round';
      for (let i = 0; i < b.length; i++) {
        const p = b[i];
        const t = p.life / p.max;
        for (let pass = 0; pass < 2; pass++) {
          ctx.globalAlpha = (1 - t) * (pass ? 1 : 0.45);
          ctx.strokeStyle = pass ? '#ffffff' : p.color;
          ctx.lineWidth = pass ? p.w * 0.5 : p.w * 2.2;
          ctx.beginPath();
          ctx.moveTo(p.pts[0], p.pts[1]);
          for (let k = 2; k < p.pts.length; k += 2) ctx.lineTo(p.pts[k], p.pts[k + 1]);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawBits(ctx) {
      const a = this.bits;
      if (!a.length) return;
      for (let i = 0; i < a.length; i++) {
        const p = a[i];
        const c = Math.cos(p.rot) * 5, s = Math.sin(p.rot) * 5;
        ctx.fillStyle = '#ffcf4d';
        ctx.strokeStyle = '#7a4a00';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + c, p.y + s);
        ctx.lineTo(p.x - s, p.y + c);
        ctx.lineTo(p.x - c, p.y - s);
        ctx.lineTo(p.x + s, p.y - c);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff6c8';
        ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
      }
    }

    drawTexts(ctx) {
      const a = this.texts;
      if (!a.length) return;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (let i = 0; i < a.length; i++) {
        const p = a[i];
        if (p.delay > 0) continue;
        const t = p.life / p.max;
        const pop = 1 + 0.55 * Math.max(0, 1 - p.life / 0.11);
        ctx.globalAlpha = t > 0.65 ? (1 - t) / 0.35 : 1;
        ctx.font = '900 ' + Math.round(p.size * pop) + 'px ' + FONT;
        ctx.lineWidth = Math.max(3, p.size * 0.22);
        ctx.strokeStyle = 'rgba(10,8,22,0.9)';
        ctx.strokeText(p.str, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.str, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  CK.Particles = Particles;
  CK.FONT = FONT;
})(window.CK = window.CK || {});

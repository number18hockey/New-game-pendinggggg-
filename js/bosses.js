/* Crater Keep — the three siege bosses. Each one is built from several parts: some can be shot off,
   some are armour, and one is always the weak point you actually want to hit. */
(function (CK) {
  'use strict';
  const { clamp, lerp, smoothstep, rand, rgba, roundRect, circle, poly, line } = CK.util;
  const C = CK.C;
  const sfx = CK.audio.sfx;
  const OUT = '#0b0d1a';
  const STEEL = '#bcc5db';

  function fs(ctx) {
    ctx.fill();
    ctx.stroke();
  }

  class Boss {
    constructor(game, mul) {
      this.game = game;
      this.mul = mul;
      this.alive = true;
      this.dying = 0;
      this.dieT = 0;
      this.t = 0;
      this.zones = [];
      this.tilt = 0;
      this.drop = 0;
      this.halfW = 100;
      this.chillK = 0;
      this.chillT = 0;
      this.marked = 0;
      this.markT = 0;
      this.textT = 0;
      this.recoil = 0;
      this.jamT = 0;
    }

    /* A hit zone. With `hp` it is a component that can be destroyed (and passes `pass` of the damage on
       to the boss); without, damage goes to the boss itself multiplied by `mul`. */
    zone(id, ox, oy, r, o) {
      const z = Object.assign({ id, ox, oy, r, hp: 0, maxHp: 0, alive: true, mul: 1, armor: 0, pass: 0, air: false, upper: false, flash: 0, label: '' }, o || {});
      if (z.hp) {
        z.hp = Math.round(z.hp * this.mul);
        z.maxHp = z.hp;
      }
      this.zones.push(z);
      return z;
    }

    wx(lx, ly) {
      return this.x + lx * Math.cos(this.tilt) - ly * Math.sin(this.tilt);
    }

    wy(lx, ly) {
      return this.y + lx * Math.sin(this.tilt) + ly * Math.cos(this.tilt);
    }

    zx(z) {
      return this.wx(z.ox, z.oy + (z.upper ? this.drop : 0));
    }

    zy(z) {
      return this.wy(z.ox, z.oy + (z.upper ? this.drop : 0));
    }

    speedK() {
      return 1 - this.chillK;
    }

    baseUpdate(dt) {
      this.t += dt;
      if (this.textT > 0) this.textT -= dt;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 2.5);
      for (const z of this.zones) if (z.flash > 0) z.flash -= dt;
      if (this.chillT > 0) {
        this.chillT -= dt;
        if (this.chillT <= 0) this.chillK = 0;
      }
      if (this.markT > 0) {
        this.markT -= dt;
        if (this.markT <= 0) this.marked = 0;
      }
    }

    hitTest(px, py) {
      if (this.dying > 0) return null;
      for (const z of this.zones) {
        if (!z.alive) continue;
        const dx = px - this.zx(z), dy = py - this.zy(z);
        if (dx * dx + dy * dy <= z.r * z.r) return z;
      }
      return null;
    }

    redirect() {
      return null;
    }

    /* One blast hurts one part: the one it landed on, or failing that the closest. */
    blast(x, y, R, dmg, o) {
      if (this.dying > 0) return 0;
      let best = o.part && o.part.alive ? o.part : null, bd = 0;
      if (!best) {
        bd = 1e9;
        for (const z of this.zones) {
          if (!z.alive) continue;
          const d = Math.hypot(x - this.zx(z), y - this.zy(z)) - z.r;
          if (d < bd) {
            bd = d;
            best = z;
          }
        }
        if (!best || bd > R) return 0;
      }
      best = this.redirect(best, x, y, o) || best;
      let amount = dmg * (1 - 0.5 * clamp(bd / R, 0, 1));
      if (o.part) amount *= 1 + (this.game.mods.directMul - 1) * 0.35;
      return this.damagePart(best, amount, { kind: o.part ? 'direct' : 'blast', pierce: o.pierce, src: o.src });
    }

    damagePart(z, amount, o) {
      if (!this.alive || this.dying > 0 || !z || !z.alive) return 0;
      o = o || {};
      const P = this.game.particles;
      const burn = o.kind === 'burn';
      let dmg = amount;
      if (z.armor && !o.pierce && !burn) dmg = Math.max(dmg * 0.25, dmg - z.armor);
      if (this.marked > 0) dmg *= 1 + this.marked;
      if ((o.kind === 'blast' || o.kind === 'direct') && this.chillT > 0) dmg *= 1.15;
      z.flash = 0.1;
      let toMain = dmg * z.mul;
      if (z.maxHp > 0) {
        z.hp -= dmg;
        toMain = dmg * z.pass;
        if (z.hp <= 0) {
          z.hp = 0;
          z.alive = false;
          this.partFx(z);
          this.onPartBroken(z);
        }
      }
      this.hp -= toMain;
      this.game.stats.damage += dmg;
      this.onDamaged(z, dmg, o);
      if (!burn) {
        const zx = this.zx(z), zy = this.zy(z);
        if (dmg >= 3.5) P.text(zx + rand(-12, 12), zy - z.r - 6, Math.round(dmg * (z.maxHp > 0 ? 1 : z.mul)), z.mul > 1.5 ? '#ffe27a' : '#ffffff', z.mul > 1.5 ? 22 : 16);
        if (z.label && this.textT <= 0 && (z.mul > 1.5 || z.mul < 0.5)) {
          this.textT = 1.4;
          P.text(zx, zy - z.r - 30, z.label, z.mul > 1.5 ? '#ffe27a' : '#9fb4d8', z.mul > 1.5 ? 20 : 15, { jitter: 0 });
        }
      }
      if (this.hp <= 0) this.startDying();
      return dmg;
    }

    partFx(z) {
      const g = this.game, x = this.zx(z), y = this.zy(z);
      g.particles.explosion(x, y, z.r * 1.3);
      g.particles.debris(x, y, 14, [STEEL, '#3f4666', '#737da6', '#ffcf4d'], 420);
      g.addLight(x, y, 260, 0.4);
      g.shake(0.45);
      g.hitStop = Math.max(g.hitStop, 0.07);
      sfx.shieldBreak();
      sfx.explosion(1);
    }

    onPartBroken() { /* per boss */ }

    onDamaged() { /* per boss */ }

    chill(x, y, r, k, t) {
      if (Math.abs(x - this.x) > r + this.halfW) return;
      this.chillK = Math.max(this.chillK, Math.min(0.4, k * 0.6));
      this.chillT = Math.max(this.chillT, t);
    }

    mark(amp) {
      this.marked = Math.max(this.marked, amp * 0.6);
      this.markT = 0.25;
    }

    /* Closest part to a point (for lightning). */
    nearestPart(px, py, range) {
      if (this.dying > 0) return null;
      let best = null, bd = range;
      for (const z of this.zones) {
        if (!z.alive) continue;
        const d = Math.max(0, Math.hypot(this.zx(z) - px, this.zy(z) - py) - z.r);
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
      return best ? { part: best, x: this.zx(best), y: this.zy(best), d2: bd * bd } : null;
    }

    /* Closest airborne part (for Flak Nests). */
    flakPart(ox, oy, R) {
      if (this.dying > 0) return null;
      let best = null, bd = R;
      for (const z of this.zones) {
        if (!z.alive || !z.air) continue;
        const d = Math.hypot(this.zx(z) - ox, this.zy(z) - oy) - z.r;
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
      return best ? { part: best, x: this.zx(best), y: this.zy(best) } : null;
    }

    burnCheck(z, dt) {
      const T = this.game.terrain;
      if (T.fireAt(this.x) > 0.1 || T.fireAt(this.x - 60) > 0.1 || T.fireAt(this.x + 60) > 0.1) {
        this.damagePart(z, this.game.fireDps * 0.6 * dt, { kind: 'burn', pierce: true });
      }
    }

    startDying() {
      if (this.dying > 0) return;
      this.hp = 0;
      this.dying = 0.001;
      this.dieT = 0;
      this.game.onBossDying(this);
    }

    updateDying(dt) {
      const g = this.game;
      this.dying += dt;
      this.dieT -= dt;
      if (this.dieT <= 0) {
        this.dieT = 0.15;
        const z = this.zones[Math.floor(Math.random() * this.zones.length)];
        const x = this.zx(z) + rand(-z.r, z.r), y = this.zy(z) + rand(-z.r, z.r);
        g.particles.explosion(x, y, rand(26, 52));
        g.addLight(x, y, 220, 0.3);
        g.shake(0.25);
        sfx.explosion(0.8);
      }
      if (this.dying > 1.9) {
        this.alive = false;
        const cx = this.x, cy = this.zy(this.zones[this.zones.length - 1]);
        g.particles.explosion(cx, cy, 170);
        g.particles.explosion(cx - 60, cy + 20, 90);
        g.particles.explosion(cx + 60, cy + 10, 90);
        g.particles.debris(cx, cy, 40, [STEEL, '#3f4666', '#737da6', '#ffcf4d', '#ff7a3d'], 620);
        g.particles.ring(cx, cy, 40, 420, '#fff3c4', 0.6, 10);
        g.addLight(cx, cy, 700, 0.8);
        g.terrain.carve(cx, g.terrain.heightAt(cx), 54);
        g.shake(1);
        sfx.explosion(1.6);
        g.onBossDead(this);
      }
    }

    drawOverlay(ctx) {
      if (this.dying > 0) return;
      for (const z of this.zones) {
        if (!z.alive) continue;
        const x = this.zx(z), y = this.zy(z);
        if (z.mul > 1.5) {
          const p = 0.5 + 0.5 * Math.sin(this.t * 6);
          ctx.strokeStyle = rgba('#ffe27a', 0.45 + 0.45 * p);
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -this.t * 30;
          circle(ctx, x, y, z.r * 0.72 + p * 4);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (z.maxHp > 0 && z.hp < z.maxHp) {
          const w = 46, f = clamp(z.hp / z.maxHp, 0, 1);
          ctx.fillStyle = 'rgba(8,8,20,0.75)';
          roundRect(ctx, x - w / 2 - 1.5, y - z.r - 13.5, w + 3, 8, 4);
          ctx.fill();
          ctx.fillStyle = '#7fe7ff';
          roundRect(ctx, x - w / 2, y - z.r - 12, Math.max(2, w * f), 5, 2.5);
          ctx.fill();
        }
      }
    }
  }

  /* ================================================================== wave 5: the Grinder
     A bulldozer that fills your craters back in as it comes. Its blade eats everything that lands in
     front of it; the boiler on its back is the weak point. */
  class Grinder extends Boss {
    constructor(game, mul) {
      super(game, mul);
      this.name = 'THE GRINDER';
      this.x = C.W + 190;
      this.y = game.terrain.heightAt(C.W);
      this.halfW = 110;
      this.maxHp = this.hp = Math.round(2600 * mul);
      this.blade = this.zone('blade', -116, -44, 46, { hp: 480, label: 'BLADE' });
      this.turret = this.zone('turret', 6, -112, 28, { hp: 300, pass: 0.4 });
      this.boiler = this.zone('boiler', 78, -58, 30, { mul: 2.2, label: 'WEAK POINT!' });
      this.hull = this.zone('hull', -8, -52, 60, { armor: 6 });
      this.shotT = 5;
      this.atkT = 1;
      this.treadT = 0;
      this.bounty = 70;
      this.score = 600;
    }

    redirect(best, x, y, o) {
      if (this.blade.alive && !o.pierce && best !== this.blade && x < this.x - 60) return this.blade;
      return null;
    }

    onPartBroken(z) {
      this.game.particles.text(this.zx(z), this.zy(z) - 60, z === this.blade ? 'BLADE SMASHED!' : 'TURRET DESTROYED!', '#7fe7ff', 22, { life: 1.4 });
    }

    update(dt) {
      this.baseUpdate(dt);
      if (this.dying > 0) {
        this.updateDying(dt);
        return;
      }
      const g = this.game, T = g.terrain;
      const atWall = this.x <= C.WALL_X + 172;
      let v = 0;
      if (!atWall) {
        v = 13 * this.speedK() * g.enemySpeed * (this.x > C.W - 240 ? 4.5 : 1);     // rolls in fast, then grinds forward
        if (this.blade.alive) {
          const moved = T.flatten(this.x - 180, this.x - 70, Math.min(1, dt * 2.4));
          v /= 1 + moved * 0.3;
          if (moved > 0.5 && Math.random() < 0.5) {
            const dx = this.x - 152 + rand(-20, 20);
            g.particles.dirt(dx, T.heightAt(dx), 1, [g.pal.dirt, g.pal.soil], 200);
          }
        } else {
          const rough = Math.abs(T.heightAt(this.x - 96) - T.heightAt(this.x - 20)) / 76;
          v = Math.max(2.5, v * (1 - 0.8 * smoothstep(0.15, 1, rough)));
        }
        this.x -= v * dt;
        this.treadT += v * dt;
      }
      const hl = T.heightAt(this.x - 62), hr = T.heightAt(this.x + 62);
      this.y += ((hl + hr) / 2 - this.y) * Math.min(1, dt * 6);
      this.tilt = lerp(this.tilt, clamp(Math.atan2(hr - hl, 124), -0.35, 0.35), Math.min(1, dt * 4));

      if (this.turret.alive && this.x < C.W - 60) {
        this.shotT -= dt;
        if (this.shotT <= 0) {
          this.shotT = 3.6;
          this.recoil = 1;
          g.enemyLob(this.wx(-24, -140), this.wy(-24, -140), 7 * g.diff.dmg, 'boss');
        }
      }
      if (atWall) {
        this.atkT -= dt;
        if (this.atkT <= 0) {
          this.atkT = 1.2;
          g.damageKeep((this.blade.alive ? 9 : 6) * g.diff.dmg, { x: C.WALL_X + 6, y: this.y - 50, melee: true, src: 'boss' });
          g.particles.sparks(C.WALL_X + 12, this.y - 40, 10, { speed: 320, life: 0.4, dir: -0.6, cone: 1 });
        }
      }
      this.jamT -= dt;
      if (this.jamT <= 0) {
        this.jamT = 0.4;
        g.jamTowers(this.x - 24, 126, 1.2);
      }
      this.burnCheck(this.hull, dt);
      if (Math.random() < dt * 7) {
        g.particles.smoke(this.wx(52, -128), this.wy(52, -128), 1, { r0: 8, grow: 3, life: 1.2, alpha: 0.4, rise: 60, color: '#2a2330' });
      }
    }

    draw(ctx) {
      const t = this.t;
      const fl = (z, col) => (z.flash > 0 ? '#ffffff' : col);
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.tilt);
      if (this.dying > 0) ctx.translate(rand(-3, 3), rand(-3, 3));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      /* exhaust stack */
      ctx.fillStyle = '#3a2330';
      roundRect(ctx, 44, -126, 16, 44, 3);
      fs(ctx);
      /* tracks */
      ctx.fillStyle = '#1d1a2c';
      roundRect(ctx, -98, -36, 196, 38, 18);
      fs(ctx);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#4b4d73';
        circle(ctx, -78 + i * 31.2, -17, 11.5);
        fs(ctx);
        ctx.fillStyle = '#ffcf4d';
        circle(ctx, -78 + i * 31.2, -17, 3.4);
        ctx.fill();
      }
      ctx.strokeStyle = '#6a6f96';
      ctx.lineWidth = 2.5;
      const off = this.treadT % 14;
      for (let x = -84 - off; x < 86; x += 14) {
        if (x > -88) {
          line(ctx, x, -35, x + 5, -35);
          line(ctx, -x, 1, -x - 5, 1);
        }
      }
      /* hull */
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = fl(this.hull, '#8f4b3c');
      poly(ctx, [-90, -34, -76, -90, 58, -90, 100, -60, 100, -34]);
      fs(ctx);
      ctx.fillStyle = rgba('#c07a5c', 0.9);
      poly(ctx, [-72, -86, 54, -86, 62, -78, -74, -78]);
      ctx.fill();
      ctx.strokeStyle = rgba('#3a2330', 0.6);
      ctx.lineWidth = 2;
      line(ctx, -24, -78, -28, -36);
      line(ctx, 24, -78, 24, -36);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = '#1d1a2c';
      roundRect(ctx, -68, -72, 36, 20, 5);
      fs(ctx);
      ctx.fillStyle = '#ffcf4d';
      roundRect(ctx, -64, -66, 18, 7, 3.5);
      ctx.fill();
      /* boiler: the weak point */
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.fillStyle = fl(this.boiler, '#5a3040');
      circle(ctx, 78, -58, 27);
      fs(ctx);
      ctx.fillStyle = rgba('#ff8a3c', 0.65 + 0.35 * pulse);
      circle(ctx, 78, -58, 14);
      ctx.fill();
      ctx.lineWidth = 2;
      line(ctx, 58, -76, 98, -76);
      line(ctx, 58, -40, 98, -40);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, 78, -58, 42 + pulse * 10, '#ff8a3c', 0.5);
      CK.glow(ctx, -55, -62, 26, '#ffcf4d', 0.5);
      ctx.restore();
      /* mortar turret */
      ctx.lineWidth = 3;
      if (this.turret.alive) {
        ctx.save();
        ctx.translate(6, -98);
        ctx.save();
        ctx.rotate(-2.2);
        ctx.fillStyle = '#3a2330';
        roundRect(ctx, 6 - this.recoil * 9, -7, 46, 14, 4);
        fs(ctx);
        ctx.fillStyle = STEEL;
        roundRect(ctx, 44 - this.recoil * 9, -9.5, 9, 19, 3);
        fs(ctx);
        ctx.restore();
        ctx.fillStyle = fl(this.turret, '#a55a44');
        ctx.beginPath();
        ctx.arc(0, 10, 27, Math.PI, 0);
        ctx.closePath();
        fs(ctx);
        ctx.fillStyle = '#ffcf4d';
        circle(ctx, -9, -3, 4);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = '#231c28';
        poly(ctx, [-18, -89, -9, -101, 3, -93, 13, -104, 26, -89]);
        fs(ctx);
      }
      /* dozer blade */
      if (this.blade.alive) {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 12;
        line(ctx, -84, -52, -118, -42);
        ctx.strokeStyle = '#5a3040';
        ctx.lineWidth = 6;
        line(ctx, -84, -52, -118, -42);
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 3;
        ctx.fillStyle = fl(this.blade, STEEL);
        ctx.beginPath();
        ctx.moveTo(-106, 5);
        ctx.quadraticCurveTo(-172, -36, -138, -100);
        ctx.lineTo(-122, -95);
        ctx.quadraticCurveTo(-146, -40, -96, -3);
        ctx.closePath();
        fs(ctx);
        ctx.strokeStyle = '#ffcf4d';
        ctx.lineWidth = 5;
        for (let i = 0; i < 4; i++) {
          const k = 0.16 + i * 0.22, k1 = 1 - k;
          const bx = k1 * k1 * -106 + 2 * k1 * k * -172 + k * k * -138;
          const by = k1 * k1 * 5 + 2 * k1 * k * -36 + k * k * -100;
          line(ctx, bx + 5, by + 1, bx + 14, by - 5);
        }
      } else {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 12;
        line(ctx, -84, -52, -104, -46);
        ctx.strokeStyle = '#5a3040';
        ctx.lineWidth = 6;
        line(ctx, -84, -52, -104, -46);
      }
      ctx.restore();
    }
  }

  /* ================================================================== wave 10: the Sky Barge
     An armoured airship. Pop its three gas cells and it comes down; then crack the reactor. */
  class Barge extends Boss {
    constructor(game, mul) {
      super(game, mul);
      this.name = 'THE SKY BARGE';
      this.x = C.W + 260;
      this.baseY = 250;
      this.y = this.baseY;
      this.halfW = 160;
      this.maxHp = this.hp = Math.round(3400 * mul);
      this.cells = [
        this.zone('cell0', -98, -62, 50, { hp: 420, pass: 0.5, air: true }),
        this.zone('cell1', 0, -78, 54, { hp: 420, pass: 0.5, air: true }),
        this.zone('cell2', 98, -62, 50, { hp: 420, pass: 0.5, air: true })
      ];
      this.core = this.zone('core', 0, 28, 52, { armor: 8, mul: 0.6, air: true, label: 'ARMOURED' });
      this.holdX = 640;
      this.rocketT = 6;
      this.droneT = 8;
      this.crashed = false;
      this.vy = 0;
      this.bounty = 100;
      this.score = 1200;
    }

    onPartBroken(z) {
      const left = this.cells.filter((c) => c.alive).length;
      this.game.particles.text(this.zx(z), this.zy(z) - 70, left ? 'CELL POPPED!' : 'IT\'S GOING DOWN!', '#7fe7ff', 22, { life: 1.4 });
    }

    crash() {
      const g = this.game;
      this.crashed = true;
      this.core.mul = 1.8;
      this.core.armor = 0;
      this.core.air = false;
      this.core.label = 'WEAK POINT!';
      g.explode(this.x, g.terrain.heightAt(this.x), { dmg: 80, r: 170, crater: 46, knock: 1.4, fixed: true, big: true, src: 'crash' });
      if (this.alive && this.dying <= 0) g.particles.text(this.x, this.y - 130, 'REACTOR EXPOSED!', '#ffe27a', 24, { life: 1.8 });
    }

    update(dt) {
      this.baseUpdate(dt);
      const g = this.game, T = g.terrain;
      if (this.dying > 0) {
        if (!this.crashed) {
          this.vy += 500 * dt;
          this.y = Math.min(this.y + this.vy * dt, T.heightAt(this.x) - 44);
          this.tilt = lerp(this.tilt, 0.3, Math.min(1, dt * 2));
        }
        this.updateDying(dt);
        return;
      }
      const popped = this.cells.filter((c) => !c.alive).length;
      if (this.crashed) {
        this.y += (T.heightAt(this.x) - 44 - this.y) * Math.min(1, dt * 6);
        this.tilt = lerp(this.tilt, 0.1, Math.min(1, dt * 3));
        this.burnCheck(this.core, dt);
        if (Math.random() < dt * 6) g.particles.smoke(this.x + rand(-80, 80), this.y - 10, 1, { r0: 10, grow: 3, life: 1.3, alpha: 0.4, rise: 70 });
      } else if (popped >= 3) {
        this.vy += g.gravity * 0.5 * dt;
        this.y += this.vy * dt;
        this.tilt = lerp(this.tilt, 0.22, Math.min(1, dt * 2));
        if (this.y >= T.heightAt(this.x) - 44) {
          this.y = T.heightAt(this.x) - 44;
          this.crash();
          if (this.dying > 0) return;
        }
      } else {
        if (this.x > this.holdX) this.x -= (this.x > C.W - 190 ? 60 : 24) * (1 - 0.2 * popped) * this.speedK() * dt;
        this.baseY += (250 + popped * 55 - this.baseY) * Math.min(1, dt * 0.8);
        this.y = this.baseY + Math.sin(this.t * 0.9) * 8;
        this.tilt = Math.sin(this.t * 0.6) * 0.03 + popped * 0.03;
      }
      if (this.x < C.W - 20) {
        this.rocketT -= dt;
        if (this.rocketT <= 0) {
          this.rocketT = this.crashed ? 3.4 : 4.8;
          g.eshots.push(new CK.EShot(g, 'rocket', this.wx(-150, 34), this.wy(-150, 34), -150, -70, 6 * g.diff.dmg, 'boss'));
          sfx.enemyShot();
        }
        this.droneT -= dt;
        if (this.droneT <= 0) {
          this.droneT = 10;
          let darts = 0;
          for (const e of g.enemies) if (e.alive && e.def.kamikaze) darts++;
          if (darts < 6) {
            for (let i = 0; i < 2; i++) g.spawnEnemy('dart', this.x - 50 + i * 30, { y: this.y + 50 + i * 14 });
          }
        }
      }
    }

    draw(ctx) {
      const t = this.t;
      const fl = (z, col) => (z.flash > 0 ? '#ffffff' : col);
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.tilt);
      if (this.dying > 0) ctx.translate(rand(-3, 3), rand(-3, 3));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      /* rigging */
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2;
      for (const z of this.cells) {
        if (!z.alive) continue;
        line(ctx, z.ox - 24, z.oy + 34, z.ox * 0.7 - 12, 4);
        line(ctx, z.ox + 24, z.oy + 34, z.ox * 0.7 + 12, 4);
      }
      /* gas cells */
      for (const z of this.cells) {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 3;
        if (z.alive) {
          const rx = z.r + 6, ry = z.r - 8;
          const bob = Math.sin(t * 1.4 + z.ox) * 2;
          ctx.fillStyle = fl(z, '#f4ead2');
          ctx.beginPath();
          ctx.ellipse(z.ox, z.oy + bob, rx, ry, 0, 0, 6.283);
          ctx.fill();
          ctx.fillStyle = fl(z, '#d64545');
          ctx.beginPath();
          ctx.ellipse(z.ox, z.oy + bob, rx * 0.64, ry, 0, 0, 6.283);
          ctx.fill();
          ctx.fillStyle = fl(z, '#f4ead2');
          ctx.beginPath();
          ctx.ellipse(z.ox, z.oy + bob, rx * 0.27, ry, 0, 0, 6.283);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(z.ox, z.oy + bob, rx, ry, 0, 0, 6.283);
          ctx.stroke();
          ctx.fillStyle = rgba('#ffffff', 0.5);
          ctx.beginPath();
          ctx.ellipse(z.ox - rx * 0.45, z.oy + bob - ry * 0.45, rx * 0.2, ry * 0.14, -0.5, 0, 6.283);
          ctx.fill();
        } else {
          const w = Math.sin(t * 3 + z.ox) * 4;
          ctx.fillStyle = '#7a3038';
          poly(ctx, [z.ox - 24, 4, z.ox - 9, -28 + w, z.ox + 3, -8, z.ox + 15, -32 - w, z.ox + 25, 4]);
          fs(ctx);
        }
      }
      /* gondola */
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = fl(this.core, '#3f4666');
      poly(ctx, [-134, 2, 126, 2, 106, 56, -92, 56, -142, 26]);
      fs(ctx);
      ctx.fillStyle = rgba('#737da6', 0.9);
      poly(ctx, [-126, 6, 120, 6, 116, 15, -131, 15]);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        if (i === 2) continue;
        ctx.fillStyle = '#1d2138';
        roundRect(ctx, -86 + i * 40, 22, 20, 14, 4);
        ctx.fill();
        ctx.fillStyle = rgba('#ffd98a', 0.75 + 0.2 * Math.sin(t * 3 + i));
        roundRect(ctx, -83 + i * 40, 24.5, 14, 9, 3);
        ctx.fill();
      }
      /* rocket pod and propeller */
      ctx.fillStyle = '#23263a';
      roundRect(ctx, -156, 26, 32, 17, 4);
      fs(ctx);
      ctx.fillStyle = '#ff4a3c';
      circle(ctx, -154, 34.5, 4.2);
      ctx.fill();
      const pr = Math.sin(t * 40) * 26;
      ctx.strokeStyle = STEEL;
      ctx.lineWidth = 5;
      line(ctx, 132, 30 - pr, 132, 30 + pr);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = '#23263a';
      circle(ctx, 130, 30, 6);
      fs(ctx);
      /* reactor */
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      const rr = this.crashed ? 21 : 11;
      ctx.fillStyle = '#12101c';
      circle(ctx, 0, 30, rr + 5);
      fs(ctx);
      ctx.fillStyle = rgba('#ff8a3c', 0.7 + 0.3 * pulse);
      circle(ctx, 0, 30, rr);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      circle(ctx, 0, 30, rr * 0.45);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, 0, 30, (this.crashed ? 70 : 34) + pulse * 10, '#ff8a3c', 0.55);
      ctx.restore();
      ctx.restore();
    }
  }

  /* ================================================================== wave 15: the Colossus
     A walking furnace. Its chest only opens while it charges its beam — hit the core hard enough in
     that window and the shot is cancelled. Break a leg and it drops to its knees. */
  class Colossus extends Boss {
    constructor(game, mul) {
      super(game, mul);
      this.name = 'THE COLOSSUS';
      this.x = C.W + 170;
      this.y = game.terrain.heightAt(C.W);
      this.halfW = 90;
      this.maxHp = this.hp = Math.round(5200 * mul);
      this.legF = this.zone('legF', -44, -52, 34, { hp: 440, pass: 0.25, armor: 4 });
      this.legB = this.zone('legB', 48, -52, 34, { hp: 440, pass: 0.25, armor: 4 });
      this.arm = this.zone('arm', -92, -184, 30, { hp: 380, pass: 0.4, upper: true });
      this.core = this.zone('core', -4, -170, 56, { mul: 0.3, upper: true, label: 'ARMOURED' });
      this.mode = 'walk';
      this.modeT = 7;
      this.stepPh = 0;
      this.stepN = 0;
      this.door = 0;
      this.charge = 0;
      this.chargeDmg = 0;
      this.beamT = 0;
      this.shotT = 4;
      this.atkT = 2;
      this.bounty = 160;
      this.score = 2500;
    }

    onDamaged(z, dmg) {
      if (z === this.core && this.mode === 'charge') this.chargeDmg += dmg * z.mul;
    }

    onPartBroken(z) {
      const P = this.game.particles;
      if (z === this.arm) {
        P.text(this.zx(z), this.zy(z) - 60, 'CANNON DESTROYED!', '#7fe7ff', 22, { life: 1.4 });
        return;
      }
      this.mode = 'kneel';
      this.modeT = 5.5;
      P.text(this.x, this.y - 300, 'LEG BROKEN — CORE EXPOSED!', '#ffe27a', 24, { life: 1.8, jitter: 0 });
    }

    stomp(footX) {
      const g = this.game, x = this.x + footX;
      g.shake(0.2);
      g.jamTowers(x, 66, 2.2);
      g.terrain.flatten(x - 44, x + 44, 0.45);
      g.particles.smoke(x, g.terrain.heightAt(x) - 4, 5, { r0: 10, life: 0.7, alpha: 0.35, color: g.pal.dirt, rise: 16, speed: 90, spread: 24 });
      sfx.dirt();
      sfx.explosion(0.4);
    }

    update(dt) {
      this.baseUpdate(dt);
      if (this.dying > 0) {
        this.updateDying(dt);
        return;
      }
      const g = this.game, T = g.terrain, P = g.particles;
      const atWall = this.x <= C.WALL_X + 185;
      this.y += ((T.heightAt(this.x - 44) + T.heightAt(this.x + 48)) / 2 - this.y) * Math.min(1, dt * 5);
      const open = this.mode !== 'walk';
      this.door += clamp((open ? 1 : 0) - this.door, -dt * 1.6, dt * 2.6);
      this.core.mul = this.door > 0.5 ? 2.2 : 0.3;
      this.core.label = this.door > 0.5 ? 'CORE HIT!' : 'ARMOURED';
      this.drop += ((this.mode === 'kneel' ? 46 : 0) - this.drop) * Math.min(1, dt * 5);
      if (this.beamT > 0) this.beamT -= dt;

      if (this.mode === 'walk') {
        const k = this.speedK() * g.enemySpeed * (this.x > C.W - 220 ? 3.5 : 1);    // strides in, then slows to a march
        if (!atWall) {
          this.x -= 11 * k * dt;
          this.stepPh += dt * 2.1 * k;
          const n = Math.floor(this.stepPh / Math.PI);
          if (n !== this.stepN) {
            this.stepN = n;
            this.stomp(n % 2 ? -44 : 48);
          }
        } else {
          this.atkT -= dt;
          if (this.atkT <= 0) {
            this.atkT = 2.2;
            this.stomp(-44);
            g.damageKeep(14 * g.diff.dmg, { x: C.WALL_X + 6, y: this.y - 60, melee: true, src: 'boss' });
          }
        }
        if (this.arm.alive && this.x < C.W - 40) {
          this.shotT -= dt;
          if (this.shotT <= 0) {
            this.shotT = 4.2;
            this.recoil = 1;
            g.enemyLob(this.zx(this.arm) - 50, this.zy(this.arm) - 22, 8 * g.diff.dmg, 'boss');
          }
        }
        this.modeT -= dt;
        if (this.modeT <= 0 && this.x < C.W - 150) {
          this.mode = 'charge';
          this.charge = 0;
          this.chargeDmg = 0;
          sfx.bossWarn();
          P.text(this.x, this.y - 300, 'CHARGING — HIT THE CORE!', '#ffb04a', 22, { life: 1.8, jitter: 0 });
        }
      } else if (this.mode === 'charge') {
        this.charge += dt / 2.8;
        if (this.chargeDmg >= 240 * this.mul) {
          this.mode = 'stun';
          this.modeT = 3.6;
          const cx = this.zx(this.core), cy = this.zy(this.core);
          P.explosion(cx, cy, 70);
          P.text(cx, cy - 90, 'OVERLOAD!', '#ffe27a', 28, { life: 1.4, jitter: 0 });
          g.shake(0.5);
          g.hitStop = Math.max(g.hitStop, 0.08);
          sfx.shieldBreak();
        } else if (this.charge >= 1) {
          this.mode = 'fire';
          this.modeT = 1.2;
          this.beamT = 0.4;
          g.damageKeep(15 * g.diff.dmg, { x: 150, y: 470, src: 'boss' });
          g.shake(0.7);
          g.bg.flash = 0.8;
          g.addLight(150, 470, 500, 0.6);
          P.explosion(160, 470, 70);
          sfx.thunder();
          sfx.explosion(1.3);
        }
      } else {
        this.modeT -= dt;
        if (this.modeT <= 0) {
          if (this.mode === 'kneel') {
            for (const leg of [this.legF, this.legB]) {
              leg.alive = true;
              leg.hp = Math.max(leg.hp, Math.round(leg.maxHp * 0.6));
            }
          }
          this.modeT = this.mode === 'fire' ? 9 : 7.5;
          this.mode = 'walk';
        }
      }
      this.jamT -= dt;
      if (this.jamT <= 0) {
        this.jamT = 0.5;
        g.jamTowers(this.x, 70, 1.2);
      }
      this.burnCheck(this.legF.alive ? this.legF : this.core, dt);
      if (Math.random() < dt * 8) {
        P.smoke(this.x + 42, this.y - 266 + this.drop, 1, { r0: 9, grow: 3, life: 1.3, alpha: 0.4, rise: 70, color: '#2a2330' });
      }
    }

    drawLeg(ctx, z, hipX, hipY, footX, lift) {
      const kneeX = footX + (footX < 0 ? -12 : 12), kneeY = -64 - lift * 0.6 + this.drop * 0.4;
      const fy = -lift;
      if (!z.alive) {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 22;
        line(ctx, hipX, hipY, footX, -12);
        ctx.strokeStyle = '#231c38';
        ctx.lineWidth = 15;
        line(ctx, hipX, hipY, footX, -12);
        return;
      }
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? (z.flash > 0 ? '#ffffff' : '#3a3058') : OUT;
        ctx.lineWidth = pass ? 18 : 24;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, fy - 12);
        ctx.stroke();
      }
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : STEEL;
      circle(ctx, kneeX, kneeY, 17);
      fs(ctx);
      ctx.fillStyle = '#ff5d5d';
      circle(ctx, kneeX, kneeY, 5);
      ctx.fill();
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : '#2d2545';
      roundRect(ctx, footX - 32, fy - 17, 64, 17, 6);
      fs(ctx);
    }

    draw(ctx) {
      const t = this.t, drop = this.drop;
      const BODY = '#4a3d6b', HI = '#7d6db0', DARK = '#231c38';
      const fl = (z, col) => (z.flash > 0 ? '#ffffff' : col);
      const walking = this.mode === 'walk';
      const liftF = walking ? Math.max(0, Math.sin(this.stepPh)) * 16 : 0;
      const liftB = walking ? Math.max(0, -Math.sin(this.stepPh)) * 16 : 0;
      const hipY = -118 + drop;
      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.dying > 0) ctx.translate(rand(-3, 3), rand(-3, 3));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      /* rear arm */
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 21;
      line(ctx, 48, -204 + drop, 64, -150 + drop);
      ctx.strokeStyle = DARK;
      ctx.lineWidth = 15;
      line(ctx, 48, -204 + drop, 64, -150 + drop);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = DARK;
      circle(ctx, 66, -138 + drop, 15);
      fs(ctx);
      /* legs and pelvis */
      this.drawLeg(ctx, this.legB, 30, hipY, 48, liftB);
      this.drawLeg(ctx, this.legF, -30, hipY, -44, liftF);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillStyle = DARK;
      roundRect(ctx, -50, hipY - 14, 100, 32, 11);
      fs(ctx);
      /* smoke stacks */
      roundRect(ctx, 34, -264 + drop, 13, 42, 3);
      fs(ctx);
      roundRect(ctx, 52, -252 + drop, 11, 32, 3);
      fs(ctx);
      /* torso */
      ctx.fillStyle = fl(this.core, BODY);
      poly(ctx, [-66, -230 + drop, 60, -230 + drop, 48, -122 + drop, -54, -122 + drop]);
      fs(ctx);
      ctx.fillStyle = rgba(HI, 0.9);
      poly(ctx, [-60, -226 + drop, 54, -226 + drop, 52, -214 + drop, -59, -214 + drop]);
      ctx.fill();
      ctx.fillStyle = HI;
      circle(ctx, -62, -214 + drop, 20);
      fs(ctx);
      circle(ctx, 58, -214 + drop, 18);
      fs(ctx);
      /* head */
      ctx.fillStyle = BODY;
      ctx.beginPath();
      ctx.arc(-10, -230 + drop, 23, Math.PI, 0);
      ctx.closePath();
      fs(ctx);
      ctx.fillStyle = '#ff5d5d';
      roundRect(ctx, -29, -245 + drop, 23, 7, 3.5);
      ctx.fill();
      /* furnace core behind its shutters */
      const cx = -4, cy = -170 + drop, d = this.door;
      ctx.fillStyle = '#12101c';
      circle(ctx, cx, cy, 33);
      fs(ctx);
      if (d > 0.02) {
        ctx.fillStyle = rgba('#ffb04a', 0.9);
        circle(ctx, cx, cy, 24 * d);
        ctx.fill();
        ctx.fillStyle = '#fff3c4';
        circle(ctx, cx, cy, 12 * d * (0.8 + 0.2 * Math.sin(t * 20)));
        ctx.fill();
        ctx.strokeStyle = '#ff7a2f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 27 * d, t * 4, t * 4 + 4);
        ctx.stroke();
      }
      ctx.save();
      circle(ctx, cx, cy, 31.5);
      ctx.clip();
      ctx.fillStyle = STEEL;
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      ctx.fillRect(cx - 34, cy - 34 - d * 31, 68, 33);
      ctx.strokeRect(cx - 34, cy - 34 - d * 31, 68, 33);
      ctx.fillRect(cx - 34, cy + 1 + d * 31, 68, 33);
      ctx.strokeRect(cx - 34, cy + 1 + d * 31, 68, 33);
      ctx.restore();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      circle(ctx, cx, cy, 33);
      ctx.stroke();
      /* cannon arm */
      if (this.arm.alive) {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 23;
        line(ctx, -62, -210 + drop, -88, -180 + drop);
        ctx.strokeStyle = fl(this.arm, BODY);
        ctx.lineWidth = 17;
        line(ctx, -62, -210 + drop, -88, -180 + drop);
        ctx.save();
        ctx.translate(-88, -178 + drop);
        ctx.rotate(-2.72);
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 3;
        ctx.fillStyle = fl(this.arm, DARK);
        roundRect(ctx, -6 - this.recoil * 10, -14, 64, 28, 7);
        fs(ctx);
        ctx.fillStyle = STEEL;
        roundRect(ctx, 50 - this.recoil * 10, -17, 13, 34, 4);
        fs(ctx);
        ctx.restore();
      } else {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 3;
        ctx.fillStyle = DARK;
        circle(ctx, -70, -202 + drop, 13);
        fs(ctx);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, -18, -241 + drop, 26, '#ff5d5d', 0.6);
      if (d > 0.02) CK.glow(ctx, cx, cy, 70 * d, '#ffb04a', 0.5);
      ctx.restore();
      ctx.restore();

      /* beam effects, in world space */
      const wx = this.zx(this.core), wy = this.zy(this.core);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (this.mode === 'charge') {
        CK.glow(ctx, wx, wy, 50 + this.charge * 120, '#ffb04a', 0.5 + this.charge * 0.4);
        ctx.strokeStyle = rgba('#ff5d5d', 0.25 + 0.5 * this.charge * (0.5 + 0.5 * Math.sin(t * 40)));
        ctx.lineWidth = 2 + this.charge * 3;
        ctx.setLineDash([14, 10]);
        line(ctx, wx, wy, 150, 470);
        ctx.setLineDash([]);
      }
      if (this.beamT > 0) {
        const k = this.beamT / 0.4;
        ctx.strokeStyle = rgba('#ffb04a', k);
        ctx.lineWidth = 36 * k + 4;
        line(ctx, wx, wy, 150, 470);
        ctx.strokeStyle = rgba('#ffffff', k);
        ctx.lineWidth = 14 * k + 2;
        line(ctx, wx, wy, 150, 470);
        CK.glow(ctx, 150, 470, 170, '#ffb04a', k);
      }
      ctx.restore();
    }
  }

  const TYPES = { grinder: Grinder, barge: Barge, colossus: Colossus };

  CK.bosses = {
    create(game, id, mul) {
      return new TYPES[id](game, mul);
    },
    names: { grinder: 'The Grinder', barge: 'The Sky Barge', colossus: 'The Colossus' },
    hints: {
      grinder: 'Its blade blocks shots from the front. Lob shells onto the boiler on its back.',
      barge: 'Pop the three gas cells to bring it down, then crack the reactor.',
      colossus: 'Its chest opens while it charges. Hit the core hard to cancel the beam — or break a leg.'
    }
  };
})(window.CK = window.CK || {});

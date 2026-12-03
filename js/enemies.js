/* Crater Keep — the Clanker horde: how each machine moves, attacks, gets thrown around and dies. */
(function (CK) {
  'use strict';
  const { clamp, lerp, smoothstep, rand } = CK.util;
  const C = CK.C;
  const sfx = CK.audio.sfx;

  class Enemy {
    constructor(game, type, x, o) {
      o = o || {};
      const def = CK.data.ENEMIES[type];
      const rng = game.rng;
      this.game = game;
      this.def = def;
      this.x = x;
      this.r = def.r;
      this.scale = 1;
      this.maxHp = this.hp = Math.max(1, Math.round(def.hp * game.hpMul));
      this.shieldMax = this.shieldHp = def.shield ? Math.round(def.shield * game.hpMul) : 0;
      this.speedMul = 0.92 + rng() * 0.16;
      this.lane = rng();                 // where in the scrum at the wall this one ends up
      this.alive = true;
      this.vx = 0;
      this.vy = 0;
      this.pvx = 0;                      // shove velocity (flyers only)
      this.pvy = 0;
      this.age = 0;
      this.animT = rng() * 10;
      this.atkAnim = 0;
      this.atkT = 0.3 + rng() * 0.6;
      this.flash = 0;
      this.shieldFlash = 0;
      this.recoil = 0;
      this.frozen = 0;
      this.chillT = 0;
      this.chillK = 0;
      this.burnT = 0;
      this.marked = 0;
      this.markT = 0;
      this.stun = 0;
      this.spin = 0;
      this.spinV = 0;
      this.tilt = 0;
      this.squash = 0;
      this.tiltAir = 0;
      this.burrowed = false;
      this.launched = false;             // thrown by a blast or a Kicker: fair game for a juggle
      this.wet = false;
      this.inPit = false;
      this.inFire = false;
      this.dotAcc = 0;
      this.dotT = 0;
      this.dotCol = '#ff9a4a';
      this.blockT = 0;
      this.staggerT = 0;
      this.progT = 0;
      this.stuckN = 0;
      this.progX = x;
      this.progY = 0;
      this.moving = false;
      this.phase = rng() * 6.283;
      if (def.flying) {
        this.state = 'fly';
        this.y = o.y !== undefined ? o.y : (def.kamikaze ? 170 + rng() * 170 : 225 + rng() * 105);
        this.baseY = this.y;
        this.holdX = 300 + this.lane * 120;
        this.bombT = 1 + rng() * 1.5;
      } else {
        this.state = 'walk';
        this.y = o.y !== undefined ? o.y : game.terrain.heightAt(x);
        this.leapT = def.leap ? 0.6 + rng() * def.leap.every : 0;
        this.shotT = def.shot ? 1 + rng() * 1.5 : 0;
        this.rounds = def.shot ? def.shot.mag : 0;
        this.burrowT = def.burrow ? 0.8 + rng() * 0.8 : 0;
        this.jamT = 0;
        if (o.pop) {
          this.state = 'air';
          this.vx = rand(-70, 120);
          this.vy = -rand(180, 310);
          this.spinV = rand(-6, 6);
        }
      }
      this.progY = this.y;
      this.dy = this.y;
    }

    get cx() {
      return this.x;
    }

    get cy() {
      return this.def.flying ? this.y : this.y - Math.min(this.def.h * 0.5, this.r + 8);
    }

    /* Is the point within `pad` of this machine's body? Ground units are a capsule standing on their feet. */
    hits(px, py, pad) {
      if (this.burrowed) return false;
      const rr = this.r * 0.92 + pad;
      const dx = px - this.x;
      if (dx > rr || dx < -rr) return false;
      let dy;
      if (this.def.flying) {
        dy = py - this.y;
      } else {
        const top = this.y - Math.max(this.r, this.def.h - this.r), bot = this.y - this.r;
        dy = py - (py < top ? top : py > bot ? bot : py);
      }
      return dx * dx + dy * dy <= rr * rr;
    }

    update(dt) {
      const g = this.game, def = this.def, T = g.terrain;
      this.age += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.shieldFlash > 0) this.shieldFlash -= dt;
      if (this.blockT > 0) this.blockT -= dt;
      if (this.staggerT > 0) this.staggerT -= dt;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 3);
      if (this.atkAnim > 0) this.atkAnim = Math.max(0, this.atkAnim - dt * 3.2);
      if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 4);
      if (this.markT > 0) {
        this.markT -= dt;
        if (this.markT <= 0) this.marked = 0;
      }
      if (this.frozen > 0) this.frozen -= dt;
      if (this.chillT > 0) {
        this.chillT -= dt;
        if (this.chillT <= 0) this.chillK = 0;
      }
      if (this.stun > 0) this.stun -= dt;

      if (!def.flying) {
        const grounded = this.state !== 'air' && !this.burrowed;
        this.wet = grounded && T.waterAt(this.x) > 6;
        this.inPit = T.dugAt(this.x) > 10;
        this.inFire = grounded && T.fireAt(this.x) > 0.1;
        if (this.inFire) this.burnT = Math.max(this.burnT, 1.5);
        if (this.wet) this.burnT = 0;
      }
      if (this.burnT > 0) {
        this.burnT -= dt;
        this.chillT = 0;
        this.chillK = 0;
        if (this.frozen > 0.15) this.frozen = 0.15;
        this.dot(g.fireDps * (this.inFire ? 1 : 0.5) * dt, '#ff9a4a');
        if (!this.alive) return;
        if (Math.random() < dt * 9) {
          g.particles.puffs(this.x + rand(-8, 8), this.cy + rand(-10, 6), 1, { r0: 6, life: 0.3, rise: 50, speed: 20 });
        }
      }
      if (this.dotT > 0) this.dotT -= dt;
      if (this.dotAcc >= 1 && this.dotT <= 0) this.flushDot();

      const held = this.frozen > 0 || this.stun > 0;
      const spd = held ? 0 : g.enemySpeed * this.speedMul * (1 - this.chillK) * (this.wet ? 0.55 : 1) *
        (this.inPit && g.mods.tar > 0 && !def.flying ? 1 - g.mods.tar : 1);
      this.moving = false;

      if (def.flying) this.updateFlyer(dt, spd);
      else if (this.state === 'air') this.updateAir(dt);
      else if (this.burrowed) this.updateBurrow(dt, spd);
      else if (this.state === 'attack') this.updateAttack(dt, held);
      else if (this.state === 'siege') this.updateSiege(dt, held);
      else this.updateWalk(dt, spd, held);
      if (!this.alive) return;

      if (!held) this.animT += dt * (this.moving ? 0.35 + 0.65 * clamp(spd, 0, 1.5) : 0.25);
      this.dy = this.y;

      /* safety net: a walker that has made no headway for a long time gets a hop to free it */
      if (!def.flying && this.state === 'walk' && !held) {
        this.progT += dt;
        if (this.progT > 9) {
          if (this.progX - this.x < 5 && Math.abs(this.progY - this.y) < 8) {
            this.stuckN++;
            if (this.stuckN >= 2) {      // the hop did not free it: scramble up and over
              this.stuckN = 0;
              this.x -= 46;
              this.y = g.terrain.heightAt(this.x);
              g.particles.smoke(this.x, this.y - 6, 4, { r0: 8, life: 0.5, alpha: 0.35, color: g.pal.dirt, rise: 16, speed: 50 });
            } else {
              this.state = 'air';
              this.vx = -90;
              this.vy = -430;
              this.y -= 3;
              this.launched = false;
            }
          } else {
            this.stuckN = 0;
          }
          this.progT = 0;
          this.progX = this.x;
          this.progY = this.y;
        }
      }
      if (this.x > C.W + 400 || this.y > C.H + 300) this.alive = false;
    }

    stopX() {
      return C.WALL_X + this.def.reach + this.lane * 40;
    }

    updateWalk(dt, spd, held) {
      const g = this.game, def = this.def, T = g.terrain;
      const gy = T.heightAt(this.x);
      if (gy - this.y > 9) {            // the ground was blown out from under it
        this.fall(0);
        return;
      }
      this.y = gy;
      const slope = Math.atan2(T.heightAt(this.x + 10) - T.heightAt(this.x - 10), 20);
      this.tilt = lerp(this.tilt, clamp(slope, -0.7, 0.7), Math.min(1, dt * 9));
      if (held) return;
      const stopX = this.stopX();
      if (this.x <= stopX) {
        this.state = 'attack';
        return;
      }
      if (def.shot && this.rounds > 0 && this.x <= C.WALL_X + def.shot.range - this.lane * 150) {
        this.state = 'siege';
        return;
      }
      if (def.burrow) {
        this.burrowT -= dt;
        if (this.burrowT <= 0 && this.x > 470) {
          this.setBurrowed(true);
          return;
        }
      }
      if (def.leap) {
        this.leapT -= dt;
        if (this.leapT <= 0 && this.x > stopX + 70 && this.y - T.heightAt(this.x - 46) > 50) {
          this.leapT = 0.4;              // facing a cliff too tall to clear: climb it instead
        } else if (this.leapT <= 0 && this.x > stopX + 70) {
          this.leapT = def.leap.every * (0.85 + Math.random() * 0.3);
          this.state = 'air';
          this.launched = false;
          this.spin = 0;
          this.spinV = 0;
          this.vx = -def.leap.vx * Math.max(0.5, spd);
          this.vy = -def.leap.vy;
          this.y -= 2;
          sfx.leap();
          g.particles.smoke(this.x, this.y - 2, 2, { r0: 6, life: 0.4, alpha: 0.3, color: g.pal.dirt, rise: 10, speed: 40 });
          return;
        }
      }
      if (def.mass >= 9) {               // Brutes trample any tower they walk over
        this.jamT -= dt;
        if (this.jamT <= 0) {
          this.jamT = 0.4;
          g.jamTowers(this.x, 36, 3.5);
        }
      }
      const look = 8;
      const rise = gy - T.heightAt(this.x - look);     // > 0 means uphill
      const ang = Math.atan2(Math.abs(rise), look);
      let s = def.speed;
      if (rise > 0) {
        s = lerp(def.speed, def.climb, smoothstep(0.3, 1.25, ang));
      } else if (ang > 1.05) {           // too steep to walk down: tumble
        this.fall(-def.speed * 0.5 * spd);
        return;
      }
      s *= spd;
      this.x -= Math.max(s * Math.cos(ang), 1.5 * spd) * dt;
      const ny = T.heightAt(this.x);
      if (ny - this.y > 9) {
        this.fall(-s * 0.7);
        return;
      }
      this.y = ny;
      this.moving = true;
    }

    fall(vx) {
      this.state = 'air';
      this.vx = vx;
      this.vy = 0;
      this.launched = false;
      this.spin = 0;
      this.spinV = 0;
    }

    updateAir(dt) {
      const g = this.game, T = g.terrain;
      this.vy += g.gravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin += this.spinV * dt;
      const minX = C.WALL_X + this.r * 0.6;
      if (this.x < minX) {
        this.x = minX;
        if (this.vx < 0) this.vx *= -0.25;
      }
      if (this.x > C.W + 150) {
        this.x = C.W + 150;
        this.vx = 0;
      }
      let gy = T.heightAt(this.x);
      if (this.y > gy + 12 && this.vx !== 0) {         // flew into a hillside
        this.x -= this.vx * dt;
        this.vx *= -0.3;
        gy = T.heightAt(this.x);
      }
      if (this.vy >= 0 && this.y >= gy) {
        const v = this.vy;
        const wasLaunched = this.launched;
        this.y = gy;
        this.state = 'walk';
        this.vx = 0;
        this.vy = 0;
        this.spin = 0;
        this.spinV = 0;
        this.launched = false;
        this.squash = clamp(v / 520, 0, 1);
        this.progT = 0;
        if (v > C.FALL_V) {
          this.stun = Math.max(this.stun, 0.6);
          g.particles.smoke(this.x, gy - 4, 4, { r0: 8, life: 0.6, alpha: 0.35, color: g.pal.dirt, rise: 20, speed: 60 });
          this.takeDamage((v - C.FALL_V) * 0.16 * g.mods.fallDmg, { kind: 'fall' });
        } else if (wasLaunched) {
          this.stun = Math.max(this.stun, 0.3);
        }
      }
    }

    updateAttack(dt, held) {
      const g = this.game, def = this.def;
      this.y = g.terrain.heightAt(this.x);
      this.tilt = lerp(this.tilt, 0, Math.min(1, dt * 8));
      if (this.x > this.stopX() + 8) {
        this.state = 'walk';
        return;
      }
      if (def.suicide) {
        if (held) return;
        g.damageKeep(def.atk * g.diff.dmg, { x: C.WALL_X + 4, y: this.y - 24, src: def.id });
        g.particles.explosion(this.x - 6, this.y - 16, 46);
        g.addLight(this.x, this.y - 16, 190, 0.4);
        g.shake(0.3);
        sfx.explosion(0.7);
        this.alive = false;
        return;
      }
      if (g.mods.thorns > 0) {
        this.dot(g.mods.thorns * dt, '#c9cfe2');
        if (!this.alive) return;
      }
      if (held) return;
      this.atkT -= dt;
      if (this.atkT <= 0) {
        this.atkT = def.atkRate;
        this.atkAnim = 1;
        g.damageKeep(def.atk * g.diff.dmg, { x: C.WALL_X + 4, y: this.y - def.h * 0.55, melee: true, src: def.id });
      }
    }

    /* Siege Crawlers park at long range and lob shells at the Keep. */
    updateSiege(dt, held) {
      const g = this.game, def = this.def, T = g.terrain;
      const gy = T.heightAt(this.x);
      if (gy - this.y > 9) {
        this.fall(0);
        return;
      }
      this.y = gy;
      const slope = Math.atan2(T.heightAt(this.x + 10) - T.heightAt(this.x - 10), 20);
      this.tilt = lerp(this.tilt, clamp(slope, -0.7, 0.7), Math.min(1, dt * 9));
      if (held) return;
      this.shotT -= dt;
      if (this.shotT <= 0) {
        this.shotT = def.shot.rate * (0.9 + Math.random() * 0.2);
        this.recoil = 1;
        g.enemyLob(this.x - 18, this.y - 60, def.shot.dmg * g.diff.dmg, def.id);
        if (--this.rounds <= 0) {       // magazine empty: stop shelling and go ram the wall instead
          this.state = 'walk';
          g.particles.text(this.x, this.y - def.h - 30, 'OUT OF SHELLS', '#ff9a8a', 15, { jitter: 0 });
        }
      }
    }

    updateBurrow(dt, spd) {
      const g = this.game, T = g.terrain;
      this.x -= this.def.tunnel * spd * dt;
      this.y = T.heightAt(this.x);
      this.moving = true;
      if (Math.random() < dt * 14) g.particles.dirt(this.x + 16, this.y, 1, [g.pal.dirt, g.pal.soil], 110);
      this.burrowT -= dt;
      if (this.x <= 330 || this.burrowT <= 0) this.setBurrowed(false);       // has to come up for air now and then
    }

    setBurrowed(on) {
      const g = this.game;
      this.burrowed = on;
      this.burrowT = on ? 5.5 : 3.4;      // seconds under the ground / on top of it
      this.tilt = 0;
      g.particles.dirt(this.x, this.y, 8, [g.pal.dirt, g.pal.soil], 240);
      g.particles.smoke(this.x, this.y - 6, 3, { r0: 9, life: 0.6, alpha: 0.35, color: g.pal.dirt });
      sfx.dirt();
    }

    /* A blast on top of a tunnelling Burrower throws it out of the ground. */
    unearth() {
      if (!this.burrowed) return;
      const g = this.game;
      this.burrowed = false;
      this.burrowT = 5;
      this.state = 'air';
      this.vx = rand(40, 120);
      this.vy = -rand(330, 420);
      this.spinV = rand(-8, 8);
      this.launched = true;
      this.y -= 4;
      this.stun = 1.4;
      g.particles.dirt(this.x, this.y, 10, [g.pal.dirt, g.pal.soil], 300);
      g.particles.text(this.x, this.y - 44, 'DUG UP!', '#ffb04a', 18);
      sfx.unearth();
    }

    updateFlyer(dt, spd) {
      const g = this.game, def = this.def;
      this.moving = true;
      const damp = Math.max(0, 1 - dt * 2.5);
      this.pvx *= damp;
      this.pvy *= damp;
      this.x += this.pvx * dt;
      this.baseY = clamp(this.baseY + this.pvy * dt, 110, g.terrain.heightAt(this.x) - 50);
      if (def.kamikaze) {
        const dx = 150 - this.x, dy = 468 - this.baseY;
        const d = Math.hypot(dx, dy) || 1;
        const vx = dx / d * def.speed * spd, vy = dy / d * def.speed * spd;
        this.x += vx * dt;
        this.baseY += vy * dt;
        this.y = this.baseY + Math.sin(this.age * 6 + this.phase) * 7;
        this.tiltAir = Math.atan2(vy, vx) - Math.PI;
        if (this.x < C.WALL_X - 4 || d < 26) {
          g.damageKeep(def.kamikaze * g.diff.dmg, { x: this.x, y: this.y, src: def.id });
          g.particles.explosion(this.x, this.y, 30);
          g.addLight(this.x, this.y, 150, 0.35);
          sfx.explosion(0.5);
          this.alive = false;
        }
        return;
      }
      this.y = this.baseY + Math.sin(this.age * 1.3 + this.phase) * 9;
      if (this.x > this.holdX) {
        this.x -= def.speed * spd * dt;
      } else if (spd > 0) {
        this.bombT -= dt;
        if (this.bombT <= 0) {
          this.bombT = def.bomb.rate * (0.85 + Math.random() * 0.3);
          g.enemyBomb(this.x, this.y + 30, def.bomb.dmg * g.diff.dmg, def.id);
        }
      }
    }

    /* ---------------------------------------------------------------- damage and status */
    /* Returns the damage that actually got through (0 when a shield ate it). */
    takeDamage(amount, o) {
      if (!this.alive || this.burrowed) return 0;
      o = o || {};
      const g = this.game, def = this.def, kind = o.kind || 'blast';
      const explosive = kind === 'blast' || kind === 'direct';
      if (this.shieldHp > 0 && explosive && !o.pierce && o.bx !== undefined && o.bx < this.x - 2) {
        this.shieldHp -= amount;
        this.shieldFlash = 0.12;
        sfx.clang();
        g.particles.sparks(this.x - 26, this.y - 30, 5, { speed: 220, life: 0.3, color: '#bfeaff' });
        if (this.shieldHp <= 0) {
          this.shieldHp = 0;
          sfx.shieldBreak();
          g.particles.debris(this.x - 26, this.y - 30, 7, ['#bcc5db', '#7fe7ff', '#3a4a68'], 300);
          g.particles.text(this.x, this.y - def.h - 22, 'SHIELD DOWN', '#7fe7ff', 17);
        } else if (this.blockT <= 0) {
          this.blockT = 0.7;
          g.particles.text(this.x - 20, this.y - def.h - 10, 'BLOCKED', '#9fb4d8', 14);
        }
        return 0;
      }
      let dmg = amount;
      if (def.armor && !o.pierce && kind !== 'fall') dmg = Math.max(dmg * 0.25, dmg - def.armor);
      if (this.marked > 0) dmg *= 1 + this.marked;
      if (this.inPit && g.mods.pitDmg > 0) dmg *= 1 + g.mods.pitDmg;
      if (def.flying) dmg *= g.mods.flyerDmg;
      if (explosive) {
        if (this.chillT > 0 || this.frozen > 0) dmg *= 1.25;
        if (this.launched && this.state === 'air') {
          dmg *= 1.5;
          o.juggle = true;
        }
      }
      if (kind === 'zap' && this.wet) dmg *= 1.5;
      this.hp -= dmg;
      g.stats.damage += dmg;
      this.flash = 0.09;
      /* a direct hit staggers whoever is pounding on the wall and delays its next swing */
      if (kind === 'direct' && this.state === 'attack' && def.atkRate && this.hp > 0) {
        this.atkT = Math.min(def.atkRate, this.atkT + 0.7);
        this.atkAnim = 0;
        if (this.staggerT <= 0) {
          this.staggerT = 1.6;
          g.particles.text(this.x, this.y - def.h - 28, 'STAGGERED', '#bfeaff', 15, { jitter: 0 });
        }
      }
      if (dmg >= 3.5) {
        const big = kind === 'direct';
        const col = big ? '#ffe27a' : kind === 'zap' ? '#fff36b' : kind === 'flak' ? '#ffc98a' : kind === 'fall' ? '#c9d6ea' : '#ffffff';
        g.particles.text(this.x, this.cy - this.r - 10, Math.round(dmg), col, big ? 22 : dmg >= 40 ? 19 : 15);
      }
      if (this.hp <= 0) this.die(o);
      return dmg;
    }

    /* Damage over time (fire, spikes). Shown as a number every so often instead of every frame. */
    dot(amount, color) {
      if (!this.alive || this.burrowed) return;
      const dmg = amount * (1 + this.marked);
      this.hp -= dmg;
      this.game.stats.damage += dmg;
      this.dotAcc += dmg;
      this.dotCol = color;
      if (this.hp <= 0) {
        this.flushDot();
        this.die({ kind: 'burn' });
      }
    }

    flushDot() {
      if (this.dotAcc >= 1) {
        this.game.particles.text(this.x, this.cy - this.r - 8, Math.round(this.dotAcc), this.dotCol, 14);
      }
      this.dotAcc = 0;
      this.dotT = 0.45;
    }

    applyChill(k, t) {
      if (!this.alive || this.burrowed || this.burnT > 0) return;
      this.chillK = Math.max(this.chillK, Math.min(0.75, k));
      this.chillT = Math.max(this.chillT, t);
    }

    freeze(t) {
      if (!this.alive || this.burrowed) return;
      this.burnT = 0;
      this.frozen = Math.max(this.frozen, t);
    }

    ignite(t) {
      if (!this.alive || this.burrowed || this.wet) return;
      this.burnT = Math.max(this.burnT, t);
    }

    /* Thrown by an explosion. The impulse is shared out by weight; Brutes simply shrug. */
    knock(ix, iy) {
      if (!this.alive || this.burrowed) return;
      const def = this.def;
      if (def.flying) {
        this.pvx += ix / def.mass * 0.5;
        this.pvy += iy / def.mass * 0.5;
        return;
      }
      if (def.mass > 7) return;
      const vx = ix / def.mass, vy = iy / def.mass;
      if (Math.hypot(vx, vy) < 70) return;
      this.goAir();
      this.vx += vx;
      this.vy += Math.min(vy, -60);
    }

    /* Booted by a Kicker or heaved up by an Earthmover. */
    toss(vx, vy) {
      if (!this.alive || this.burrowed || this.def.flying || this.def.mass > 7) return;
      const k = 1 / Math.sqrt(this.def.mass);
      this.goAir();
      this.vx = vx * k;
      this.vy = vy * k;
    }

    /* Dragged by a gravity well. */
    pull(dvx, dvy) {
      if (!this.alive || this.burrowed) return;
      if (this.def.flying) {
        this.pvx = clamp(this.pvx + dvx, -300, 300);
        this.pvy = clamp(this.pvy + dvy, -300, 300);
        return;
      }
      this.goAir();
      this.vx = clamp(this.vx + dvx, -420, 420);
      this.vy = clamp(this.vy + dvy, -420, 420);
    }

    goAir() {
      if (this.state !== 'air') {
        this.state = 'air';
        this.vx = 0;
        this.vy = 0;
        this.y -= 3;
        this.spin = 0;
      }
      if (!this.launched) this.spinV = rand(-7, 7);
      this.launched = true;
    }

    die(info) {
      if (!this.alive) return;
      this.alive = false;
      const g = this.game, def = this.def, P = g.particles;
      const S = CK.art.enemySchemes[def.id];
      const cx = this.cx, cy = this.cy;
      const big = def.mass >= 5;
      P.explosion(cx, cy, big ? 52 : 20 + def.r * 0.6, { noSmoke: !big });
      P.debris(cx, cy, big ? 14 : 4 + Math.round(def.r / 4), [S.body, S.hi, S.metal, S.accent], big ? 380 : 280);
      g.addLight(cx, cy, 90 + def.r * 2, 0.3);
      sfx.die(big ? 1 : def.r / 30);
      if (big) g.shake(0.3);
      if (def.spawn) {
        for (let i = 0; i < def.spawn.n; i++) {
          g.spawnEnemy(def.spawn.type, this.x + (i - 1) * 10, { pop: true, y: this.y - 20 });
        }
      }
      g.onKill(this, info || {});
    }
  }

  CK.Enemy = Enemy;
})(window.CK = window.CK || {});

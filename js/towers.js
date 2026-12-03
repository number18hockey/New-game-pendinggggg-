/* Crater Keep — towers. They are launched from the cannon as pods and unfold where they land.
   Landing a pod on a tower of the same kind upgrades it. */
(function (CK) {
  'use strict';
  const { clamp, rand } = CK.util;
  const sfx = CK.audio.sfx;

  class Tower {
    constructor(game, type, x) {
      this.game = game;
      this.type = type;
      this.def = CK.data.TOWERS[type];
      this.x = x;
      this.y = game.terrain.heightAt(x);
      this.level = 1;
      this.merge = 0;          // pods banked toward the next level
      this.spent = 0;          // scrap sunk into it (for the recycle refund)
      this.pods = 1;           // pods used to build and upgrade it
      this.cd = 0.5;
      this.jam = 0;
      this.born = 0;
      this.zap = 0;            // 1 -> 0 "just fired" animation
      this.aim = -0.9;
      this.ready = true;
      this.bump = 0;
      this.moteT = 0;
    }

    stat(name) {
      return this.def[name][this.level - 1];
    }

    get sc() {
      return 1 + (this.level - 1) * 0.1;
    }

    /* Bank one more pod. Level 2 takes one pod, level 3 takes two more. Returns true on a level-up. */
    addPod(cost) {
      this.spent += cost;
      this.pods++;
      this.merge++;
      this.bump = 1;
      if (this.merge >= this.level) {
        this.level++;
        this.merge = 0;
        return true;
      }
      return false;
    }

    update(dt) {
      const g = this.game;
      this.y = g.terrain.heightAt(this.x);
      this.born += dt;
      if (this.zap > 0) this.zap = Math.max(0, this.zap - dt * (this.type === 'bumper' ? 2.4 : 5));
      if (this.bump > 0) this.bump = Math.max(0, this.bump - dt * 3);
      if (this.jam > 0) {
        this.jam -= dt;
        if (Math.random() < dt * 8) g.particles.sparks(this.x + rand(-10, 10), this.y - rand(10, 40), 1, { speed: 120, life: 0.25, color: '#ff9a5c' });
        return;
      }
      if (this.born < 0.5) return;
      this[this.type](dt);
    }

    tesla(dt) {
      const g = this.game;
      this.cd -= dt;
      if (this.cd > 0) return;
      const R = this.stat('range');
      const tx = this.x, ty = this.y - 50 * this.sc;
      let found = false;
      for (const e of g.enemies) {
        if (!e.alive || e.burrowed || e.def.flying) continue;
        const dx = e.cx - tx, dy = e.cy - ty;
        if (dx * dx + dy * dy < R * R) {
          found = true;
          break;
        }
      }
      if (!found && !(g.boss && g.boss.alive && g.boss.nearestPart(tx, ty, R))) {
        this.cd = 0.08;
        return;
      }
      this.cd = this.stat('rate');
      this.zap = 1;
      g.chainLightning(tx, ty, {
        n: 1 + this.stat('chain') + g.mods.teslaChain, dmg: this.stat('dmg'), range: R, hop: 135, src: 'tesla'
      });
      g.addLight(tx, ty, 170, 0.2);
      sfx.zap();
    }

    flak(dt) {
      const g = this.game;
      const R = this.stat('range');
      const ox = this.x, oy = this.y - 18 * this.sc;
      let tgt = null, kind = 0, bd = R * R, tx = 0, ty = 0;
      for (const e of g.enemies) {
        if (!e.alive || !e.def.flying) continue;
        const dx = e.cx - ox, dy = e.cy - oy, d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          tgt = e;
          kind = 1;
          tx = e.cx;
          ty = e.cy;
        }
      }
      if (!tgt) {
        for (const s of g.eshots) {
          if (!s.alive) continue;
          const dx = s.x - ox, dy = s.y - oy, d = dx * dx + dy * dy;
          if (d < bd) {
            bd = d;
            tgt = s;
            kind = 2;
            tx = s.x;
            ty = s.y;
          }
        }
      }
      if (!tgt && g.boss && g.boss.alive) {
        const p = g.boss.flakPart(ox, oy, R);
        if (p) {
          tgt = p.part;
          kind = 3;
          tx = p.x;
          ty = p.y;
        }
      }
      this.cd -= dt;
      if (!tgt) {
        if (this.cd < 0) this.cd = 0;
        return;
      }
      let d = Math.atan2(ty - oy, tx - ox) - this.aim;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.aim += clamp(d, -9 * dt, 9 * dt);
      if (this.cd > 0 || Math.abs(d) > 0.3) return;
      this.cd = this.stat('rate');
      this.zap = 1;
      const mx = ox + Math.cos(this.aim) * 28, my = oy + Math.sin(this.aim) * 28;
      const dist = Math.hypot(tx - mx, ty - my) || 1;
      g.particles.glows.push({
        k: 0, x: mx, y: my, vx: (tx - mx) / dist * 2600, vy: (ty - my) / dist * 2600,
        life: 0, max: dist / 2600, color: '#ffd9a0', w: 2.6, grav: 0
      });
      g.particles.puffs(tx + rand(-7, 7), ty + rand(-7, 7), 1, { r0: 7, life: 0.18, speed: 30 });
      g.addLight(mx, my, 90, 0.12);
      sfx.flak();
      const dmg = this.stat('dmg');
      if (kind === 1) tgt.takeDamage(dmg, { kind: 'flak', src: 'flak' });
      else if (kind === 2) {
        if (Math.random() < 0.3 + 0.15 * this.level) tgt.kill();
      } else g.boss.damagePart(tgt, dmg, { kind: 'flak', src: 'flak' });
    }

    cryo(dt) {
      const g = this.game;
      const R = this.stat('range'), k = this.stat('slow');
      const cy = this.y - 26;
      for (const e of g.enemies) {
        if (!e.alive || e.burrowed) continue;
        const dx = e.cx - this.x, dy = e.cy - cy;
        if (dx * dx + dy * dy > R * R) continue;
        e.applyChill(k + (e.inPit ? 0.15 : 0), 0.4);
      }
      if (g.boss && g.boss.alive) g.boss.chill(this.x, cy, R, k * 0.5, 0.4);
      this.moteT -= dt;
      if (this.moteT <= 0) {
        this.moteT = 0.09;
        const a = rand(0, Math.PI * 2), rr = R * Math.sqrt(Math.random());
        g.particles.motes(this.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 1, { color: '#d6f4ff', life: 1, r: 2.2, speed: 14, rise: 12, spread: 2 });
      }
    }

    bumper(dt) {
      const g = this.game;
      this.cd -= dt;
      this.ready = this.cd <= 0;
      if (!this.ready) return;
      const R = this.stat('range'), mm = this.stat('maxMass'), dmg = this.stat('dmg'), cap = this.stat('cap');
      let n = 0;
      for (const e of g.enemies) {
        if (n >= cap) break;
        if (!e.alive || e.burrowed || e.def.flying || e.state === 'air' || e.def.mass > mm) continue;
        if (Math.abs(e.x - this.x) > R + e.r * 0.5 || Math.abs(e.y - this.y) > 34) continue;
        e.takeDamage(dmg, { kind: 'kick', src: 'bumper' });
        if (e.alive) e.toss(rand(230, 330), -rand(470, 540));
        n++;
      }
      if (n) {
        this.cd = this.stat('cd');
        this.zap = 1;
        this.ready = false;
        g.particles.ring(this.x, this.y - 12, 10, 54, '#7dffb0', 0.25, 4);
        sfx.boing();
      }
    }

    beacon() {
      const g = this.game;
      const R = this.stat('range'), amp = this.stat('amp');
      const cy = this.y - 40;
      for (const e of g.enemies) {
        if (!e.alive || e.burrowed) continue;
        const dx = e.cx - this.x, dy = e.cy - cy;
        if (dx * dx + dy * dy > R * R) continue;
        if (amp >= e.marked) e.marked = amp;
        e.markT = 0.2;
      }
      if (g.boss && g.boss.alive && Math.abs(g.boss.x - this.x) < R + 90) g.boss.mark(amp);
    }
  }

  CK.Tower = Tower;
})(window.CK = window.CK || {});

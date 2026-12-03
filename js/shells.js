/* Crater Keep — things that fly: the player's shells and tower pods, enemy bombs, and the lingering
   effects some shells leave behind (gravity wells, skyfall flares). */
(function (CK) {
  'use strict';
  const { clamp, rand } = CK.util;
  const C = CK.C;
  const sfx = CK.audio.sfx;

  class Shell {
    constructor(game, ammo, x, y, vx, vy, o) {
      o = o || {};
      this.game = game;
      this.ammo = ammo;
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.age = 0;
      this.alive = true;
      this.trail = [];
      this.trailT = 0;
      this.smokeT = 0;
      this.scale = o.scale || 1;
      this.dmgMul = o.dmgMul || 1;
      this.pod = o.pod || null;         // tower type carried by a pod
      this.cost = o.cost || 0;
      this.child = !!o.child;           // fragments never split again
      this.root = o.root || this;       // the shot this fragment came from (for accuracy stats)
      this.bounces = o.bounces || 0;
      this.over = o.over || null;       // per-shell stat overrides
      this.drilling = 0;
      this.whistled = false;
      this.proxE = null;
      this.proxD2 = 0;
      this.scored = false;
      this.fromPlayer = o.fromPlayer !== false;
    }

    update(dt) {
      const g = this.game, am = this.ammo, T = g.terrain;
      this.age += dt;
      if (this.age > 14) {
        this.alive = false;
        return;
      }
      if (this.drilling > 0) {
        this.updateDrill(dt);
        return;
      }
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.016;
        this.trail.push(this.x, this.y);
        if (this.trail.length > 28) this.trail.splice(0, 2);
      }

      let ax = 0, ay = 0;
      if (am.id !== 'meteor') {
        ax = g.windAccel * am.windK * g.mods.wind;
        ay = g.gravity;
        if (g.mods.magnet && this.vy > 0 && !this.pod && am.id !== 'shard') {
          const tgt = g.nearestEnemy(this.x, this.y, 200);
          if (tgt) ax += clamp((tgt.cx - this.x) * 9, -750, 750);
        }
      }
      /* exact step for constant acceleration, so the aim preview matches at any frame rate */
      const nx = this.x + this.vx * dt + 0.5 * ax * dt * dt;
      const ny = this.y + this.vy * dt + 0.5 * ay * dt * dt;
      const rising = this.vy < 0;
      this.vx += ax * dt;
      this.vy += ay * dt;
      if (rising && this.vy >= 0 && this.onApex()) return;

      const dist = Math.hypot(nx - this.x, ny - this.y);
      const steps = Math.max(1, Math.ceil(dist / 5));
      const sx = (nx - this.x) / steps, sy = (ny - this.y) / steps;
      let px = this.x, py = this.y;
      for (let i = 0; i < steps; i++) {
        px += sx;
        py += sy;
        if (!this.pod) {
          const hit = g.shellHitTest(px, py, this);
          if (hit) {
            this.x = px;
            this.y = py;
            this.impact(hit);
            return;
          }
        }
        if (this.age > 0.1 && px < 190 && py > g.keepTopAt(px)) {
          this.x = px;
          this.y = py;
          this.fizzle();
          return;
        }
        const gy = T.heightAt(px);
        if (py >= gy) {
          this.x = px;
          this.y = gy;
          this.impact(null);
          return;
        }
      }
      this.x = nx;
      this.y = ny;

      if (am.id === 'cluster' && this.vy > 0 && T.heightAt(this.x + this.vx * 0.2) - this.y < 175) {
        this.splitCluster(false);
        return;
      }
      if (this.x > C.W + 300 || this.x < -220 || this.y > C.H + 120) {
        this.alive = false;
        if (this.pod) g.refundPod(this, 'Pod lost');
        return;
      }
      if (am.trail !== 2 && am.trail !== 3) {
        this.smokeT -= dt;
        if (this.smokeT <= 0) {
          this.smokeT = 0.045;
          g.particles.smoke(this.x, this.y, 1, { r0: 3, grow: 2.3, life: 0.42, alpha: 0.2, rise: 4, speed: 4, spread: 1, color: '#e2dcec' });
        }
      }
      if (!this.whistled && this.vy > 140 && !this.child && this.fromPlayer && am.id !== 'meteor') {
        this.whistled = true;
        sfx.whistle(clamp((T.heightAt(this.x) - this.y) / 520, 0.3, 1.3));
      }
    }

    /* Returns true if the shell was replaced by fragments. */
    onApex() {
      const g = this.game;
      if (this.ammo.id === 'mortar' && !this.child && g.mods.split > 0) {
        const n = g.mods.split;
        const each = n >= 5 ? 0.42 : 0.55;
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
          g.shells.push(new Shell(g, this.ammo, this.x, this.y, this.vx * (1 + f * 0.085), this.vy + Math.abs(f) * 24, {
            child: true, root: this.root, dmgMul: this.dmgMul * each, scale: 0.78
          }));
        }
        g.particles.flash(this.x, this.y, 46, '#ffe9a8', 0.12);
        g.particles.sparks(this.x, this.y, 6, { speed: 160, life: 0.25 });
        this.alive = false;
        return true;
      }
      return false;
    }

    splitCluster(onImpact) {
      const g = this.game;
      const up = g.ammoUp.cluster || 0;
      const n = this.ammo.split + 3 * up;
      const bomblet = CK.data.AMMO.bomblet;
      for (let i = 0; i < n; i++) {
        const f = (i / (n - 1) - 0.5) * 2;
        const vx = onImpact ? f * 210 + rand(-20, 20) : this.vx * 0.75 + f * 150 + rand(-15, 15);
        const vy = onImpact ? -rand(190, 310) : this.vy * 0.6 + rand(-40, 40);
        g.shells.push(new Shell(g, bomblet, this.x, this.y - (onImpact ? 8 : 0), vx, vy, { child: true, root: this.root }));
      }
      g.particles.flash(this.x, this.y, 60, '#ffb0a0', 0.12);
      g.particles.sparks(this.x, this.y, 10, { speed: 220, life: 0.3, color: '#ff6d6d' });
      sfx.bounce();
      this.alive = false;
    }

    startDrill() {
      const g = this.game;
      const up = g.ammoUp.driller || 0;
      const sp = Math.hypot(this.vx, this.vy) || 1;
      let dx = this.vx / sp, dy = Math.max(this.vy / sp, 0.55);
      const l = Math.hypot(dx, dy);
      this.dirX = dx / l;
      this.dirY = dy / l;
      this.drilling = this.ammo.drill * (1 + 0.35 * up) / 280;
      this.entryX = this.x;
      this.entryY = this.y;
      sfx.drill();
      g.shake(0.15);
    }

    updateDrill(dt) {
      const g = this.game;
      this.drilling -= dt;
      this.x += this.dirX * 280 * dt;
      this.y += this.dirY * 280 * dt;
      if (Math.random() < dt * 60) {
        g.particles.dirt(this.entryX, this.entryY, 1, [g.pal.soil, g.pal.dirt, g.pal.soilDeep], 240);
        g.particles.smoke(this.entryX, this.entryY - 4, 1, { r0: 6, life: 0.5, alpha: 0.3, color: g.pal.dirt });
      }
      if (this.drilling <= 0 || this.y >= C.BEDROCK - 6) {
        this.alive = false;
        detonate(g, this, null);
      }
    }

    bounce() {
      const g = this.game, am = this.ammo;
      const up = g.ammoUp.bouncer || 0;
      const n = g.terrain.normalAt(this.x);
      g.explode(this.x, this.y, {
        dmg: am.dmg * 0.8, r: am.r * (0.85 + 0.12 * up), crater: am.crater, knock: am.knock,
        src: 'bouncer', shell: this
      });
      const dot = this.vx * n.x + this.vy * n.y;
      this.vx = (this.vx - 2 * dot * n.x) * 0.72;
      this.vy = (this.vy - 2 * dot * n.y) * 0.72;
      if (this.vy > -170) this.vy = -170 - Math.abs(this.vx) * 0.2;
      this.y = Math.min(this.y, g.terrain.heightAt(this.x)) - 5;
      this.bounces--;
      this.proxE = null;
      sfx.bounce();
    }

    impact(hit) {
      const g = this.game, am = this.ammo;
      if (this.pod) {
        this.alive = false;
        g.landPod(this);
        return;
      }
      if (am.id === 'shard') {
        this.alive = false;
        const dmg = am.dmg * g.mods.dmg;
        if (hit && hit.enemy) hit.enemy.takeDamage(dmg, { kind: 'direct', bx: this.x - Math.sign(this.vx) * 12, src: 'shard' });
        else if (hit && hit.boss) hit.boss.damagePart(hit.part, dmg, { kind: 'direct', src: 'shard', bx: this.x });
        g.particles.sparks(this.x, this.y, 3, { speed: 130, life: 0.2 });
        return;
      }
      if (!hit) {
        if (am.id === 'driller') {
          this.startDrill();
          return;
        }
        if (am.id === 'bouncer' && this.bounces > 0) {
          this.bounce();
          return;
        }
      }
      this.alive = false;
      if (am.id === 'cluster') {
        this.splitCluster(true);
        return;
      }
      detonate(g, this, hit);
    }

    /* Thudding into your own Keep does nothing (and a pod bounces back for a refund). */
    fizzle() {
      const g = this.game;
      this.alive = false;
      g.particles.smoke(this.x, this.y, 4, { r0: 7, life: 0.5, alpha: 0.4 });
      g.particles.sparks(this.x, this.y, 5, { speed: 150, life: 0.25 });
      if (this.pod) g.refundPod(this, 'Pod bounced off the Keep');
    }
  }

  /* What each kind of shell does when it goes off. */
  function detonate(g, s, hit) {
    const am = s.ammo, x = s.x, y = s.y;
    const up = g.ammoUp[am.id] || 0;
    const direct = hit && hit.direct && hit.enemy && !s.child ? hit.enemy : null;
    const part = hit && hit.boss ? hit.part : null;
    const common = { src: am.id, direct, part, shell: s.root, child: s.child, airburst: !!hit, pierce: !!am.pierce };
    const P = g.particles;
    switch (am.id) {
      case 'mortar':
        g.explode(x, y, Object.assign({ dmg: am.dmg * s.dmgMul, r: am.r * (s.child ? 0.85 : 1), crater: am.crater * (s.child ? 0.8 : 1), knock: am.knock }, common));
        if (g.mods.burnCraters > 0 && !hit) g.terrain.addFire(x, g.mods.burnCraters, 26 * g.mods.crater);
        break;
      case 'bomblet':
        g.explode(x, y, Object.assign({ dmg: am.dmg, r: am.r, crater: am.crater, knock: am.knock }, common));
        break;
      case 'driller':
        g.explode(x, y, Object.assign({ dmg: am.dmg * (1 + 0.4 * up), r: am.r, crater: am.crater, knock: am.knock }, common));
        break;
      case 'bouncer':
        g.explode(x, y, Object.assign({ dmg: am.dmg * 1.3, r: am.r * (1.1 + 0.12 * up), crater: am.crater * 1.3, knock: am.knock }, common));
        break;
      case 'mound': {
        const size = 1 + 0.3 * up;
        const gx = x, gyBefore = g.terrain.heightAt(gx);
        g.terrain.raise(gx, am.mound.h * size, am.mound.w * size);
        g.liftEnemies(gx, am.mound.w * size, 10 + 30 * up);
        P.dirt(gx, gyBefore, 16, [g.pal.soil, g.pal.dirt, g.pal.grass], 380);
        P.smoke(gx, gyBefore - 20, 8, { r0: 14, grow: 3, life: 1, alpha: 0.4, spread: 40, color: g.pal.dirt });
        P.ring(gx, gyBefore, 20, am.mound.w * size * 1.2, '#e8c79a', 0.35, 5);
        g.shake(0.35);
        g.addLight(gx, gyBefore, 200, 0.5);
        sfx.mound();
        g.creditHit(s.root);
        break;
      }
      case 'fire': {
        const dur = am.fire.t * (1 + 0.5 * up);
        g.explode(x, y, Object.assign({ dmg: am.dmg, r: am.r, crater: 0, knock: 0, fx: 'fire' }, common));
        g.terrain.addFire(x, dur * (hit ? 0.6 : 1), am.fire.r);
        g.forEnemiesIn(x, y, am.fire.r + 12, (e) => e.ignite(3.5));
        sfx.whoosh();
        break;
      }
      case 'frost': {
        const R = am.r * (1 + 0.2 * up);
        g.explode(x, y, Object.assign({ dmg: am.dmg, r: R, crater: 0, knock: 0, fx: 'frost' }, common));
        const RR = R * g.mods.radius;
        g.forEnemiesIn(x, y, RR, (e) => {
          e.applyChill(am.frost.k, am.frost.t + 2.5 * up);
          if (e.def.mass <= 2.6 && !e.def.flying) e.freeze(am.frost.freeze * (1 + 0.6 * up));
        });
        if (g.boss) g.boss.chill(x, y, RR, 0.35, am.frost.t + 2.5 * up);
        sfx.frost();
        break;
      }
      case 'arc':
        g.explode(x, y, Object.assign({ dmg: am.dmg, r: am.r, crater: am.crater, knock: am.knock, fx: 'arc' }, common));
        g.chainLightning(x, y - 12, { n: am.arc.n + 3 * up, dmg: am.arc.dmg * (1 + 0.25 * up), range: am.arc.range, src: 'arc' });
        sfx.thunder();
        break;
      case 'well':
        g.effects.push(new Well(g, x, y - 34, {
          dur: am.well.t + 0.8 * up, r: am.well.r * (1 + 0.25 * up), dmg: am.dmg * (1 + 0.4 * up),
          br: am.r, crater: am.crater, shell: s.root
        }));
        sfx.well();
        break;
      case 'flare':
        g.effects.push(new Flare(g, x, 1 + up));
        P.flash(x, y, 80, am.color, 0.3);
        g.creditHit(s.root);
        break;
      case 'meteor': {
        const o = s.over || am;
        g.explode(x, y, Object.assign({}, common, { dmg: o.dmg, r: o.r, crater: o.crater, knock: am.knock, big: true, fixed: !!s.over, direct: null, part: null }));
        if (s.over) g.jamTowers(x, 54, 3);
        break;
      }
      default:
        g.explode(x, y, Object.assign({ dmg: am.dmg, r: am.r, crater: am.crater, knock: am.knock }, common));
    }
  }

  /* ------------------------------------------------------------------ enemy projectiles */
  class EShot {
    constructor(game, kind, x, y, vx, vy, dmg, src) {
      this.game = game;
      this.kind = kind;       // 'shell' (lobbed), 'bomb' (dropped), 'rocket' (seeks the Keep)
      this.src = src;         // who fired it: an enemy type or 'boss'
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.dmg = dmg;
      this.alive = true;
      this.r = 9;
      this.age = 0;
      this.smokeT = 0;
    }

    update(dt) {
      const g = this.game;
      this.age += dt;
      if (this.kind === 'rocket') {
        const tx = 150, ty = 470;
        const want = Math.atan2(ty - this.y, tx - this.x);
        let a = Math.atan2(this.vy, this.vx);
        let d = want - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        a += clamp(d, -1.5 * dt, 1.5 * dt);
        const sp = Math.min(330, Math.hypot(this.vx, this.vy) + 220 * dt);
        this.vx = Math.cos(a) * sp;
        this.vy = Math.sin(a) * sp;
      } else {
        this.vy += g.gravity * dt;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.05;
        g.particles.smoke(this.x, this.y, 1, { r0: 3, grow: 2.2, life: 0.4, alpha: 0.25, rise: 4, speed: 4, spread: 1, color: '#5a2a30' });
      }
      if (this.x < C.WALL_X + 4 && this.y > g.keepTopAt(this.x)) {
        this.alive = false;
        g.damageKeep(this.dmg, { x: this.x, y: this.y, src: this.src });
        g.particles.explosion(this.x, this.y, 30, { noSmoke: false });
        sfx.explosion(0.5);
        return;
      }
      if (this.y >= g.terrain.heightAt(this.x)) {
        this.alive = false;
        const x = this.x, y = g.terrain.heightAt(this.x);
        g.terrain.carve(x, y, this.kind === 'bomb' ? 18 : 14);
        g.particles.explosion(x, y, 30);
        g.particles.dirt(x, y, 5, [g.pal.soil, g.pal.dirt], 220);
        g.addLight(x, y, 110, 0.4);
        if (this.kind === 'bomb') g.jamTowers(x, 46, 4);
        sfx.explosion(0.45);
        return;
      }
      if (this.x < -80 || this.x > C.W + 400 || this.y > C.H + 80 || this.age > 16) this.alive = false;
    }

    /* Shot down by flak or caught in a blast. */
    kill() {
      if (!this.alive) return;
      this.alive = false;
      const g = this.game;
      g.particles.puffs(this.x, this.y, 5, { r0: 9, life: 0.28 });
      g.particles.sparks(this.x, this.y, 6, { speed: 200, life: 0.3 });
      g.particles.smoke(this.x, this.y, 2, { r0: 7, life: 0.6, alpha: 0.35 });
      sfx.flak();
      g.onIntercept(this);
    }
  }

  /* ------------------------------------------------------------------ gravity well */
  class Well {
    constructor(game, x, y, o) {
      this.game = game;
      this.x = x;
      this.y = y;
      this.t = 0;
      this.dur = o.dur;
      this.r = o.r;
      this.dmg = o.dmg;
      this.br = o.br;
      this.crater = o.crater;
      this.shell = o.shell;
      this.done = false;
      this.spawnT = 0;
    }

    update(dt) {
      const g = this.game;
      this.t += dt;
      const k = Math.min(1, this.t / 0.3);
      for (const e of g.enemies) {
        if (!e.alive || e.burrowed || e.def.mass > 7) continue;
        const dx = this.x - e.cx, dy = this.y - e.cy;
        const d = Math.hypot(dx, dy);
        if (d > this.r || d < 6) continue;
        const f = (1 - d / this.r * 0.7) * 1700 * k / Math.sqrt(e.def.mass);
        e.pull(dx / d * f * dt, dy / d * f * dt);
      }
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = 0.03;
        const a = rand(0, Math.PI * 2), rr = this.r * rand(0.35, 0.9);
        const px = this.x + Math.cos(a) * rr, py = this.y + Math.sin(a) * rr;
        g.particles.glows.push({
          k: 4, x: px, y: py, vx: -Math.cos(a) * rr * 2.2 - Math.sin(a) * 120, vy: -Math.sin(a) * rr * 2.2 + Math.cos(a) * 120,
          life: 0, max: 0.4, r0: rand(1.6, 3.2), color: Math.random() < 0.5 ? '#b58cff' : '#ffffff', grav: 0, a: 0.9
        });
      }
      g.addLight(this.x, this.y, 150, 0.1);
      if (this.t >= this.dur) {
        this.done = true;
        sfx.implode();
        g.explode(this.x, this.y, { dmg: this.dmg, r: this.br, crater: this.crater, knock: 0.3, src: 'well', fx: 'well', shell: this.shell });
      }
    }

    draw(ctx, t) {
      const k = Math.min(1, this.t / 0.25) * (this.t > this.dur - 0.15 ? Math.max(0, (this.dur - this.t) / 0.15) : 1);
      const r = 26 * k;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      CK.glow(ctx, this.x, this.y, 110 * k, '#7a4cff', 0.6);
      ctx.restore();
      ctx.fillStyle = '#0a0414';
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9c4ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(181,140,255,0.7)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, r * (1.6 + i * 0.7), r * (0.5 + i * 0.22), t * (3 - i * 0.7) + i, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(181,140,255,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /* ------------------------------------------------------------------ skyfall flare */
  class Flare {
    constructor(game, x, n) {
      this.game = game;
      this.x = x;
      this.t = 0;
      this.n = n;
      this.fired = 0;
      this.delay = CK.data.AMMO.flare.flare;
      this.done = false;
    }

    update(dt) {
      const g = this.game;
      this.t += dt;
      while (this.fired < this.n && this.t >= this.delay + this.fired * 0.45) {
        const off = [0, -52, 52][this.fired % 3];
        g.shells.push(new Shell(g, CK.data.AMMO.meteor, this.x + off, -90, 0, 1500, { child: true }));
        sfx.meteor();
        this.fired++;
      }
      if (this.fired >= this.n && this.t > this.delay + this.n * 0.45 + 0.4) this.done = true;
    }

    draw(ctx, t) {
      const y = this.game.terrain.heightAt(this.x);
      const blink = 0.5 + 0.5 * Math.sin(t * 26);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,95,168,' + (0.35 + 0.4 * blink) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.x, y);
      ctx.lineTo(this.x, 0);
      ctx.stroke();
      CK.glow(ctx, this.x, y - 4, 40 + blink * 16, '#ff5fa8', 0.8);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,95,168,0.8)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(this.x, y, 124 * this.game.mods.radius, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  CK.Shell = Shell;
  CK.EShot = EShot;
  CK.Well = Well;
  CK.Flare = Flare;
  CK.detonate = detonate;
})(window.CK = window.CK || {});

/* Crater Keep — the game itself: the run, the cannon, the waves, explosions and weather.
   (Everything that draws lives in render.js.) */
(function (CK) {
  'use strict';
  const { clamp, lerp, rand, makeRng, rgba, store } = CK.util;
  const C = CK.C;
  const D = CK.data;
  const sfx = CK.audio.sfx;

  /* Stand-in so the game can run before (or without) the HUD being attached. */
  const NOUI = {};
  ['banner', 'toast', 'showDraft', 'hideDraft', 'showSummary', 'pulseScrap', 'showTitle', 'showHud', 'setPaused'].forEach((k) => {
    NOUI[k] = function () {};
  });

  function compact(a) {
    let j = 0;
    for (let i = 0; i < a.length; i++) if (a[i].alive) a[j++] = a[i];
    a.length = j;
  }

  /* A falling rock, announced by a blinking marker (Meteor Shower weather). */
  class MeteorMark {
    constructor(game, x) {
      this.game = game;
      this.x = x;
      this.t = 0;
      this.done = false;
    }

    update(dt) {
      this.t += dt;
      if (this.t < 1.3) return;
      this.done = true;
      const g = this.game;
      const fall = (g.terrain.heightAt(this.x) + 80) / 1250;
      g.shells.push(new CK.Shell(g, D.AMMO.meteor, this.x - 420 * fall, -80, 420, 1250, {
        child: true, fromPlayer: false, over: { dmg: 70, r: 82, crater: 38 }
      }));
      sfx.meteor();
    }

    draw(ctx, t) {
      const y = this.game.terrain.heightAt(this.x);
      const k = this.t / 1.3;
      const blink = 0.5 + 0.5 * Math.sin(t * 22);
      ctx.strokeStyle = rgba('#ff9a5c', 0.45 + 0.45 * blink);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.ellipse(this.x, y, 82 * (1.35 - 0.35 * k), 15, 0, 0, 6.283);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba('#ff9a5c', 0.6 + 0.4 * blink);
      ctx.beginPath();
      ctx.moveTo(this.x, y - 16);
      ctx.lineTo(this.x - 9, y - 40);
      ctx.lineTo(this.x + 9, y - 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = NOUI;
      this.bg = new CK.Background();
      this.terrain = new CK.Terrain();
      this.particles = new CK.Particles(this);
      this.viewScale = 1;
      this.realTime = 0;
      this.paused = false;
      this.pointer = { x: 760, y: 250, down: false, touch: false };
      this.scrapTarget = { x: 520, y: 36 };
      this.best = store.get('best', {});
      this.seenTips = store.get('tips', {});
      this.fixedSeed = null;
      this.touchUi = false;             // set by main.js on touch screens: tips then talk about taps, not keys
      this.recycleMode = false;
      this.uiDirty = true;
      this.state = 'title';
      this.setup(D.DIFFS.normal);
    }

    /* Reset everything for a fresh run. */
    setup(diff) {
      this.diff = diff;
      this.seed = this.fixedSeed !== null ? this.fixedSeed : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
      this.rng = makeRng(this.seed);
      this.terrain.generate(this.rng);
      this.particles.clear();
      this.enemies = [];
      this.shells = [];
      this.eshots = [];
      this.towers = [];
      this.effects = [];
      this.timers = [];
      this.lights = [];
      this.boss = null;
      this.mods = D.baseMods();
      this.relics = {};
      this.relicOrder = [];
      this.ammoUp = {};
      this.keep = { hp: diff.keep, maxHp: diff.keep, base: diff.keep, flash: 0 };
      this.cannon = {
        angle: -0.5, power: 0.5, recoil: 0, flashT: 0, reload: 0, reloadMax: 0.9, sel: 0, pod: null,
        slots: [{ def: D.AMMO.mortar, cd: 0, cdMax: 1 }]
      };
      this.over = { active: false, charge: 0, t: 0, ready: false };
      this.scrap = 60;
      this.scrapFrac = 0;
      this.score = 0;
      this.stats = {
        kills: 0, shots: 0, hits: 0, direct: 0, bestMulti: 0, damage: 0, scrap: 0, towers: 0, time: 0,
        juggles: 0, intercepts: 0, keepDamage: 0, bosses: 0
      };
      this.wave = 0;
      this.waveDef = null;
      this.waveT = 0;
      this.spawnIdx = 0;
      this.bossSpawned = false;
      this.lastMod = null;
      this.mod = null;
      this.hpMul = diff.hp;
      this.endless = false;
      this.victory = false;
      this.wind = 0;
      this.windTarget = 0;
      this.windAccel = 0;
      this.windVis = 0;
      this.gravity = C.GRAVITY;
      this.enemySpeed = diff.speed;
      this.scrapMul = 1;
      this.fireDps = D.AMMO.fire.fire.dps;
      this.fogOn = false;
      this.rainOn = false;
      this.meteorOn = false;
      this.galeOn = false;
      this.frenzyOn = false;
      this.fogK = 0;
      this.rainK = 0;
      this.frenzyK = 0;
      this.meteorT = 3;
      this.galeT = 5;
      this.waterT = 0;
      this.lastWF = -1;
      this.boltT = 6;
      this.time = 0;
      this.timeScale = 1;
      this.hitStop = 0;
      this.slowT = 0;
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.bossSlots = 0;
      this.slotsBought = 0;
      this.podsOut = 0;                 // pods deployed (or in flight): each one makes the next dearer
      this.recycleMode = false;
      this.repairCost = 30;
      this.rerollCost = 15;
      this.phoenixUsed = false;
      this.waveDmg = {};                // Keep damage this wave, by who dealt it
      this.vultureCount = 0;
      this.draft = null;
      this.interT = 0;
      this.interMax = 1;
      this.clearT = 0;
      this.endT = 0;
      this.boomT = 0;
      this.hoverTower = null;
      this.preview = null;
      this.musicT = 0;
      this.uiDirty = true;
      this.bg.setAct(0, true);
      this.pal = this.bg.pal;
    }

    /* ================================================================ run flow */
    startRun(diffId) {
      this.setup(D.DIFFS[diffId] || D.DIFFS.normal);
      this.paused = false;
      this.ui.showHud(true);
      this.openDraft(true);
    }

    quitToTitle() {
      this.setup(this.diff);
      this.paused = false;
      this.state = 'title';
      this.ui.showHud(false);
      this.ui.showTitle();
      CK.audio.musicState(0.25, 'calm');
    }

    canAct() {
      return !this.paused && (this.state === 'intermission' || this.state === 'wave' || this.state === 'cleared');
    }

    slots() {
      return this.mods.slots + this.bossSlots + this.slotsBought;
    }

    slotCost() {
      return 150 + 100 * this.slotsBought;
    }

    /* Spend scrap on one more tower hardpoint (up to three times a run). */
    buySlot() {
      if (!this.canAct()) return;
      if (this.slotsBought >= 3) {
        this.deny('No more hardpoints for sale');
        return;
      }
      const cost = this.slotCost();
      if (this.scrap < cost) {
        this.deny('Not enough scrap');
        return;
      }
      this.scrap -= cost;
      this.slotsBought++;
      this.particles.text(C.CANNON_X + 150, C.CANNON_Y - 96, '+1 TOWER HARDPOINT', '#7fd4ff', 20, { jitter: 0, life: 1.4 });
      sfx.upgrade();
      this.uiDirty = true;
    }

    tip(key, toast) {
      if (this.seenTips[key]) return;
      this.seenTips[key] = 1;
      store.set('tips', this.seenTips);
      this.ui.toast(toast);
    }

    openDraft(opening) {
      this.state = 'draft';
      this.cannon.pod = null;
      this.pointer.down = false;
      this.draft = { cards: opening ? D.rollOpening(this) : D.rollDraft(this, 3), opening: !!opening };
      this.ui.showDraft(this.draft);
    }

    pickCard(i) {
      const d = this.draft;
      if (this.state !== 'draft' || !d || !d.cards[i]) return;
      const card = d.cards[i];
      if (card.kind === 'relic') {
        if (!this.relics[card.id]) this.relicOrder.push(card.id);
        this.relics[card.id] = (this.relics[card.id] || 0) + 1;
        this.applyRelics();
        const def = D.RELIC_BY_ID[card.id];
        if (def.onPick) def.onPick(this);
      } else if (card.kind === 'ammo') {
        this.cannon.slots.push({ def: D.AMMO[card.ammo], cd: 0, cdMax: 1 });
      } else if (card.kind === 'ammoUp') {
        this.ammoUp[card.ammo] = (this.ammoUp[card.ammo] || 0) + 1;
        this.fireDps = D.AMMO.fire.fire.dps * (1 + 0.35 * (this.ammoUp.fire || 0));
      } else if (card.id === 'patch') {
        this.repair(35);
      } else if (card.id === 'stash') {
        this.addScrap(70);
      }
      sfx.pick();
      this.closeDraft();
    }

    rerollDraft() {
      const d = this.draft;
      if (this.state !== 'draft' || !d || d.opening) return;
      if (this.scrap < this.rerollCost) {
        sfx.deny();
        return;
      }
      this.scrap -= this.rerollCost;
      this.rerollCost += 10;
      d.cards = D.rollDraft(this, 3);
      sfx.click();
      this.ui.showDraft(d);
    }

    skipDraft() {
      const d = this.draft;
      if (this.state !== 'draft' || !d || d.opening) return;
      this.addScrap(25);
      sfx.click();
      this.closeDraft();
    }

    closeDraft() {
      this.draft = null;
      this.uiDirty = true;
      this.ui.hideDraft();
      this.state = 'intermission';
      this.interMax = this.interT = this.wave === 0 ? 10 : 14;
      this.timeScale = 1;
      if (this.wave === 0) {
        const tap = this.touchUi;
        this.tip('aim', {
          icon: 'ammo:mortar', title: 'Aim and fire',
          text: tap ? 'Drag to aim. The further you drag from the cannon, the harder it fires. Let go to shoot.'
            : 'Point to aim. The further you point from the cannon, the harder it fires. Click to shoot.'
        });
        this.tip('special', {
          icon: 'ammo:' + this.cannon.slots[1].def.id, title: 'Special shells',
          text: (tap ? 'Tap your special shell to load it.' : 'Press 2 to load your special shell.') + ' It needs a few seconds to cool down after each shot.'
        });
        this.tip('pods', {
          icon: 'tower:tesla', title: 'Launch towers',
          text: (tap ? 'Tap a tower button' : 'Press Q, W, E, R or T') + ', then fire the pod where you want the tower built.'
        });
      }
      CK.audio.musicState(0.35, 'calm');
    }

    applyRelics() {
      const m = D.baseMods();
      for (const id of this.relicOrder) D.RELIC_BY_ID[id].mod(m, this.relics[id]);
      this.mods = m;
      const k = this.keep;
      k.maxHp = Math.max(20, k.base + m.maxHp);
      if (k.hp > k.maxHp) k.hp = k.maxHp;
      this.uiDirty = true;
    }

    callWave() {
      if (this.paused || this.state !== 'intermission') return;
      const bonus = Math.max(0, Math.ceil(this.interT)) * this.mods.horn;
      if (bonus > 0) {
        this.addScrap(bonus);
        this.particles.text(C.CANNON_X + 60, C.CANNON_Y - 90, 'EARLY CALL  +' + bonus, '#ffcf4d', 20, { jitter: 0, life: 1.2 });
      }
      if (this.mods.horn > 1) this.over.charge = Math.min(1, this.over.charge + 0.25);
      this.startWave();
    }

    startWave() {
      this.wave++;
      const wd = this.waveDef = D.buildWave(this.wave, this.diff, this.rng, this.lastMod);
      if (wd.mod) this.lastMod = wd.mod;
      this.hpMul = wd.hpMul;
      this.waveT = 0;
      this.waveDmg = {};
      this.spawnIdx = 0;
      this.bossSpawned = false;
      this.state = 'wave';
      this.setModifier(wd.mod);
      this.bg.setAct(this.wave <= 5 ? 0 : this.wave <= 10 ? 1 : this.wave <= 15 ? 2 : 3);
      this.pal = this.bg.pal;
      let sub = '';
      if (wd.boss) sub = 'BOSS — ' + CK.bosses.names[wd.boss].toUpperCase();
      else if (this.mod) sub = this.mod.name + ' — ' + this.mod.desc;
      else if (this.wave === 1) sub = 'Here they come. Hold the wall.';
      this.ui.banner('WAVE ' + this.wave, sub, wd.boss ? 'boss' : '');
      if (wd.boss) sfx.bossWarn();
      else sfx.waveStart();
      CK.audio.musicState(wd.boss ? 1 : 0.6, wd.boss ? 'boss' : 'calm');
    }

    /* Weather for the wave (null clears it). */
    setModifier(id) {
      const rng = this.rng;
      this.mod = id ? D.MODIFIERS[id] : null;
      this.gravity = id === 'lowgrav' ? C.GRAVITY * 0.55 : C.GRAVITY;
      this.frenzyOn = id === 'frenzy';
      this.enemySpeed = this.diff.speed * (1 + 0.012 * Math.max(0, this.wave - 1)) * (this.frenzyOn ? 1.25 : 1);
      this.scrapMul = this.frenzyOn ? 1.5 : 1;
      this.fogOn = id === 'fog';
      this.rainOn = id === 'rain';
      this.meteorOn = id === 'meteors';
      this.galeOn = id === 'gale';
      this.meteorT = 3;
      this.galeT = 5 + rng() * 3;
      const n = this.wave;
      let w;
      if (id === 'gale') w = (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.3);
      else if (id === 'breeze') w = (rng() < 0.5 ? -1 : 1) * (0.4 + rng() * 0.15);
      else if (n <= 1) w = 0;
      else w = (rng() * 2 - 1) * Math.min(0.32, 0.08 + n * 0.03);
      this.windTarget = w;
      this.uiDirty = true;
    }

    updateWave(dt) {
      const wd = this.waveDef, rng = this.rng;
      this.waveT += dt;
      while (this.spawnIdx < wd.spawns.length && wd.spawns[this.spawnIdx].t <= this.waveT) {
        this.spawnEnemy(wd.spawns[this.spawnIdx].type, C.SPAWN_X + rng() * 40);
        this.spawnIdx++;
      }
      if (wd.boss && !this.bossSpawned && this.waveT >= 3) {
        this.bossSpawned = true;
        this.boss = CK.bosses.create(this, wd.boss, wd.bossMul);
        this.ui.toast({ icon: 'skull', color: '#ff5d5d', title: this.boss.name, text: CK.bosses.hints[wd.boss], dur: 9 });
      }
      if (this.spawnIdx >= wd.spawns.length && this.enemies.length === 0 && (!wd.boss || (this.bossSpawned && !this.boss))) {
        this.waveCleared();
      }
    }

    waveProgress() {
      const wd = this.waveDef;
      if (!wd || this.state !== 'wave') return this.state === 'cleared' ? 1 : 0;
      const total = wd.spawns.length + (wd.boss ? 6 : 0);
      const left = wd.spawns.length - this.spawnIdx + this.enemies.length + (wd.boss && (!this.bossSpawned || this.boss) ? 6 : 0);
      return clamp(1 - left / total, 0, 1);
    }

    waveCleared() {
      const n = this.wave;
      const last = n === D.FINAL_WAVE && !this.endless;
      this.state = 'cleared';
      this.clearT = last ? 3.4 : this.waveDef.boss ? 3.4 : 2.4;
      const bonus = 10 + 2 * n;
      let sub = '+' + bonus + ' scrap';
      this.addScrap(bonus);
      if (this.mods.interest > 0) {
        const extra = Math.min(30, Math.floor(this.scrap * this.mods.interest));
        if (extra > 0) {
          this.addScrap(extra);
          sub += '   +' + extra + ' interest';
        }
      }
      if (this.mods.crane > 0) this.repair(this.mods.crane);
      if (this.waveDef.boss) {
        this.bossSlots++;
        sub += '   +1 tower hardpoint';
      }
      this.score += 100 * n;
      for (const s of this.eshots) s.alive = false;
      this.setModifier(null);
      this.ui.banner(last ? 'THE SIEGE IS BROKEN' : 'WAVE ' + n + ' CLEARED', sub, 'good');
      sfx.waveClear();
      CK.audio.musicState(0.3, 'calm');
    }

    afterClear() {
      if (this.wave === D.FINAL_WAVE && !this.endless) this.finish(true);
      else this.openDraft(false);
    }

    continueEndless() {
      if (this.state !== 'summary' || !this.victory) return;
      this.endless = true;
      this.victory = false;
      this.ui.showHud(true);
      this.bg.setAct(3);
      this.pal = this.bg.pal;
      this.openDraft(false);
    }

    startDefeat() {
      if (this.state === 'dying' || this.state === 'summary') return;
      this.state = 'dying';
      this.endT = 0.95;
      this.boomT = 0;
      this.cannon.pod = null;
      this.pointer.down = false;
      sfx.defeat();
      CK.audio.musicState(0, 'calm');
    }

    updateDying(dt) {
      this.endT -= dt;
      this.boomT -= dt;
      if (this.boomT <= 0) {
        this.boomT = 0.07;
        const x = rand(20, 210), y = rand(300, 600);
        this.particles.explosion(x, y, rand(30, 70));
        this.particles.debris(x, y, 6, [this.pal.stone, this.pal.stoneHi, this.pal.stoneLo], 420);
        this.addLight(x, y, 300, 0.4);
        this.shake(0.4);
        sfx.explosion(1);
      }
      if (this.endT <= 0) this.finish(false);
    }

    finish(victory) {
      this.state = 'summary';
      this.victory = victory;
      this.cannon.pod = null;
      this.pointer.down = false;
      if (victory) this.score += Math.round(this.keep.hp * 10);
      const cleared = victory ? this.wave : Math.max(0, this.wave - 1);
      const b = this.best[this.diff.id] || { score: 0, wave: 0 };
      const newBest = this.score > b.score;
      b.score = Math.max(b.score, this.score);
      b.wave = Math.max(b.wave, cleared);
      this.best[this.diff.id] = b;
      store.set('best', this.best);
      if (victory) {
        this.bg.setAct(4);
        this.pal = this.bg.pal;
        sfx.victory();
        for (let i = 0; i < 14; i++) {
          this.timers.push({ t: 0.3 + i * 0.33, fn: () => this.firework(rand(300, 1500), rand(130, 380)) });
        }
      }
      CK.audio.musicState(victory ? 0.5 : 0.15, 'calm');
      this.ui.showSummary({ victory, cleared, newBest, best: b, breaker: victory ? null : this.breaker() });
    }

    /* Whatever did the most damage to the Keep in the current wave: the defeat screen names it and how to beat it. */
    breaker() {
      let id = null, top = 0;
      for (const k in this.waveDmg) {
        if (this.waveDmg[k] > top) { top = this.waveDmg[k]; id = k; }
      }
      if (id === 'boss') {
        const b = this.waveDef && this.waveDef.boss;
        return b ? { icon: 'skull', color: '#ff5d5d', name: CK.bosses.names[b], tip: CK.bosses.hints[b] } : null;
      }
      const def = id && D.ENEMIES[id];
      return def ? { icon: 'enemy:' + id, name: def.name, tip: def.tip } : null;
    }

    firework(x, y) {
      const cols = ['#ffcf4d', '#7dffb0', '#7fd4ff', '#ff5fa8', '#b58cff', '#ff9a5c'];
      const col = cols[Math.floor(Math.random() * cols.length)];
      this.particles.flash(x, y, 150, col, 0.25);
      this.particles.sparks(x, y, 34, { speed: 420, life: 1, color: col, grav: 260, w: 2.6 });
      this.particles.ring(x, y, 10, 110, col, 0.5, 4);
      sfx.explosion(0.4);
    }

    /* ================================================================ frame update */
    update(dtReal) {
      this.realTime += dtReal;
      this.particles.updateBits(dtReal);
      if (this.paused) return;
      this.bg.update(dtReal, this.windVis);
      this.updateShake(dtReal);
      this.aimAtPointer();
      if (this.state === 'draft') return;
      let target = 1;
      if (this.state === 'dying') target = 0.35;
      else if (this.slowT > 0) target = 0.3;
      else if (this.cannon.pod) target = 0.22;
      if (this.slowT > 0) this.slowT -= dtReal;
      this.timeScale += (target - this.timeScale) * Math.min(1, dtReal * 10);
      if (this.hitStop > 0) {
        this.hitStop -= dtReal;
        return;
      }
      this.step(dtReal * this.timeScale);
    }

    step(dt) {
      const st = this.state;
      this.time += dt;
      this.updateWind(dt);
      this.updateWeather(dt);
      this.updateCannon(dt);
      if (st === 'wave') {
        this.stats.time += dt;
        this.updateWave(dt);
      } else if (st === 'intermission') {
        this.interT -= dt;
        if (this.interT <= 0) this.startWave();
      } else if (st === 'cleared') {
        this.clearT -= dt;
        if (this.clearT <= 0) this.afterClear();
      } else if (st === 'dying') {
        this.updateDying(dt);
      }
      if (this.state === 'draft') return;

      for (const tw of this.towers) tw.update(dt);
      if (this.boss) {
        this.boss.update(dt);
        if (!this.boss.alive) this.boss = null;
      }
      const en = this.enemies;
      for (let i = 0; i < en.length; i++) if (en[i].alive) en[i].update(dt);
      compact(en);
      const sh = this.shells;
      for (let i = 0; i < sh.length; i++) if (sh[i].alive) sh[i].update(dt);
      compact(sh);
      const es = this.eshots;
      for (let i = 0; i < es.length; i++) if (es[i].alive) es[i].update(dt);
      compact(es);
      const fx = this.effects;
      for (let i = 0; i < fx.length; i++) fx[i].update(dt);
      for (let i = fx.length - 1; i >= 0; i--) if (fx[i].done) fx.splice(i, 1);
      const tm = this.timers;
      for (let i = tm.length - 1; i >= 0; i--) {
        tm[i].t -= dt;
        if (tm[i].t <= 0) {
          const fn = tm[i].fn;
          tm.splice(i, 1);
          fn();
        }
      }
      this.terrain.updateFire(dt, this.rainK > 0.3 ? 3 : 1);
      this.particles.update(dt);
      const li = this.lights;
      for (let i = li.length - 1; i >= 0; i--) {
        li[i].t -= dt;
        if (li[i].t <= 0) li.splice(i, 1);
      }
      if (this.keep.flash > 0) this.keep.flash -= dt;
      const ov = this.over;
      if (ov.active) {
        ov.t -= dt;
        if (ov.t <= 0) ov.active = false;
      } else if (ov.charge >= 1 && !ov.ready) {
        ov.ready = true;
        sfx.overdriveReady();
        this.tip('over', { icon: 'gauge', color: '#ff8a3c', title: 'Overdrive ready', text: (this.touchUi ? 'Tap OVERDRIVE' : 'Press SPACE') + ' for a burst of rapid fire with bigger blasts.' });
      }
      this.updateHover();
      this.musicT -= dt;
      if (this.musicT <= 0 && this.state === 'wave') {
        this.musicT = 1;
        const boss = !!(this.waveDef && this.waveDef.boss);
        CK.audio.musicState(boss ? 1 : 0.5 + 0.45 * Math.min(1, this.enemies.length / 22), boss ? 'boss' : 'calm');
      }
    }

    updateShake(dt) {
      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma - dt * 1.7);
        const s = this.trauma * this.trauma * 22;
        const t = this.realTime * 43;
        this.shakeX = (Math.sin(t * 1.31) + Math.sin(t * 2.17 + 1.3)) * 0.5 * s;
        this.shakeY = (Math.sin(t * 1.73 + 2.1) + Math.sin(t * 2.71 + 0.4)) * 0.5 * s;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }

    shake(amount) {
      this.trauma = Math.min(1, this.trauma + amount);
    }

    updateWind(dt) {
      if (this.galeOn) {
        this.galeT -= dt;
        if (this.galeT <= 0) {
          this.galeT = 4.5 + Math.random() * 4;
          const cur = Math.sign(this.windTarget) || 1;
          this.windTarget = (Math.random() < 0.6 ? -cur : cur) * (0.55 + Math.random() * 0.45);
        }
      }
      const target = this.state === 'title' ? 0.16 : this.windTarget;
      this.wind += clamp(target - this.wind, -dt * 0.45, dt * 0.45);
      this.windAccel = this.wind * C.WIND_MAX;
      this.windVis = this.wind;
    }

    updateWeather(dt) {
      const T = this.terrain;
      this.rainK += clamp((this.rainOn ? 1 : 0) - this.rainK, -dt / 3, dt / 4);
      this.fogK += clamp((this.fogOn ? 1 : 0) - this.fogK, -dt / 2, dt / 3);
      this.frenzyK += clamp((this.frenzyOn ? 1 : 0) - this.frenzyK, -dt, dt);
      /* puddles rise during a downpour and drain away afterwards */
      const fillTarget = this.rainOn ? Math.min(1, this.waveT / 26) : 0;
      if (T.waterFill !== fillTarget) {
        T.waterFill += clamp(fillTarget - T.waterFill, -dt / 6, dt / 18);
        if (T.waterFill < 0.002 && fillTarget === 0) T.waterFill = 0;
      }
      if (T.waterFill > 0 || T.anyWater) {
        this.waterT -= dt;
        if (this.waterT <= 0 && (T.waterDirty || T.waterFill !== this.lastWF)) {
          this.waterT = 0.3;
          this.lastWF = T.waterFill;
          T.computeWater();
        }
      }
      if (this.rainK > 0.5 && this.state === 'wave') {
        this.boltT -= dt;
        if (this.boltT <= 0) {
          this.boltT = 7 + Math.random() * 9;
          this.bg.flash = 0.7;
          sfx.thunder();
        }
      }
      if (this.meteorOn && this.state === 'wave') {
        this.meteorT -= dt;
        if (this.meteorT <= 0) {
          this.meteorT = 2.4 + Math.random() * 2.2;
          this.effects.push(new MeteorMark(this, 330 + this.rng() * 1220));
        }
      }
      if (this.gravity < C.GRAVITY && Math.random() < dt * 5) {
        const x = rand(240, C.W);
        this.particles.motes(x, T.heightAt(x) - rand(0, 30), 1, { color: '#c9b8ff', life: 2.2, r: 2, speed: 8, rise: 34, alpha: 0.7 });
      }
      CK.audio.ambience(this.rainK, this.wind);
    }

    /* ================================================================ the cannon */
    aimAtPointer() {
      const cn = this.cannon;
      const dx = this.pointer.x - C.CANNON_X, dy = this.pointer.y - C.CANNON_Y;
      let a = Math.atan2(dy, dx);
      if (a < -1.5) a = -1.5;
      else if (a > 0.5) a = a > 2.64 ? -1.5 : 0.5;
      cn.angle = a;
      cn.power = clamp((Math.hypot(dx, dy) - C.AIM_R0) / (C.AIM_R1 - C.AIM_R0), 0, 1);
    }

    updateCannon(dt) {
      const cn = this.cannon, od = this.over.active;
      if (cn.reload > 0) cn.reload -= dt * (od ? 3.2 : 1);
      for (const s of cn.slots) if (s.cd > 0) s.cd -= dt * (od ? 2.5 : 1);
      if (cn.recoil > 0) cn.recoil = Math.max(0, cn.recoil - dt * 5);
      if (cn.flashT > 0) cn.flashT -= dt;
      if (this.pointer.down && !this.pointer.touch && this.canAct()) this.fire();
    }

    previewTime() {
      let t = this.mods.previewT;
      for (const tw of this.towers) if (tw.type === 'beacon' && tw.jam <= 0) t += tw.stat('preview');
      return t;
    }

    cdOf(id) {
      const n = this.ammoUp[id] || 0;
      const cut = id === 'driller' ? 0.8 : id === 'mound' ? 1 : id === 'flare' ? 2 : 0;
      return Math.max(1, D.AMMO[id].cd - cut * n);
    }

    podCost(type) {
      return Math.round(D.TOWERS[type].cost * this.mods.towerCost * (1 + 0.08 * this.podsOut));
    }

    muzzle() {
      const a = this.cannon.angle;
      return { x: C.CANNON_X + Math.cos(a) * C.BARREL, y: C.CANNON_Y + Math.sin(a) * C.BARREL };
    }

    fire() {
      if (!this.canAct()) return false;
      const cn = this.cannon;
      if (cn.reload > 0) return false;
      const speed = lerp(C.VMIN, C.VMAX, cn.power);
      const m = this.muzzle();
      const vx = Math.cos(cn.angle) * speed, vy = Math.sin(cn.angle) * speed;
      if (cn.pod) {
        const cost = this.podCost(cn.pod);
        if (this.scrap < cost) {
          cn.pod = null;
          this.deny('Not enough scrap');
          return false;
        }
        this.scrap -= cost;
        this.podsOut++;
        this.shells.push(new CK.Shell(this, D.AMMO.pod, m.x, m.y, vx, vy, { pod: cn.pod, cost }));
        cn.pod = null;
        cn.reloadMax = cn.reload = 0.35;
        sfx.pod();
      } else {
        let slot = cn.slots[cn.sel];
        if (slot.cd > 0) {
          cn.sel = 0;
          slot = cn.slots[0];
        }
        const def = slot.def;
        const up = this.ammoUp[def.id] || 0;
        this.shells.push(new CK.Shell(this, def, m.x, m.y, vx, vy, { bounces: def.bounces ? def.bounces + 2 * up : 0 }));
        if (def.id === 'mortar' && this.mods.twin) {
          this.timers.push({
            t: 0.11,
            fn: () => {
              if (!this.canAct()) return;
              const m2 = this.muzzle(), a = this.cannon.angle;
              this.shells.push(new CK.Shell(this, def, m2.x, m2.y, Math.cos(a) * speed * 0.94, Math.sin(a) * speed * 0.94, {}));
              this.cannon.recoil = 1;
              this.cannon.flashT = 0.09;
              sfx.cannon(0.4);
            }
          });
        }
        this.stats.shots++;
        cn.reloadMax = cn.reload = 0.9 * this.mods.reload;
        if (def.cd > 0) {
          slot.cdMax = slot.cd = this.cdOf(def.id);
          cn.sel = 0;
        }
        sfx.cannon(cn.power);
      }
      cn.recoil = 1;
      cn.flashT = 0.09;
      this.shake(0.1 + cn.power * 0.08);
      this.particles.smoke(m.x, m.y, 4, { r0: 9, grow: 2.6, life: 0.7, alpha: 0.4, speed: 40, vx: Math.cos(cn.angle) * 90, vy: Math.sin(cn.angle) * 90, color: '#d8d2e6' });
      this.particles.sparks(m.x, m.y, 8, { speed: 420, life: 0.25, dir: cn.angle, cone: 0.4 });
      this.addLight(m.x, m.y, 190, 0.25);
      return true;
    }

    deny(msg) {
      sfx.deny();
      if (msg) this.particles.text(C.CANNON_X + 150, C.CANNON_Y - 96, msg, '#ff9a8a', 17, { jitter: 0, life: 1.3 });
    }

    /* The dotted aim line: the same maths the shell itself uses, sampled ahead in time. */
    computePreview() {
      const cn = this.cannon;
      const pod = cn.pod;
      const am = pod ? D.AMMO.pod : cn.slots[cn.slots[cn.sel].cd > 0 ? 0 : cn.sel].def;
      const speed = lerp(C.VMIN, C.VMAX, cn.power);
      const m = this.muzzle();
      const vx = Math.cos(cn.angle) * speed, vy = Math.sin(cn.angle) * speed;
      const ax = this.windAccel * am.windK * this.mods.wind, ay = this.gravity;
      const maxT = pod ? 7 : this.previewTime();
      const T = this.terrain;
      const pts = [];
      let land = null, px = m.x, py = m.y;
      const h = 0.02;
      for (let t = h; t <= maxT + 1e-6; t += h) {
        const x = m.x + vx * t + 0.5 * ax * t * t;
        const y = m.y + vy * t + 0.5 * ay * t * t;
        if (t > 0.1 && x < 190 && y > this.keepTopAt(x)) {
          land = { x, y, bad: true };
          break;
        }
        const gy = T.heightAt(x);
        if (y >= gy) {
          const before = T.heightAt(px) - py, after = y - gy;
          const f = before / Math.max(0.001, before + after);
          const lx = lerp(px, x, f);
          land = { x: lx, y: T.heightAt(lx), bad: false };
          break;
        }
        if (x > C.W + 300 || x < -220 || y > C.H + 120) {
          land = { x, y, bad: true };
          break;
        }
        pts.push(x, y);
        px = x;
        py = y;
      }
      return { pts, land, am, pod };
    }

    selectAmmo(i) {
      const cn = this.cannon;
      if (!this.canAct() || i < 0 || i >= cn.slots.length) return;
      cn.pod = null;
      if (cn.slots[i].cd > 0) {
        sfx.deny();
        return;
      }
      if (cn.sel !== i) {
        cn.sel = i;
        sfx.select();
      }
    }

    cycleAmmo(dir) {
      const cn = this.cannon, n = cn.slots.length;
      if (!this.canAct() || n < 2) return;
      for (let k = 1; k <= n; k++) {
        const i = (cn.sel + dir * k + n * k) % n;
        if (cn.slots[i].cd <= 0) {
          this.selectAmmo(i);
          return;
        }
      }
    }

    loadPod(type) {
      if (!this.canAct()) return;
      const cn = this.cannon;
      if (cn.pod === type) {
        cn.pod = null;
        sfx.click();
        return;
      }
      if (this.scrap < this.podCost(type)) {
        this.deny('Not enough scrap');
        return;
      }
      const canMerge = this.towers.some((t) => t.type === type && t.level < 3);
      if (this.towers.length >= this.slots() && !canMerge) {
        this.deny('No free hardpoint — upgrade, recycle or buy one');
        return;
      }
      cn.pod = type;
      this.recycleMode = false;
      sfx.select();
    }

    /* Recycle mode, for touch screens and mouse-only play: the next press on a tower scraps it. */
    toggleRecycle() {
      if (!this.canAct()) return;
      if (!this.recycleMode && !this.towers.length) {
        this.deny('No towers to recycle');
        return;
      }
      this.recycleMode = !this.recycleMode;
      this.cannon.pod = null;
      sfx.click();
    }

    cancel() {
      if (this.recycleMode) {
        this.recycleMode = false;
        sfx.click();
        return true;
      }
      if (this.cannon.pod) {
        this.cannon.pod = null;
        sfx.click();
        return true;
      }
      return false;
    }

    overdrive() {
      const ov = this.over;
      if (!this.canAct() || ov.active) return;
      if (ov.charge < 1) {
        sfx.deny();
        return;
      }
      ov.active = true;
      ov.ready = false;
      ov.charge = 0;
      ov.t = this.mods.overDur;
      this.cannon.reload = 0;
      this.shake(0.3);
      this.particles.text(C.CANNON_X + 40, C.CANNON_Y - 110, 'OVERDRIVE!', '#ff9a5c', 30, { jitter: 0, life: 1.2 });
      this.particles.ring(C.CANNON_X, C.CANNON_Y, 20, 190, '#ff9a5c', 0.5, 6);
      sfx.overdrive();
    }

    buyRepair() {
      if (!this.canAct()) return;
      const k = this.keep;
      if (k.hp >= k.maxHp) {
        this.deny('The Keep is already at full strength');
        return;
      }
      if (this.scrap < this.repairCost) {
        this.deny('Not enough scrap');
        return;
      }
      this.scrap -= this.repairCost;
      this.repairCost += 10;
      this.repair(12);
    }

    /* ---------------------------------------------------------------- input from main.js */
    setPointer(x, y) {
      this.pointer.x = x;
      this.pointer.y = y;
    }

    pointerDown(x, y, touch) {
      this.setPointer(x, y);
      this.pointer.touch = !!touch;
      if (this.recycleMode) {
        this.recycleMode = false;
        let pick = null, bd = touch ? 64 : 46;
        for (const tw of this.towers) {
          const d = Math.abs(tw.x - x);
          if (d < bd && y > tw.y - 150 && y < tw.y + 70) {
            bd = d;
            pick = tw;
          }
        }
        if (pick && this.canAct()) {
          this.hoverTower = pick;
          this.recycle();
        } else {
          sfx.click();
        }
        return;
      }
      this.pointer.down = true;
      if (!touch) {
        this.aimAtPointer();
        this.fire();
      }
    }

    pointerUp(touch) {
      if (touch && this.pointer.down) {
        this.aimAtPointer();
        this.fire();
      }
      this.pointer.down = false;
    }

    togglePause() {
      if (this.state === 'title' || this.state === 'summary' || this.state === 'dying') return;
      this.paused = !this.paused;
      this.pointer.down = false;
      this.ui.setPaused(this.paused);
    }

    /* ================================================================ towers */
    podVerdict(x, type) {
      if (x < 262 || x > C.W - 30) return { ok: false, msg: 'Can\'t build there' };
      let same = null, sd = 70;
      for (const tw of this.towers) {
        const d = Math.abs(tw.x - x);
        if (tw.type === type && d < sd) {
          sd = d;
          same = tw;
        }
      }
      if (same) {
        if (same.level >= 3) return { ok: false, msg: 'Already at max level' };
        const last = same.merge + 1 >= same.level;
        return {
          ok: true, kind: 'merge', target: same,
          label: last ? 'UPGRADE TO LEVEL ' + (same.level + 1) : 'UPGRADE ' + (same.merge + 1) + '/' + same.level
        };
      }
      for (const tw of this.towers) if (Math.abs(tw.x - x) < 42) return { ok: false, msg: 'Too close to another tower' };
      if (this.towers.length >= this.slots()) return { ok: false, msg: 'No free hardpoint' };
      return { ok: true, kind: 'build', label: 'BUILD ' + D.TOWERS[type].name.toUpperCase() };
    }

    landPod(s) {
      const v = this.podVerdict(s.x, s.pod);
      if (!v.ok) {
        this.refundPod(s, v.msg);
        return;
      }
      const P = this.particles;
      const def = D.TOWERS[s.pod];
      if (v.kind === 'merge') {
        const tw = v.target;
        const up = tw.addPod(s.cost);
        P.ring(tw.x, tw.y - 20, 10, 80, '#ffcf4d', 0.4, 5);
        P.sparks(tw.x, tw.y - 20, 14, { speed: 260, life: 0.5, color: '#ffcf4d', up: 120 });
        P.text(tw.x, tw.y - 96, up ? 'LEVEL ' + tw.level + '!' : 'UPGRADE ' + tw.merge + '/' + tw.level, '#ffcf4d', up ? 22 : 17, { jitter: 0 });
        if (up) sfx.upgrade();
        else sfx.build();
      } else {
        const tw = new CK.Tower(this, s.pod, s.x);
        tw.spent = s.cost;
        tw.pods = 1;
        this.towers.push(tw);
        this.stats.towers++;
        P.ring(tw.x, tw.y - 10, 10, 70, def.color, 0.35, 5);
        P.smoke(tw.x, tw.y - 6, 5, { r0: 9, life: 0.6, alpha: 0.35, color: this.pal.dirt, speed: 70, rise: 14 });
        sfx.build();
      }
      this.addLight(s.x, s.y - 20, 200, 0.4);
      this.uiDirty = true;
    }

    refundPod(s, msg) {
      this.scrap += s.cost;
      this.podsOut = Math.max(0, this.podsOut - 1);
      const x = clamp(s.x, 240, C.W - 160);
      const y = Math.min(this.terrain.heightAt(x) - 40, C.H - 240);
      this.particles.text(x, y, msg + ' — refunded', '#ff9a8a', 17, { jitter: 0, life: 1.4 });
      sfx.deny();
    }

    updateHover() {
      this.hoverTower = null;
      if (this.cannon.pod || !this.canAct() || this.recycleMode) return;
      const p = this.pointer;
      let bd = 40;
      for (const tw of this.towers) {
        const d = Math.abs(tw.x - p.x);
        if (d < bd && p.y > tw.y - 96 && p.y < tw.y + 26) {
          bd = d;
          this.hoverTower = tw;
        }
      }
    }

    recycle() {
      const tw = this.hoverTower;
      if (!tw || !this.canAct()) return;
      const refund = Math.floor(tw.spent * 0.6);
      this.towers.splice(this.towers.indexOf(tw), 1);
      this.hoverTower = null;
      this.podsOut = Math.max(0, this.podsOut - tw.pods);
      this.scrap += refund;
      this.particles.debris(tw.x, tw.y - 20, 8, ['#2a2e48', '#c9cfe2', tw.def.color], 240);
      this.particles.text(tw.x, tw.y - 70, 'RECYCLED  +' + refund, '#ffcf4d', 17, { jitter: 0 });
      this.particles.scrapBits(tw.x, tw.y - 20, 5);
      sfx.click();
      this.uiDirty = true;
    }

    jamTowers(x, r, sec) {
      for (const tw of this.towers) {
        if (Math.abs(tw.x - x) > r) continue;
        if (tw.jam <= 0) this.particles.text(tw.x, tw.y - 96, 'JAMMED', '#ff9a8a', 15, { jitter: 0 });
        tw.jam = Math.max(tw.jam, sec);
      }
    }

    /* ================================================================ the Keep and the bank */
    keepTopAt(x) {
      if (x > 222) return 9999;
      if (x >= 150) return 414;
      if (x >= 144 || x < 24) return 422;
      return Math.min(422, 196 + Math.abs(x - 84) * 1.467);
    }

    damageKeep(amount, o) {
      if (this.state !== 'wave' && this.state !== 'intermission' && this.state !== 'cleared') return;
      if (this.godMode) return;
      o = o || {};
      const k = this.keep;
      k.hp -= amount;
      k.flash = 0.3;
      this.stats.keepDamage += amount;
      if (o.src) this.waveDmg[o.src] = (this.waveDmg[o.src] || 0) + amount;
      this.shake(Math.min(0.5, 0.14 + amount * 0.02));
      sfx.keepHit();
      const x = o.x === undefined ? 200 : o.x, y = o.y === undefined ? 500 : o.y;
      this.particles.text(Math.max(60, x), y - 26, '-' + Math.max(1, Math.round(amount)), '#ff6a5a', 20);
      this.particles.debris(x, y, 4, [this.pal.stone, this.pal.stoneHi, this.pal.stoneLo], 260);
      if (k.hp > 0) return;
      if (this.mods.phoenix && !this.phoenixUsed) {
        this.phoenixUsed = true;
        k.hp = Math.round(k.maxHp * 0.4);
        this.ui.banner('LAST STAND', 'The Keep refuses to fall', 'good');
        this.particles.ring(210, 560, 40, 420, '#ffe9a8', 0.6, 10);
        this.explode(250, 590, { dmg: 160, r: 260, crater: 0, knock: 2.4, fixed: true, big: true, src: 'phoenix' });
        this.slowT = 1;
        return;
      }
      k.hp = 0;
      this.startDefeat();
    }

    repair(n) {
      const k = this.keep;
      const got = Math.min(n, k.maxHp - k.hp);
      if (got <= 0) return;
      k.hp += got;
      this.particles.text(110, 400, '+' + Math.round(got), '#7dff8a', 22, { jitter: 0 });
      this.particles.motes(110, 480, 14, { color: '#7dff8a', life: 1, speed: 60, rise: 60, spread: 70, r: 3 });
      sfx.pick();
    }

    addScrap(n) {
      n = Math.round(n);
      if (n <= 0) return;
      this.scrap += n;
      this.stats.scrap += n;
      this.ui.pulseScrap();
    }

    /* Scrap from a wreck: fractions carry over, and a few bits fly to the counter. */
    gainScrap(amount, x, y) {
      this.scrapFrac += amount;
      const n = Math.floor(this.scrapFrac);
      if (n <= 0) return;
      this.scrapFrac -= n;
      this.scrap += n;
      this.stats.scrap += n;
      this.particles.scrapBits(x, y, Math.min(5, Math.max(1, Math.round(n / 2))));
    }

    onScrapArrive() {
      sfx.scrap(1);
      this.ui.pulseScrap();
    }

    /* ================================================================ enemies */
    spawnEnemy(type, x, o) {
      const e = new CK.Enemy(this, type, x, o);
      this.enemies.push(e);
      if (!this.seenTips['e_' + type]) {
        this.tip('e_' + type, { icon: 'enemy:' + type, title: 'New enemy: ' + e.def.name, text: e.def.tip, dur: 7 });
      }
      return e;
    }

    enemyLob(x, y, dmg, src) {
      const tx = 40 + this.rng() * 160, ty = 440;
      const t = clamp(Math.abs(x - tx) / 430, 1.4, 2.6);
      this.eshots.push(new CK.EShot(this, 'shell', x, y, (tx - x) / t, (ty - y - 0.5 * this.gravity * t * t) / t, dmg, src));
      this.particles.flash(x, y, 50, '#ff8a5c', 0.12);
      this.particles.smoke(x, y, 2, { r0: 7, life: 0.5, alpha: 0.35 });
      this.addLight(x, y, 120, 0.2);
      sfx.enemyShot();
    }

    enemyBomb(x, y, dmg, src) {
      const tx = 60 + this.rng() * 136;
      const t = Math.sqrt(Math.max(0.1, 2 * (430 - y) / this.gravity));
      this.eshots.push(new CK.EShot(this, 'bomb', x, y, (tx - x) / t, 0, dmg, src));
    }

    onIntercept() {
      this.stats.intercepts++;
      this.score += 5;
    }

    nearestEnemy(x, y, range) {
      let best = null, bd = range * range;
      for (const e of this.enemies) {
        if (!e.alive || e.burrowed) continue;
        const dx = e.cx - x, dy = e.cy - y, d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      return best;
    }

    forEnemiesIn(x, y, r, fn) {
      for (const e of this.enemies) {
        if (!e.alive || e.burrowed) continue;
        const rr = r + e.r * 0.5;
        const dx = e.cx - x, dy = e.cy - y;
        if (dx * dx + dy * dy <= rr * rr) fn(e);
      }
    }

    liftEnemies(x, half, dmg) {
      for (const e of this.enemies) {
        if (!e.alive || e.def.flying) continue;
        const d = Math.abs(e.x - x);
        if (d > half + e.r * 0.5) continue;
        if (e.burrowed) e.unearth();
        e.takeDamage(dmg * this.mods.dmg, { kind: 'blast', src: 'mound', pierce: true });
        if (e.alive) e.toss(rand(40, 150), -(330 + 260 * (1 - d / (half + e.r))));
      }
      if (this.boss && this.boss.alive && Math.abs(this.boss.x - x) < half + this.boss.halfW) {
        const p = this.boss.nearestPart(x, this.terrain.heightAt(x), half + 60);
        if (p) this.boss.damagePart(p.part, dmg * this.mods.dmg, { kind: 'blast', src: 'mound' });
      }
    }

    onKill(e, info) {
      const def = e.def, m = this.mods;
      this.stats.kills++;
      this.score += def.score;
      this.gainScrap(def.scrap * this.diff.scrap * m.scrap * this.scrapMul * (def.flying ? m.flyerScrap : 1), e.cx, e.cy);
      if (!this.over.active) this.over.charge = Math.min(1, this.over.charge + def.score / 700 * m.overGain);
      if (info.juggle) {
        this.stats.juggles++;
        this.particles.text(e.cx, e.cy - 46, 'JUGGLE!', '#7dffb0', 20, { delay: 0.05 });
        this.gainScrap(2 * m.juggle, e.cx, e.cy);
        this.score += 15;
      }
      const explosive = info.kind === 'blast' || info.kind === 'direct';
      if (m.chain && explosive && (info.depth || 0) < 3) {
        const x = e.cx, y = e.cy, depth = (info.depth || 0) + 1;
        this.timers.push({ t: 0.1, fn: () => this.explode(x, y, { dmg: 22, r: 46, crater: 8, knock: 0.6, src: 'chain', depth, noProc: true }) });
      }
      if (m.shatter && (e.chillT > 0 || e.frozen > 0)) {
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * (0.1 + 0.8 * (i / 5)) + rand(-0.12, 0.12);
          this.shells.push(new CK.Shell(this, D.AMMO.shard, e.cx, e.cy - 6, Math.cos(a) * 430, Math.sin(a) * 430, { child: true, fromPlayer: false }));
        }
        this.particles.motes(e.cx, e.cy, 10, { color: '#d6f4ff', speed: 200, life: 0.5 });
        sfx.shatter();
      }
      if (m.vulture && ++this.vultureCount >= 12) {
        this.vultureCount = 0;
        this.repair(3);
      }
    }

    onBossDying() {
      this.slowT = 1.6;
      this.hitStop = Math.max(this.hitStop, 0.12);
    }

    onBossDead(boss) {
      const bounty = Math.round(boss.bounty * this.diff.scrap * this.mods.scrap);
      this.addScrap(bounty);
      this.particles.scrapBits(boss.x, boss.y - 80, 30);
      this.score += boss.score;
      this.stats.bosses++;
      this.stats.kills++;
      this.over.charge = 1;
      this.ui.banner(boss.name + ' DESTROYED', '+' + bounty + ' scrap', 'good');
      CK.audio.musicState(0.5, 'calm');
    }

    /* ================================================================ hits and explosions */
    /* Did a shell at (px, py) touch anything? Also runs the proximity fuse against flyers. */
    shellHitTest(px, py, s) {
      const id = s.ammo.id;
      if (id === 'mound' || id === 'flare') return null;
      const en = this.enemies;
      for (let i = 0; i < en.length; i++) {
        if (en[i].alive && en[i].hits(px, py, 3)) return { enemy: en[i], direct: true };
      }
      if (this.boss && this.boss.alive) {
        const part = this.boss.hitTest(px, py);
        if (part) return { boss: this.boss, part, direct: true };
      }
      if (s.ammo.r <= 0 || id === 'meteor') return null;
      if (s.proxE) {
        const e = s.proxE;
        if (!e.alive) {
          s.proxE = null;
          return null;
        }
        const d2 = (e.cx - px) * (e.cx - px) + (e.cy - py) * (e.cy - py);
        if (d2 > s.proxD2) return { enemy: e, direct: false };       // as close as it will get: burst now
        s.proxD2 = d2;
        return null;
      }
      const fuse = s.ammo.r * this.mods.radius * 0.5;
      for (let i = 0; i < en.length; i++) {
        const e = en[i];
        if (!e.alive || !e.def.flying) continue;
        const rr = fuse + e.r;
        const d2 = (e.cx - px) * (e.cx - px) + (e.cy - py) * (e.cy - py);
        if (d2 < rr * rr) {
          s.proxE = e;
          s.proxD2 = d2;
          break;
        }
      }
      return null;
    }

    creditHit(root) {
      if (root && root.fromPlayer && !root.scored) {
        root.scored = true;
        this.stats.hits++;
      }
    }

    addLight(x, y, r, dur) {
      if (this.fogK > 0.01 && this.lights.length < 40) this.lights.push({ x, y, r, t: dur, max: dur });
    }

    /* Every blast in the game goes through here: craters, damage, knockback, and all the relic effects. */
    explode(x, y, o) {
      const m = this.mods, P = this.particles, T = this.terrain, pal = this.pal;
      const fixed = !!o.fixed;
      const od = this.over.active && !fixed ? 1.2 : 1;
      const R = o.r * (fixed ? 1 : m.radius * od);
      const dmg = o.dmg * (fixed ? 1 : m.dmg);
      const craterR = o.crater * (fixed ? 1 : m.crater);
      const gy = T.heightAt(x);
      const nearGround = y > gy - Math.max(30, R * 0.8);
      const removed = craterR > 0 ? T.carve(x, y, craterR) : 0;

      if (o.fx === 'frost') {
        P.explosion(x, y, R * 0.6, { colors: ['#ffffff', '#e8fbff', '#bfeaff', '#8fd4ff'], flash: '#d6f4ff', ring: '#bfeaff', noSmoke: true });
        P.motes(x, y, 24, { color: '#e8fbff', speed: R * 1.7, life: 0.9, spread: 10, r: 3 });
        P.ring(x, y, R * 0.3, R, '#bfeaff', 0.45, 5);
      } else if (o.fx === 'arc') {
        P.explosion(x, y, R, { colors: ['#ffffff', '#fffbd0', '#fff36b', '#ffd24a'], flash: '#fffbd0', ring: '#fff36b' });
      } else if (o.fx === 'well') {
        P.explosion(x, y, R, { colors: ['#ffffff', '#d9c4ff', '#b58cff', '#7a4cff'], flash: '#d9c4ff', ring: '#b58cff' });
      } else {
        P.explosion(x, y, R);
      }
      if (removed > 0) {
        P.dirt(x, gy, clamp(Math.round(craterR / 3), 4, 18), [pal.soil, pal.dirt, pal.soilDeep, pal.grass], 240 + craterR * 4);
        sfx.dirt();
      }
      this.addLight(x, y, R * 3 + 60, 0.45);
      this.shake(clamp(R / 260, 0.08, 0.5) * (o.big ? 1.7 : 1));
      sfx.explosion(clamp(R / 70, 0.3, 1.6));

      let kills = 0, hitAny = false, flyerHit = false;
      const en = this.enemies;
      for (let i = 0, n = en.length; i < n; i++) {
        const e = en[i];
        if (!e.alive) continue;
        if (e.burrowed) {
          if (!nearGround || Math.abs(e.x - x) > R * 0.75 + 12) continue;
          e.unearth();
        }
        const direct = e === o.direct;
        const d = Math.hypot(e.cx - x, e.cy - y) - e.r * 0.7;
        if (d > R && !direct) continue;
        const f = direct ? 1 : 1 - 0.5 * clamp(d / R, 0, 1);
        const dealt = e.takeDamage(dmg * f * (direct ? m.directMul : 1),
          { kind: direct ? 'direct' : 'blast', bx: x, pierce: !!o.pierce, src: o.src, depth: o.depth || 0 });
        if (dealt <= 0) continue;
        hitAny = true;
        if (e.def.flying) flyerHit = true;
        if (!e.alive) {
          kills++;
        } else if (o.knock > 0) {
          const k = o.knock * m.knock * (0.35 + 0.65 * f) * 330;
          let nx = e.cx - x, ny = e.cy - y;
          const l = Math.hypot(nx, ny) || 1;
          nx /= l;
          ny /= l;
          e.knock(nx * k * 0.7, -Math.abs(ny) * k * 0.5 - k * 0.6);
        }
      }
      if (this.boss && this.boss.alive && this.boss.blast(x, y, R, dmg, o) > 0) hitAny = true;
      for (const s of this.eshots) {
        if (s.alive && (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < (R + 12) * (R + 12)) s.kill();
      }

      const player = !fixed && !o.noProc && !o.echo;
      if (player) {
        if (m.staticArcs > 0 && o.src !== 'static' && R > 0) {
          this.chainLightning(x, y - 6, { n: m.staticArcs, dmg: 16, range: 150, src: 'static' });
        }
        if (m.aftershock && R > 0 && o.dmg > 0) {
          const echo = Object.assign({}, o, { dmg: o.dmg * 0.5, crater: o.crater * 0.5, echo: true, direct: null, part: null, shell: null, big: false });
          this.timers.push({ t: 0.5, fn: () => this.explode(x, Math.min(y, this.terrain.heightAt(x)), echo) });
        }
        if (o.direct || (o.part && !o.child)) {
          const flyer = o.direct && o.direct.def.flying;
          this.stats.direct++;
          this.hitStop = Math.max(this.hitStop, 0.05);
          this.score += 10;
          if (!this.over.active) this.over.charge = Math.min(1, this.over.charge + 0.03);
          P.text(x, y - 58, flyer ? 'SKEET!' : 'DIRECT HIT!', flyer ? '#f4ead2' : '#ffe27a', flyer ? 22 : 18, { delay: 0.04 });
          if (flyer) this.gainScrap(2, x, y);
          if (m.directReload) this.cannon.reload = 0;
          if (m.shrapnel > 0) {
            for (let i = 0; i < m.shrapnel; i++) {
              const a = i / m.shrapnel * Math.PI * 2 + rand(-0.15, 0.15);
              this.shells.push(new CK.Shell(this, D.AMMO.shard, x, y - 4, Math.cos(a) * 520, Math.sin(a) * 520 - 120, { child: true, fromPlayer: false }));
            }
          }
        } else if (o.airburst && flyerHit) {
          P.text(x, y - 52, 'AIRBURST!', '#f4ead2', 19, { delay: 0.04 });
          this.gainScrap(1, x, y);
        }
      }
      if (kills >= 3) {
        const label = kills === 3 ? 'TRIPLE KILL!' : kills === 4 ? 'QUAD KILL!' : kills === 5 ? 'RAMPAGE!' : 'MASSACRE x' + kills + '!';
        P.text(x, y - 86, label, '#ff9a5c', 26, { jitter: 0, life: 1.3, delay: 0.08 });
        this.gainScrap(kills, x, y - 30);
        this.score += kills * 10;
        this.hitStop = Math.max(this.hitStop, 0.06);
      }
      if (kills > this.stats.bestMulti) this.stats.bestMulti = kills;
      if (hitAny && o.shell) this.creditHit(o.shell);
      return kills;
    }

    /* Lightning that jumps from target to target. */
    chainLightning(x, y, o) {
      const P = this.particles;
      const hit = [];
      let px = x, py = y, range = o.range, n = o.n, bossHit = false;
      let dmg = o.dmg * this.mods.arcDmg * (this.rainK > 0.3 ? 1.3 : 1);
      while (n-- > 0) {
        let best = null, bd = range * range;
        for (const e of this.enemies) {
          if (!e.alive || e.burrowed || hit.indexOf(e) >= 0) continue;
          const dx = e.cx - px, dy = e.cy - py, d = dx * dx + dy * dy;
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
        const bp = !bossHit && this.boss && this.boss.alive ? this.boss.nearestPart(px, py, range) : null;
        if (bp && bp.d2 < bd) {
          P.bolt(px, py, bp.x, bp.y, '#fff36b', 3.4);
          this.boss.damagePart(bp.part, dmg, { kind: 'zap', src: o.src });
          bossHit = true;
          px = bp.x;
          py = bp.y;
          range = o.hop || o.range;
        } else if (best) {
          P.bolt(px, py, best.cx, best.cy, '#fff36b', 3.4);
          P.flash(best.cx, best.cy, 40, '#fffbd0', 0.1);
          range = (o.hop || o.range) * (best.wet || best.chillT > 0 ? 1.45 : 1);
          px = best.cx;
          py = best.cy;
          hit.push(best);
          best.takeDamage(dmg, { kind: 'zap', src: o.src });
        } else {
          break;
        }
        dmg *= 0.86;
      }
      return hit.length + (bossHit ? 1 : 0);
    }

    /* ---------------------------------------------------------------- handy for testing in the console */
    skipToWave(n) {
      this.enemies.length = 0;
      this.boss = null;
      this.wave = Math.max(0, n - 1);
      this.state = 'intermission';
      this.interT = 1;
      this.draft = null;
      this.ui.hideDraft();
    }
  }

  CK.Game = Game;
})(window.CK = window.CK || {});

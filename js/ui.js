/* Crater Keep — the HUD and menus: plain DOM laid over the canvas.
   The game calls a handful of methods here (showDraft, banner, toast...) and update() runs every frame. */
(function (CK) {
  'use strict';
  const { clamp, store } = CK.util;
  const D = CK.data;
  const sfx = CK.audio.sfx;
  const $ = (id) => document.getElementById(id);
  const GEAR = '<i class="gear"></i>';

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function fmt(n) {
    return Math.round(n).toLocaleString('en-US');
  }
  function fmtTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function secs(v) {
    return (Math.round(v * 10) / 10) + 's';
  }

  class UI {
    constructor(game) {
      this.game = game;
      this.stage = $('stage');
      this.hud = $('hud');
      this.hudOn = false;
      this.diffId = store.get('diff', 'normal');
      if (!D.DIFFS[this.diffId]) this.diffId = 'normal';
      this.diffBtns = {};
      this.shown = {};              // last values written to the page, so the DOM is only touched on a change
      this.scrapShown = 0;
      this.scoreShown = 0;
      this.scoreTarget = 0;
      this.draftAt = 0;
      this.summaryAt = 0;
      this.picking = false;
      this.pulseAt = 0;
      this.tipEl = null;
      this.toasts = [];
      this.toastT = 0;
      this.toastGap = 0;
      this.toastOn = false;
      this.banners = [];
      this.bannerT = 0;
      this.ammoEls = [];
      this.buildEls = [];
      this.frame = 0;
      this.windCtx = $('wind-cv').getContext('2d');

      this.paintStatic(document);
      this.buildTitle();
      this.buildBar();
      this.bind();
      this.refreshToggles();
      this.showTitle();
    }

    /* Write a value to the page only when it differs from what is already there. */
    set(key, value, fn) {
      if (this.shown[key] === value) return;
      this.shown[key] = value;
      fn(value);
    }

    paintStatic(root) {
      root.querySelectorAll('canvas[data-icon]').forEach((cv) => {
        CK.icons.paint(cv, cv.getAttribute('data-icon'), cv.getAttribute('data-color') || undefined);
      });
      this.fillGears(root);
    }

    /* <i class="gear"> placeholders become little scrap icons */
    fillGears(root) {
      root.querySelectorAll('i.gear').forEach((g) => {
        if (!g.firstChild) g.appendChild(CK.icons.canvas('scrap', 16, '#ffcf4d'));
      });
    }

    /* Where an element sits, in stage units. */
    stageRect(elm) {
      const sr = this.stage.getBoundingClientRect(), r = elm.getBoundingClientRect();
      const k = (sr.width / CK.C.W) || 1;
      return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k };
    }

    /* ================================================================ tooltips */
    tip(elm, fn) {
      elm.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        this.showTip(elm, fn());
      });
      elm.addEventListener('pointerleave', () => this.hideTip(elm));
    }

    showTip(elm, html) {
      if (!html) return;
      const t = $('tooltip');
      t.innerHTML = html;
      this.fillGears(t);
      t.classList.remove('hidden');
      this.tipEl = elm;
      const r = this.stageRect(elm);
      const tw = t.offsetWidth, th = t.offsetHeight;
      const x = clamp(r.x + r.w / 2 - tw / 2, 8, CK.C.W - tw - 8);
      const y = r.y > 450 ? r.y - th - 10 : r.y + r.h + 10;
      t.style.left = Math.round(x) + 'px';
      t.style.top = Math.round(y) + 'px';
    }

    hideTip(elm) {
      if (elm && this.tipEl !== elm) return;
      $('tooltip').classList.add('hidden');
      this.tipEl = null;
    }

    /* ================================================================ wiring */
    bind() {
      const g = this.game;
      const click = (id, fn) => $(id).addEventListener('click', () => {
        CK.audio.resume();
        fn();
      });
      click('btn-play', () => this.play());
      click('btn-repair', () => g.buyRepair());
      click('btn-music', () => this.toggleMusic());
      click('btn-mute', () => this.toggleMute());
      click('btn-pause', () => g.togglePause());
      click('btn-call', () => g.callWave());
      click('over', () => g.overdrive());
      click('btn-slot', () => g.buySlot());
      click('btn-recycle', () => g.toggleRecycle());
      click('btn-reroll', () => this.reroll());
      click('btn-skip', () => this.skip());
      click('btn-resume', () => g.togglePause());
      click('btn-restart', () => this.restart());
      click('btn-quit', () => this.quit());
      click('btn-again', () => this.again());
      click('btn-endless', () => this.endless());
      click('btn-title', () => this.quit());

      this.tip($('p-wind'), () => '<b>Wind</b>Pushes your shells sideways while they fly. The dotted aim line already allows for it.');
      this.tip($('modbadge'), () => (g.mod ? '<b>' + g.mod.name + '</b>' + g.mod.desc : ''));
      this.tip($('btn-repair'), () => '<b>Emergency repair</b>Patch up 12 integrity. The price climbs every time you use it.');
      this.tip($('btn-call'), () => '<b>Call the wave early</b>Skip the wait and earn ' + g.mods.horn + ' scrap for every second you give up.');
      this.tip($('over'), () => '<b>Overdrive</b>Fills as you wreck machines. Let it rip for a burst of rapid fire, bigger blasts and faster cooldowns.');
      this.tip($('btn-recycle'), () => '<b>Recycle a tower</b>Press this, then pick a tower to scrap it for 60% of the scrap you put into it.<small>Or point at a tower and press X</small>');
      this.tip($('btn-slot'), () => '<b>Buy a hardpoint</b>Room for one more tower. Each one costs more than the last' +
        (g.slotsBought >= 3 ? '.<small>Sold out</small>' : ', and you can buy ' + (3 - g.slotsBought) + ' more.<small>You also gain one for every boss you destroy.</small>'));
      this.tip($('btn-music'), () => 'Music <small>N</small>');
      this.tip($('btn-mute'), () => 'Sound <small>M</small>');
      this.tip($('btn-pause'), () => 'Pause <small>P or Esc</small>');
    }

    toggleMusic() {
      CK.audio.setMusic(!CK.audio.isMusic());
      this.refreshToggles();
      sfx.click();
    }

    toggleMute() {
      CK.audio.setMuted(!CK.audio.isMuted());
      this.refreshToggles();
      sfx.click();
    }

    refreshToggles() {
      $('btn-music').classList.toggle('off', !CK.audio.isMusic());
      $('btn-mute').classList.toggle('off', CK.audio.isMuted());
    }

    hideScreens() {
      $('screen-title').classList.add('hidden');
      $('screen-draft').classList.add('hidden');
      $('screen-pause').classList.add('hidden');
      $('screen-summary').classList.add('hidden');
      this.hideTip();
    }

    /* ================================================================ title */
    buildTitle() {
      const box = $('diffs');
      ['easy', 'normal', 'hard'].forEach((id) => {
        const b = el('button', 'diff', D.DIFFS[id].name.toUpperCase());
        b.addEventListener('click', () => {
          CK.audio.resume();
          sfx.click();
          this.setDiff(id);
        });
        box.appendChild(b);
        this.diffBtns[id] = b;
      });
      this.setDiff(this.diffId);
    }

    setDiff(id) {
      this.diffId = id;
      store.set('diff', id);
      for (const k in this.diffBtns) this.diffBtns[k].classList.toggle('sel', k === id);
      const d = D.DIFFS[id];
      $('diff-desc').textContent = d.desc;
      const b = this.game.best[id];
      $('title-best').textContent = b && b.score > 0
        ? 'Best on ' + d.name + ': ' + fmt(b.score) + ' points, ' + b.wave + (b.wave === 1 ? ' wave' : ' waves') + ' cleared'
        : '';
    }

    cycleDiff(dir) {
      const ids = ['easy', 'normal', 'hard'];
      const i = clamp(ids.indexOf(this.diffId) + dir, 0, ids.length - 1);
      if (ids[i] !== this.diffId) {
        sfx.click();
        this.setDiff(ids[i]);
      }
    }

    showTitle() {
      this.hideScreens();
      this.setDiff(this.diffId);
      $('screen-title').classList.remove('hidden');
    }

    play() {
      if (this.game.state !== 'title') return;
      sfx.click();
      this.game.startRun(this.diffId);
    }

    showHud(on) {
      this.hudOn = !!on;
      this.hud.classList.toggle('hidden', !on);
      if (!on) return;
      this.hideScreens();
      this.shown = {};
      this.scrapShown = this.game.scrap;
      this.game.uiDirty = true;
      this.banners.length = 0;
      $('banner').className = '';
      this.clearToasts();
    }

    /* ================================================================ the upgrade draft */
    showDraft(draft) {
      const g = this.game;
      this.hideTip();
      this.draftAt = performance.now();
      this.picking = false;
      this.banners.length = 0;
      $('banner').className = '';
      $('draft-head').textContent = draft.opening ? 'CHOOSE YOUR FIRST SPECIAL SHELL' : 'CHOOSE AN UPGRADE';
      const sub = $('draft-sub');
      if (draft.opening) {
        sub.textContent = 'Every run starts with one. You will find more along the way.';
      } else {
        sub.innerHTML = 'Wave ' + g.wave + ' cleared. Pick one to keep for the rest of the run. &nbsp; You have ' + GEAR + ' <b>' + g.scrap + '</b>';
        this.fillGears(sub);
      }
      const box = $('cards');
      box.textContent = '';
      draft.cards.forEach((c, i) => box.appendChild(this.makeCard(c, i)));
      $('draft-btns').classList.toggle('hidden', !!draft.opening);
      $('reroll-cost').textContent = g.rerollCost;
      $('btn-reroll').classList.toggle('off', g.scrap < g.rerollCost);
      $('screen-draft').classList.remove('hidden');
    }

    makeCard(c, i) {
      const card = el('button', 'card r' + c.rarity);
      card.appendChild(el('div', 'rar', D.RARITY[c.rarity]));
      const icon = el('div', 'icon');
      icon.appendChild(CK.icons.canvas(c.icon.name, 104, c.icon.color));
      if (c.badge) {
        const up = CK.icons.canvas('up', 44, '#7dff8a');
        up.className = 'up';
        icon.appendChild(up);
      }
      card.appendChild(icon);
      card.appendChild(el('div', 'name', c.name));
      card.appendChild(el('div', 'kind', c.tag));
      card.appendChild(el('div', 'desc', c.desc));
      const foot = el('div', 'card-foot');
      let note = '';
      if (c.kind === 'ammo') note = 'COOLDOWN ' + D.AMMO[c.ammo].cd + 's';
      else if (c.stack) note = 'LEVEL ' + c.stack.replace('/', ' OF ');
      foot.appendChild(el('span', 'stack', note));
      foot.appendChild(el('kbd', '', String(i + 1)));
      card.appendChild(foot);
      card.addEventListener('pointerenter', () => sfx.hover());
      card.addEventListener('click', () => {
        CK.audio.resume();
        this.pick(i);
      });
      return card;
    }

    /* Choose card i (with a short flourish before the draft closes). */
    pick(i) {
      const g = this.game;
      if (g.state !== 'draft' || g.paused || this.picking || !g.draft || !g.draft.cards[i]) return;
      if (performance.now() - this.draftAt < 420) return;       // guards against a stray click as the cards appear
      this.picking = true;
      const cards = $('cards').children;
      for (let k = 0; k < cards.length; k++) cards[k].classList.add(k === i ? 'picked' : 'faded');
      window.setTimeout(() => {
        this.picking = false;
        if (g.state === 'draft') g.pickCard(i);
      }, 230);
    }

    reroll() {
      if (this.picking || this.game.paused) return;
      this.game.rerollDraft();
    }

    skip() {
      if (this.picking || this.game.paused) return;
      this.game.skipDraft();
    }

    hideDraft() {
      this.picking = false;
      $('screen-draft').classList.add('hidden');
    }

    /* ================================================================ pause and the end of a run */
    setPaused(on) {
      this.hideTip();
      $('screen-pause').classList.toggle('hidden', !on);
    }

    restart() {
      this.game.startRun(this.game.diff.id);
    }

    quit() {
      this.game.quitToTitle();
    }

    again() {
      if (this.game.state !== 'summary' || performance.now() - this.summaryAt < 700) return;
      sfx.click();
      this.game.startRun(this.game.diff.id);
    }

    endless() {
      if (performance.now() - this.summaryAt < 700) return;
      sfx.click();
      this.game.continueEndless();
    }

    showSummary(info) {
      const g = this.game, s = g.stats;
      this.summaryAt = performance.now();
      this.hudOn = false;
      this.hud.classList.add('hidden');
      this.hideScreens();
      const scr = $('screen-summary');
      scr.classList.toggle('win', !!info.victory);
      scr.classList.toggle('lose', !info.victory);
      $('sum-title').textContent = info.victory ? 'THE SIEGE IS BROKEN' : 'THE KEEP HAS FALLEN';
      const dn = g.diff.name;
      let sub;
      if (info.victory) sub = 'You held the wall through all ' + info.cleared + ' waves on ' + dn + '. The Clankers are scrap.';
      else if (info.cleared > 0) sub = 'You held the wall for ' + info.cleared + (info.cleared === 1 ? ' wave' : ' waves') + ' on ' + dn + '. Wave ' + g.wave + ' broke through.';
      else sub = 'The very first wave broke through. Shake it off and go again.';
      $('sum-sub').textContent = sub;
      /* a defeat names whatever did the most damage in that last wave, with the way to beat it */
      const br = info.victory ? null : info.breaker;
      $('sum-cause').classList.toggle('hidden', !br);
      if (br) {
        CK.icons.paint($('cause-ico'), br.icon, br.color);
        $('cause-title').textContent = 'What broke the wall: ' + br.name;
        $('cause-text').textContent = br.tip;
      }
      this.scoreShown = 0;
      this.scoreTarget = g.score;
      $('sum-score').textContent = '0';
      const best = $('sum-best');
      best.className = info.newBest && g.score > 0 ? 'new' : '';
      best.textContent = info.newBest && g.score > 0 ? 'NEW BEST!' : 'BEST ' + fmt(info.best.score);

      const stats = [
        ['Waves cleared', info.cleared],
        ['Machines wrecked', fmt(s.kills)],
        ['Accuracy', s.shots > 0 ? Math.round(100 * Math.min(1, s.hits / s.shots)) + '%' : '-'],
        ['Direct hits', s.direct],
        ['Best multi-kill', s.bestMulti > 0 ? 'x' + s.bestMulti : '-'],
        ['Juggles', s.juggles],
        ['Bombs shot down', s.intercepts],
        ['Scrap earned', fmt(s.scrap)],
        ['Towers built', s.towers],
        ['Time under siege', fmtTime(s.time)]
      ];
      const box = $('sum-stats');
      box.textContent = '';
      for (const st of stats) {
        const d = el('div', 'stat');
        d.appendChild(el('b', '', String(st[1])));
        d.appendChild(el('span', '', st[0]));
        box.appendChild(d);
      }

      /* the build you ended with: shells first, then relics */
      const rel = $('sum-relics');
      rel.textContent = '';
      g.cannon.slots.slice(1).forEach((slot) => {
        const a = slot.def;
        const r = el('div', 'relic r' + (a.rarity || 0));
        r.appendChild(CK.icons.canvas('ammo:' + a.id, 28, a.color));
        this.tip(r, () => '<b>' + a.name + '</b>' + a.desc);
        rel.appendChild(r);
      });
      for (const id of g.relicOrder) rel.appendChild(this.relicIcon(id));

      $('btn-endless').classList.toggle('hidden', !info.victory);
      scr.classList.remove('hidden');
    }

    relicIcon(id) {
      const def = D.RELIC_BY_ID[id], n = this.game.relics[id] || 1;
      const r = el('div', 'relic r' + def.rarity);
      r.appendChild(CK.icons.canvas(def.icon[0], 28, def.icon[1]));
      if (n > 1) r.appendChild(el('span', 'n', String(n)));
      this.tip(r, () => '<b>' + def.name + (n > 1 ? ' x' + n : '') + '</b>' + def.desc + '<small>' + D.RARITY[def.rarity] + ' relic</small>');
      return r;
    }

    /* ================================================================ messages */
    banner(title, sub, kind) {
      this.banners.push({ title, sub: sub || '', kind: kind || '' });
    }

    tickBanner(dt) {
      if (this.bannerT > 0) this.bannerT -= dt;
      if (!this.banners.length || this.bannerT > 0) return;
      const b = this.banners.shift();
      const box = $('banner');
      $('banner-title').textContent = b.title;
      $('banner-sub').textContent = b.sub;
      box.className = b.kind;
      void box.offsetWidth;                       // restart the CSS animation
      box.classList.add('show');
      this.bannerT = 1.5;
    }

    toast(o) {
      if (!o || !this.hudOn) return;
      this.toasts.push(o);
    }

    tickToast(dt) {
      const box = $('toast');
      if (this.toastOn) {
        this.toastT -= dt;
        if (this.toastT <= 0) {
          this.toastOn = false;
          this.toastGap = 0.35;
          box.classList.remove('show');
        }
        return;
      }
      if (this.toastGap > 0) {
        this.toastGap -= dt;
        return;
      }
      if (!this.toasts.length) return;
      const o = this.toasts.shift();
      CK.icons.paint($('toast-ico'), o.icon, o.color);
      $('toast-title').textContent = o.title;
      $('toast-text').textContent = o.text;
      box.classList.add('show');
      this.toastOn = true;
      this.toastT = Math.min(o.dur || 6, this.toasts.length ? 4.6 : 99);
      sfx.hover();
    }

    clearToasts() {
      this.toasts.length = 0;
      this.toastOn = false;
      this.toastGap = 0;
      $('toast').classList.remove('show');
    }

    pulseScrap() {
      const now = performance.now();
      if (now - this.pulseAt < 140 || !this.hudOn) return;
      this.pulseAt = now;
      const p = $('p-scrap');
      p.classList.remove('pulse');
      void p.offsetWidth;
      p.classList.add('pulse');
    }

    /* ================================================================ HUD pieces that change with the build */
    buildBar() {
      const g = this.game;
      const box = $('build');
      D.TOWER_ORDER.forEach((id) => {
        const def = D.TOWERS[id];
        const b = el('button', 'slot tower');
        b.appendChild(CK.icons.canvas('tower:' + id, 46, def.color));
        b.appendChild(el('span', 'key', def.key));
        const price = el('span', 'price', String(def.cost));
        b.appendChild(price);
        b.addEventListener('click', () => {
          CK.audio.resume();
          g.loadPod(id);
        });
        this.tip(b, () => '<b>' + def.name + '</b>' + def.desc +
          '<small>Costs ' + GEAR + ' ' + g.podCost(id) + '. Fire the pod where you want it. Land another ' + def.name + ' pod on it to upgrade (up to level 3).</small>');
        box.appendChild(b);
        this.buildEls.push({ id, el: b, price });
      });
    }

    rebuild() {
      const g = this.game;
      this.hideTip();

      const ammo = $('ammo');
      ammo.textContent = '';
      this.ammoEls = [];
      g.cannon.slots.forEach((slot, i) => {
        const a = slot.def;
        const b = el('button', 'slot');
        b.appendChild(CK.icons.canvas('ammo:' + a.id, 46, a.color));
        b.appendChild(el('span', 'key', String(i + 1)));
        const cd = el('div', 'cd');
        const cdn = el('div', 'cdn');
        b.appendChild(cd);
        b.appendChild(cdn);
        b.addEventListener('click', () => {
          CK.audio.resume();
          g.selectAmmo(i);
        });
        this.tip(b, () => {
          const up = g.ammoUp[a.id] || 0;
          return '<b>' + a.name + '</b>' + a.desc + '<small>' +
            (a.cd > 0 ? 'Cooldown ' + secs(g.cdOf(a.id)) : 'No cooldown: fires as fast as you can reload') +
            (up ? '<br>Upgraded: ' + D.AMMO_UPS[a.id].name + (up > 1 ? ' x' + up : '') : '') + '</small>';
        });
        ammo.appendChild(b);
        this.ammoEls.push({ el: b, cd, cdn, wasCd: false });
      });

      const rel = $('relics');
      rel.textContent = '';
      for (const id of g.relicOrder) rel.appendChild(this.relicIcon(id));

      for (const k of Object.keys(this.shown)) {
        if (k.indexOf('am') === 0 || k.indexOf('bd') === 0) delete this.shown[k];
      }
      this.locateScrap();
    }

    /* Flying scrap bits home in on the counter. */
    locateScrap() {
      const r = this.stageRect($('p-scrap'));
      if (r.w > 0) {
        this.game.scrapTarget.x = r.x + 26;
        this.game.scrapTarget.y = r.y + r.h / 2;
      }
    }

    drawWind(g) {
      const c = this.windCtx;
      const W = 132, H = 44;
      const w = g.wind, mag = Math.abs(w), dir = w >= 0 ? 1 : -1;
      const t = g.realTime;
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, W, H);
      c.font = '900 10px ' + CK.FONT;
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      c.fillStyle = '#a9adcf';
      c.fillText('WIND', 1, 11);
      /* streaks that blow across faster the harder the wind is */
      c.lineCap = 'round';
      c.lineWidth = 2;
      const span = 84;
      for (let i = 0; i < 5; i++) {
        const ph = (i * 0.37 + t * (0.18 + mag * 1.7)) % 1;
        const len = 7 + mag * 30;
        const x = dir > 0 ? ph * span : span - ph * span;
        const y = 19 + i * 5.2;
        const a = Math.sin(ph * Math.PI) * (0.22 + 0.7 * Math.min(1, mag * 1.6));
        c.strokeStyle = 'rgba(214,236,255,' + a.toFixed(3) + ')';
        c.beginPath();
        c.moveTo(clamp(x, 0, span), y);
        c.lineTo(clamp(x + len * dir, 0, span), y);
        c.stroke();
      }
      /* direction arrow and strength */
      const strong = mag > 0.55;
      const col = mag < 0.02 ? '#a9adcf' : strong ? '#ff9a5c' : '#ffffff';
      c.fillStyle = col;
      c.textAlign = 'right';
      c.font = '900 21px ' + CK.FONT;
      const n = Math.round(mag * 20);
      c.fillText(n === 0 ? '0' : String(n), W - 1, 37);
      if (n > 0) {
        const ax = W - 1 - (n > 9 ? 27 : 15) - 14, ay = 29;
        c.beginPath();
        c.moveTo(ax + 7 * dir, ay);
        c.lineTo(ax - 5 * dir, ay - 7);
        c.lineTo(ax - 5 * dir, ay + 7);
        c.closePath();
        c.fill();
      }
    }

    /* ================================================================ every frame */
    update(dt) {
      const g = this.game;
      this.frame++;
      if (g.state === 'summary' && this.scoreShown !== this.scoreTarget) {
        this.scoreShown += (this.scoreTarget - this.scoreShown) * Math.min(1, dt * 5);
        if (Math.abs(this.scoreTarget - this.scoreShown) < 1) this.scoreShown = this.scoreTarget;
        $('sum-score').textContent = fmt(this.scoreShown);
      }
      if (!this.hudOn) return;
      if (!g.paused) {
        this.tickBanner(dt);
        if (g.state !== 'draft') this.tickToast(dt);
      }
      if (g.uiDirty) {
        g.uiDirty = false;
        this.rebuild();
      }
      if (this.frame % 90 === 0) this.locateScrap();

      /* Keep integrity */
      const k = g.keep;
      const frac = clamp(k.hp / k.maxHp, 0, 1);
      this.set('keepW', Math.round(frac * 200), (v) => { $('keep-fill').style.width = (v / 2) + '%'; });
      this.set('keepN', Math.max(0, Math.ceil(k.hp)) + ' / ' + k.maxHp, (v) => { $('keep-num').textContent = v; });
      this.set('keepC', frac > 0.6 ? '' : frac > 0.3 ? ' mid' : ' low', (v) => { $('keep-bar').className = 'bar' + v; });
      this.set('keepHit', k.flash > 0, (v) => { $('p-keep').classList.toggle('hit', v); });

      /* wave */
      const inter = g.state === 'intermission';
      let label, prog;
      if (inter) {
        label = 'NEXT: WAVE ' + (g.wave + 1);
        prog = 1 - clamp(g.interT / g.interMax, 0, 1);
      } else {
        label = g.wave > D.FINAL_WAVE ? 'ENDLESS WAVE ' + g.wave : 'WAVE ' + Math.max(1, g.wave) + ' / ' + D.FINAL_WAVE;
        prog = g.waveProgress();
      }
      this.set('waveL', label, (v) => { $('wave-label').textContent = v; });
      this.set('waveC', inter, (v) => { $('wave-fill').parentNode.classList.toggle('wait', v); });
      this.set('waveW', Math.round(prog * 150), (v) => { $('wave-fill').style.width = (v / 1.5) + '%'; });

      /* scrap counts up and down smoothly */
      const diff = g.scrap - this.scrapShown;
      this.scrapShown = Math.abs(diff) < 0.6 ? g.scrap : this.scrapShown + diff * Math.min(1, dt * 14);
      this.set('scrap', Math.round(this.scrapShown), (v) => { $('scrap-num').textContent = v; });

      this.drawWind(g);

      /* weather badge / boss bar share the spot under the top bar */
      const boss = g.boss;
      this.set('mod', g.mod && !boss ? g.mod.id : '', (id) => {
        const box = $('modbadge');
        box.classList.toggle('hidden', !id);
        if (!id) return;
        const m = D.MODIFIERS[id];
        CK.icons.paint($('mod-ico'), m.icon, m.color);
        $('mod-name').textContent = m.name.toUpperCase();
        box.style.borderColor = m.color;
      });
      this.set('bossOn', !!boss, (v) => { $('bossbar').classList.toggle('hidden', !v); });
      if (boss) {
        this.set('bossN', boss.name, (v) => { $('boss-name').textContent = v.toUpperCase(); });
        this.set('bossW', Math.round(clamp(boss.hp / boss.maxHp, 0, 1) * 280), (v) => { $('boss-fill').style.width = (v / 2.8) + '%'; });
      }

      /* call-the-wave button */
      this.set('callOn', inter, (v) => { $('btn-call').classList.toggle('hidden', !v); });
      if (inter) {
        const left = Math.max(0, Math.ceil(g.interT));
        this.set('callL', g.wave + 1, (v) => { $('call-label').textContent = 'START WAVE ' + v; });
        this.set('callB', left * g.mods.horn, (v) => {
          const b = $('call-bonus');
          b.innerHTML = v > 0 ? '+' + v + ' ' + GEAR : '';
          this.fillGears(b);
        });
        this.set('callW', Math.round(clamp(g.interT / g.interMax, 0, 1) * 100), (v) => { $('call-bar').style.width = v + '%'; });
      }

      /* repair button */
      this.set('repC', g.repairCost, (v) => { $('repair-cost').textContent = v; });
      this.set('repOff', g.scrap < g.repairCost || k.hp >= k.maxHp, (v) => { $('btn-repair').classList.toggle('off', v); });

      /* shells */
      const cn = g.cannon;
      for (let i = 0; i < this.ammoEls.length && i < cn.slots.length; i++) {
        const e = this.ammoEls[i], s = cn.slots[i];
        const cooling = s.cd > 0;
        this.set('amS' + i, cn.sel === i && !cn.pod && !cooling, (v) => { e.el.classList.toggle('sel', v); });
        this.set('amH' + i, cooling ? Math.round(clamp(s.cd / s.cdMax, 0, 1) * 32) : 0, (v) => { e.cd.style.height = (v / 32 * 100) + '%'; });
        this.set('amN' + i, cooling ? String(Math.ceil(s.cd)) : '', (v) => { e.cdn.textContent = v; });
        if (e.wasCd && !cooling) {
          e.el.classList.remove('ready');
          void e.el.offsetWidth;
          e.el.classList.add('ready');
          sfx.ready();
        }
        e.wasCd = cooling;
      }

      /* Overdrive */
      const ov = g.over;
      const of = ov.active ? clamp(ov.t / g.mods.overDur, 0, 1) : ov.charge;
      this.set('ovW', Math.round(of * 150), (v) => { $('over-fill').style.width = (v / 1.5) + '%'; });
      this.set('ovC', ov.active ? 'active' : ov.charge >= 1 ? 'ready' : '', (v) => {
        $('over').className = v;
        $('over-label').textContent = v === 'active' ? 'OVERDRIVE!' : v === 'ready' ? 'OVERDRIVE READY' : 'OVERDRIVE';
      });

      /* tower pods */
      const full = g.towers.length >= g.slots();
      for (let i = 0; i < this.buildEls.length; i++) {
        const b = this.buildEls[i];
        const cost = g.podCost(b.id);
        this.set('bdP' + i, cost, (v) => { b.price.textContent = v; });
        this.set('bdS' + i, cn.pod === b.id, (v) => { b.el.classList.toggle('sel', v); });
        this.set('bdO' + i, g.scrap < cost, (v) => { b.el.classList.toggle('poor', v); });
        let blocked = false;
        if (full) {
          blocked = true;
          for (const tw of g.towers) {
            if (tw.type === b.id && tw.level < 3) {
              blocked = false;
              break;
            }
          }
        }
        this.set('bdF' + i, blocked, (v) => { b.el.classList.toggle('full', v); });
      }
      this.set('slots', g.towers.length + ' / ' + g.slots(), (v) => { $('slots-label').textContent = 'TOWERS ' + v; });
      this.set('slotC', g.slotsBought >= 3 ? 0 : g.slotCost(), (v) => {
        $('btn-slot').classList.toggle('hidden', !v);
        $('slot-cost').textContent = v;
      });
      this.set('slotOff', g.scrap < g.slotCost(), (v) => { $('btn-slot').classList.toggle('off', v); });
      this.set('recSel', g.recycleMode, (v) => { $('btn-recycle').classList.toggle('sel', v); });
      this.set('recOff', g.towers.length === 0, (v) => { $('btn-recycle').classList.toggle('off', v); });
    }
  }

  CK.UI = UI;
})(window.CK = window.CK || {});

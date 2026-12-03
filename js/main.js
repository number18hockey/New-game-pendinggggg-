/* Crater Keep — start-up: fits the stage to the window, routes input, runs the frame loop. */
(function (CK) {
  'use strict';
  const C = CK.C;

  function boot() {
    const canvas = document.getElementById('game');
    const stage = document.getElementById('stage');
    const game = new CK.Game(canvas);
    const ui = new CK.UI(game);
    game.ui = ui;
    CK.game = game;
    CK.ui = ui;

    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      document.documentElement.classList.add('touch');
      game.touchUi = true;
    }

    /* ------------------------------------------------------------ fit the 1600x900 stage to the window */
    let fit = 1, lastScale = 0, resizeTimer = 0;

    function layout() {
      /* Fit inside the padding on the root element: that padding is what keeps notches and system bars clear. */
      const cs = window.getComputedStyle(document.documentElement);
      const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      const pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      const w = Math.max(1, (window.innerWidth || 1) - pl - pr), h = Math.max(1, (window.innerHeight || 1) - pt - pb);
      fit = Math.min(w / C.W, h / C.H);
      const ox = Math.round(pl + (w - C.W * fit) / 2), oy = Math.round(pt + (h - C.H * fit) / 2);
      stage.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + fit + ')';
    }

    /* The drawing surface follows the real pixel size (within reason) so vector art stays crisp. */
    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.max(0.5, Math.min(1.6, fit * dpr));
      if (Math.abs(scale - lastScale) < 0.004) return;
      lastScale = scale;
      game.resize(scale);
    }

    function onResize() {
      layout();
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resizeCanvas, 140);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    layout();
    resizeCanvas();

    /* ------------------------------------------------------------ pointer */
    function toStage(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / (r.width || 1) * C.W,
        y: (e.clientY - r.top) / (r.height || 1) * C.H
      };
    }

    let activeTouch = null;

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (e.pointerId !== activeTouch) return;      // only the finger that is aiming moves the aim
      } else {
        game.pointer.overUi = e.target !== canvas;
      }
      const p = toStage(e);
      game.setPointer(p.x, p.y);
    });

    canvas.addEventListener('pointerdown', (e) => {
      CK.audio.resume();
      const touch = e.pointerType === 'touch';
      if (!touch && e.button !== 0) {
        if (e.button === 2) game.cancel();
        return;
      }
      if (touch) {
        if (activeTouch !== null) return;
        activeTouch = e.pointerId;
      }
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) { /* not fatal */ }
      const p = toStage(e);
      game.pointer.overUi = false;
      game.pointerDown(p.x, p.y, touch);
      e.preventDefault();
    });

    function release(e, cancelled) {
      const touch = e.pointerType === 'touch';
      if (touch) {
        if (e.pointerId !== activeTouch) return;
        activeTouch = null;
      } else if (!cancelled && e.button !== 0) {
        return;
      }
      if (cancelled) game.pointer.down = false;
      else game.pointerUp(touch);
    }
    window.addEventListener('pointerup', (e) => release(e, false));
    window.addEventListener('pointercancel', (e) => release(e, true));

    document.addEventListener('contextmenu', (e) => e.preventDefault());

    /* clicking a button must not leave it focused, or Space / Enter would "press" it again */
    document.addEventListener('mousedown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) e.preventDefault();
    });

    let wheelAt = 0;
    window.addEventListener('wheel', (e) => {
      const now = performance.now();
      if (now - wheelAt < 110 || Math.abs(e.deltaY) < 1) return;
      wheelAt = now;
      game.cycleAmmo(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    /* ------------------------------------------------------------ keyboard */
    const towerKeys = {};
    CK.data.TOWER_ORDER.forEach((id) => {
      towerKeys[CK.data.TOWERS[id].key.toLowerCase()] = id;
    });

    function digitOf(code) {
      if (code.indexOf('Digit') === 0) return parseInt(code.slice(5), 10);
      if (code.indexOf('Numpad') === 0 && code.length === 7) return parseInt(code.slice(6), 10);
      return NaN;
    }

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code || '';
      const key = e.key && e.key.length === 1 ? e.key.toLowerCase() : (e.key || '');
      const enter = key === 'Enter';
      const space = code === 'Space' || key === ' ';
      if (space || enter || code.indexOf('Arrow') === 0) e.preventDefault();
      CK.audio.resume();
      if (e.repeat) return;

      if (key === 'm') {
        ui.toggleMute();
        return;
      }
      if (key === 'n') {
        ui.toggleMusic();
        return;
      }

      const st = game.state;
      if (st === 'title') {
        if (enter || space) ui.play();
        else if (code === 'ArrowLeft') ui.cycleDiff(-1);
        else if (code === 'ArrowRight') ui.cycleDiff(1);
        return;
      }
      if (st === 'summary') {
        if (enter || key === 'r') ui.again();
        return;
      }
      if (key === 'p' || key === 'Escape') {
        if (key === 'Escape' && !game.paused && game.cancel()) return;
        game.togglePause();
        return;
      }
      if (game.paused) return;

      const digit = digitOf(code);
      if (st === 'draft') {
        if (digit >= 1 && digit <= 3) ui.pick(digit - 1);
        else if (key === 'r') ui.reroll();
        else if (key === 's') ui.skip();
        return;
      }
      if (digit >= 1 && digit <= 5) game.selectAmmo(digit - 1);
      else if (towerKeys[key]) game.loadPod(towerKeys[key]);
      else if (space) game.overdrive();
      else if (key === 'x') game.recycle();
      else if (key === 'f') game.buyRepair();
      else if (key === 'h') game.buySlot();
      else if (enter) game.callWave();
    });

    /* ------------------------------------------------------------ pause when the player looks away */
    function autoPause() {
      const s = game.state;
      if (!game.paused && (s === 'wave' || s === 'intermission' || s === 'cleared')) game.togglePause();
    }
    document.addEventListener('visibilitychange', () => {
      const ac = CK.audio.context();
      if (document.hidden) {
        autoPause();
        if (ac && ac.state === 'running') ac.suspend().catch(() => {});
      } else if (ac && ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
    });
    window.addEventListener('blur', autoPause);

    /* ------------------------------------------------------------ frame loop */
    let last = performance.now();
    function frame(now) {
      window.requestAnimationFrame(frame);
      const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
      last = now;
      game.update(dt);
      game.render();
      ui.update(dt);
    }
    window.requestAnimationFrame(frame);
  }

  boot();
})(window.CK = window.CK || {});

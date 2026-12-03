/* Crater Keep — every sound is synthesised live with the Web Audio API (no audio files). */
(function (CK) {
  'use strict';
  const { clamp, store } = CK.util;

  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = !!store.get('muted', false);
  let musicOn = store.get('music', true) !== false;
  const lastPlayed = {};

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return;
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.8;
    musicBus = ctx.createGain();
    musicBus.gain.value = musicOn ? 0.55 : 0;
    sfxBus.connect(comp);
    musicBus.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /* Browsers only allow audio after a user gesture, so this is called from the first click / key. */
  function resume() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (ctx && musicOn && !music.timer) startMusic();
  }

  /* Rate-limit a named sound so twenty simultaneous kills don't become a wall of noise. */
  function ok(name, gap) {
    if (!ctx || muted || ctx.state !== 'running') return false;
    const t = ctx.currentTime;
    if (lastPlayed[name] !== undefined && t - lastPlayed[name] < gap) return false;
    lastPlayed[name] = t;
    return true;
  }

  function envelope(g, t0, attack, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, dur));
  }

  function tone(o) {
    const t0 = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(1, o.f0), t0);
    if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t0 + (o.sweep || o.dur));
    if (o.f2 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    envelope(g, t0, o.attack || 0.006, o.gain || 0.2, o.dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.dest || sfxBus);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.06);
  }

  function noise(o) {
    const t0 = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(Math.max(20, o.f0), t0);
    if (o.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
    f.Q.value = o.q || 0.7;
    const g = ctx.createGain();
    envelope(g, t0, o.attack || 0.004, o.gain || 0.2, o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.dest || sfxBus);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + o.dur + 0.06);
  }

  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const PENT = [0, 2, 4, 7, 9];

  /* ------------------------------------------------------------------ sound effects */
  const raw = {
    cannon(power) {
      if (!ok('cannon', 0.05)) return;
      const p = 0.6 + 0.4 * (power || 1);
      tone({ f0: 175 * p + 30, f1: 42, dur: 0.34, gain: 0.5 });
      tone({ type: 'square', f0: 95, f1: 38, dur: 0.12, gain: 0.12, lp: 500 });
      noise({ f0: 1500, f1: 180, dur: 0.2, gain: 0.36 });
    },
    pod() {
      if (!ok('pod', 0.08)) return;
      tone({ f0: 260, f1: 85, dur: 0.3, gain: 0.4 });
      noise({ type: 'bandpass', f0: 700, f1: 300, dur: 0.22, gain: 0.25, q: 1.2 });
      tone({ type: 'triangle', f0: 520, f1: 780, dur: 0.18, gain: 0.07, when: 0.05 });
    },
    explosion(size) {
      if (!ok('explosion', 0.045)) return;
      const s = clamp(size || 1, 0.3, 2.4);
      noise({ f0: 1900, f1: 80, dur: 0.32 + 0.3 * s, gain: Math.min(0.62, 0.26 + 0.2 * s) });
      tone({ f0: 120 / Math.sqrt(s), f1: 30, dur: 0.4 + 0.22 * s, gain: Math.min(0.6, 0.32 + 0.16 * s) });
      if (s > 1.3) noise({ f0: 300, f1: 50, dur: 1.1, gain: 0.3, attack: 0.03 });
    },
    dirt() {
      if (!ok('dirt', 0.09)) return;
      for (let i = 0; i < 4; i++) {
        noise({ type: 'bandpass', f0: 380 + Math.random() * 600, dur: 0.05, gain: 0.07, q: 1.5, when: 0.04 + Math.random() * 0.24 });
      }
    },
    whistle(dur) {
      if (!ok('whistle', 0.3)) return;
      const d = clamp(dur || 0.8, 0.25, 1.6);
      tone({ f0: 1750, f1: 760, dur: d, gain: 0.028, attack: d * 0.55 });
    },
    scrap(n) {
      if (!ok('scrap', 0.035)) return;
      const k = (n || 0) % 15;
      const f = 880 * Math.pow(2, (PENT[k % 5] + 12 * Math.floor(k / 5)) / 12);
      tone({ type: 'triangle', f0: f, dur: 0.08, gain: 0.075 });
    },
    zap() {
      if (!ok('zap', 0.07)) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      for (let i = 0; i < 6; i++) osc.frequency.setValueAtTime(300 + Math.random() * 1700, t0 + i * 0.018);
      const g = ctx.createGain();
      envelope(g, t0, 0.003, 0.085, 0.13);
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 500;
      osc.connect(f);
      f.connect(g);
      g.connect(sfxBus);
      osc.start(t0);
      osc.stop(t0 + 0.18);
      noise({ type: 'highpass', f0: 3000, dur: 0.07, gain: 0.07 });
    },
    thunder() {
      if (!ok('thunder', 0.25)) return;
      noise({ type: 'highpass', f0: 2500, dur: 0.12, gain: 0.25 });
      noise({ f0: 500, f1: 55, dur: 1.5, gain: 0.34, attack: 0.02 });
      tone({ f0: 70, f1: 30, dur: 1.0, gain: 0.3 });
    },
    flak() {
      if (!ok('flak', 0.055)) return;
      noise({ type: 'highpass', f0: 1800, dur: 0.04, gain: 0.06 });
      tone({ type: 'square', f0: 240, f1: 110, dur: 0.04, gain: 0.03, lp: 900 });
    },
    frost() {
      if (!ok('frost', 0.1)) return;
      noise({ type: 'highpass', f0: 2400, f1: 6500, dur: 0.55, gain: 0.2, attack: 0.02 });
      tone({ type: 'triangle', f0: 2300, f1: 1150, dur: 0.34, gain: 0.07 });
      tone({ type: 'sine', f0: 3100, f1: 1900, dur: 0.24, gain: 0.04, when: 0.05 });
    },
    shatter() {
      if (!ok('shatter', 0.06)) return;
      for (let i = 0; i < 4; i++) tone({ type: 'triangle', f0: 1800 + Math.random() * 2200, dur: 0.07, gain: 0.05, when: i * 0.022 });
      noise({ type: 'highpass', f0: 4000, dur: 0.12, gain: 0.1 });
    },
    boing() {
      if (!ok('boing', 0.08)) return;
      tone({ f0: 170, f1: 540, f2: 230, sweep: 0.08, dur: 0.3, gain: 0.26 });
      tone({ type: 'triangle', f0: 340, f1: 1080, f2: 460, sweep: 0.08, dur: 0.24, gain: 0.07 });
    },
    build() {
      if (!ok('build', 0.1)) return;
      for (let i = 0; i < 4; i++) noise({ type: 'bandpass', f0: 1700, dur: 0.03, gain: 0.1, q: 3, when: i * 0.06 });
      tone({ type: 'triangle', f0: 330, f1: 660, dur: 0.22, gain: 0.14, when: 0.24 });
    },
    upgrade() {
      if (!ok('upgrade', 0.1)) return;
      [392, 494, 587, 784].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.2, gain: 0.12, when: i * 0.06 }));
    },
    pick() {
      if (!ok('pick', 0.1)) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.34, gain: 0.12, when: i * 0.07 }));
      tone({ f0: 2093, dur: 0.6, gain: 0.035, when: 0.2 });
    },
    hover() {
      if (!ok('hover', 0.04)) return;
      tone({ f0: 920, dur: 0.035, gain: 0.035 });
    },
    click() {
      if (!ok('click', 0.04)) return;
      tone({ type: 'triangle', f0: 520, f1: 340, dur: 0.07, gain: 0.1 });
    },
    deny() {
      if (!ok('deny', 0.12)) return;
      tone({ type: 'square', f0: 165, dur: 0.1, gain: 0.07, lp: 600 });
    },
    select() {
      if (!ok('select', 0.04)) return;
      tone({ type: 'triangle', f0: 660, f1: 880, dur: 0.06, gain: 0.07 });
    },
    ready() {
      if (!ok('ready', 0.08)) return;
      tone({ f0: 1320, dur: 0.07, gain: 0.04 });
    },
    waveStart() {
      if (!ok('waveStart', 0.5)) return;
      tone({ type: 'sawtooth', f0: 196, dur: 0.38, gain: 0.13, lp: 900, attack: 0.03 });
      tone({ type: 'sawtooth', f0: 196, dur: 0.38, gain: 0.08, lp: 900, attack: 0.03, detune: 9 });
      tone({ type: 'sawtooth', f0: 261.63, dur: 0.75, gain: 0.15, lp: 1100, attack: 0.03, when: 0.32 });
      tone({ type: 'sawtooth', f0: 392, dur: 0.75, gain: 0.06, lp: 1300, attack: 0.03, when: 0.32 });
    },
    waveClear() {
      if (!ok('waveClear', 0.5)) return;
      [523.25, 659.25, 783.99].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.16, gain: 0.13, when: i * 0.09 }));
      tone({ type: 'triangle', f0: 1046.5, dur: 0.7, gain: 0.14, when: 0.3 });
      tone({ type: 'sine', f0: 783.99, dur: 0.7, gain: 0.07, when: 0.3 });
    },
    bossWarn() {
      if (!ok('bossWarn', 1)) return;
      for (let i = 0; i < 3; i++) {
        tone({ type: 'square', f0: 220, dur: 0.34, gain: 0.13, lp: 700, when: i * 0.5 });
        tone({ type: 'square', f0: 207.65, dur: 0.34, gain: 0.08, lp: 700, when: i * 0.5 });
      }
      tone({ f0: 55, dur: 1.8, gain: 0.3, attack: 0.3 });
    },
    keepHit() {
      if (!ok('keepHit', 0.09)) return;
      tone({ f0: 98, f1: 44, dur: 0.26, gain: 0.46 });
      noise({ f0: 950, f1: 190, dur: 0.2, gain: 0.26 });
    },
    die(size) {
      if (!ok('die', 0.04)) return;
      const k = 1 / Math.pow(clamp(size || 1, 0.5, 6), 0.4);
      const j = 0.9 + Math.random() * 0.2;
      tone({ type: 'triangle', f0: 520 * k * j, dur: 0.13, gain: 0.055 });
      tone({ type: 'triangle', f0: 813 * k * j, dur: 0.11, gain: 0.045 });
      tone({ type: 'sine', f0: 1240 * k * j, dur: 0.09, gain: 0.035 });
      noise({ type: 'bandpass', f0: 2400 * k, dur: 0.07, gain: 0.08, q: 1.2 });
    },
    clang() {
      if (!ok('clang', 0.08)) return;
      tone({ f0: 640, dur: 0.3, gain: 0.07 });
      tone({ f0: 1730, dur: 0.24, gain: 0.05 });
      tone({ f0: 2480, dur: 0.18, gain: 0.035 });
    },
    shieldBreak() {
      if (!ok('shieldBreak', 0.1)) return;
      tone({ f0: 420, f1: 180, dur: 0.4, gain: 0.12 });
      tone({ f0: 1130, f1: 600, dur: 0.3, gain: 0.07 });
      noise({ type: 'highpass', f0: 2500, dur: 0.25, gain: 0.16 });
    },
    leap() {
      if (!ok('leap', 0.12)) return;
      tone({ f0: 310, f1: 640, dur: 0.09, gain: 0.04 });
    },
    enemyShot() {
      if (!ok('enemyShot', 0.12)) return;
      tone({ f0: 130, f1: 52, dur: 0.22, gain: 0.22 });
      noise({ f0: 800, f1: 200, dur: 0.14, gain: 0.14 });
    },
    overdriveReady() {
      if (!ok('odReady', 0.5)) return;
      tone({ type: 'triangle', f0: 659.25, dur: 0.2, gain: 0.1 });
      tone({ type: 'triangle', f0: 987.77, dur: 0.4, gain: 0.11, when: 0.12 });
    },
    overdrive() {
      if (!ok('overdrive', 0.5)) return;
      tone({ type: 'sawtooth', f0: 110, f1: 440, dur: 0.6, gain: 0.17, lp: 1600, attack: 0.05 });
      [329.63, 415.3, 493.88, 659.25].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.5, gain: 0.08, when: 0.3 + i * 0.03 }));
    },
    defeat() {
      if (!ok('defeat', 1)) return;
      [440, 349.23, 293.66, 220].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.7, gain: 0.15, when: i * 0.3 }));
      noise({ f0: 220, f1: 50, dur: 2.2, gain: 0.3, attack: 0.05 });
    },
    victory() {
      if (!ok('victory', 1)) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.3, gain: 0.13, when: i * 0.12 }));
      [523.25, 783.99, 1046.5, 1568].forEach((f) => tone({ type: 'triangle', f0: f, dur: 1.6, gain: 0.08, when: 0.66, attack: 0.02 }));
    },
    meteor() {
      if (!ok('meteor', 0.2)) return;
      tone({ f0: 1250, f1: 190, dur: 0.85, gain: 0.06, attack: 0.3 });
      noise({ type: 'bandpass', f0: 1800, f1: 400, dur: 0.85, gain: 0.07, attack: 0.4, q: 1 });
    },
    well() {
      if (!ok('well', 0.3)) return;
      tone({ f0: 72, f1: 34, dur: 2.1, gain: 0.3, attack: 0.1 });
      tone({ type: 'sawtooth', f0: 144, f1: 60, dur: 2.1, gain: 0.07, lp: 420, attack: 0.1 });
    },
    implode() {
      if (!ok('implode', 0.1)) return;
      noise({ type: 'highpass', f0: 200, f1: 4200, dur: 0.24, gain: 0.2, attack: 0.2 });
    },
    whoosh() {
      if (!ok('whoosh', 0.1)) return;
      noise({ type: 'bandpass', f0: 600, f1: 1700, dur: 0.5, gain: 0.2, attack: 0.1, q: 0.9 });
    },
    drill() {
      if (!ok('drill', 0.1)) return;
      tone({ type: 'sawtooth', f0: 95, f1: 62, dur: 0.32, gain: 0.2, lp: 520 });
      noise({ type: 'bandpass', f0: 1250, dur: 0.3, gain: 0.1, q: 2 });
    },
    mound() {
      if (!ok('mound', 0.1)) return;
      noise({ f0: 420, f1: 110, dur: 0.6, gain: 0.34, attack: 0.05 });
      tone({ f0: 60, f1: 95, dur: 0.4, gain: 0.3, attack: 0.05 });
    },
    bounce() {
      if (!ok('bounce', 0.05)) return;
      tone({ type: 'triangle', f0: 420, f1: 250, dur: 0.1, gain: 0.1 });
    },
    unearth() {
      if (!ok('unearth', 0.1)) return;
      noise({ type: 'bandpass', f0: 500, f1: 1400, dur: 0.25, gain: 0.2, q: 1 });
    }
  };

  /* Wrap every effect so an audio glitch can never throw into the game loop. */
  const sfx = {};
  Object.keys(raw).forEach((name) => {
    sfx[name] = function () {
      if (!ctx || muted) return;
      try {
        raw[name].apply(null, arguments);
      } catch (e) { /* ignore */ }
    };
  });

  /* ------------------------------------------------------------------ ambience (rain / wind beds) */
  const beds = {};
  function bed(name, type, freq, q) {
    if (beds[name] || !ctx) return beds[name];
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f);
    f.connect(g);
    g.connect(sfxBus);
    src.start();
    beds[name] = { gain: g, filter: f };
    return beds[name];
  }
  function ambience(rain, wind) {
    if (!ctx) return;
    try {
      const r = bed('rain', 'highpass', 1600, 0.5);
      const w = bed('wind', 'bandpass', 420, 0.8);
      const t = ctx.currentTime;
      r.gain.gain.setTargetAtTime(clamp(rain, 0, 1) * 0.05, t, 0.4);
      w.gain.gain.setTargetAtTime(clamp(Math.abs(wind), 0, 1) * 0.045, t, 0.6);
      w.filter.frequency.setTargetAtTime(320 + Math.abs(wind) * 420, t, 0.6);
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ generative music
     A slow four-chord loop in A minor. `intensity` fades percussion layers in and out, so the
     track is sparse between waves and drives harder during a siege. */
  const music = { timer: null, next: 0, step: 0, intensity: 0.25, target: 0.25, mode: 'calm' };
  const PROG = {
    calm: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]],
    boss: [[45, 57, 60, 64], [45, 57, 60, 64], [41, 57, 60, 65], [40, 56, 59, 64]]
  };
  const ARP = [0, 2, 1, 2, 3, 2, 1, 2];

  function scheduleStep(step, t) {
    const when = Math.max(0, t - ctx.currentTime);
    const bar = Math.floor(step / 8) % 4;
    const pos = step % 8;
    const chord = (PROG[music.mode] || PROG.calm)[bar];
    const I = music.intensity;
    const stepDur = music.stepDur;
    if (pos === 0) {
      for (let i = 1; i < 4; i++) {
        tone({ type: 'triangle', f0: midi(chord[i]), dur: stepDur * 8.4, gain: 0.03, attack: 0.5, lp: 900, when, dest: musicBus });
      }
      tone({ type: 'triangle', f0: midi(chord[0]), dur: stepDur * 3.2, gain: 0.11, attack: 0.02, lp: 500, when, dest: musicBus });
    }
    if (pos === 5 && I > 0.3) {
      tone({ type: 'triangle', f0: midi(chord[0]), dur: stepDur * 1.6, gain: 0.075, attack: 0.02, lp: 500, when, dest: musicBus });
    }
    if (I > 0.18 && ((step * 7 + bar) % 5 !== 0)) {
      const note = chord[ARP[(pos + (Math.floor(step / 32) % 2) * 3) % 8]] + 12;
      tone({ type: 'sine', f0: midi(note), dur: stepDur * 1.5, gain: 0.03 + 0.02 * I, attack: 0.008, when, dest: musicBus });
    }
    if (I > 0.5 && (pos === 0 || pos === 4)) {
      tone({ f0: 115, f1: 42, dur: 0.2, gain: 0.2 * I, when, dest: musicBus });
    }
    if (I > 0.65 && pos % 2 === 1) {
      noise({ type: 'highpass', f0: 6500, dur: 0.035, gain: 0.018, when, dest: musicBus });
    }
    if (I > 0.8 && pos === 4) {
      noise({ type: 'bandpass', f0: 1800, dur: 0.1, gain: 0.05, q: 0.8, when, dest: musicBus });
    }
  }

  function tickMusic() {
    if (!ctx || ctx.state !== 'running') return;
    try {
      music.intensity += (music.target - music.intensity) * 0.12;
      const bpm = music.mode === 'boss' ? 104 : 90;
      music.stepDur = 60 / bpm / 2;
      if (music.next < ctx.currentTime) music.next = ctx.currentTime + 0.06;
      while (music.next < ctx.currentTime + 0.3) {
        if (musicOn && !muted) scheduleStep(music.step, music.next);
        music.step++;
        music.next += music.stepDur;
      }
    } catch (e) { /* ignore */ }
  }
  function startMusic() {
    if (music.timer || !ctx) return;
    music.next = ctx.currentTime + 0.1;
    music.timer = window.setInterval(tickMusic, 70);
  }
  function musicState(intensity, mode) {
    music.target = clamp(intensity, 0, 1);
    if (mode && mode !== music.mode) music.mode = mode;
  }

  function setMuted(m) {
    muted = !!m;
    store.set('muted', muted);
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.03);
  }
  function setMusic(on) {
    musicOn = !!on;
    store.set('music', musicOn);
    if (ctx && musicBus) musicBus.gain.setTargetAtTime(musicOn ? 0.55 : 0, ctx.currentTime, 0.1);
    if (musicOn) startMusic();
  }

  CK.audio = {
    init, resume, sfx, ambience, musicState, setMuted, setMusic,
    isMuted: () => muted,
    isMusic: () => musicOn,
    context: () => ctx
  };
})(window.CK = window.CK || {});

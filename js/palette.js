/* Crater Keep — colour palettes for each act, and the layered vector sky behind the battlefield. */
(function (CK) {
  'use strict';
  const { clamp, makeRng, rgba, mix, shade, TAU, circle } = CK.util;
  const C = CK.C;
  const W = C.W, H = C.H;

  /* One palette per act. Everything on screen (sky, hills, soil, the Keep's stone) reads from here,
     so each act re-lights the whole world. */
  const PALETTES = [
    {
      name: 'Amber Dusk',
      sky: [[0, '#1b1f55'], [0.32, '#5a3183'], [0.58, '#c9506f'], [0.8, '#ff9a5c'], [1, '#ffd98a']],
      orb: { x: 1150, y: 555, r: 118, core: '#fff8d8', edge: '#ffcf78', glow: '#ffa64d', kind: 'sun' },
      stars: 0.4,
      ridges: ['#a2578a', '#74407a', '#4e2d63'],
      haze: '#ffb983',
      cloud: '#ffd3ac', cloudShade: '#dd8a90',
      grass: '#7fc653', grassHi: '#cdf07a', soil: '#7d4b2d', soilDeep: '#3b2218', scorch: '#291a14', dirt: '#9a683e',
      rock: '#241826', rockHi: '#3f2b45',
      stone: '#8082a8', stoneHi: '#aeb1d2', stoneLo: '#4b4d73', roof: '#2aa79b', roofHi: '#5fd6c4',
      fog: '#e6b3aa', water: '#62b6ea', streak: '#fff2d8'
    },
    {
      name: 'Moonlit Night',
      sky: [[0, '#050920'], [0.4, '#10245a'], [0.72, '#22508a'], [0.92, '#4f9bb0'], [1, '#93dcd2']],
      orb: { x: 1245, y: 172, r: 62, core: '#f6faff', edge: '#cfe0f7', glow: '#8fc4ff', kind: 'moon' },
      stars: 1,
      ridges: ['#2c5390', '#1d3a6c', '#12264c'],
      haze: '#7ccbc9',
      cloud: '#40659c', cloudShade: '#223d70',
      grass: '#46b39c', grassHi: '#9af5d6', soil: '#3b4670', soilDeep: '#1a1f40', scorch: '#0f1328', dirt: '#56659c',
      rock: '#0c1024', rockHi: '#1e2648',
      stone: '#7384b6', stoneHi: '#a9bbe6', stoneLo: '#3c4878', roof: '#d9584f', roofHi: '#ff8f78',
      fog: '#86afc9', water: '#4fa3e0', streak: '#d8f4ff'
    },
    {
      name: 'Crimson Storm',
      sky: [[0, '#150719'], [0.35, '#4a1436'], [0.62, '#a02a3c'], [0.85, '#f0683c'], [1, '#ffc070']],
      orb: { x: 830, y: 205, r: 80, core: '#22091a', edge: '#12050e', glow: '#ff5a3c', kind: 'eclipse' },
      stars: 0.55,
      ridges: ['#80304e', '#5a1e40', '#3a132e'],
      haze: '#ff9668',
      cloud: '#96375a', cloudShade: '#5c1f3c',
      grass: '#dd9548', grassHi: '#ffd680', soil: '#5c2a30', soilDeep: '#2b1118', scorch: '#1b0a10', dirt: '#80423c',
      rock: '#190a14', rockHi: '#36182c',
      stone: '#8a7396', stoneHi: '#bca3c6', stoneLo: '#4d3a5e', roof: '#2f9fc4', roofHi: '#72d3ee',
      fog: '#c97b78', water: '#5a8fd0', streak: '#ffd9c0'
    },
    {
      name: 'Aurora',
      sky: [[0, '#020d18'], [0.4, '#083040'], [0.7, '#126458'], [0.9, '#49c39b'], [1, '#c9ffe0']],
      orb: { x: 1320, y: 150, r: 42, core: '#f2fff8', edge: '#c2ead8', glow: '#7fffc8', kind: 'moon' },
      stars: 1,
      aurora: true,
      ridges: ['#1f6e6c', '#145258', '#0c3a42'],
      haze: '#84e8c4',
      cloud: '#1f6468', cloudShade: '#0f4248',
      grass: '#5fd6a0', grassHi: '#c2ffdc', soil: '#254a52', soilDeep: '#0f262c', scorch: '#08161a', dirt: '#3a6a70',
      rock: '#061317', rockHi: '#13303a',
      stone: '#6a93a0', stoneHi: '#a6d2da', stoneLo: '#335560', roof: '#e0a23a', roofHi: '#ffd678',
      fog: '#76b9a8', water: '#4fb0d8', streak: '#d6fff0'
    },
    {
      name: 'Dawn',
      sky: [[0, '#3566c4'], [0.42, '#78b0ec'], [0.74, '#ffd3ae'], [0.92, '#ffe9bf'], [1, '#fff6da']],
      orb: { x: 1260, y: 470, r: 96, core: '#ffffff', edge: '#fff0b0', glow: '#ffd98a', kind: 'sun' },
      stars: 0,
      ridges: ['#7d9bd2', '#5c7cb8', '#44609c'],
      haze: '#ffe6c4',
      cloud: '#ffffff', cloudShade: '#ffcfc0',
      grass: '#74d05c', grassHi: '#d8ff8c', soil: '#8a5a38', soilDeep: '#45291c', scorch: '#302018', dirt: '#a6744a',
      rock: '#2a2030', rockHi: '#463850',
      stone: '#9498b8', stoneHi: '#c6cae4', stoneLo: '#5c6088', roof: '#2aa79b', roofHi: '#5fd6c4',
      fog: '#f0d8c8', water: '#6cc0f0', streak: '#ffffff'
    }
  ];

  const MARGIN = 80;       // extra width on the parallax layer so it can slide
  const FRONT_Y = 380;     // the near-ridge layer only covers this band of the screen
  const FRONT_H = 360;

  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w));
    cv.height = Math.max(1, Math.ceil(h));
    return cv;
  }

  function ridgeProfile(rng, width, step, base, amp, kind) {
    const n = Math.ceil(width / step) + 1;
    const out = new Float32Array(n);
    const p = [];
    for (let i = 0; i < 6; i++) p.push(rng() * TAU);
    for (let i = 0; i < n; i++) {
      const x = i * step;
      let v;
      if (kind === 'peaks') {
        const a = 1 - Math.abs(Math.sin(x / 330 + p[0]));
        const b = 1 - Math.abs(Math.sin(x / 151 + p[1]));
        const c = 1 - Math.abs(Math.sin(x / 63 + p[2]));
        v = a * 0.6 + b * 0.28 + c * 0.12;
      } else if (kind === 'crags') {
        const a = 1 - Math.abs(Math.sin(x / 210 + p[0]));
        const b = 1 - Math.abs(Math.sin(x / 93 + p[1]));
        const c = 0.5 + 0.5 * Math.sin(x / 37 + p[2]);
        v = a * 0.5 + b * 0.34 + c * 0.16;
      } else {
        v = 0.5 + 0.3 * Math.sin(x / 250 + p[0]) + 0.14 * Math.sin(x / 113 + p[1]) + 0.06 * Math.sin(x / 47 + p[2]);
      }
      out[i] = base - amp * v;
    }
    return out;
  }

  function drawRidge(g, rng, o) {
    const prof = ridgeProfile(rng, o.width, o.step, o.base, o.amp, o.kind);
    let top = 9999;
    for (let i = 0; i < prof.length; i++) if (prof[i] < top) top = prof[i];
    const bottom = FRONT_Y + FRONT_H;
    const grad = g.createLinearGradient(0, top, 0, 690);
    grad.addColorStop(0, o.color);
    grad.addColorStop(1, mix(o.color, o.haze, o.hazeAmt));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, bottom);
    for (let i = 0; i < prof.length; i++) g.lineTo(i * o.step, prof[i]);
    g.lineTo(o.width, bottom);
    g.closePath();
    g.fill();
    /* thin rim light along the crest */
    g.strokeStyle = rgba(shade(o.color, 0.35), 0.55);
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < prof.length; i++) {
      if (i === 0) g.moveTo(0, prof[0]);
      else g.lineTo(i * o.step, prof[i]);
    }
    g.stroke();
    if (o.trees) {
      g.fillStyle = shade(o.color, -0.12);
      let x = 10 + rng() * 30;
      while (x < o.width - 10) {
        const i = Math.floor(x / o.step);
        const y = prof[Math.min(prof.length - 1, i)];
        const h = 10 + rng() * 18;
        const w = h * 0.36;
        if (rng() < 0.72) {
          g.beginPath();
          g.moveTo(x - w, y + 2);
          g.lineTo(x, y - h);
          g.lineTo(x + w, y + 2);
          g.closePath();
          g.fill();
        }
        x += 9 + rng() * rng() * 70;
      }
    }
  }

  function drawOrb(g, o) {
    let gr = g.createRadialGradient(o.x, o.y, o.r * 0.5, o.x, o.y, o.r * 4.4);
    gr.addColorStop(0, rgba(o.glow, 0.6));
    gr.addColorStop(0.3, rgba(o.glow, 0.2));
    gr.addColorStop(1, rgba(o.glow, 0));
    g.fillStyle = gr;
    g.fillRect(o.x - o.r * 4.6, o.y - o.r * 4.6, o.r * 9.2, o.r * 9.2);
    if (o.kind === 'eclipse') {
      g.strokeStyle = rgba('#ffd9a0', 0.95);
      g.lineWidth = 5;
      circle(g, o.x, o.y, o.r + 1);
      g.stroke();
      g.strokeStyle = rgba(o.glow, 0.55);
      g.lineWidth = 16;
      circle(g, o.x, o.y, o.r + 8);
      g.stroke();
      g.fillStyle = o.core;
      circle(g, o.x, o.y, o.r);
      g.fill();
      return;
    }
    gr = g.createRadialGradient(o.x - o.r * 0.25, o.y - o.r * 0.25, o.r * 0.1, o.x, o.y, o.r);
    gr.addColorStop(0, o.core);
    gr.addColorStop(1, o.edge);
    g.fillStyle = gr;
    circle(g, o.x, o.y, o.r);
    g.fill();
    if (o.kind === 'moon') {
      g.fillStyle = rgba('#5a78a8', 0.16);
      circle(g, o.x - o.r * 0.3, o.y - o.r * 0.2, o.r * 0.22); g.fill();
      circle(g, o.x + o.r * 0.28, o.y + o.r * 0.18, o.r * 0.3); g.fill();
      circle(g, o.x + o.r * 0.1, o.y - o.r * 0.5, o.r * 0.13); g.fill();
      circle(g, o.x - o.r * 0.42, o.y + o.r * 0.42, o.r * 0.12); g.fill();
    } else {
      /* a couple of thin bands across the sun for that poster look */
      g.fillStyle = rgba(o.glow, 0.28);
      g.fillRect(o.x - o.r, o.y + o.r * 0.18, o.r * 2, 5);
      g.fillRect(o.x - o.r, o.y + o.r * 0.42, o.r * 2, 9);
    }
  }

  function makeCloud(rng, w, h, color, shadeColor, scale) {
    const cv = makeCanvas(w * scale, h * scale);
    const g = cv.getContext('2d');
    g.scale(scale, scale);
    const n = 5 + Math.floor(rng() * 4);
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const r = h * (0.2 + 0.2 * rng()) * (1 - 0.55 * Math.abs(t - 0.5) * 2 * 0.8);
      puffs.push({ x: w * (0.14 + 0.72 * t), y: h * 0.66 - r * 0.45, r });
    }
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h * 0.74);
    g.clip();
    for (let pass = 0; pass < 2; pass++) {
      g.fillStyle = pass === 0 ? shadeColor : color;
      const oy = pass === 0 ? 6 : 0;
      g.beginPath();
      for (const p of puffs) {
        g.moveTo(p.x + p.r, p.y + oy);
        g.arc(p.x, p.y + oy, p.r, 0, TAU);
      }
      g.rect(w * 0.1, h * 0.52 + oy, w * 0.8, h * 0.3);
      g.fill();
    }
    g.restore();
    return cv;
  }

  class Background {
    constructor() {
      this.idx = 0;
      this.pal = PALETTES[0];
      this.cur = null;
      this.old = null;
      this.fade = 1;
      this.scale = 1;
      this.t = 0;
      this.flash = 0;
      const rng = makeRng(4242);
      this.clouds = [];
      for (let i = 0; i < 9; i++) {
        const depth = 0.35 + rng() * 0.65;
        this.clouds.push({
          x: rng() * (W + 500) - 250,
          y: 80 + rng() * 300,
          depth,
          sprite: i % 4,
          w: (190 + rng() * 170) * (0.5 + depth * 0.6)
        });
      }
      this.clouds.sort((a, b) => a.depth - b.depth);
      this.streaks = [];
      for (let i = 0; i < 26; i++) {
        this.streaks.push({ x: rng() * W, y: 70 + rng() * 520, len: 40 + rng() * 110, k: 0.5 + rng() * 0.9 });
      }
      this.twinkles = [];
      for (let i = 0; i < 46; i++) {
        this.twinkles.push({ x: rng() * W, y: rng() * rng() * 380 + 60, p: rng() * TAU, s: 0.8 + rng() * 1.3 });
      }
    }

    resize(scale) {
      this.scale = scale;
      this.cur = this.build(this.pal, this.idx);
      this.old = null;
      this.fade = 1;
    }

    setAct(idx, instant) {
      idx = clamp(idx, 0, PALETTES.length - 1);
      if (idx === this.idx && this.cur) return;
      this.idx = idx;
      this.pal = PALETTES[idx];
      if (!instant && this.cur) {
        this.old = this.cur;
        this.fade = 0;
      } else {
        this.old = null;
        this.fade = 1;
      }
      this.cur = this.build(this.pal, idx);
    }

    build(pal, idx) {
      const s = Math.min(this.scale, 1.25);
      const rng = makeRng(1000 + idx * 77);

      const back = makeCanvas(W * s, H * s);
      const g = back.getContext('2d');
      g.scale(s, s);
      const gr = g.createLinearGradient(0, 0, 0, 680);
      for (const stop of pal.sky) gr.addColorStop(stop[0], stop[1]);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      if (pal.stars > 0) {
        g.fillStyle = '#ffffff';
        for (let i = 0; i < 150; i++) {
          const x = rng() * W, y = rng() * rng() * 440;
          g.globalAlpha = pal.stars * (0.2 + 0.6 * rng()) * (1 - y / 520);
          circle(g, x, y, 0.6 + rng() * 1.2);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      drawOrb(g, pal.orb);
      drawRidge(g, rng, { width: W, step: 8, base: 600, amp: 250, kind: 'peaks', color: pal.ridges[0], haze: pal.haze, hazeAmt: 0.9 });

      const front = makeCanvas((W + MARGIN * 2) * s, FRONT_H * s);
      const f = front.getContext('2d');
      f.scale(s, s);
      f.translate(0, -FRONT_Y);
      drawRidge(f, rng, { width: W + MARGIN * 2, step: 8, base: 622, amp: 170, kind: 'crags', color: pal.ridges[1], haze: pal.haze, hazeAmt: 0.86 });
      drawRidge(f, rng, { width: W + MARGIN * 2, step: 8, base: 655, amp: 92, kind: 'hills', color: pal.ridges[2], haze: pal.haze, hazeAmt: 0.8, trees: true });

      const crng = makeRng(77 + idx * 13);
      const clouds = [];
      for (let i = 0; i < 4; i++) clouds.push(makeCloud(crng, 260, 100, pal.cloud, pal.cloudShade, s));
      return { back, front, clouds, pal };
    }

    update(dt, wind) {
      this.t += dt;
      if (this.fade < 1) {
        this.fade = Math.min(1, this.fade + dt / 1.6);
        if (this.fade >= 1) this.old = null;
      }
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.6);
      for (const c of this.clouds) {
        c.x += (wind * 46 + 5) * c.depth * dt;
        if (c.x > W + 60) c.x = -c.w - 40;
        else if (c.x < -c.w - 60) c.x = W + 40;
      }
      for (const st of this.streaks) {
        st.x += wind * 1150 * st.k * dt;
        if (st.x > W + 160) st.x = -160;
        else if (st.x < -160) st.x = W + 160;
      }
      this.windVis = wind;
    }

    draw(ctx, px, py) {
      const cur = this.cur;
      if (!cur) return;
      const old = this.old;
      if (old) ctx.drawImage(old.back, 0, 0, W, H);
      ctx.globalAlpha = old ? this.fade : 1;
      ctx.drawImage(cur.back, 0, 0, W, H);
      ctx.globalAlpha = 1;

      const pal = this.fade > 0.5 ? cur.pal : (old ? old.pal : cur.pal);
      const set = this.fade > 0.5 ? cur : (old || cur);

      if (pal.stars > 0) {
        ctx.fillStyle = '#ffffff';
        for (const s of this.twinkles) {
          const a = pal.stars * (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(this.t * 1.7 + s.p), 2));
          ctx.globalAlpha = a * 0.9;
          ctx.fillRect(s.x - s.s * 0.5, s.y - s.s * 0.5, s.s, s.s);
        }
        ctx.globalAlpha = 1;
      }
      if (pal.aurora) this.drawAurora(ctx);

      for (const c of this.clouds) {
        const sp = set.clouds[c.sprite];
        ctx.globalAlpha = 0.5 + c.depth * 0.42;
        ctx.drawImage(sp, c.x + px * 0.2 * c.depth, c.y, c.w, c.w * 100 / 260);
      }
      ctx.globalAlpha = 1;

      const fx = -MARGIN + px * 0.55, fy = FRONT_Y + py * 0.5;
      if (old) ctx.drawImage(old.front, fx, fy, W + MARGIN * 2, FRONT_H);
      ctx.globalAlpha = old ? this.fade : 1;
      ctx.drawImage(cur.front, fx, fy, W + MARGIN * 2, FRONT_H);
      ctx.globalAlpha = 1;

      /* wind streaks: the faster they move, the harder it blows */
      const w = this.windVis || 0;
      const aw = Math.abs(w);
      if (aw > 0.04) {
        ctx.strokeStyle = pal.streak;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.globalAlpha = Math.min(0.5, 0.1 + aw * 0.42);
        ctx.beginPath();
        for (const st of this.streaks) {
          const len = st.len * (0.35 + aw) * st.k;
          const y = st.y + Math.sin(this.t * 1.3 + st.x * 0.01) * 5;
          ctx.moveTo(st.x, y);
          ctx.lineTo(st.x - len * Math.sign(w), y + 2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (this.flash > 0) {
        ctx.fillStyle = rgba('#ffffff', this.flash * 0.5);
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawAurora(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bands = [['#4dffb4', 150, 0.6, 0], ['#59c8ff', 210, 0.45, 2.1], ['#b78cff', 120, 0.3, 4.4]];
      for (const b of bands) {
        const gr = ctx.createLinearGradient(0, b[1] - 60, 0, b[1] + 190);
        gr.addColorStop(0, rgba(b[0], 0));
        gr.addColorStop(0.25, rgba(b[0], 0.16 * b[2] * 2));
        gr.addColorStop(1, rgba(b[0], 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 40) {
          const y = b[1] + Math.sin(x / 190 + this.t * 0.35 + b[3]) * 38 + Math.sin(x / 77 - this.t * 0.22 + b[3]) * 14;
          if (x === 0) ctx.moveTo(x, y - 60);
          else ctx.lineTo(x, y - 60);
        }
        for (let x = W; x >= 0; x -= 40) {
          const y = b[1] + Math.sin(x / 190 + this.t * 0.35 + b[3]) * 38 + Math.sin(x / 77 - this.t * 0.22 + b[3]) * 14;
          ctx.lineTo(x, y + 190);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  CK.PALETTES = PALETTES;
  CK.Background = Background;
})(window.CK = window.CK || {});

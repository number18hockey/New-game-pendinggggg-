/* Crater Keep — the destructible battlefield.
   The ground is a heightmap (one sample every 4px). Explosions carve circles out of it, mounds add to
   it, fire flows downhill across it and rain collects in the pits. */
(function (CK) {
  'use strict';
  const { clamp, lerp, smoothstep, rgba, shade, makeRng } = CK.util;
  const C = CK.C;
  const W = C.W, H = C.H;
  const TOP = 300;    // the cached terrain image starts at this y (nothing can be piled higher)

  const hash = (i) => {
    const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  class Terrain {
    constructor() {
      this.step = 4;
      this.n = Math.floor(W / this.step) + 1;
      this.h = new Float32Array(this.n);       // current surface y
      this.orig = new Float32Array(this.n);    // surface y at the start of the run
      this.soil = new Float32Array(this.n);    // 0 grass, 0.5 fresh dirt, 1 scorched
      this.fire = new Float32Array(this.n);    // seconds of fire left in each column
      this.water = new Float32Array(this.n);   // water depth in each column
      this.tmp = new Float32Array(this.n);
      this.waterFill = 0;
      this.anyFire = false;
      this.anyWater = false;
      this.dirty = true;
      this.waterDirty = true;
      this.version = 0;
      this.canvas = null;
      this.ctx = null;
      this.cacheScale = 0;
      this.cachePal = null;
      this.deco = [];
      this.strata = [];
    }

    generate(rng) {
      const p1 = rng() * 6.283, p2 = rng() * 6.283, p3 = rng() * 6.283;
      const a1 = 30 + rng() * 26, a2 = 13 + rng() * 12, a3 = 5 + rng() * 6;
      const tilt = -36 + rng() * 56;
      const base = C.KEEP_GROUND + 18;
      for (let i = 0; i < this.n; i++) {
        const x = i * this.step;
        const t = smoothstep(C.NO_DIG, 580, x);
        let y = base + a1 * Math.sin(x / 232 + p1) + a2 * Math.sin(x / 97 + p2) + a3 * Math.sin(x / 43 + p3) +
          tilt * (x - 250) / 1350;
        y = lerp(C.KEEP_GROUND, y, t);
        this.h[i] = this.orig[i] = clamp(y, 540, 722);
        this.soil[i] = 0;
        this.fire[i] = 0;
        this.water[i] = 0;
      }
      this.anyFire = false;
      this.anyWater = false;
      this.waterFill = 0;
      const d = makeRng(Math.floor(rng() * 1e9));
      this.deco = [];
      for (let i = 0; i < 150; i++) {
        this.deco.push({ x: d() * W, y: 560 + d() * 300, w: 3 + d() * 9, h: 2 + d() * 4, light: d() < 0.4 });
      }
      this.strata = [];
      for (let i = 0; i < 4; i++) {
        this.strata.push({ y: 668 + i * 46 + d() * 16, a: 6 + d() * 10, wl: 150 + d() * 200, p: d() * 6.283 });
      }
      this.touch();
    }

    touch() {
      this.dirty = true;
      this.waterDirty = true;
      this.version++;
    }

    /* How much of a dig is allowed at x: the ground right under the Keep is indestructible. */
    /* 0..1: how freely the ground can be reshaped here. The Keep's footing never moves, and neither
       does the strip at the far edge, so nothing can end up stranded in a pit off-screen. */
    protect(x) {
      return smoothstep(C.NO_DIG, C.DIG_FULL, x) * (1 - smoothstep(C.W - 64, C.W - 14, x));
    }

    heightAt(x) {
      const f = x / this.step;
      if (f <= 0) return this.h[0];
      if (f >= this.n - 1) return this.h[this.n - 1];
      const i = Math.floor(f);
      return this.h[i] + (this.h[i + 1] - this.h[i]) * (f - i);
    }

    origAt(x) {
      const f = x / this.step;
      if (f <= 0) return this.orig[0];
      if (f >= this.n - 1) return this.orig[this.n - 1];
      const i = Math.floor(f);
      return this.orig[i] + (this.orig[i + 1] - this.orig[i]) * (f - i);
    }

    /* How far below its original level the ground at x has been dug (positive = in a crater). */
    dugAt(x) {
      return this.heightAt(x) - this.origAt(x);
    }

    /* Unit normal pointing up out of the ground (used for ricochets). */
    normalAt(x) {
      const s = (this.heightAt(x + 6) - this.heightAt(x - 6)) / 12;
      const l = Math.hypot(s, 1);
      return { x: s / l, y: -1 / l };
    }

    col(x) {
      return clamp(Math.round(x / this.step), 0, this.n - 1);
    }

    /* Remove a circle of ground. Anything above the hole collapses into it, so the heightmap stays
       single-valued. Returns the volume removed. */
    carve(cx, cy, r) {
      if (r <= 0) return 0;
      const st = this.step, h = this.h;
      const i0 = Math.max(0, Math.ceil((cx - r) / st));
      const i1 = Math.min(this.n - 1, Math.floor((cx + r) / st));
      let removed = 0;
      for (let i = i0; i <= i1; i++) {
        const x = i * st;
        const prot = this.protect(x);
        if (prot <= 0) continue;
        const dx = x - cx;
        const s = Math.sqrt(Math.max(0, r * r - dx * dx));
        const bot = cy + s;
        const y = h[i];
        if (bot <= y) continue;
        const from = Math.max(y, cy - s);
        const ny = Math.min(C.BEDROCK, y + (bot - from) * prot);
        if (ny > y) {
          removed += ny - y;
          h[i] = ny;
          this.soil[i] = 1;
        }
      }
      if (removed > 0) {
        this.despike(i0 - 1, i1 + 1);
        this.touch();
      }
      return removed * st;
    }

    /* Knock down one-column needles left between overlapping craters. */
    despike(i0, i1) {
      const h = this.h;
      for (let i = Math.max(1, i0); i <= Math.min(this.n - 2, i1); i++) {
        const lo = Math.min(h[i - 1], h[i + 1]);
        if (h[i] < lo - 24 && this.protect(i * this.step) > 0) {
          h[i] = lo - 9;
          this.soil[i] = 1;
        }
      }
    }

    /* Pile up a smooth mound. */
    raise(cx, height, half, soil) {
      const st = this.step, h = this.h;
      const i0 = Math.max(0, Math.ceil((cx - half) / st));
      const i1 = Math.min(this.n - 1, Math.floor((cx + half) / st));
      let changed = false;
      for (let i = i0; i <= i1; i++) {
        const x = i * st;
        const d = Math.abs(x - cx) / half;
        if (d >= 1) continue;
        const bump = height * (0.5 + 0.5 * Math.cos(Math.PI * d)) * this.protect(x);
        const ny = Math.max(C.CEIL, h[i] - bump);
        if (ny < h[i] - 0.01) {
          h[i] = ny;
          this.soil[i] = soil === undefined ? 0.5 : soil;
          this.fire[i] = 0;
          changed = true;
        }
      }
      if (changed) this.touch();
    }

    /* Pull a stretch of ground toward its own average (bosses bulldoze with this).
       Returns how much dirt had to be moved, which is what slows them down. */
    flatten(x0, x1, amount) {
      const st = this.step, h = this.h;
      const i0 = Math.max(0, Math.ceil(x0 / st));
      const i1 = Math.min(this.n - 1, Math.floor(x1 / st));
      if (i1 <= i0) return 0;
      let mean = 0;
      for (let i = i0; i <= i1; i++) mean += h[i];
      mean /= (i1 - i0 + 1);
      let moved = 0;
      for (let i = i0; i <= i1; i++) {
        const prot = this.protect(i * st);
        if (prot <= 0) continue;
        const ny = lerp(h[i], mean, amount * prot);
        const d = Math.abs(ny - h[i]);
        if (d > 0.02) {
          moved += d;
          h[i] = ny;
          if (this.soil[i] < 0.5) this.soil[i] = 0.5;
        }
      }
      if (moved > 0.4) this.touch();
      return moved;
    }

    /* ---------------------------------------------------------------- fire */
    addFire(cx, seconds, radius) {
      const st = this.step;
      const i0 = Math.max(0, Math.ceil((cx - radius) / st));
      const i1 = Math.min(this.n - 1, Math.floor((cx + radius) / st));
      for (let i = i0; i <= i1; i++) {
        if (this.water[i] > 4 || this.protect(i * st) <= 0) continue;
        const f = 1 - Math.abs(i * st - cx) / radius;
        this.fire[i] = Math.min(14, this.fire[i] + seconds * (0.45 + 0.55 * f));
        this.anyFire = true;
      }
    }

    fireAt(x) {
      return this.fire[this.col(x)];
    }

    updateFire(dt, decay) {
      if (!this.anyFire) return;
      const f = this.fire, h = this.h, t = this.tmp, n = this.n;
      t.set(f);
      const k = Math.min(0.45, dt * 5);
      for (let i = 1; i < n - 1; i++) {
        const v = f[i];
        if (v <= 0.02) continue;
        const dl = h[i - 1] - h[i], dr = h[i + 1] - h[i];
        if (dl > 1.5 || dr > 1.5) {
          const j = dl > dr ? i - 1 : i + 1;
          if (this.protect(j * this.step) > 0) {
            const m = v * k;
            t[i] -= m;
            t[j] += m;
          }
        }
      }
      let any = false;
      for (let i = 0; i < n; i++) {
        let v = t[i];
        if (v > 0) {
          v -= dt * decay;
          if (this.water[i] > 3) v -= dt * 8;
          if (v <= 0) v = 0;
          else {
            any = true;
            if (v > 14) v = 14;
          }
        }
        f[i] = v;
      }
      this.anyFire = any;
    }

    /* ---------------------------------------------------------------- water (downpour) */
    waterAt(x) {
      return this.anyWater ? this.water[this.col(x)] : 0;
    }

    computeWater() {
      this.waterDirty = false;
      const wt = this.water, h = this.h, n = this.n;
      if (this.waterFill <= 0.001) {
        if (this.anyWater) {
          wt.fill(0);
          this.anyWater = false;
        }
        return;
      }
      const WIN = 55, RISE = 110;
      const low = (1 - this.waterFill) * RISE + 3;
      let any = false;
      for (let i = 0; i < n; i++) {
        const y = h[i];
        let rimL = y, rimR = y;
        for (let j = i - 1, e = Math.max(0, i - WIN); j >= e; j--) if (h[j] < rimL) rimL = h[j];
        for (let j = i + 1, e = Math.min(n - 1, i + WIN); j <= e; j++) if (h[j] < rimR) rimR = h[j];
        const d = y - (Math.max(rimL, rimR) + low);
        if (d > 0) {
          wt[i] = d;
          any = true;
        } else {
          wt[i] = 0;
        }
      }
      this.anyWater = any;
    }

    /* ---------------------------------------------------------------- drawing */
    renderCache(scale, pal) {
      const st = this.step, h = this.h, n = this.n;
      if (!this.canvas || this.cacheScale !== scale) {
        this.canvas = document.createElement('canvas');
        this.canvas.width = Math.ceil(W * scale);
        this.canvas.height = Math.ceil((H - TOP) * scale);
        this.ctx = this.canvas.getContext('2d');
        this.cacheScale = scale;
      }
      const g = this.ctx;
      g.setTransform(scale, 0, 0, scale, 0, -TOP * scale);
      g.clearRect(0, TOP, W, H - TOP);

      g.beginPath();
      g.moveTo(0, H + 4);
      for (let i = 0; i < n; i++) g.lineTo(i * st, h[i]);
      g.lineTo(W, H + 4);
      g.closePath();
      const gr = g.createLinearGradient(0, 540, 0, H);
      gr.addColorStop(0, pal.soil);
      gr.addColorStop(1, pal.soilDeep);
      g.fillStyle = gr;
      g.fill();

      g.save();
      g.clip();
      /* soil strata */
      g.strokeStyle = rgba(pal.soilDeep, 0.42);
      g.lineWidth = 8;
      for (const b of this.strata) {
        g.beginPath();
        for (let x = 0; x <= W; x += 40) {
          const y = b.y + Math.sin(x / b.wl + b.p) * b.a;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      /* pebbles */
      for (const d of this.deco) {
        g.fillStyle = d.light ? rgba(pal.dirt, 0.5) : rgba(pal.soilDeep, 0.55);
        g.beginPath();
        g.ellipse(d.x, d.y, d.w, d.h, 0, 0, 6.283);
        g.fill();
      }
      /* bedrock */
      g.fillStyle = pal.rock;
      g.beginPath();
      g.moveTo(0, H + 4);
      for (let x = 0; x <= W; x += 20) g.lineTo(x, C.BEDROCK + 4 + hash(x) * 14);
      g.lineTo(W, H + 4);
      g.closePath();
      g.fill();
      g.strokeStyle = pal.rockHi;
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= W; x += 20) {
        const y = C.BEDROCK + 4 + hash(x) * 14;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();

      /* crust: grass where the ground is untouched, bare dirt on mounds, scorch in craters */
      const cls = (v) => (v < 0.25 ? 0 : v < 0.75 ? 1 : 2);
      const crustCol = [pal.grass, pal.dirt, pal.scorch];
      const hiCol = [pal.grassHi, shade(pal.dirt, 0.25), shade(pal.scorch, 0.18)];
      g.lineJoin = 'round';
      g.lineCap = 'butt';
      for (let pass = 0; pass < 2; pass++) {
        let i = 0;
        while (i < n) {
          const c = cls(this.soil[i]);
          let j = i;
          while (j + 1 < n && cls(this.soil[j + 1]) === c) j++;
          g.strokeStyle = pass === 0 ? crustCol[c] : hiCol[c];
          g.lineWidth = pass === 0 ? (c === 0 ? 24 : 18) : (c === 0 ? 7 : 4);
          g.beginPath();
          const a = Math.max(0, i - 1), b = Math.min(n - 1, j + 1);
          g.moveTo(a * st, h[a]);
          for (let k = a + 1; k <= b; k++) g.lineTo(k * st, h[k]);
          g.stroke();
          i = j + 1;
        }
      }
      g.restore();

      /* grass blades poke up above untouched ground */
      g.strokeStyle = pal.grassHi;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < n; i++) {
        if (this.soil[i] >= 0.25) continue;
        const r = hash(i);
        if (r < 0.3) continue;
        const x = i * st + (r - 0.5) * 3;
        const len = 3 + hash(i + 900) * 7;
        g.moveTo(x, h[i] + 1);
        g.lineTo(x + (hash(i + 77) - 0.5) * 5, h[i] - len);
      }
      g.stroke();

      this.dirty = false;
      this.cachePal = pal;
    }

    draw(ctx, scale, pal) {
      if (this.dirty || this.cacheScale !== scale || this.cachePal !== pal || !this.canvas) this.renderCache(scale, pal);
      ctx.drawImage(this.canvas, 0, TOP, W, H - TOP);
    }

    drawFire(ctx, t) {
      if (!this.anyFire) return;
      const f = this.fire, h = this.h, st = this.step, n = this.n;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i += 5) {
        let m = 0;
        for (let k = i; k < Math.min(n, i + 5); k++) if (f[k] > m) m = f[k];
        if (m > 0.05) CK.glow(ctx, i * st + 8, h[Math.min(n - 1, i + 2)] - 8, 44 + Math.min(m, 6) * 5, '#ff7a2a', 0.3);
      }
      ctx.restore();
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass ? '#ffe47a' : '#ff6a1f';
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const v = f[i];
          if (v <= 0.05) continue;
          const x = i * st, y = h[i] + 2;
          const fl = 0.6 + 0.4 * Math.sin(t * 13 + i * 1.9);
          const hgt = (9 + Math.min(v, 7) * 3.2) * fl * (pass ? 0.55 : 1);
          const w = pass ? 2.6 : 4.6;
          const sway = Math.sin(t * 7 + i) * 3;
          ctx.moveTo(x - w, y);
          ctx.quadraticCurveTo(x - w * 0.6 + sway * 0.4, y - hgt * 0.5, x + sway, y - hgt);
          ctx.quadraticCurveTo(x + w * 0.6 + sway * 0.4, y - hgt * 0.5, x + w, y);
        }
        ctx.fill();
      }
    }

    drawWater(ctx, t, pal) {
      if (!this.anyWater) return;
      const wt = this.water, h = this.h, st = this.step, n = this.n;
      let i = 0;
      while (i < n) {
        if (wt[i] <= 0.5) {
          i++;
          continue;
        }
        let j = i;
        while (j + 1 < n && wt[j + 1] > 0.5) j++;
        const ys = h[i] - wt[i];
        const xa = Math.max(0, (i - 0.6) * st), xb = Math.min(W, (j + 0.6) * st);
        ctx.fillStyle = rgba(pal.water, 0.5);
        ctx.beginPath();
        ctx.moveTo(xa, ys);
        ctx.lineTo(xb, ys);
        for (let k = j; k >= i; k--) ctx.lineTo(k * st, h[k] + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(shade(pal.water, 0.5), 0.8);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = xa; x <= xb; x += 8) {
          const y = ys + Math.sin(x * 0.12 + t * 3) * 1.2;
          if (x === xa) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        i = j + 1;
      }
    }
  }

  CK.Terrain = Terrain;
})(window.CK = window.CK || {});

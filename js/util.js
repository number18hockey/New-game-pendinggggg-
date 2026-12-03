/* Crater Keep — shared helpers and world constants */
(function (CK) {
  'use strict';

  /* The whole game is laid out on a fixed 1600x900 logical stage that is scaled to fit the window. */
  const C = {
    W: 1600,
    H: 900,
    WALL_X: 210,          // right face of the Keep: enemies stop here
    KEEP_GROUND: 610,     // ground level under the Keep
    CANNON_X: 184,        // cannon pivot
    CANNON_Y: 396,
    BARREL: 66,
    NO_DIG: 250,          // terrain left of this can never be dug
    DIG_FULL: 300,        // terrain right of this digs at full strength
    BEDROCK: 850,         // nothing digs below this
    CEIL: 330,            // nothing can be piled above this
    GRAVITY: 820,
    WIND_MAX: 150,        // horizontal acceleration at wind = 1
    VMIN: 260,
    VMAX: 1180,
    AIM_R0: 60,           // cursor distance from the cannon for minimum power
    AIM_R1: 640,          // ... and for full power
    SPAWN_X: 1660,
    FALL_V: 430           // landing faster than this hurts
  };

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

  /* Small fast seedable RNG (mulberry32) so runs can be replayed in tests. */
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Visual-only randomness (particles etc.) never touches the gameplay RNG. */
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const ease = {
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inCubic: (t) => t * t * t,
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    outBack: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outElastic: (t) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
    }
  };

  const rgbCache = {};
  function hexToRgb(hex) {
    let c = rgbCache[hex];
    if (!c) {
      let h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      c = rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c;
  }
  function rgba(hex, a) {
    const c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  const toHex = (v) => {
    const s = Math.round(clamp(v, 0, 255)).toString(16);
    return s.length < 2 ? '0' + s : s;
  };
  function mix(a, b, t) {
    const x = hexToRgb(a), y = hexToRgb(b);
    return '#' + toHex(lerp(x[0], y[0], t)) + toHex(lerp(x[1], y[1], t)) + toHex(lerp(x[2], y[2], t));
  }
  /* amt > 0 lightens toward white, amt < 0 darkens toward black. */
  function shade(hex, amt) {
    return amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#000000', -amt);
  }

  /* Canvas path helpers used by all the vector art. */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, TAU);
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /* localStorage can throw (private windows, blocked storage) — never let that break the game. */
  const store = {
    get(key, fallback) {
      try {
        const v = window.localStorage.getItem('craterkeep.' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem('craterkeep.' + key, JSON.stringify(value));
      } catch (e) { /* ignore */ }
    }
  };

  CK.C = C;
  CK.util = {
    TAU, clamp, lerp, smoothstep, dist, makeRng, rand, randInt, pick, ease,
    hexToRgb, rgba, mix, shade, roundRect, circle, poly, line, store
  };
})(window.CK = window.CK || {});

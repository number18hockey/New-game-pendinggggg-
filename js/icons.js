/* Crater Keep — small vector icons for the HUD, cards and relics. Each glyph is drawn in a 64x64 box. */
(function (CK) {
  'use strict';
  const { rgba, shade, TAU, roundRect, circle, poly, line } = CK.util;
  const OUT = '#12122a';

  function fs(c) {
    c.fill();
    c.stroke();
  }
  function base(c, col) {
    c.fillStyle = col;
    c.strokeStyle = OUT;
    c.lineWidth = 3.5;
  }
  /* "double stroke": a thick dark line with a thinner coloured line on top = an outlined stroke */
  function ds(c, col, w, fn) {
    c.beginPath();
    fn(c);
    c.strokeStyle = OUT;
    c.lineWidth = w + 6;
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function star(c, cx, cy, R, r, n, rot) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (rot || 0) + i * Math.PI / n - Math.PI / 2;
      const rr = i % 2 ? r : R;
      if (i === 0) c.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    c.closePath();
  }
  function gear(c, cx, cy, R, teeth) {
    c.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = i * Math.PI / teeth, a1 = (i + 1) * Math.PI / teeth;
      const rr = i % 2 ? R * 0.76 : R;
      c.lineTo(cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr);
      c.lineTo(cx + Math.cos(a1 - 0.08) * rr, cy + Math.sin(a1 - 0.08) * rr);
    }
    c.closePath();
  }
  function flamePath(c, cx, cy, s) {
    c.beginPath();
    c.moveTo(cx, cy - 26 * s);
    c.bezierCurveTo(cx + 16 * s, cy - 10 * s, cx + 20 * s, cy + 2 * s, cx + 15 * s, cy + 14 * s);
    c.bezierCurveTo(cx + 10 * s, cy + 27 * s, cx - 10 * s, cy + 27 * s, cx - 15 * s, cy + 14 * s);
    c.bezierCurveTo(cx - 21 * s, cy + 1 * s, cx - 8 * s, cy - 5 * s, cx - 9 * s, cy - 16 * s);
    c.bezierCurveTo(cx - 4 * s, cy - 12 * s, cx - 1 * s, cy - 18 * s, cx, cy - 26 * s);
    c.closePath();
  }

  const G = {
    reload(c, col) {
      ds(c, col, 7, (p) => p.arc(32, 34, 17, -0.9, 3.9));
      base(c, col);
      poly(c, [36, 4, 52, 16, 34, 24]);
      fs(c);
    },
    big(c, col) {
      base(c, col);
      c.beginPath();
      c.moveTo(19, 56);
      c.lineTo(19, 28);
      c.quadraticCurveTo(19, 10, 32, 5);
      c.quadraticCurveTo(45, 10, 45, 28);
      c.lineTo(45, 56);
      c.closePath();
      fs(c);
      c.fillStyle = OUT;
      c.fillRect(19, 43, 26, 5);
      c.fillStyle = rgba('#ffffff', 0.5);
      roundRect(c, 25, 16, 4.5, 20, 2);
      c.fill();
    },
    powder(c, col) {
      base(c, col);
      star(c, 32, 32, 28, 14, 9, 0.2);
      fs(c);
      c.fillStyle = '#fff3b0';
      star(c, 32, 32, 15, 7, 9, 0.2);
      c.fill();
    },
    coin(c, col) {
      base(c, col);
      gear(c, 32, 32, 26, 8);
      fs(c);
      c.fillStyle = shade(col, -0.35);
      circle(c, 32, 32, 9);
      fs(c);
    },
    wall(c, col) {
      base(c, col);
      roundRect(c, 7, 13, 50, 38, 4);
      fs(c);
      c.lineWidth = 3;
      line(c, 7, 26, 57, 26);
      line(c, 7, 38, 57, 38);
      line(c, 24, 13, 24, 26);
      line(c, 42, 13, 42, 26);
      line(c, 16, 26, 16, 38);
      line(c, 34, 26, 34, 38);
      line(c, 24, 38, 24, 51);
      line(c, 42, 38, 42, 51);
    },
    wrench(c, col) {
      ds(c, col, 8, (p) => {
        p.moveTo(15, 50);
        p.lineTo(35, 30);
      });
      ds(c, col, 8, (p) => p.arc(42, 22, 10, 1.1, 5.3));
    },
    fins(c, col) {
      ds(c, '#d8f4ff', 4, (p) => {
        p.moveTo(6, 46);
        p.quadraticCurveTo(20, 40, 30, 47);
        p.moveTo(10, 56);
        p.quadraticCurveTo(26, 50, 40, 57);
      });
      c.save();
      c.translate(36, 26);
      c.rotate(-0.6);
      base(c, '#3a3f5c');
      poly(c, [-18, -5, -28, -15, -10, -6]);
      fs(c);
      poly(c, [-18, 5, -28, 15, -10, 6]);
      fs(c);
      base(c, col);
      c.beginPath();
      c.moveTo(-16, -8);
      c.lineTo(6, -8);
      c.quadraticCurveTo(20, -6, 22, 0);
      c.quadraticCurveTo(20, 6, 6, 8);
      c.lineTo(-16, 8);
      c.closePath();
      fs(c);
      c.restore();
    },
    scope(c, col) {
      ds(c, col, 5, (p) => p.arc(32, 32, 17, 0, TAU));
      ds(c, col, 5, (p) => {
        p.moveTo(32, 5); p.lineTo(32, 19);
        p.moveTo(32, 45); p.lineTo(32, 59);
        p.moveTo(5, 32); p.lineTo(19, 32);
        p.moveTo(45, 32); p.lineTo(59, 32);
      });
      c.fillStyle = '#ffffff';
      circle(c, 32, 32, 4);
      c.fill();
    },
    discount(c, col) {
      base(c, col);
      poly(c, [8, 32, 26, 12, 56, 12, 56, 52, 26, 52]);
      fs(c);
      c.fillStyle = OUT;
      circle(c, 21, 32, 3.5);
      c.fill();
      c.lineWidth = 4;
      line(c, 34, 42, 48, 22);
      circle(c, 35, 25, 3.6);
      c.fill();
      circle(c, 47, 40, 3.6);
      c.fill();
    },
    spikes(c, col) {
      base(c, col);
      poly(c, [6, 52, 15, 20, 24, 52]);
      fs(c);
      poly(c, [40, 52, 49, 20, 58, 52]);
      fs(c);
      poly(c, [21, 52, 32, 8, 43, 52]);
      fs(c);
      c.fillStyle = shade(col, -0.4);
      roundRect(c, 4, 50, 56, 8, 3);
      fs(c);
    },
    repair(c, col) {
      base(c, col);
      poly(c, [24, 7, 40, 7, 40, 24, 57, 24, 57, 40, 40, 40, 40, 57, 24, 57, 24, 40, 7, 40, 7, 24, 24, 24]);
      fs(c);
      c.fillStyle = rgba('#ffffff', 0.45);
      c.fillRect(27, 11, 4, 12);
    },
    cache(c, col) {
      base(c, col);
      roundRect(c, 9, 20, 46, 34, 4);
      fs(c);
      c.fillStyle = shade(col, 0.3);
      poly(c, [7, 22, 13, 10, 51, 10, 57, 22]);
      fs(c);
      c.lineWidth = 3;
      line(c, 9, 34, 55, 34);
      c.fillStyle = OUT;
      roundRect(c, 27, 28, 10, 12, 2);
      c.fill();
    },
    split(c, col) {
      ds(c, shade(col, 0.4), 4, (p) => {
        p.moveTo(13, 52); p.lineTo(28, 14);
        p.moveTo(13, 52); p.lineTo(44, 24);
        p.moveTo(13, 52); p.lineTo(51, 44);
      });
      base(c, col);
      circle(c, 29, 12, 7); fs(c);
      circle(c, 46, 23, 7); fs(c);
      circle(c, 52, 44, 7); fs(c);
      c.fillStyle = '#ffffff';
      circle(c, 13, 52, 4.5); fs(c);
    },
    quake(c, col) {
      ds(c, col, 5, (p) => p.arc(32, 48, 9, Math.PI, TAU));
      ds(c, col, 5, (p) => p.arc(32, 48, 19, Math.PI * 1.05, Math.PI * 1.95));
      ds(c, col, 5, (p) => p.arc(32, 48, 29, Math.PI * 1.12, Math.PI * 1.88));
      ds(c, '#ffffff', 5, (p) => {
        p.moveTo(6, 52);
        p.lineTo(58, 52);
      });
    },
    bolt(c, col) {
      base(c, col);
      poly(c, [38, 3, 13, 36, 28, 36, 22, 61, 51, 24, 35, 24]);
      fs(c);
    },
    flame(c, col) {
      base(c, col);
      flamePath(c, 32, 33, 1);
      fs(c);
      c.fillStyle = '#ffe47a';
      flamePath(c, 32, 41, 0.5);
      c.fill();
    },
    pit(c, col) {
      base(c, col);
      poly(c, [4, 30, 18, 30, 25, 48, 39, 48, 46, 30, 60, 30, 60, 59, 4, 59]);
      fs(c);
      base(c, '#ffffff');
      poly(c, [27, 4, 37, 4, 37, 18, 45, 18, 32, 36, 19, 18, 27, 18]);
      fs(c);
    },
    tar(c, col) {
      base(c, col);
      c.beginPath();
      c.moveTo(32, 5);
      c.bezierCurveTo(32, 5, 52, 30, 52, 42);
      c.bezierCurveTo(52, 53, 43, 60, 32, 60);
      c.bezierCurveTo(21, 60, 12, 53, 12, 42);
      c.bezierCurveTo(12, 30, 32, 5, 32, 5);
      c.closePath();
      fs(c);
      c.fillStyle = rgba('#ffffff', 0.45);
      c.beginPath();
      c.ellipse(25, 42, 4, 8, 0.4, 0, TAU);
      c.fill();
    },
    shards(c, col) {
      base(c, col);
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6 - 0.3;
        const ca = Math.cos(a), sa = Math.sin(a);
        poly(c, [32 + ca * 29, 32 + sa * 29, 32 + ca * 10 - sa * 6, 32 + sa * 10 + ca * 6, 32 + ca * 10 + sa * 6, 32 + sa * 10 - ca * 6]);
        fs(c);
      }
      c.fillStyle = '#ffffff';
      circle(c, 32, 32, 6);
      fs(c);
    },
    medal(c, col) {
      base(c, '#ef5350');
      poly(c, [18, 4, 30, 4, 35, 27, 25, 29]);
      fs(c);
      base(c, '#4f8fea');
      poly(c, [46, 4, 34, 4, 29, 27, 39, 29]);
      fs(c);
      base(c, col);
      circle(c, 32, 42, 17);
      fs(c);
      c.fillStyle = '#fff6c8';
      star(c, 32, 42, 10, 4.5, 5, 0);
      c.fill();
    },
    skeet(c, col) {
      base(c, col);
      c.beginPath();
      c.ellipse(32, 26, 19, 16, 0, 0, TAU);
      fs(c);
      c.fillStyle = shade(col, -0.4);
      roundRect(c, 26, 46, 12, 9, 2.5);
      fs(c);
      c.lineWidth = 2;
      line(c, 22, 39, 27, 46);
      line(c, 42, 39, 37, 46);
      ds(c, '#ffffff', 3, (p) => {
        p.moveTo(32, 12); p.lineTo(32, 40);
        p.moveTo(18, 26); p.lineTo(46, 26);
      });
    },
    flag(c, col) {
      ds(c, '#c9cfe2', 4, (p) => {
        p.moveTo(18, 8);
        p.lineTo(18, 58);
      });
      base(c, col);
      poly(c, [19, 9, 54, 20, 19, 33]);
      fs(c);
      base(c, '#ffffff');
      poly(c, [41, 38, 47, 38, 47, 44, 53, 44, 53, 50, 47, 50, 47, 56, 41, 56, 41, 50, 35, 50, 35, 44, 41, 44]);
      fs(c);
    },
    gauge(c, col) {
      ds(c, col, 7, (p) => p.arc(32, 42, 22, Math.PI, TAU));
      ds(c, '#ffffff', 5, (p) => {
        p.moveTo(32, 42);
        p.lineTo(46, 24);
      });
      c.fillStyle = OUT;
      circle(c, 32, 42, 5);
      c.fill();
    },
    snow(c, col) {
      ds(c, col, 4.5, (p) => {
        for (let k = 0; k < 3; k++) {
          const a = k * Math.PI / 3 + Math.PI / 6;
          const ca = Math.cos(a), sa = Math.sin(a);
          p.moveTo(32 - ca * 26, 32 - sa * 26);
          p.lineTo(32 + ca * 26, 32 + sa * 26);
          for (let s = -1; s <= 1; s += 2) {
            const bx = 32 + ca * 17 * s, by = 32 + sa * 17 * s;
            p.moveTo(bx, by);
            p.lineTo(bx + Math.cos(a + 0.9 * s) * 8 * s, by + Math.sin(a + 0.9 * s) * 8 * s);
            p.moveTo(bx, by);
            p.lineTo(bx + Math.cos(a - 0.9 * s) * 8 * s, by + Math.sin(a - 0.9 * s) * 8 * s);
          }
        }
      });
    },
    bank(c, col) {
      base(c, col);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = i === 2 ? shade(col, 0.25) : col;
        c.beginPath();
        c.ellipse(32, 46 - i * 11, 21, 9, 0, 0, TAU);
        fs(c);
      }
    },
    coil(c, col) {
      ds(c, col, 5.5, (p) => {
        p.moveTo(19, 56);
        p.lineTo(45, 48);
        p.lineTo(19, 40);
        p.lineTo(45, 32);
        p.lineTo(19, 24);
        p.lineTo(40, 17);
      });
      base(c, '#fff36b');
      circle(c, 32, 10, 7);
      fs(c);
    },
    horn(c, col) {
      base(c, col);
      c.beginPath();
      c.moveTo(8, 29);
      c.quadraticCurveTo(34, 28, 50, 9);
      c.lineTo(50, 55);
      c.quadraticCurveTo(34, 38, 8, 37);
      c.closePath();
      fs(c);
      c.fillStyle = shade(col, -0.4);
      roundRect(c, 48, 6, 8, 52, 4);
      fs(c);
    },
    echo(c, col) {
      ds(c, col, 4, (p) => p.arc(32, 32, 26, 0, TAU));
      ds(c, col, 4, (p) => p.arc(32, 32, 16, 0, TAU));
      c.fillStyle = '#ffffff';
      c.strokeStyle = OUT;
      c.lineWidth = 3;
      circle(c, 32, 32, 6.5);
      fs(c);
    },
    chain(c, col) {
      ds(c, '#ffffff', 3, (p) => {
        p.moveTo(16, 46);
        p.lineTo(33, 20);
        p.lineTo(50, 46);
      });
      base(c, col);
      star(c, 16, 46, 12, 6, 7, 0.3); fs(c);
      star(c, 50, 46, 12, 6, 7, 0.1); fs(c);
      star(c, 33, 19, 14, 7, 7, 0); fs(c);
    },
    twin(c, col) {
      for (let i = 0; i < 2; i++) {
        const y = i ? 36 : 14;
        base(c, col);
        roundRect(c, 7, y, 44, 14, 4);
        fs(c);
        c.fillStyle = OUT;
        roundRect(c, 46, y - 2, 11, 18, 3);
        c.fill();
        c.fillStyle = rgba('#ffffff', 0.5);
        c.fillRect(12, y + 3, 28, 3);
      }
    },
    glass(c, col) {
      base(c, col);
      poly(c, [32, 4, 57, 25, 32, 60, 7, 25]);
      fs(c);
      c.lineWidth = 2.5;
      line(c, 7, 25, 57, 25);
      line(c, 21, 25, 32, 4);
      line(c, 43, 25, 32, 4);
      line(c, 21, 25, 32, 60);
      line(c, 43, 25, 32, 60);
      c.fillStyle = rgba('#ffffff', 0.5);
      poly(c, [21, 25, 32, 6, 43, 25]);
      c.fill();
    },
    phoenix(c, col) {
      base(c, col);
      c.beginPath();
      c.moveTo(32, 4);
      c.lineTo(55, 12);
      c.lineTo(55, 32);
      c.quadraticCurveTo(55, 50, 32, 61);
      c.quadraticCurveTo(9, 50, 9, 32);
      c.lineTo(9, 12);
      c.closePath();
      fs(c);
      c.fillStyle = '#ff7a2f';
      flamePath(c, 32, 33, 0.72);
      c.fill();
      c.fillStyle = '#ffe47a';
      flamePath(c, 32, 39, 0.36);
      c.fill();
    },
    magnet(c, col) {
      ds(c, col, 11, (p) => {
        p.moveTo(15, 50);
        p.lineTo(15, 30);
        p.arc(32, 30, 17, Math.PI, TAU);
        p.lineTo(49, 50);
      });
      c.fillStyle = '#ffffff';
      c.strokeStyle = OUT;
      c.lineWidth = 3;
      c.fillRect(9.5, 46, 11, 10);
      c.strokeRect(9.5, 46, 11, 10);
      c.fillRect(43.5, 46, 11, 10);
      c.strokeRect(43.5, 46, 11, 10);
    },
    gearplus(c, col) {
      base(c, col);
      gear(c, 32, 32, 27, 8);
      fs(c);
      c.fillStyle = '#ffffff';
      poly(c, [28, 18, 36, 18, 36, 28, 46, 28, 46, 36, 36, 36, 36, 46, 28, 46, 28, 36, 18, 36, 18, 28, 28, 28]);
      c.fill();
    },
    up(c, col) {
      ds(c, col, 7, (p) => {
        p.moveTo(14, 34); p.lineTo(32, 16); p.lineTo(50, 34);
        p.moveTo(14, 52); p.lineTo(32, 34); p.lineTo(50, 52);
      });
    },
    keep(c, col) {
      base(c, col);
      poly(c, [10, 58, 10, 24, 18, 24, 18, 14, 26, 14, 26, 24, 38, 24, 38, 14, 46, 14, 46, 24, 54, 24, 54, 58]);
      fs(c);
      c.fillStyle = OUT;
      c.beginPath();
      c.moveTo(25, 58);
      c.lineTo(25, 44);
      c.arc(32, 44, 7, Math.PI, 0);
      c.lineTo(39, 58);
      c.closePath();
      c.fill();
    },
    scrap(c) {
      base(c, '#ffcf4d');
      gear(c, 32, 32, 27, 8);
      fs(c);
      c.fillStyle = '#b87400';
      circle(c, 32, 32, 9);
      fs(c);
      c.fillStyle = rgba('#ffffff', 0.55);
      c.beginPath();
      c.arc(32, 32, 19, Math.PI * 1.1, Math.PI * 1.55);
      c.arc(32, 32, 14, Math.PI * 1.55, Math.PI * 1.1, true);
      c.closePath();
      c.fill();
    },
    skull(c, col) {
      base(c, col);
      c.beginPath();
      c.moveTo(12, 30);
      c.quadraticCurveTo(12, 6, 32, 6);
      c.quadraticCurveTo(52, 6, 52, 30);
      c.lineTo(52, 40);
      c.lineTo(44, 44);
      c.lineTo(44, 56);
      c.lineTo(20, 56);
      c.lineTo(20, 44);
      c.lineTo(12, 40);
      c.closePath();
      fs(c);
      c.fillStyle = OUT;
      circle(c, 23, 30, 6); c.fill();
      circle(c, 41, 30, 6); c.fill();
      poly(c, [32, 37, 36, 44, 28, 44]);
      c.fill();
      c.lineWidth = 2.5;
      line(c, 27, 49, 27, 56);
      line(c, 32, 49, 32, 56);
      line(c, 37, 49, 37, 56);
    },
    /* weather */
    gale(c, col) {
      ds(c, col, 5, (p) => {
        p.moveTo(6, 22); p.lineTo(36, 22); p.arc(36, 14, 8, Math.PI / 2, -Math.PI * 0.75, true);
        p.moveTo(6, 34); p.lineTo(46, 34); p.arc(46, 43, 9, -Math.PI / 2, Math.PI * 0.75);
        p.moveTo(6, 46); p.lineTo(26, 46);
      });
    },
    lowgrav(c, col) {
      base(c, col);
      circle(c, 32, 40, 17);
      fs(c);
      c.fillStyle = shade(col, -0.3);
      circle(c, 26, 36, 4); c.fill();
      circle(c, 38, 46, 5); c.fill();
      ds(c, '#ffffff', 4, (p) => {
        p.moveTo(14, 20); p.lineTo(14, 6); p.moveTo(8, 12); p.lineTo(14, 6); p.lineTo(20, 12);
        p.moveTo(50, 20); p.lineTo(50, 6); p.moveTo(44, 12); p.lineTo(50, 6); p.lineTo(56, 12);
      });
    },
    fog(c, col) {
      ds(c, col, 6, (p) => {
        p.moveTo(10, 18); p.lineTo(46, 18);
        p.moveTo(18, 32); p.lineTo(56, 32);
        p.moveTo(8, 46); p.lineTo(40, 46);
      });
    },
    meteor(c, col) {
      ds(c, shade(col, 0.4), 4, (p) => {
        p.moveTo(8, 8); p.lineTo(30, 30);
        p.moveTo(22, 6); p.lineTo(38, 22);
        p.moveTo(6, 22); p.lineTo(22, 38);
      });
      base(c, col);
      circle(c, 42, 42, 15);
      fs(c);
      c.fillStyle = '#fff3b0';
      circle(c, 38, 38, 5);
      c.fill();
    },
    rain(c, col) {
      base(c, '#c9d6ea');
      c.beginPath();
      c.arc(22, 26, 11, Math.PI * 0.6, Math.PI * 1.6);
      c.arc(34, 18, 13, Math.PI * 1.1, Math.PI * 1.95);
      c.arc(46, 26, 10, Math.PI * 1.5, Math.PI * 0.4);
      c.closePath();
      fs(c);
      ds(c, col, 4, (p) => {
        p.moveTo(20, 44); p.lineTo(16, 56);
        p.moveTo(33, 44); p.lineTo(29, 56);
        p.moveTo(46, 44); p.lineTo(42, 56);
      });
    },
    frenzy(c, col) {
      base(c, col);
      flamePath(c, 32, 32, 1.05);
      fs(c);
      c.fillStyle = OUT;
      poly(c, [18, 34, 30, 40, 30, 45, 20, 43]);
      c.fill();
      poly(c, [46, 34, 34, 40, 34, 45, 44, 43]);
      c.fill();
    }
  };

  function drawAmmo(c, id) {
    const def = CK.data.AMMO[id];
    CK.art.drawShell(c, { x: 31, y: 33, vx: 1, vy: -0.9, ammo: def, trail: [], scale: 1.85, pod: null, icon: true }, 0.3);
  }

  const icons = {
    /* Draw icon `name` into the top-left `size` x `size` square of ctx. */
    draw(ctx, name, size, color) {
      ctx.save();
      ctx.scale(size / 64, size / 64);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (name.indexOf('ammo:') === 0) drawAmmo(ctx, name.slice(5));
      else if (name.indexOf('tower:') === 0) CK.art.towerIcon(ctx, name.slice(6), 64);
      else if (name.indexOf('enemy:') === 0) CK.art.enemyIcon(ctx, name.slice(6), 64);
      else if (G[name]) G[name](ctx, color || '#ffcf4d');
      ctx.restore();
    },
    /* Make a crisp <canvas> element showing the icon. */
    canvas(name, size, color) {
      const cv = document.createElement('canvas');
      const d = 2;
      cv.width = cv.height = size * d;
      cv.style.width = cv.style.height = size + 'px';
      const c = cv.getContext('2d');
      c.scale(d, d);
      icons.draw(c, name, size, color);
      return cv;
    },
    paint(cv, name, color) {
      const c = cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      icons.draw(c, name, cv.width, color);
    },
    names: () => Object.keys(G)
  };

  CK.icons = icons;
})(window.CK = window.CK || {});

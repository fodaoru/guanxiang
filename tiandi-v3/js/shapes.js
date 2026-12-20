/*
 * 物象：八种很简的墨影。
 * 每个形状画在一个 200 × 200 的临时画布上，再按 alpha 采样成尘的落点。
 * 字留给经文；这些是形状，不是文字。
 */
(function () {
  'use strict';

  const SIZE = 200;
  const CENTER = SIZE / 2;

  function begin(ctx) {
    ctx.save();
    ctx.translate(CENTER, CENTER);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  function end(ctx) { ctx.restore(); }

  const DRAW = {
    sun(ctx) {
      begin(ctx);
      ctx.beginPath();
      ctx.arc(0, 0, 39, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 9;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r0 = 54 + (i % 2) * 4;
        const r1 = 84 + (i % 2) * 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      end(ctx);
    },

    rain(ctx) {
      begin(ctx);
      ctx.lineWidth = 12;
      const drops = [[-58, -68], [-15, -26], [27, -66], [58, -8], [-45, 20], [8, 35]];
      drops.forEach((d) => {
        const x = d[0], y = d[1];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 12, y + 48);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - 13, y + 51, 8, 0, Math.PI * 2);
        ctx.fill();
      });
      end(ctx);
    },

    soil(ctx) {
      begin(ctx);
      ctx.lineWidth = 11;
      for (let i = 0; i < 3; i++) {
        const y = 42 + i * 24;
        ctx.beginPath();
        ctx.moveTo(-82, y);
        ctx.bezierCurveTo(-46, y - 14, -22, y + 13, 8, y);
        ctx.bezierCurveTo(38, y - 13, 61, y + 9, 84, y - 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-79, 112);
      ctx.bezierCurveTo(-34, 121, 36, 121, 80, 111);
      ctx.lineTo(73, 128);
      ctx.bezierCurveTo(32, 137, -38, 136, -72, 128);
      ctx.closePath();
      ctx.fill();
      end(ctx);
    },

    spring(ctx) {
      begin(ctx);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(4, 88);
      ctx.bezierCurveTo(-4, 51, 6, 17, -2, -30);
      ctx.stroke();
      // left leaf
      ctx.save();
      ctx.translate(-1, 10);
      ctx.rotate(-0.62);
      ctx.beginPath();
      ctx.ellipse(0, -34, 19, 37, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // right leaf
      ctx.save();
      ctx.translate(4, 40);
      ctx.rotate(0.58);
      ctx.beginPath();
      ctx.ellipse(0, -32, 18, 35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // bud
      ctx.beginPath();
      ctx.ellipse(0, -36, 12, 22, 0.2, 0, Math.PI * 2);
      ctx.fill();
      end(ctx);
    },

    flower(ctx) {
      begin(ctx);
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -46, 25, 47, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      end(ctx);
    },

    fruit(ctx) {
      begin(ctx);
      ctx.beginPath();
      ctx.moveTo(0, -35);
      ctx.bezierCurveTo(18, -48, 49, -44, 64, -22);
      ctx.bezierCurveTo(94, 8, 81, 62, 52, 79);
      ctx.bezierCurveTo(30, 91, 13, 84, 0, 70);
      ctx.bezierCurveTo(-13, 84, -30, 91, -52, 79);
      ctx.bezierCurveTo(-81, 62, -94, 8, -64, -22);
      ctx.bezierCurveTo(-49, -44, -18, -48, 0, -35);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.quadraticCurveTo(2, -62, 22, -75);
      ctx.stroke();
      ctx.save();
      ctx.translate(41, -70);
      ctx.rotate(-0.48);
      ctx.beginPath();
      ctx.ellipse(0, 0, 27, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      end(ctx);
    },

    seed(ctx) {
      begin(ctx);
      ctx.beginPath();
      ctx.moveTo(2, -78);
      ctx.bezierCurveTo(35, -50, 68, -7, 47, 37);
      ctx.bezierCurveTo(29, 73, -13, 88, -45, 55);
      ctx.bezierCurveTo(-78, 20, -43, -41, 2, -78);
      ctx.closePath();
      ctx.fill();
      // 内里的小芽脉
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -42);
      ctx.bezierCurveTo(15, -10, 15, 25, -5, 52);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(5, -10);
      ctx.lineTo(-23, 14);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      end(ctx);
    },

    self(ctx) {
      begin(ctx);
      // head
      ctx.beginPath();
      ctx.arc(0, -54, 25, 0, Math.PI * 2);
      ctx.fill();
      // shoulders and robe
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.bezierCurveTo(-35, -26, -52, -4, -57, 30);
      ctx.bezierCurveTo(-63, 64, -55, 94, -31, 105);
      ctx.lineTo(31, 105);
      ctx.bezierCurveTo(55, 94, 63, 64, 57, 30);
      ctx.bezierCurveTo(52, -4, 35, -26, 0, -25);
      ctx.closePath();
      ctx.fill();
      // folded knees
      ctx.beginPath();
      ctx.ellipse(0, 95, 92, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      // hands / lap line
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-31, 70);
      ctx.quadraticCurveTo(0, 82, 31, 70);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      end(ctx);
    }
  };

  const cache = new Map();

  function sample(id) {
    if (cache.has(id)) return cache.get(id);
    const fn = DRAW[id];
    if (!fn) return [];
    const c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    fn(ctx);
    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    const pts = [];
    const STEP = 2;
    for (let y = 0; y < SIZE; y += STEP) {
      for (let x = 0; x < SIZE; x += STEP) {
        if (data[(y * SIZE + x) * 4 + 3] > 48) {
          pts.push({ x: (x + 0.5 - CENTER) / SIZE, y: (y + 0.5 - CENTER) / SIZE });
        }
      }
    }
    cache.set(id, pts);
    return pts;
  }

  window.TIANDI_V3_SHAPES = {
    ids: Object.keys(DRAW),
    sample: sample
  };
})();

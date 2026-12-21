/*
 * 天地 v4 · 生生
 * Canvas 2D 这一层：星、太阳、地球外的大气，以及「地表一隅」的放大镜。
 *
 * 一隅里的次序：水 → 气 → 云 → 雨 → 木 → 花 → 果 → 土 → 水
 * 地球在转；太阳在右上方照着。放大镜里的一切，都从水里来，又回到土与水。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V4_DATA;
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ramp = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function mixHex(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    t = clamp(t, 0, 1);
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
      Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
      Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  }

  /* =============================================================
     预生成的物象数据：同一株树、同一批雨、光、叶
     ============================================================= */

  const ROOT = { x: 0.27, y: 0.745 };
  const TREE_SCALE = 1.26;

  const TREE = (function buildTree() {
    const rnd = mulberry32(8841);
    const branches = [];
    const tips = [];
    const leaves = [];
    const roots = [];

    function addLeaves(x, y) {
      for (let i = 0; i < 6; i++) {
        const a = rnd() * TAU;
        const rr = 0.012 + rnd() * 0.052;
        leaves.push({
          x: x + Math.cos(a) * rr,
          y: y + Math.sin(a) * rr,
          ang: a,
          len: 0.048 + rnd() * 0.042,
          w: 0.024 + rnd() * 0.021,
          tint: rnd(),
          phase: rnd() * 6.28
        });
      }
    }

    function grow(x, y, angle, len, width, depth) {
      const bend = (rnd() - 0.5) * len * 0.3;
      const x1 = x + Math.cos(angle) * len;
      const y1 = y + Math.sin(angle) * len;
      const cx = x + Math.cos(angle) * len * 0.5 - Math.sin(angle) * bend;
      const cy = y + Math.sin(angle) * len * 0.5 + Math.cos(angle) * bend;
      branches.push({ x0: x, y0: y, cx: cx, cy: cy, x1: x1, y1: y1, width: width });

      if (depth <= 0) {
        tips.push({ x: x1, y: y1, angle: angle });
        addLeaves(x1, y1);
        return;
      }
      const spread = 0.33 + rnd() * 0.15;
      const ratio = 0.68 + rnd() * 0.05;
      grow(x1, y1, angle - spread, len * ratio, width * 0.67, depth - 1);
      grow(x1, y1, angle + spread * (0.88 + rnd() * 0.25), len * ratio, width * 0.67, depth - 1);
      if (depth <= 2 && rnd() < 0.28) {
        grow(x1, y1, angle + (rnd() - 0.5) * 0.4, len * 0.58, width * 0.44, depth - 1);
      }
    }

    grow(0, 0, -Math.PI / 2, 0.27, 0.036, 4);

    [[-0.01, 0.0, -0.11, 0.10], [0.0, 0.0, 0.10, 0.11], [0.01, 0.0, 0.015, 0.14], [-0.01, 0.01, -0.20, 0.06]].forEach((r) => {
      roots.push({ x0: r[0], y0: r[1], x1: r[2], y1: r[3] });
    });

    // 花与果：长在树冠外缘的一些枝梢上。
    const bloomSpots = tips.filter((_, i) => i % 3 === 0).map((t, i) => ({
      x: t.x + (rnd() - 0.5) * 0.04,
      y: t.y + (rnd() - 0.5) * 0.04,
      size: 0.045 + rnd() * 0.022,
      phase: rnd() * 4,
      kind: i % 3
    }));
    const fruitSpots = tips.filter((_, i) => i % 3 === 1).map((t) => ({
      x: t.x + (rnd() - 0.5) * 0.025,
      y: t.y + 0.025 + rnd() * 0.022,
      size: 0.031 + rnd() * 0.012,
      phase: rnd() * 4
    }));

    return { branches, tips, leaves, roots, bloomSpots, fruitSpots };
  })();

  const RAIN = (function () {
    const r = mulberry32(4411);
    const arr = [];
    for (let i = 0; i < 30; i++) arr.push({
      x: -0.57 + r() * 0.61,
      phase: r(),
      speed: 0.7 + r() * 0.7,
      len: 0.04 + r() * 0.065,
      a: 0.3 + r() * 0.5
    });
    return arr;
  })();

  const VAPOR = (function () {
    const r = mulberry32(1120);
    const arr = [];
    for (let i = 0; i < 26; i++) arr.push({
      x: -0.80 + r() * 0.65,
      phase: r(),
      speed: 0.55 + r() * 0.8,
      r: 0.008 + r() * 0.021,
      a: 0.3 + r() * 0.55
    });
    return arr;
  })();

  const GLINTS = (function () {
    const r = mulberry32(511);
    const arr = [];
    for (let i = 0; i < 22; i++) arr.push({
      x: -0.88 + r() * 0.80,
      y: 0.035 + r() * 0.35,
      len: 0.025 + r() * 0.075,
      phase: r() * TAU,
      speed: 0.8 + r() * 1.4,
      a: 0.12 + r() * 0.3
    });
    return arr;
  })();

  const FALL = (function () {
    const r = mulberry32(88231);
    const arr = [];
    for (let i = 0; i < 26; i++) arr.push({
      x: ROOT.x - 0.27 + r() * 0.50,
      y: ROOT.y - 0.74 + r() * 0.32,
      start: 0.80 + r() * 0.10,
      drift: (r() - 0.5) * 0.16,
      spin: r() * 3 + 1,
      size: 0.022 + r() * 0.02,
      seed: r() * 6
    });
    return arr;
  })();

  const SEEDS = (function () {
    const r = mulberry32(4432);
    const arr = [];
    for (let i = 0; i < 7; i++) arr.push({
      x: 0.12 + r() * 0.3,
      y: 0.11 + r() * 0.22,
      start: 0.845 + r() * 0.07,
      drift: (r() - 0.5) * 0.13,
      size: 0.013 + r() * 0.012,
      seed: r() * 4
    });
    return arr;
  })();

  const GRASS = (function () {
    const r = mulberry32(9214);
    const arr = [];
    for (let i = 0; i < 55; i++) {
      arr.push({
        x: -0.32 + r() * 1.30,
        y: 0.47 + r() * 0.48,
        h: 0.025 + r() * 0.045,
        lean: (r() - 0.5) * 0.09,
        a: 0.2 + r() * 0.3
      });
    }
    return arr;
  })();

  const SOIL = (function () {
    const r = mulberry32(774);
    const arr = [];
    for (let i = 0; i < 46; i++) arr.push({
      x: -0.20 + r() * 1.18,
      y: 0.72 + r() * 0.28,
      r: 0.002 + r() * 0.007,
      a: 0.12 + r() * 0.25
    });
    return arr;
  })();

  /* =============================================================
     绘制辅助
     ============================================================= */

  function bird(c, x, y, s, flap) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.strokeStyle = 'rgba(17, 24, 23, 0.78)';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    const lift = -3 - flap * 4;
    c.beginPath();
    c.moveTo(-16, 0);
    c.quadraticCurveTo(-7, lift, 0, 0);
    c.quadraticCurveTo(7, lift, 16, 0);
    c.stroke();
    c.restore();
  }

  function petal(c, r, color, n, open, alpha) {
    c.save();
    c.globalAlpha *= alpha;
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      c.save();
      c.rotate((i / n) * TAU);
      c.beginPath();
      c.ellipse(0, -r * 0.62 * open, r * 0.38 * open, r * 0.64 * open, 0, 0, TAU);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#d9ad5a';
    c.beginPath();
    c.arc(0, 0, r * 0.23, 0, TAU);
    c.fill();
    c.restore();
  }

  /* =============================================================
     TiandiV4Life
     ============================================================= */

  class TiandiV4Life {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.w = 0; this.h = 0; this.dpr = 1;
      this.stars = [];
      this.layout = null;
      this.time = 0;
      this.p = 0;
      this.tree = TREE;
    }

    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._makeStars();
    }

    _makeStars() {
      const rnd = mulberry32(742391);
      const count = Math.round(clamp((this.w * this.h) / 3100, 100, 520));
      this.stars = [];
      for (let i = 0; i < count; i++) {
        const r = rnd();
        this.stars.push({
          x: rnd() * this.w,
          y: rnd() * this.h,
          r: 0.38 + Math.pow(r, 3) * 1.45,
          a: 0.22 + rnd() * 0.68,
          phase: rnd() * TAU,
          warm: rnd() < 0.13
        });
      }
    }

    render(time, p, layout) {
      this.time = time;
      this.p = p;
      this.layout = layout;
      const c = this.ctx;
      c.clearRect(0, 0, this.w, this.h);
      this._drawStars(time, layout);
      this._drawSun(time, layout.sun);
      this._drawHalo(layout.earth);
      this._drawLens(p, time, layout.lens);
    }

    _drawStars(time, L) {
      const c = this.ctx;
      const E = L.earth;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const dx = s.x - E.cx, dy = s.y - E.cy;
        if (dx * dx + dy * dy < (E.r + 4) * (E.r + 4)) continue;
        const tw = 0.76 + 0.24 * Math.sin(time * 0.7 + s.phase);
        c.globalAlpha = s.a * tw;
        c.fillStyle = s.warm ? '#f2dfbd' : '#dbe9f5';
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;

      // 极淡的银河带，只在星尘背后
      c.save();
      c.globalCompositeOperation = 'screen';
      c.translate(this.w * 0.33, this.h * 0.22);
      c.rotate(-0.52);
      const g = c.createLinearGradient(0, -this.h * 0.15, 0, this.h * 0.15);
      g.addColorStop(0, 'rgba(85,112,150,0)');
      g.addColorStop(0.5, 'rgba(100,128,162,0.055)');
      g.addColorStop(1, 'rgba(85,112,150,0)');
      c.fillStyle = g;
      c.fillRect(-this.w, -this.h * 0.15, this.w * 2, this.h * 0.30);
      c.restore();
    }

    _drawSun(time, s) {
      const c = this.ctx;
      const pulse = 1 + Math.sin(time * 0.5) * 0.014;
      const R = s.r * pulse;

      c.save();
      c.globalCompositeOperation = 'screen';

      let g = c.createRadialGradient(s.x, s.y, R * 0.35, s.x, s.y, R * 8.2);
      g.addColorStop(0, 'rgba(255,232,177,0.58)');
      g.addColorStop(0.10, 'rgba(255,210,134,0.33)');
      g.addColorStop(0.30, 'rgba(255,170,85,0.10)');
      g.addColorStop(0.65, 'rgba(250,130,66,0.025)');
      g.addColorStop(1, 'rgba(240,120,50,0)');
      c.fillStyle = g;
      c.fillRect(s.x - R * 8.2, s.y - R * 8.2, R * 16.4, R * 16.4);

      // 几道很淡的日冕射线
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + time * 0.006 + Math.sin(i * 4.3) * 0.09;
        const len = R * (1.32 + 0.26 * Math.sin(i * 3.17 + time * 0.23));
        c.strokeStyle = 'rgba(255,202,122,0.06)';
        c.lineWidth = Math.max(1, R * 0.023);
        c.beginPath();
        c.moveTo(s.x + Math.cos(a) * R * 1.02, s.y + Math.sin(a) * R * 1.02);
        c.lineTo(s.x + Math.cos(a) * len, s.y + Math.sin(a) * len);
        c.stroke();
      }

      // 圆盘
      const d = c.createRadialGradient(s.x - R * 0.23, s.y - R * 0.27, R * 0.02, s.x, s.y, R * 1.01);
      d.addColorStop(0, '#fffef7');
      d.addColorStop(0.28, '#fff6d5');
      d.addColorStop(0.56, '#ffe4a2');
      d.addColorStop(0.79, '#ffc061');
      d.addColorStop(0.94, '#f38c2d');
      d.addColorStop(1, '#d46a1e');
      c.fillStyle = d;
      c.beginPath();
      c.arc(s.x, s.y, R, 0, TAU);
      c.fill();

      // 日面边缘的一点亮晕
      c.strokeStyle = 'rgba(255,238,196,0.52)';
      c.lineWidth = Math.max(1, R * 0.022);
      c.beginPath();
      c.arc(s.x, s.y, R * 0.992, 0, TAU);
      c.stroke();

      // 镜头光晕：一串很扁的暖色光斑，沿太阳与地球的连线。
      const E = this.layout.earth;
      const dx = E.cx - s.x, dy = E.cy - s.y;
      for (let i = 0; i < 4; i++) {
        const k = 0.58 + i * 0.25;
        const fx = s.x + dx * k, fy = s.y + dy * k;
        const rr = R * (0.06 + i * 0.05);
        const fg = c.createRadialGradient(fx, fy, 0, fx, fy, rr * 2.5);
        fg.addColorStop(0, 'rgba(255,205,130,' + (0.09 - i * 0.017) + ')');
        fg.addColorStop(1, 'rgba(255,180,100,0)');
        c.fillStyle = fg;
        c.beginPath();
        c.arc(fx, fy, rr * 2.5, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    _drawHalo(E) {
      const c = this.ctx;
      c.save();
      c.globalCompositeOperation = 'screen';
      const g = c.createRadialGradient(E.cx, E.cy, E.r * 0.955, E.cx, E.cy, E.r * 1.155);
      g.addColorStop(0, 'rgba(65,139,255,0)');
      g.addColorStop(0.35, 'rgba(83,154,255,0.075)');
      g.addColorStop(0.65, 'rgba(79,143,244,0.16)');
      g.addColorStop(0.82, 'rgba(95,153,238,0.065)');
      g.addColorStop(1, 'rgba(75,130,230,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(E.cx, E.cy, E.r * 1.16, 0, TAU);
      c.fill();
      c.restore();
    }

    /* -------------------------------------------------------------
       放大镜
       ------------------------------------------------------------- */

    _drawLens(p, t, lens) {
      const c = this.ctx;

      // 玻璃外的阴影
      c.save();
      const sh = c.createRadialGradient(lens.x, lens.y, lens.r * 0.85, lens.x, lens.y, lens.r * 1.32);
      sh.addColorStop(0, 'rgba(0,0,0,0.34)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sh;
      c.beginPath();
      c.arc(lens.x, lens.y, lens.r * 1.32, 0, TAU);
      c.fill();
      c.restore();

      c.save();
      c.beginPath();
      c.arc(lens.x, lens.y, lens.r * 0.995, 0, TAU);
      c.clip();
      c.translate(lens.x, lens.y);
      c.scale(lens.r, lens.r);
      this._drawInside(c, p, t);
      c.restore();

      // 玻璃边与一岁的进度弧
      c.save();
      c.lineWidth = 1.1;
      c.strokeStyle = 'rgba(225, 210, 180, 0.34)';
      c.beginPath();
      c.arc(lens.x, lens.y, lens.r + 5.5, 0, TAU);
      c.stroke();

      c.lineWidth = 1.6;
      c.strokeStyle = 'rgba(238, 205, 146, 0.75)';
      c.beginPath();
      c.arc(lens.x, lens.y, lens.r + 5.5, -Math.PI / 2, -Math.PI / 2 + TAU * p);
      c.stroke();

      // 六候的小刻度
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i / 6) * TAU;
        const r1 = lens.r + 9;
        const r2 = lens.r + (i === 0 ? 14 : 12);
        c.strokeStyle = 'rgba(230, 214, 181, 0.38)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(lens.x + Math.cos(a) * r1, lens.y + Math.sin(a) * r1);
        c.lineTo(lens.x + Math.cos(a) * r2, lens.y + Math.sin(a) * r2);
        c.stroke();
      }

      const fs = Math.max(11, Math.min(17, lens.r * 0.085));
      c.font = fs + 'px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(231, 219, 192, 0.68)';
      const labelY = this.layout.portrait
        ? lens.y - lens.r - 7 - fs * 0.92
        : lens.y + lens.r + 7 + fs * 0.92;
      c.fillText('一 隅', lens.x, labelY);
      c.restore();
    }

    _drawInside(c, p, t) {
      // —— 天空 ——
      const sky = c.createLinearGradient(0, -1, 0, 0.10);
      sky.addColorStop(0, '#0a222d');
      sky.addColorStop(0.38, '#234d57');
      sky.addColorStop(0.73, '#94805e');
      sky.addColorStop(0.93, '#e6b16e');
      sky.addColorStop(1, '#f4c98a');
      c.fillStyle = sky;
      c.fillRect(-1, -1, 2, 2);

      const glow = c.createRadialGradient(0.50, -0.72, 0, 0.50, -0.72, 0.95);
      glow.addColorStop(0, 'rgba(255,218,156,0.62)');
      glow.addColorStop(0.25, 'rgba(255,204,130,0.25)');
      glow.addColorStop(0.65, 'rgba(255,200,130,0.03)');
      glow.addColorStop(1, 'rgba(255,200,130,0)');
      c.fillStyle = glow;
      c.fillRect(-1, -1, 2, 2);

      // —— 远山两重 ——
      c.fillStyle = 'rgba(18, 41, 48, 0.72)';
      c.beginPath();
      c.moveTo(-1, 0.02);
      c.bezierCurveTo(-0.77, -0.045, -0.62, -0.05, -0.47, -0.10);
      c.bezierCurveTo(-0.36, -0.145, -0.27, -0.02, -0.12, -0.03);
      c.bezierCurveTo(0.04, -0.055, 0.10, -0.13, 0.23, -0.15);
      c.bezierCurveTo(0.46, -0.19, 0.68, -0.08, 0.94, -0.065);
      c.lineTo(1, 0.02);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(17, 34, 36, 0.85)';
      c.beginPath();
      c.moveTo(-1, 0.015);
      c.bezierCurveTo(-0.66, -0.008, -0.42, -0.005, -0.28, -0.065);
      c.bezierCurveTo(-0.18, -0.095, -0.06, 0.0, 0.08, -0.012);
      c.bezierCurveTo(0.25, -0.022, 0.39, -0.10, 0.54, -0.085);
      c.bezierCurveTo(0.71, -0.07, 0.82, -0.025, 1, -0.018);
      c.lineTo(1, 0.02);
      c.closePath();
      c.fill();

      // 山脚的一线浅雾
      const mist = c.createLinearGradient(0, -0.05, 0, 0.10);
      mist.addColorStop(0, 'rgba(235,211,168,0)');
      mist.addColorStop(0.55, 'rgba(236,205,153,0.13)');
      mist.addColorStop(1, 'rgba(236,205,153,0)');
      c.fillStyle = mist;
      c.fillRect(-1, -0.06, 2, 0.18);

      // —— 海 ——
      const sea = c.createLinearGradient(0, -0.025, 0, 1);
      sea.addColorStop(0, '#5a8d84');
      sea.addColorStop(0.10, '#2b6678');
      sea.addColorStop(0.38, '#164a61');
      sea.addColorStop(0.75, '#0c2f45');
      sea.addColorStop(1, '#072233');
      c.fillStyle = sea;
      c.beginPath();
      c.moveTo(-1, -0.02);
      c.lineTo(0.45, -0.02);
      c.lineTo(0.45, 1);
      c.lineTo(-1, 1);
      c.closePath();
      c.fill();

      // 日光照在海面的一点碎金
      c.save();
      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < GLINTS.length; i++) {
        const g = GLINTS[i];
        const op = g.a * (0.55 + 0.45 * Math.sin(t * g.speed + g.phase));
        c.strokeStyle = 'rgba(255,220,159,' + Math.max(0, op).toFixed(3) + ')';
        c.lineWidth = 0.006;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(g.x, g.y);
        c.lineTo(g.x + g.len * (0.75 + 0.25 * Math.sin(t * 0.8 + g.phase)), g.y + 0.002);
        c.stroke();
      }
      // 靠近太阳的一方，一小条亮鳞
      const gl = c.createRadialGradient(0.15, 0.15, 0, 0.15, 0.15, 0.36);
      gl.addColorStop(0, 'rgba(255,218,155,0.13)');
      gl.addColorStop(1, 'rgba(255,205,130,0)');
      c.fillStyle = gl;
      c.fillRect(-0.25, -0.02, 0.8, 0.5);
      c.restore();

      // —— 陆 ——
      const landPath = () => {
        c.beginPath();
        c.moveTo(0.37, -0.026);
        c.bezierCurveTo(0.25, 0.01, 0.22, 0.11, 0.16, 0.21);
        c.bezierCurveTo(0.11, 0.30, 0.06, 0.31, 0.015, 0.39);
        c.bezierCurveTo(-0.035, 0.475, -0.145, 0.49, -0.165, 0.60);
        c.bezierCurveTo(-0.20, 0.70, -0.31, 0.76, -0.31, 0.84);
        c.bezierCurveTo(-0.31, 0.925, -0.27, 0.98, -0.22, 1.0);
        c.lineTo(1.0, 1.0);
        c.lineTo(1.0, -0.026);
        c.closePath();
      };
      landPath();
      const land = c.createLinearGradient(0, 0, 0, 1);
      land.addColorStop(0, '#5e6e42');
      land.addColorStop(0.25, '#53623f');
      land.addColorStop(0.55, '#5a4a32');
      land.addColorStop(0.8, '#3e2e21');
      land.addColorStop(1, '#2b2017');
      c.fillStyle = land;
      c.fill();

      // 岸线的一点湿光
      c.save();
      c.strokeStyle = 'rgba(226,212,170,0.24)';
      c.lineWidth = 0.007;
      c.beginPath();
      c.moveTo(0.37, -0.026);
      c.bezierCurveTo(0.25, 0.01, 0.22, 0.11, 0.16, 0.21);
      c.bezierCurveTo(0.11, 0.30, 0.06, 0.31, 0.015, 0.39);
      c.bezierCurveTo(-0.035, 0.475, -0.145, 0.49, -0.165, 0.60);
      c.bezierCurveTo(-0.20, 0.70, -0.31, 0.76, -0.31, 0.84);
      c.stroke();
      c.restore();

      // 土壤的颗粒
      for (let i = 0; i < SOIL.length; i++) {
        const s = SOIL[i];
        c.fillStyle = 'rgba(20,14,10,' + s.a.toFixed(3) + ')';
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, TAU);
        c.fill();
      }

      // 草：从春到秋，从青到黄
      const grassAmt = smooth(ramp(p, 0.46, 0.62)) * (1 - smooth(ramp(p, 0.88, 0.985)));
      const grassSeason = smooth(ramp(p, 0.77, 0.87));
      if (grassAmt > 0.01) {
        c.save();
        c.globalAlpha = grassAmt;
        c.lineCap = 'round';
        for (let i = 0; i < GRASS.length; i++) {
          const g = GRASS[i];
          c.strokeStyle = mixHex('#78a25d', '#b48b4c', grassSeason);
          c.globalAlpha = grassAmt * g.a;
          c.lineWidth = 0.006;
          c.beginPath();
          c.moveTo(g.x, g.y);
          c.quadraticCurveTo(g.x + g.lean * 0.3, g.y - g.h * 0.5, g.x + g.lean, g.y - g.h);
          c.stroke();
        }
        c.restore();
      }

      // 根：在土里，和干连在一起
      c.save();
      c.strokeStyle = 'rgba(46,29,18,0.88)';
      c.lineCap = 'round';
      c.lineWidth = 0.011;
      TREE.roots.forEach((r) => {
        c.beginPath();
        c.moveTo(ROOT.x + r.x0, ROOT.y + r.y0);
        c.quadraticCurveTo(ROOT.x + r.x1 * 0.5, ROOT.y + r.y1 + 0.01, ROOT.x + r.x1, ROOT.y + r.y1);
        c.stroke();
      });
      c.restore();

      // —— 水汽、云、雨 ——
      this._drawVapor(c, p, t);
      this._drawCloud(c, p, t);
      this._drawRiver(c, p, t);

      // —— 树、花、果 ——
      this._drawTree(c, p, t);

      // 雨：画在树和云之间，落下来
      this._drawRain(c, p, t);

      // 鸟，以及花边的虫
      const birds = smooth(ramp(p, 0.60, 0.69)) * (1 - smooth(ramp(p, 0.86, 0.93)));
      if (birds > 0.01) {
        const fly = ramp(p, 0.60, 0.93);
        c.save();
        c.globalAlpha = birds;
        for (let i = 0; i < 4; i++) {
          const bx = 0.80 - fly * 1.55 + i * 0.15;
          const by = -0.31 - i * 0.057 + Math.sin(fly * 5 + i * 2.1) * 0.036;
          const flap = Math.sin(t * 5.2 + i * 1.7) * 0.5 + 0.5;
          bird(c, bx, by, 0.00165 - i * 0.00014, flap);
        }
        c.restore();
      }

      if (p > 0.65 && p < 0.90) {
        const insectAmt = smooth(ramp(p, 0.67, 0.71)) * (1 - smooth(ramp(p, 0.85, 0.90)));
        c.save();
        c.globalAlpha = insectAmt;
        TREE.bloomSpots.slice(0, 7).forEach((s, i) => {
          if (i % 2) return;
          const a = t * 1.6 + i * 1.4;
          const x = ROOT.x + s.x * TREE_SCALE + Math.cos(a) * 0.018;
          const y = ROOT.y + s.y * TREE_SCALE + Math.sin(a * 1.13) * 0.017;
          c.fillStyle = 'rgba(248, 204, 108, 0.85)';
          c.beginPath();
          c.arc(x, y, 0.0055, 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(255, 241, 193, 0.45)';
          c.beginPath();
          c.ellipse(x - 0.006, y - 0.006, 0.010, 0.004, a, 0, TAU);
          c.fill();
        });
        c.restore();
      }

      // —— 落叶、落果、归土 ——
      this._drawFall(c, p, t);

      // 暗角，镜里才像被什么照见的一小块地方
      const vig = c.createRadialGradient(0, 0, 0.55, 0, 0, 1.01);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.78, 'rgba(0,0,0,0.08)');
      vig.addColorStop(1, 'rgba(0,0,0,0.38)');
      c.fillStyle = vig;
      c.fillRect(-1, -1, 2, 2);

      // 上缘的玻璃高光
      c.save();
      c.globalCompositeOperation = 'screen';
      const glass = c.createLinearGradient(-0.8, -0.8, 0.2, 0.2);
      glass.addColorStop(0, 'rgba(255,255,255,0.16)');
      glass.addColorStop(0.25, 'rgba(255,255,255,0.03)');
      glass.addColorStop(0.5, 'rgba(255,255,255,0)');
      c.fillStyle = glass;
      c.beginPath();
      c.ellipse(-0.18, -0.25, 0.78, 0.62, -0.55, 0, TAU);
      c.fill();
      c.restore();
    }

    _drawVapor(c, p, t) {
      const amt = smooth(ramp(p, 0.008, 0.06)) * (1 - smooth(ramp(p, 0.155, 0.235)));
      if (amt <= 0.01) return;
      c.save();
      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < VAPOR.length; i++) {
        const v = VAPOR[i];
        const u = (t * 0.075 * v.speed + v.phase) % 1;
        const x = v.x + Math.sin(u * 8.2 + v.phase * 9) * 0.045 + u * 0.07;
        const y = 0.53 - u * 0.48;
        const a = amt * v.a * Math.sin(Math.PI * u) * 0.48;
        if (a <= 0.004) continue;
        c.save();
        c.translate(x, y);
        c.rotate(Math.sin(t * 0.35 + i * 1.7) * 0.35);
        c.fillStyle = 'rgba(214,237,232,' + a.toFixed(3) + ')';
        c.beginPath();
        c.ellipse(0, 0, v.r * 0.62, v.r * 1.8, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      c.restore();
    }

    _drawCloud(c, p, t) {
      const amt = smooth(ramp(p, 0.13, 0.27)) * (1 - smooth(ramp(p, 0.44, 0.535)));
      if (amt <= 0.01) return;
      const heavy = smooth(ramp(p, 0.25, 0.34)) * (1 - smooth(ramp(p, 0.44, 0.51)));
      const x = -0.18 + 0.20 * smooth(ramp(p, 0.14, 0.38));
      const y = -0.52 - 0.012 * Math.sin(t * 0.25);
      const blobs = [
        [-0.22, 0.02, 0.16], [-0.08, -0.055, 0.20], [0.085, -0.012, 0.185],
        [0.21, 0.035, 0.14], [0.0, 0.06, 0.18], [-0.27, 0.08, 0.10],
        [0.27, 0.075, 0.085]
      ];
      c.save();
      c.globalAlpha = amt;
      // 云体
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const bx = x + b[0], by = y + b[1], br = b[2];
        const g = c.createRadialGradient(bx - br * 0.18, by - br * 0.28, br * 0.05, bx, by, br * 1.15);
        g.addColorStop(0, 'rgba(238,244,240,0.82)');
        g.addColorStop(0.42, 'rgba(205,217,218,0.54)');
        g.addColorStop(0.8, 'rgba(169,185,188,0.16)');
        g.addColorStop(1, 'rgba(160,175,180,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(bx, by, br * 1.15, 0, TAU);
        c.fill();
      }
      // 雨来时的云腹
      if (heavy > 0.01) {
        const hg = c.createRadialGradient(x + 0.01, y + 0.09, 0.02, x + 0.01, y + 0.07, 0.36);
        hg.addColorStop(0, 'rgba(70,88,95,' + (0.40 * heavy).toFixed(3) + ')');
        hg.addColorStop(0.65, 'rgba(70,88,95,' + (0.17 * heavy).toFixed(3) + ')');
        hg.addColorStop(1, 'rgba(70,88,95,0)');
        c.fillStyle = hg;
        c.beginPath();
        c.ellipse(x + 0.01, y + 0.085, 0.37, 0.16, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    _drawRain(c, p, t) {
      const amt = smooth(ramp(p, 0.305, 0.35)) * (1 - smooth(ramp(p, 0.46, 0.525)));
      if (amt <= 0.01) return;
      c.save();
      c.lineCap = 'round';
      for (let i = 0; i < RAIN.length; i++) {
        const r = RAIN[i];
        const u = ((t * 0.72 * r.speed + r.phase) % 1);
        const x = r.x - u * 0.035;
        const y = -0.30 + u * 0.36;
        const a = amt * r.a * (0.55 + 0.45 * (1 - u));
        c.strokeStyle = 'rgba(209,231,235,' + a.toFixed(3) + ')';
        c.lineWidth = 0.007;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 0.011, y + r.len);
        c.stroke();
      }
      // 落进海里的几圈小漪
      for (let i = 0; i < 5; i++) {
        const u = ((t * 0.5 + i * 0.23) % 1);
        const x = -0.70 + i * 0.12;
        const y = 0.33 + (i % 2) * 0.07;
        c.strokeStyle = 'rgba(215,232,225,' + (amt * (1 - u) * 0.23).toFixed(3) + ')';
        c.lineWidth = 0.005;
        c.beginPath();
        c.ellipse(x, y, 0.017 + u * 0.04, 0.006 + u * 0.012, 0, 0, TAU);
        c.stroke();
      }
      c.restore();
    }

    _drawRiver(c, p, t) {
      const amt = smooth(ramp(p, 0.33, 0.41)) * (1 - smooth(ramp(p, 0.51, 0.62)));
      if (amt <= 0.02) return;
      c.save();
      c.globalAlpha = amt;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(130,186,193,0.45)';
      c.lineWidth = 0.011;
      c.beginPath();
      c.moveTo(0.245, 0.735);
      c.bezierCurveTo(0.18, 0.71, 0.16, 0.65, 0.09, 0.63);
      c.bezierCurveTo(0.025, 0.61, 0.02, 0.58, -0.04, 0.575);
      c.bezierCurveTo(-0.10, 0.57, -0.14, 0.61, -0.22, 0.598);
      c.stroke();
      c.strokeStyle = 'rgba(220,239,236,0.30)';
      c.lineWidth = 0.0045;
      c.beginPath();
      c.moveTo(0.23, 0.724);
      c.bezierCurveTo(0.17, 0.70, 0.15, 0.64, 0.085, 0.62);
      c.stroke();
      // 流光的细线
      const u = (t * 0.13) % 1;
      c.setLineDash([0.03, 0.09]);
      c.lineDashOffset = -u * 0.12;
      c.strokeStyle = 'rgba(220,245,240,0.35)';
      c.lineWidth = 0.006;
      c.beginPath();
      c.moveTo(0.245, 0.735);
      c.bezierCurveTo(0.18, 0.71, 0.16, 0.65, 0.09, 0.63);
      c.bezierCurveTo(0.025, 0.61, 0.02, 0.58, -0.04, 0.575);
      c.bezierCurveTo(-0.10, 0.57, -0.14, 0.61, -0.22, 0.598);
      c.stroke();
      c.restore();
    }

    _drawTree(c, p, t) {
      const g = smooth(ramp(p, 0.465, 0.635));
      if (g <= 0.001) return;
      const fade = 1 - smooth(ramp(p, 0.875, 0.985));
      if (fade <= 0.001) return;

      const autumn = smooth(ramp(p, 0.785, 0.885));
      const leafA = smooth(ramp(p, 0.5, 0.60));
      const bloomAmt = smooth(ramp(p, 0.655, 0.71)) * (1 - smooth(ramp(p, 0.80, 0.85)));
      const fruitAmt = smooth(ramp(p, 0.705, 0.76)) * (1 - smooth(ramp(p, 0.855, 0.925)));

      c.save();
      c.translate(ROOT.x, ROOT.y);
      c.scale(g * TREE_SCALE, g * TREE_SCALE);
      c.globalAlpha *= fade;

      // 干与枝：先暗后亮，两层笔触
      c.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < TREE.branches.length; i++) {
          const b = TREE.branches[i];
          c.strokeStyle = pass === 0 ? '#2a1b12' : 'rgba(142,94,55,0.55)';
          c.lineWidth = pass === 0 ? b.width : b.width * 0.32;
          c.beginPath();
          c.moveTo(b.x0, b.y0);
          c.quadraticCurveTo(b.cx, b.cy, b.x1, b.y1);
          c.stroke();
        }
      }

      // 叶
      for (let i = 0; i < TREE.leaves.length; i++) {
        const l = TREE.leaves[i];
        const green = l.tint < 0.34 ? '#93be62' : (l.tint < 0.68 ? '#71aa58' : '#5a9852');
        const autumnColor = l.tint < 0.5 ? '#cf9e4d' : '#b98140';
        const leafColor = autumn > 0.001 ? mixHex(green, autumnColor, autumn) : green;
        c.save();
        c.translate(l.x, l.y);
        c.rotate(l.ang + Math.sin(t * 0.8 + l.phase) * 0.03);
        c.fillStyle = leafColor;
        c.beginPath();
        c.ellipse(0, 0, l.len * 0.5, l.w * 0.5, 0, 0, TAU);
        c.fill();
        c.strokeStyle = 'rgba(228, 244, 191, 0.27)';
        c.lineWidth = 0.0022;
        c.beginPath();
        c.moveTo(-l.len * 0.34, 0);
        c.lineTo(l.len * 0.34, 0);
        c.stroke();
        c.restore();
      }
      // 花
      if (bloomAmt > 0.01) {
        for (let i = 0; i < TREE.bloomSpots.length; i++) {
          const f = TREE.bloomSpots[i];
          const open = 0.35 + 0.65 * smooth(ramp(p, 0.65, 0.70));
          c.save();
          c.translate(f.x, f.y);
          c.rotate(Math.sin(t * 0.4 + f.phase) * 0.13);
          petal(c, f.size, i % 3 === 0 ? '#f4e5cd' : '#f8ead6', 5, open, bloomAmt);
          c.restore();
        }
      }

      // 果
      if (fruitAmt > 0.01) {
        for (let i = 0; i < TREE.fruitSpots.length; i++) {
          const f = TREE.fruitSpots[i];
          const rr = f.size * (0.55 + 0.45 * fruitAmt);
          c.save();
          c.globalAlpha *= fruitAmt;
          c.translate(f.x, f.y);
          const fg = c.createRadialGradient(-rr * 0.32, -rr * 0.35, rr * 0.05, 0, 0, rr * 1.15);
          const base = i % 2 ? '#d78d51' : '#c9673f';
          fg.addColorStop(0, '#f7cd8d');
          fg.addColorStop(0.32, base);
          fg.addColorStop(1, '#6d3222');
          c.fillStyle = fg;
          c.beginPath();
          c.arc(0, 0, rr, 0, TAU);
          c.fill();
          c.strokeStyle = '#362319';
          c.lineWidth = 0.004;
          c.beginPath();
          c.moveTo(0, -rr * 0.7);
          c.lineTo(0.004, -rr * 1.16);
          c.stroke();
          c.restore();
        }
      }

      c.restore();
    }

    _drawFall(c, p, t) {
      // 落叶
      const leaves = smooth(ramp(p, 0.79, 0.84)) * (1 - smooth(ramp(p, 0.965, 1.0)));
      if (leaves > 0.01) {
        for (let i = 0; i < FALL.length; i++) {
          const f = FALL[i];
          const q = ramp(p, f.start, 0.995);
          if (q <= 0) continue;
          const x = f.x + f.drift * q + Math.sin(q * 5 + f.seed) * 0.045 * q;
          const y = f.y + q * 0.60 + q * q * 0.06;
          const a = (1 - q) * leaves;
          c.save();
          c.globalAlpha = a * 0.9;
          c.translate(x, y);
          c.rotate(f.seed + q * f.spin * 3.3);
          c.fillStyle = mixHex('#ca9a46', '#8d5c32', f.seed % 1);
          c.beginPath();
          c.ellipse(0, 0, f.size, f.size * 0.45, 0, 0, TAU);
          c.fill();
          c.restore();
        }
      }

      // 落果
      const fruitFade = smooth(ramp(p, 0.79, 0.84)) * (1 - smooth(ramp(p, 0.94, 0.98)));
      if (fruitFade > 0.01) {
        const q = ramp(p, 0.835, 0.97);
        for (let i = 0; i < 3; i++) {
          const x = 0.26 + i * 0.055 + Math.sin(q * 4 + i) * 0.015 * q;
          const y = 0.20 + i * 0.052 + q * q * 0.52;
          const rr = 0.028 - i * 0.003;
          c.save();
          c.globalAlpha = fruitFade * (1 - q * 0.9);
          c.fillStyle = i === 0 ? '#cb713f' : '#b8643d';
          c.beginPath();
          c.arc(x, y, rr * (1 - q * 0.55), 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(255,224,163,0.32)';
          c.beginPath();
          c.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.25, 0, TAU);
          c.fill();
          c.restore();
        }
      }

      // 种子落下
      const seedQ = ramp(p, 0.855, 0.985);
      if (seedQ > 0) {
        for (let i = 0; i < SEEDS.length; i++) {
          const s = SEEDS[i];
          const q = ramp(p, s.start, 0.992);
          if (q <= 0) continue;
          const x = s.x + s.drift * q + Math.sin(q * 5 + s.seed) * 0.02;
          const y = s.y + q * 0.50;
          c.save();
          c.globalAlpha = (1 - q) * 0.95;
          c.translate(x, y);
          c.rotate(s.seed + q * 2.2);
          c.fillStyle = '#b58c56';
          c.beginPath();
          c.ellipse(0, 0, s.size, s.size * 0.58, 0, 0, TAU);
          c.fill();
          c.restore();
        }
      }

      // 归土：几点温绿的光渗进根边
      const decay = smooth(ramp(p, 0.86, 0.92)) * (1 - smooth(ramp(p, 0.985, 1.0)));
      if (decay > 0.01) {
        c.save();
        c.globalCompositeOperation = 'screen';
        for (let i = 0; i < 16; i++) {
          const a = i * 2.4 + t * 0.25;
          const rr = 0.03 + (i % 5) * 0.05;
          const x = ROOT.x + Math.cos(a) * rr;
          const y = ROOT.y + 0.07 + Math.sin(a * 1.3) * 0.10;
          const al = decay * (0.12 + 0.12 * Math.sin(t * 1.2 + i));
          c.fillStyle = 'rgba(176,201,116,' + Math.max(0, al).toFixed(3) + ')';
          c.beginPath();
          c.arc(x, y, 0.008 + (i % 3) * 0.004, 0, TAU);
          c.fill();
        }
        c.restore();
      }
    }
  }

  window.TiandiV4Life = TiandiV4Life;
})();

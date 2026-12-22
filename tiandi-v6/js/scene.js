/*
 * 《观天地》 · 缘起 · 天地 v6 · 沸
 * ------------------------------------------------------------
 * 天地是一锅正开的水。地球是一颗烧透的墨色水珠。
 * 万物从表面鼓起，像泡；泡破，水珠落回，汽升上天。
 *
 * 一颗悬着的黑水珠；整颗都是锅里的液面。
 * 没有山、没有树的位置；树、鹿、人都是泡里一瞬的形。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V6_DATA;
  const TAU = Math.PI * 2;
  const rand = Math.random;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function range(a, b) { return a + rand() * (b - a); }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  function mulberry32(a) {
    a |= 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ============================================================
     地球的舞台：一颗会被烧开的黑水珠
     ============================================================ */

  function computeLayout(w, h) {
    const short = h < 480;
    const tall = !short && w / h < 1.15;
    const mode = short ? 'short' : tall ? 'tall' : 'wide';

    let R, cy;
    if (mode === 'wide') {
      R = Math.min(w * 0.33, h * 0.39);
      cy = h * 0.51;
    } else if (mode === 'tall') {
      R = Math.min(w * 0.46, h * 0.26);
      cy = h * 0.535;
    } else {
      R = Math.min(w * 0.22, h * 0.34);
      cy = h * 0.475;
    }
    const cx = w * 0.5;

    let target;
    if (mode === 'wide') target = Math.round(clamp(R / 22, 9, 16));
    else if (mode === 'tall') target = Math.round(clamp(R / 24, 7, 10));
    else target = Math.round(clamp(R / 19, 5, 8));

    return {
      w: w, h: h, mode: mode,
      cx: cx, cy: cy, R: R,
      targetBubbles: target,
      bubbleScale: mode === 'short' ? 0.72 : R < 210 ? 0.88 : 1
    };
  }

  /* ============================================================
     十种泡里形。都在半径 1 的圆里，以 0,0 为中心。
     它们是一闪而过的白影，不是精雕的像。
     ============================================================ */

  function drawFormMoss(ctx) {
    const domes = [[-0.45, 0.42, 0.17, 0.13], [-0.23, 0.39, 0.2, 0.15], [0.03, 0.42, 0.18, 0.13], [0.28, 0.4, 0.19, 0.14], [0.49, 0.43, 0.14, 0.1]];
    domes.forEach(function (d) {
      ctx.beginPath();
      ctx.ellipse(d[0], d[1], d[2], d[3], 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fill();
    });
    for (let i = 0; i < 7; i++) {
      const x = -0.45 + i * 0.15;
      const y = -0.18 - (i % 3) * 0.09;
      ctx.beginPath();
      ctx.arc(x, y, 0.033, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y + 0.035);
      ctx.lineTo(x, 0.26);
      ctx.stroke();
    }
  }

  function drawFormGrass(ctx) {
    ctx.lineWidth = 0.05;
    for (let i = 0; i < 7; i++) {
      const x = -0.5 + i * 0.165;
      const tipX = x + (i - 3) * 0.075;
      const tipY = -0.56 - (i % 3) * 0.07;
      ctx.beginPath();
      ctx.moveTo(x, 0.55);
      ctx.quadraticCurveTo(x + (i - 3) * 0.05, 0.08, tipX, tipY);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.ellipse(tipX, tipY - 0.06, 0.045, 0.085, 0.22 * (i - 3), 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawFormFlower(ctx) {
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.moveTo(0.02, 0.54);
    ctx.bezierCurveTo(-0.06, 0.28, 0.07, 0.06, 0.01, -0.14);
    ctx.stroke();

    // leaves
    ctx.beginPath();
    ctx.moveTo(-0.02, 0.3);
    ctx.bezierCurveTo(-0.23, 0.22, -0.34, 0.08, -0.33, -0.02);
    ctx.bezierCurveTo(-0.14, 0.0, -0.04, 0.13, -0.02, 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.05, 0.38);
    ctx.bezierCurveTo(0.23, 0.3, 0.34, 0.16, 0.34, 0.07);
    ctx.bezierCurveTo(0.16, 0.09, 0.06, 0.21, 0.05, 0.38);
    ctx.fill();

    // flower
    const hx = 0.0, hy = -0.24, r = 0.145;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(i * TAU / 6 + 0.15);
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.05, r * 0.53, r * 1.02, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(5,17,15,0.68)';
    ctx.beginPath();
    ctx.arc(hx, hy, r * 0.36, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(252,242,215,0.88)';
  }

  function drawFormTree(ctx) {
    // trunk
    ctx.beginPath();
    ctx.moveTo(-0.065, 0.56);
    ctx.quadraticCurveTo(-0.045, 0.28, -0.02, 0.05);
    ctx.lineTo(0.025, 0.05);
    ctx.quadraticCurveTo(0.05, 0.3, 0.06, 0.56);
    ctx.closePath();
    ctx.fill();

    // branches
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(0.0, 0.1);
    ctx.quadraticCurveTo(-0.13, -0.04, -0.31, -0.21);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.01, 0.1);
    ctx.quadraticCurveTo(0.15, -0.03, 0.3, -0.23);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.0, -0.02);
    ctx.lineTo(0.01, -0.24);
    ctx.stroke();

    // canopy
    const clumps = [
      [-0.25, -0.35, 0.25, 0.19],
      [0.25, -0.38, 0.26, 0.2],
      [0.01, -0.5, 0.27, 0.16],
      [-0.02, -0.3, 0.25, 0.17]
    ];
    clumps.forEach(function (c) {
      ctx.beginPath();
      ctx.ellipse(c[0], c[1], c[2], c[3], 0, 0, TAU);
      ctx.fill();
    });
    // a few leaf tips
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + i * Math.PI / 6;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 0.41, -0.48 + Math.sin(a) * 0.28, 0.065, 0.035, a, 0, TAU);
      ctx.fill();
    }
  }

  function drawFormMushroom(ctx) {
    const stems = [[-0.25, 0.52, -0.27, -0.03, 0.075], [0.11, 0.48, 0.13, -0.22, 0.06], [0.36, 0.5, 0.39, 0.04, 0.05]];
    stems.forEach(function (s) {
      ctx.lineWidth = s[4];
      ctx.beginPath();
      ctx.moveTo(s[0], s[1]);
      ctx.quadraticCurveTo(s[0] - 0.03, 0.2, s[2], s[3] + 0.1);
      ctx.stroke();
    });
    ctx.beginPath(); ctx.ellipse(-0.27, -0.09, 0.27, 0.17, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.13, -0.32, 0.2, 0.125, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.39, 0.0, 0.15, 0.095, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(6,18,15,0.5)';
    ctx.beginPath(); ctx.ellipse(-0.27, -0.065, 0.19, 0.035, 0, 0, Math.PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.13, -0.3, 0.14, 0.025, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(253,245,222,0.88)';
  }

  function drawFormFish(ctx) {
    // tail
    ctx.beginPath();
    ctx.moveTo(-0.4, 0.0);
    ctx.lineTo(-0.67, -0.26);
    ctx.quadraticCurveTo(-0.57, 0.0, -0.67, 0.26);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.beginPath();
    ctx.moveTo(0.54, 0.0);
    ctx.bezierCurveTo(0.28, -0.3, -0.18, -0.29, -0.48, 0.0);
    ctx.bezierCurveTo(-0.18, 0.29, 0.28, 0.3, 0.54, 0.0);
    ctx.closePath();
    ctx.fill();
    // dorsal fin
    ctx.beginPath();
    ctx.moveTo(-0.06, -0.25);
    ctx.quadraticCurveTo(0.02, -0.47, 0.22, -0.23);
    ctx.closePath();
    ctx.fill();
    // gill
    ctx.lineWidth = 0.028;
    ctx.beginPath();
    ctx.moveTo(0.16, -0.17);
    ctx.quadraticCurveTo(0.02, 0.0, 0.16, 0.17);
    ctx.stroke();
    // eye
    ctx.fillStyle = 'rgba(5,17,15,0.76)';
    ctx.beginPath(); ctx.arc(0.34, -0.065, 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(253,245,222,0.88)';
  }

  function drawFormButterfly(ctx) {
    // body
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(0, -0.26);
    ctx.lineTo(0, 0.32);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -0.3, 0.07, 0, TAU); ctx.fill();

    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      // upper wing
      ctx.beginPath();
      ctx.moveTo(0.025, -0.1);
      ctx.bezierCurveTo(0.2, -0.58, 0.66, -0.46, 0.6, -0.08);
      ctx.bezierCurveTo(0.5, 0.07, 0.18, 0.05, 0.025, 0.015);
      ctx.closePath();
      ctx.fill();
      // lower wing
      ctx.beginPath();
      ctx.moveTo(0.025, 0.025);
      ctx.bezierCurveTo(0.27, 0.07, 0.43, 0.26, 0.34, 0.38);
      ctx.bezierCurveTo(0.19, 0.4, 0.08, 0.2, 0.025, 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 0.034;
      ctx.beginPath();
      ctx.moveTo(0.07, -0.26);
      ctx.quadraticCurveTo(0.22, -0.48, 0.28, -0.55);
      ctx.stroke();
      // cut out a small eye-spot with dark color
      ctx.fillStyle = 'rgba(6,18,15,0.7)';
      ctx.beginPath(); ctx.arc(0.37, -0.2, 0.045, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(253,245,222,0.88)';
      ctx.restore();
    }
  }

  function drawFormBird(ctx) {
    // tail
    ctx.beginPath();
    ctx.moveTo(-0.13, 0.04);
    ctx.lineTo(-0.6, -0.17);
    ctx.quadraticCurveTo(-0.43, 0, -0.62, 0.18);
    ctx.lineTo(-0.12, 0.06);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.25, 0.1, 0, 0, TAU);
    ctx.fill();
    // head and beak
    ctx.beginPath(); ctx.arc(0.25, -0.04, 0.075, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.3, -0.07);
    ctx.lineTo(0.48, -0.035);
    ctx.lineTo(0.3, -0.01);
    ctx.closePath();
    ctx.fill();
    // wings
    ctx.beginPath();
    ctx.moveTo(-0.05, -0.03);
    ctx.bezierCurveTo(-0.22, -0.32, -0.14, -0.55, -0.04, -0.64);
    ctx.bezierCurveTo(0.15, -0.43, 0.22, -0.22, 0.16, -0.04);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.05, 0.03);
    ctx.bezierCurveTo(-0.2, 0.3, -0.13, 0.52, -0.03, 0.61);
    ctx.bezierCurveTo(0.14, 0.41, 0.2, 0.22, 0.16, 0.04);
    ctx.closePath();
    ctx.fill();
  }

  function drawFormDeer(ctx) {
    // legs (four; two pairs)
    ctx.lineWidth = 0.055;
    [-0.22, -0.11, 0.19, 0.3].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x, 0.22);
      ctx.quadraticCurveTo(x + 0.025, 0.42, x + 0.015, 0.61);
      ctx.stroke();
    });
    // body
    ctx.beginPath();
    ctx.ellipse(0.03, 0.16, 0.34, 0.17, -0.06, 0, TAU);
    ctx.fill();
    // neck (to the left)
    ctx.beginPath();
    ctx.moveTo(-0.17, 0.1);
    ctx.quadraticCurveTo(-0.32, -0.02, -0.38, -0.2);
    ctx.lineTo(-0.32, -0.28);
    ctx.quadraticCurveTo(-0.2, -0.12, -0.04, -0.04);
    ctx.closePath();
    ctx.fill();
    // head
    ctx.beginPath();
    ctx.ellipse(-0.44, -0.24, 0.102, 0.067, -0.18, 0, TAU);
    ctx.fill();
    // muzzle
    ctx.beginPath();
    ctx.ellipse(-0.52, -0.2, 0.045, 0.032, -0.1, 0, TAU);
    ctx.fill();
    // ear
    ctx.beginPath();
    ctx.ellipse(-0.37, -0.31, 0.035, 0.07, 0.5, 0, TAU);
    ctx.fill();
    // antlers
    ctx.lineWidth = 0.032;
    const antlers = [
      [-0.42, -0.3, -0.5, -0.48],
      [-0.5, -0.48, -0.61, -0.43],
      [-0.48, -0.42, -0.43, -0.53],
      [-0.39, -0.3, -0.32, -0.48],
      [-0.32, -0.48, -0.22, -0.42],
      [-0.34, -0.42, -0.37, -0.54]
    ];
    antlers.forEach(function (a) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(a[2], a[3]);
      ctx.stroke();
    });
    // tail
    ctx.beginPath();
    ctx.ellipse(0.33, 0.1, 0.05, 0.035, 0.5, 0, TAU);
    ctx.fill();
    // eye
    ctx.fillStyle = 'rgba(5,17,15,0.72)';
    ctx.beginPath(); ctx.arc(-0.45, -0.245, 0.022, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(253,245,222,0.88)';
  }

  function drawFormHuman(ctx) {
    // head
    ctx.beginPath(); ctx.arc(0, -0.34, 0.13, 0, TAU); ctx.fill();
    // hair / knot
    ctx.beginPath(); ctx.arc(0, -0.48, 0.05, 0, TAU); ctx.fill();
    // neck
    ctx.beginPath();
    ctx.moveTo(-0.055, -0.24);
    ctx.lineTo(-0.05, -0.14);
    ctx.lineTo(0.05, -0.14);
    ctx.lineTo(0.055, -0.24);
    ctx.closePath();
    ctx.fill();
    // robe
    ctx.beginPath();
    ctx.moveTo(-0.085, -0.16);
    ctx.quadraticCurveTo(-0.22, -0.11, -0.25, 0.08);
    ctx.quadraticCurveTo(-0.28, 0.32, -0.34, 0.54);
    ctx.quadraticCurveTo(0, 0.61, 0.34, 0.54);
    ctx.quadraticCurveTo(0.28, 0.32, 0.25, 0.08);
    ctx.quadraticCurveTo(0.22, -0.11, 0.085, -0.16);
    ctx.closePath();
    ctx.fill();
    // arms
    ctx.lineWidth = 0.075;
    ctx.beginPath();
    ctx.moveTo(-0.18, -0.08);
    ctx.quadraticCurveTo(-0.3, 0.12, -0.34, 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.18, -0.08);
    ctx.quadraticCurveTo(0.29, 0.12, 0.34, 0.28);
    ctx.stroke();
    // staff
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(0.38, -0.22);
    ctx.quadraticCurveTo(0.4, 0.16, 0.42, 0.57);
    ctx.stroke();
    // feet
    ctx.beginPath(); ctx.ellipse(-0.12, 0.58, 0.1, 0.045, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.12, 0.58, 0.1, 0.045, 0, 0, TAU); ctx.fill();
    // sash
    ctx.strokeStyle = 'rgba(7,20,17,0.55)';
    ctx.lineWidth = 0.034;
    ctx.beginPath();
    ctx.moveTo(-0.2, 0.18);
    ctx.quadraticCurveTo(0, 0.24, 0.2, 0.18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,249,231,0.88)';
  }

  const FORM_DRAW = {
    moss: drawFormMoss, grass: drawFormGrass, flower: drawFormFlower, tree: drawFormTree,
    mushroom: drawFormMushroom, fish: drawFormFish, butterfly: drawFormButterfly,
    bird: drawFormBird, deer: drawFormDeer, human: drawFormHuman
  };

  function drawForm(ctx, kind) {
    const fn = FORM_DRAW[kind];
    if (!fn) return;
    ctx.fillStyle = 'rgba(255,248,229,0.86)';
    ctx.strokeStyle = 'rgba(255,249,231,0.9)';
    ctx.lineWidth = 0.035;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    fn(ctx);
  }

  /* ============================================================
     沸：把一颗地球画成一锅正在开的水
     ============================================================ */

  class V6Field {
    constructor(canvas, opts) {
      opts = opts || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts;
      this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : null;

      this.w = 0; this.h = 0; this.dpr = 1;
      this.layout = null;
      this.started = false;
      this.paused = true;
      this.time = 0;

      this.lifeBubbles = [];
      this.micro = [];
      this.vaporSeeds = [];
      this.drops = [];
      this.steam = [];
      this.popRings = [];
      this.ripples = [];
      this.embers = [];
      this.nextId = 1;
      this.nextSpawnAt = 0;
      this._last = 0;
      this._raf = 0;

      this._rng = mulberry32((Date.now() ^ Math.floor(rand() * 0x7fffffff)) >>> 0);
      this._tick = this._tick.bind(this);

      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      this.resize();
      this._raf = requestAnimationFrame(this._tick);
    }

    /* —————————— 尺寸 / 底图 —————————— */

    resize() {
      const cw = this.canvas.clientWidth || window.innerWidth || 1;
      const ch = this.canvas.clientHeight || window.innerHeight || 1;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cw === this.w && ch === this.h && dpr === this.dpr) return;

      const oldR = this.layout ? this.layout.R : 0;
      const oldW = this.w, oldH = this.h;
      this.w = cw; this.h = ch; this.dpr = dpr;
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.bgCanvas.width = Math.round(cw * dpr);
      this.bgCanvas.height = Math.round(ch * dpr);

      const L = computeLayout(cw, ch);
      this.layout = L;
      if (this.started && this.lifeBubbles.length > L.targetBubbles + 2) {
        this.lifeBubbles.length = L.targetBubbles + 2;
      }

      // 画面坐标的瞬态物，换个尺寸就算了；泡的坐标是归一化的，留下。
      this.drops = [];
      this.steam = [];
      this.popRings = [];
      this.ripples = [];

      this._buildBackground();
      if (!this.micro.length || Math.abs(oldR - L.R) > 0.7) this._buildMicro();
      this._buildVaporSeeds();
      this._buildEmbers();
      this._draw();
    }

    _buildBackground() {
      const L = this.layout, c = this.bgCtx, w = L.w, h = L.h, cx = L.cx, cy = L.cy, R = L.R;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      let g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#070505');
      g.addColorStop(0.45, '#0c0706');
      g.addColorStop(1, '#130908');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      // heat behind the drop
      g = c.createRadialGradient(cx, cy + R * 0.55, 0, cx, cy + R * 0.42, R * 2.2);
      g.addColorStop(0, 'rgba(164, 62, 34, 0.34)');
      g.addColorStop(0.29, 'rgba(111, 39, 23, 0.19)');
      g.addColorStop(0.63, 'rgba(60, 24, 17, 0.06)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      g = c.createRadialGradient(cx - R * 0.6, cy - R * 0.7, 0, cx - R * 0.6, cy - R * 0.7, R * 2.2);
      g.addColorStop(0, 'rgba(54, 84, 77, 0.09)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      // tiny distant ash / sparks
      const rnd = mulberry32(87331);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w, y = rnd() * h;
        const r = 0.35 + Math.pow(rnd(), 2.2) * 1.1;
        const a = 0.08 + rnd() * 0.28;
        c.fillStyle = rnd() < 0.35 ? `rgba(228, 162, 104, ${a})` : `rgba(219, 213, 186, ${a * 0.7})`;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }

      // aura around the water drop
      g = c.createRadialGradient(cx, cy, R * 0.86, cx, cy, R * 1.25);
      g.addColorStop(0, 'rgba(228, 151, 91, 0.16)');
      g.addColorStop(0.42, 'rgba(202, 97, 55, 0.07)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, R * 1.25, 0, TAU); c.fill();

      // the globe
      g = c.createRadialGradient(cx - R * 0.36, cy - R * 0.42, R * 0.03, cx, cy, R * 1.12);
      g.addColorStop(0, '#365e54');
      g.addColorStop(0.25, '#1c3731');
      g.addColorStop(0.58, '#0b1a17');
      g.addColorStop(0.86, '#040c0b');
      g.addColorStop(1, '#020505');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();

      c.save();
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();

      // heat from below, seen through the liquid
      g = c.createRadialGradient(cx, cy + R * 0.82, R * 0.02, cx, cy + R * 0.58, R * 0.95);
      g.addColorStop(0, 'rgba(203, 94, 50, 0.44)');
      g.addColorStop(0.3, 'rgba(151, 57, 30, 0.23)');
      g.addColorStop(0.68, 'rgba(85, 31, 19, 0.07)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(cx - R, cy - R, R * 2, R * 2);

      // cool highlight, upper left
      g = c.createRadialGradient(cx - R * 0.45, cy - R * 0.47, 0, cx - R * 0.45, cy - R * 0.47, R * 0.82);
      g.addColorStop(0, 'rgba(173, 208, 192, 0.16)');
      g.addColorStop(0.55, 'rgba(90, 133, 120, 0.04)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();

      // static, very quiet deep currents
      c.lineWidth = R * 0.08;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(191, 222, 207, 0.035)';
      c.beginPath(); c.arc(cx - R * 0.1, cy + R * 0.12, R * 0.78, -2.75, -0.6); c.stroke();
      c.strokeStyle = 'rgba(220, 142, 93, 0.035)';
      c.beginPath(); c.arc(cx + R * 0.3, cy - R * 0.12, R * 0.56, 0.4, 2.4); c.stroke();
      c.strokeStyle = 'rgba(190, 218, 202, 0.03)';
      c.beginPath(); c.arc(cx + R * 0.05, cy + R * 0.28, R * 0.65, 2.3, 3.8); c.stroke();
      c.restore();

      // rim
      g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      g.addColorStop(0, 'rgba(210, 234, 219, 0.62)');
      g.addColorStop(0.28, 'rgba(142, 193, 177, 0.27)');
      g.addColorStop(0.58, 'rgba(200, 165, 117, 0.23)');
      g.addColorStop(0.84, 'rgba(238, 172, 110, 0.6)');
      g.addColorStop(1, 'rgba(255, 215, 163, 0.65)');
      c.save();
      c.strokeStyle = g;
      c.lineWidth = Math.max(1.4, R * 0.006);
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.2;
      c.lineWidth = Math.max(5, R * 0.035);
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      c.restore();
    }

    _buildMicro() {
      const L = this.layout, R = L.R;
      const rnd = mulberry32(72771);
      const count = Math.round(clamp(R * R / 760, 45, 150));
      this.micro = [];
      for (let i = 0; i < count; i++) {
        const a = rnd() * TAU;
        const rad = Math.sqrt(rnd()) * R * 0.94;
        this.micro.push({
          u: Math.cos(a) * rad / R,
          v: Math.sin(a) * rad / R,
          r: 0.0045 + Math.pow(rnd(), 2.2) * 0.032,
          speed: 0.38 + rnd() * 0.75,
          phase: rnd(),
          warm: rnd() < 0.16,
          alpha: 0.26 + rnd() * 0.42,
          drift: 0.05 + rnd() * 0.14,
          wobble: rnd() * TAU
        });
      }
    }

    _buildVaporSeeds() {
      const rnd = mulberry32(91883);
      this.vaporSeeds = [];
      for (let i = 0; i < 15; i++) {
        this.vaporSeeds.push({
          u: (rnd() - 0.5) * 1.5,
          v: 0.76 + rnd() * 0.4,
          phase: rnd(),
          speed: 0.035 + rnd() * 0.04,
          sway: (rnd() - 0.5) * 0.2,
          size: 0.008 + rnd() * 0.012
        });
      }
    }

    _buildEmbers() {
      const rnd = mulberry32(55119);
      this.embers = [];
      for (let i = 0; i < 22; i++) {
        this.embers.push({
          u: (rnd() - 0.5) * 2.4,
          v: (rnd() - 0.5) * 2.5,
          phase: rnd(),
          speed: 0.012 + rnd() * 0.02,
          size: 0.6 + rnd() * 1.6,
          warm: rnd() < 0.8
        });
      }
    }

    /* —————————— 开始 / 暂歇 —————————— */

    begin() {
      if (this.started) return;
      this.started = true;
      this.time = 0;
      this._seedBubbles();
    }

    setPaused(v) { this.paused = !!v; }

    _seedBubbles() {
      this.lifeBubbles = [];
      this.drops = [];
      this.steam = [];
      this.popRings = [];
      this.ripples = [];
      const L = this.layout;
      const target = L.targetBubbles;
      const first = DATA.firstOrder;

      for (let i = 0; i < target; i++) {
        const kind = i < first.length ? first[i] : this._chooseKind();
        // 开场先把十种形都留在锅里；它们会在一两息之后陆续破开。
        const ageFrac = 0.12 + this._rng() * 0.3;
        this._spawnLife(kind, { ageFrac: ageFrac });
      }
      // 初始摆位若太挤，少几个也不让画面空；补些小泡。
      let guard = 0;
      while (this.lifeBubbles.length < Math.max(4, Math.floor(target * 0.7)) && guard++ < 30) {
        this._spawnLife(this._chooseKind(), { ageFrac: 0.16 + this._rng() * 0.3 });
      }
      this.nextSpawnAt = 0.35;
    }

    _chooseKind() {
      const ids = Object.keys(DATA.species);
      let total = 0;
      ids.forEach(function (id) { total += DATA.species[id].weight; });
      let pick = this._rng() * total;
      for (let i = 0; i < ids.length; i++) {
        pick -= DATA.species[ids[i]].weight;
        if (pick <= 0) return ids[i];
      }
      return ids[ids.length - 1];
    }

    _findSpot(rNorm) {
      const L = this.layout;
      const rr = rNorm * L.bubbleScale;
      let best = null, bestScore = -1;
      for (let k = 0; k < 34; k++) {
        const a = this._rng() * TAU;
        const limit = Math.sqrt(this._rng()) * 0.8;
        const u = Math.cos(a) * limit, v = Math.sin(a) * limit;
        if (Math.hypot(u, v) + rr * 0.95 > 0.99) continue;
        let minGap = Infinity;
        for (let i = 0; i < this.lifeBubbles.length; i++) {
          const b = this.lifeBubbles[i];
          const d = Math.hypot(u - b.u, v - b.v) - (rr + b.rNorm * L.bubbleScale) * 0.59;
          if (d < minGap) minGap = d;
        }
        if (minGap < 0) {
          if (minGap > bestScore) { bestScore = minGap; best = { u: u, v: v }; }
        } else {
          return { u: u, v: v };
        }
      }
      return best || { u: 0, v: 0 };
    }

    _spawnLife(kind, opts) {
      opts = opts || {};
      const sp = DATA.species[kind];
      if (!sp) return null;
      const grow = opts.grow != null ? opts.grow : range(0.8, 2.1);
      const hold = opts.hold != null ? opts.hold : range(0.8, 3.4);
      const life = {
        id: this.nextId++, kind: kind,
        rNorm: sp.size * range(0.88, 1.1),
        grow: grow, hold: hold, total: grow + hold,
        age: 0, seed: Math.floor(this._rng() * 0x7fffffff),
        phase: this._rng() * TAU,
        u: 0, v: 0, dead: false
      };
      if (opts.u != null && opts.v != null) {
        const L = this.layout;
        let u = opts.u, v = opts.v;
        const d = Math.hypot(u, v);
        const lim = Math.max(0, 0.93 - life.rNorm * this.layout.bubbleScale * 0.95);
        if (d > lim) { u *= lim / d; v *= lim / d; }
        life.u = u; life.v = v;
      } else {
        const p = this._findSpot(life.rNorm);
        life.u = p.u; life.v = p.v;
      }
      if (opts.ageFrac != null) life.age = life.total * clamp(opts.ageFrac, 0, 0.97);
      this.lifeBubbles.push(life);
      return life;
    }

    /* —————————— 鼓一息 —————————— */

    isInsideGlobe(x, y) {
      const L = this.layout;
      return Math.hypot(x - L.cx, y - L.cy) <= L.R * 0.99;
    }

    stirAt(x, y) {
      const L = this.layout;
      if (!L) return false;
      const dx = x - L.cx, dy = y - L.cy;
      if (Math.hypot(dx, dy) > L.R) return false;

      const u = dx / L.R, v = dy / L.R;
      this._stirAtNorm(u, v, 1);
      return true;
    }

    stirRandom() {
      const L = this.layout;
      const a = rand() * TAU, rad = Math.sqrt(rand()) * 0.68;
      this._stirAtNorm(Math.cos(a) * rad, Math.sin(a) * rad, 1.25);
    }

    _stirAtNorm(u, v, power) {
      const L = this.layout, R = L.R;
      const x = L.cx + u * R, y = L.cy + v * R;

      this.ripples.push({ x: x, y: y, r: R * 0.035, grow: R * 0.13, age: 0, life: 0.75 });
      this.popRings.push({ x: x, y: y, r: R * 0.022, grow: R * 0.16, age: 0, life: 0.4 });

      // little spray thrown up by the touch
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (rand() - 0.5) * 2.6;
        const s = R * (0.22 + rand() * 0.42);
        this.drops.push({
          x: x + Math.cos(a) * R * 0.02, y: y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: clamp(R * (0.004 + rand() * 0.006), 1.1, 3.4),
          age: 0, life: 0.5 + rand() * 0.7,
          color: rand() < 0.6 ? '#f4e7c9' : '#d6e8dc'
        });
      }
      this._addSteam(x, y, 2);

      // A couple of forms push up near the touch.
      const n = rand() < 0.35 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, rr = rand() * 0.09;
        this._spawnLife(this._chooseKind(), { u: u + Math.cos(a) * rr, v: v + Math.sin(a) * rr, grow: range(0.6, 1.25), hold: range(0.8, 2.1) });
      }
      if (this.lifeBubbles.length > L.targetBubbles + 4) {
        // keep the poke to a surge, not a new steady state
        this.lifeBubbles.splice(0, this.lifeBubbles.length - (L.targetBubbles + 4));
      }
    }

    advance(seconds) {
      if (!this.started || !(seconds > 0)) return;
      let remain = seconds;
      while (remain > 0.0001) {
        const dt = Math.min(0.04, remain);
        this._simulate(dt);
        remain -= dt;
      }
      this._draw();
    }

    /* —————————— 每一瞬 —————————— */

    _tick(now) {
      const t = now / 1000;
      let dt = this._last ? t - this._last : 0;
      this._last = t;
      dt = clamp(dt, 0, 0.05);
      if (this.started && !this.paused) this._simulate(dt);
      this._draw();
      this._raf = requestAnimationFrame(this._tick);
    }

    _simulate(dt) {
      this.time += dt;
      const L = this.layout;
      if (!L) return;
      const R = L.R;

      // life bubbles: inflate, pop
      for (let i = this.lifeBubbles.length - 1; i >= 0; i--) {
        const b = this.lifeBubbles[i];
        b.age += dt;
        if (b.age >= b.total) {
          this._popLife(b);
          this.lifeBubbles.splice(i, 1);
        }
      }

      // refill the pot quickly: a boil cannot wait for one bubble every second.
      if (this.lifeBubbles.length < L.targetBubbles) {
        if (this.time >= this.nextSpawnAt) {
          this._spawnLife(this._chooseKind(), {});
          this.nextSpawnAt = this.time + range(0.05, 0.14);
        }
      } else if (this.nextSpawnAt < this.time + 0.12) {
        this.nextSpawnAt = this.time + 0.12;
      }

      // drops: thrown up, then fall
      const gravity = R * 1.4;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const p = this.drops[i];
        p.age += dt;
        p.vy += gravity * dt;
        p.vx *= (1 - Math.min(0.9, 0.5 * dt));
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.age >= p.life || p.y > L.h + 20) {
          if (this.isInsideGlobe(p.x, p.y)) this._addRipple(p.x, p.y, p.r);
          this.drops.splice(i, 1);
        }
      }

      // steam from pops
      for (let i = this.steam.length - 1; i >= 0; i--) {
        const s = this.steam[i];
        s.age += dt;
        s.x += Math.sin(s.age * 2.2 + s.phase) * R * 0.035 * dt;
        s.y -= s.rise * dt;
        if (s.age >= s.life) this.steam.splice(i, 1);
      }

      // rings and ripples
      for (let i = this.popRings.length - 1; i >= 0; i--) {
        const r = this.popRings[i]; r.age += dt;
        if (r.age >= r.life) this.popRings.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i]; r.age += dt;
        if (r.age >= r.life) this.ripples.splice(i, 1);
      }
    }

    _bubbleState(b) {
      const g = clamp(b.age / b.grow, 0, 1);
      const grow = easeOutCubic(g);
      const lead = clamp(1 - (b.total - b.age) / 0.34, 0, 1);
      const scale = (0.1 + 0.9 * grow) * (1 + 0.075 * lead);
      return {
        g: g,
        grow: grow,
        lead: lead,
        r: b.rNorm * this.layout.bubbleScale * this.layout.R * scale,
        alpha: clamp(g * 2.2, 0, 1) * (1 - 0.2 * lead)
      };
    }

    _bubbleCenter(b, grow) {
      const L = this.layout, R = L.R;
      const k = 1 + 0.065 * (grow == null ? easeOutCubic(clamp(b.age / b.grow, 0, 1)) : grow);
      return { x: L.cx + b.u * R * k, y: L.cy + b.v * R * k };
    }

    _popLife(b) {
      const st = this._bubbleState(b);
      if (st.r < 1) return;
      const c = this._bubbleCenter(b), R = this.layout.R;
      this.popRings.push({ x: c.x, y: c.y, r: st.r * 0.93, grow: st.r * 0.55 + R * 0.02, age: 0, life: 0.34 });

      const n = Math.round(clamp(3 + st.r * 0.13, 3, 15));
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (rand() - 0.5) * 2.5;
        const sp = R * (0.28 + rand() * 0.72);
        this.drops.push({
          x: c.x + (rand() - 0.5) * st.r * 0.5,
          y: c.y + (rand() - 0.5) * st.r * 0.4,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: clamp(R * (0.004 + rand() * 0.007), 1, 3.4),
          age: 0, life: 0.7 + rand() * 1.2,
          color: rand() < 0.45 ? '#f4e7c9' : (rand() < 0.7 ? '#d6e8dc' : '#d9aa70')
        });
      }
      this._addSteam(c.x, c.y, n > 7 ? 4 : 2);
      this._burstMotes(c.x, c.y, st.r, n);
      if (this.onEvent) this.onEvent('pop', b);
    }

    _burstMotes(x, y, r, n) {
      for (let i = 0; i < Math.min(8, n + 2); i++) {
        const a = rand() * TAU;
        const rr = Math.sqrt(rand()) * r * 0.78;
        this.drops.push({
          x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr,
          vx: Math.cos(a) * rand() * this.layout.R * 0.22,
          vy: -rand() * this.layout.R * 0.12,
          r: clamp(this.layout.R * 0.0035 * (0.6 + rand()), 0.7, 2.4),
          age: 0, life: 0.45 + rand() * 0.65,
          color: '#efe2c5'
        });
      }
    }

    _addSteam(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.steam.push({
          x: x + (rand() - 0.5) * 8, y: y + (rand() - 0.5) * 6,
          age: 0,
          life: 1.6 + rand() * 1.8,
          rise: this.layout.R * (0.05 + rand() * 0.08),
          size: Math.max(1, this.layout.R * (0.008 + rand() * 0.012)),
          phase: rand() * TAU,
          alpha: 0.1 + rand() * 0.09
        });
      }
    }

    _addRipple(x, y, r) {
      this.ripples.push({
        x: x, y: y,
        r: Math.max(2, r || this.layout.R * 0.015),
        grow: this.layout.R * (0.04 + rand() * 0.05),
        age: 0, life: 0.65 + rand() * 0.45
      });
    }

    /* —————————— 画 —————————— */

    _drawAmbient(ctx, t) {
      const L = this.layout, R = L.R;

      // embers drifting slowly outside the drop
      ctx.save();
      for (let i = 0; i < this.embers.length; i++) {
        const e = this.embers[i];
        const x = L.cx + e.u * R + Math.sin(t * (0.1 + e.speed) + e.phase * 9) * R * 0.025;
        const y = L.cy + e.v * R - ((t * e.speed + e.phase) % 1) * R * 0.22;
        const a = 0.08 + 0.18 * Math.abs(Math.sin(t * 0.45 + e.phase * 9));
        ctx.fillStyle = e.warm ? `rgba(224, 147, 93, ${a})` : `rgba(230, 221, 194, ${a * 0.6})`;
        ctx.beginPath(); ctx.arc(x, y, e.size, 0, TAU); ctx.fill();
      }
      ctx.restore();

      // heat shimmering just outside the lower rim
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.75);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(L.cx, L.cy + R * 0.62, R * 0.76, L.cx, L.cy + R * 0.55, R * 1.2);
      g.addColorStop(0, `rgba(228, 121, 69, ${0.06 + 0.035 * pulse})`);
      g.addColorStop(0.55, 'rgba(153, 63, 37, 0.035)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(L.cx, L.cy, R * 1.2, 0, TAU); ctx.fill();
      ctx.restore();
    }

    _drawCurrents(ctx, t) {
      const L = this.layout, R = L.R;
      ctx.save();
      ctx.beginPath(); ctx.arc(L.cx, L.cy, R * 0.998, 0, TAU); ctx.clip();
      ctx.lineCap = 'round';
      const arcs = [
        { ox: -0.16, oy: 0.16, rr: 0.62, w: 0.11, col: 'rgba(182, 220, 203, 0.05)', a: t * 0.045 + 2.3, span: 1.9 },
        { ox: 0.2, oy: -0.12, rr: 0.52, w: 0.085, col: 'rgba(236, 157, 103, 0.045)', a: -t * 0.05 + 0.6, span: 1.6 },
        { ox: -0.05, oy: 0.32, rr: 0.7, w: 0.055, col: 'rgba(219, 193, 152, 0.035)', a: t * 0.033 + 4.1, span: 1.4 }
      ];
      arcs.forEach(function (c) {
        ctx.strokeStyle = c.col;
        ctx.lineWidth = c.w * R;
        ctx.beginPath();
        ctx.arc(L.cx + c.ox * R, L.cy + c.oy * R, c.rr * R, c.a, c.a + c.span);
        ctx.stroke();
      });
      ctx.restore();
    }

    _drawMicro(ctx, t) {
      const L = this.layout, R = L.R;
      ctx.save();
      ctx.beginPath(); ctx.arc(L.cx, L.cy, R * 0.998, 0, TAU); ctx.clip();
      for (let i = 0; i < this.micro.length; i++) {
        const m = this.micro[i];
        const u = ((t * m.speed + m.phase) % 1 + 1) % 1;
        const s = Math.sin(Math.PI * u);
        const r = m.r * R * Math.pow(s, 0.62);
        if (r < 0.55) continue;
        const x = L.cx + m.u * R + Math.sin(t * m.drift + m.wobble) * R * 0.008;
        const y = L.cy + m.v * R + Math.cos(t * m.drift * 0.7 + m.wobble) * R * 0.006;
        const a = m.alpha * Math.pow(s, 0.45);
        ctx.globalAlpha = a;
        ctx.strokeStyle = m.warm ? 'rgba(240, 190, 134, 0.9)' : 'rgba(225, 243, 227, 0.86)';
        ctx.lineWidth = Math.max(0.65, r * 0.13);
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        if (r > 2.4) {
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = 'rgba(255, 247, 220, 0.88)';
          ctx.lineWidth = Math.max(0.6, r * 0.085);
          ctx.beginPath(); ctx.arc(x, y, r * 0.79, -2.65, -1.62); ctx.stroke();
          ctx.fillStyle = m.warm ? 'rgba(237, 164, 109, 0.13)' : 'rgba(205, 233, 222, 0.1)';
          ctx.beginPath(); ctx.arc(x, y, r * 0.93, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawLifeBubbles(ctx, t) {
      const L = this.layout, R = L.R;
      const items = this.lifeBubbles.slice().sort(function (a, b) { return a.rNorm - b.rNorm; });
      for (let i = 0; i < items.length; i++) {
        const b = items[i];
        const st = this._bubbleState(b);
        if (st.r < 0.8) continue;
        const c = this._bubbleCenter(b, st.grow);
        const x = c.x + Math.sin(t * 0.9 + b.phase) * R * 0.003;
        const y = c.y + Math.cos(t * 0.75 + b.phase) * R * 0.003;
        const r = st.r;
        const wob = Math.sin(t * (2.3 + (b.seed % 7) * 0.1) + b.phase) * (0.014 + 0.035 * st.lead);
        const rx = r * (1 + wob), ry = r * (1 - wob * 0.7);

        ctx.save();
        ctx.globalAlpha = st.alpha;
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 0.44 + b.phase) * 0.025);

        // thin wet film
        const film = ctx.createRadialGradient(-rx * 0.32, -ry * 0.38, rx * 0.04, 0, 0, rx * 1.04);
        film.addColorStop(0, 'rgba(244, 248, 228, 0.15)');
        film.addColorStop(0.3, 'rgba(202, 230, 211, 0.055)');
        film.addColorStop(0.7, 'rgba(93, 140, 125, 0.035)');
        film.addColorStop(1, 'rgba(216, 233, 208, 0.075)');
        ctx.fillStyle = film;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();

        // a faint underside of warm light
        const under = ctx.createRadialGradient(rx * 0.3, ry * 0.45, 0, 0, 0, rx);
        under.addColorStop(0, 'rgba(236, 152, 98, 0.09)');
        under.addColorStop(1, 'rgba(236, 152, 98, 0)');
        ctx.fillStyle = under;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();

        // the shape in the film
        ctx.save();
        ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.97, ry * 0.97, 0, 0, TAU); ctx.clip();
        ctx.globalAlpha = st.alpha * 0.93;
        ctx.scale(rx * 0.82, ry * 0.82);
        ctx.rotate(Math.sin(t * 0.6 + b.phase) * 0.018);
        drawForm(ctx, b.kind);
        ctx.restore();

        // bubble rim
        ctx.globalAlpha = st.alpha * 0.88;
        ctx.strokeStyle = 'rgba(230, 246, 230, 0.78)';
        ctx.lineWidth = Math.max(1.1, r * 0.032);
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();

        // cool top-left catch-light
        ctx.strokeStyle = 'rgba(255, 250, 229, 0.86)';
        ctx.lineWidth = Math.max(1, r * 0.055);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.86, ry * 0.86, 0, -2.66, -1.64);
        ctx.stroke();

        // warm lower-right reflection
        ctx.strokeStyle = 'rgba(238, 166, 106, 0.34)';
        ctx.lineWidth = Math.max(0.8, r * 0.025);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.93, ry * 0.93, 0, 0.28, 1.15);
        ctx.stroke();

        // specular dot
        ctx.fillStyle = 'rgba(255, 252, 236, 0.78)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.4, -ry * 0.48, Math.max(0.8, r * 0.032), Math.max(0.6, r * 0.018), -0.55, 0, TAU);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawVapor(ctx, t) {
      const L = this.layout, R = L.R;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.vaporSeeds.length; i++) {
        const s = this.vaporSeeds[i];
        const u = ((t * s.speed + s.phase) % 1 + 1) % 1;
        const y = L.cy - R * (0.83 + u * 0.95);
        const x = L.cx + s.u * R + Math.sin(u * 7 + s.phase * 11) * R * 0.05 + s.sway * R * u;
        const a = Math.pow(Math.sin(Math.PI * u), 1.4) * 0.14;
        if (a < 0.01) continue;
        ctx.strokeStyle = `rgba(237, 223, 194, ${a})`;
        ctx.lineWidth = Math.max(0.8, s.size * R);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x - R * 0.035, y - R * 0.12, x + R * 0.05, y - R * 0.22, x + R * 0.012, y - R * 0.35);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSteam(ctx) {
      const L = this.layout, R = L.R;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.steam.length; i++) {
        const s = this.steam[i];
        const u = s.age / s.life;
        const a = Math.pow(1 - u, 1.6) * s.alpha;
        ctx.strokeStyle = `rgba(238, 225, 195, ${a})`;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.bezierCurveTo(
          s.x + Math.sin(s.age * 1.9 + s.phase) * R * 0.04, s.y - R * 0.05,
          s.x - Math.sin(s.age * 1.4 + s.phase) * R * 0.06, s.y - R * 0.11,
          s.x + Math.sin(s.age * 1.2 + s.phase) * R * 0.02, s.y - R * 0.18
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawDrop(ctx, p) {
      const a = clamp(1 - p.age / p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.pow(a, 1.1) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 248, 226, 0.35)';
      ctx.lineWidth = Math.max(0.6, p.r * 0.35);
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.014, p.y - p.vy * 0.014);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }

    _drawDrops(ctx) {
      for (let i = 0; i < this.drops.length; i++) this._drawDrop(ctx, this.drops[i]);
    }

    _drawRings(ctx) {
      const L = this.layout, R = L.R;
      ctx.save();
      ctx.lineCap = 'round';

      for (let i = 0; i < this.popRings.length; i++) {
        const r = this.popRings[i];
        const u = clamp(r.age / r.life, 0, 1);
        const rr = r.r + r.grow * easeOutCubic(u);
        const a = Math.pow(1 - u, 1.4) * 0.48;
        ctx.strokeStyle = `rgba(239, 247, 226, ${a})`;
        ctx.lineWidth = Math.max(0.9, R * 0.006 * (1 - u * 0.5));
        ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, TAU); ctx.stroke();
      }
      ctx.restore();

      // ripples live on the surface of the globe
      ctx.save();
      ctx.beginPath(); ctx.arc(L.cx, L.cy, R * 0.997, 0, TAU); ctx.clip();
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const u = clamp(r.age / r.life, 0, 1);
        const rr = r.r + r.grow * easeOutCubic(u);
        const a = Math.pow(1 - u, 1.5) * 0.48;
        ctx.strokeStyle = `rgba(229, 243, 226, ${a})`;
        ctx.lineWidth = Math.max(0.8, R * 0.005 * (1 - u * 0.5));
        ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(234, 172, 113, ${a * 0.45})`;
        ctx.beginPath(); ctx.arc(r.x, r.y, rr * 0.74, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    _draw() {
      const ctx = this.ctx, L = this.layout;
      if (!ctx || !L) return;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);

      this._drawAmbient(ctx, this.time);
      this._drawCurrents(ctx, this.time);
      this._drawMicro(ctx, this.time);
      this._drawLifeBubbles(ctx, this.time);
      this._drawVapor(ctx, this.time);
      this._drawDrops(ctx);
      this._drawSteam(ctx);
      this._drawRings(ctx);
    }
  }

  window.TiandiV6Field = V6Field;
})();

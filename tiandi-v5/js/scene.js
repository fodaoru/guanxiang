/*
 * 《观天地》 · 缘起 · 天地 v5 · 群生
 * ------------------------------------------------------------
 * 一颗墨色的地球，镜头落到它的弧面。
 * 光、水、风、土在地表游走；哪里凑齐，哪里就短暂结出一个形。
 * 形一散，就拆回尘、烟、种子，又去成别处的缘。
 *
 * 没有一张现成的图：地表、天气、万物，都是 Canvas 2D 当场画的。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V5_DATA;
  const TAU = Math.PI * 2;
  const rand = Math.random;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeInCubic(t) { t = clamp(t, 0, 1); return t * t * t; }
  function range(a, b) { return a + rand() * (b - a); }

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
     形状、大小、寿命
     h 是物在满形时相对 unit 的高度；hit 是它的可点范围（相对 h）
     ============================================================ */

  const KIND = {
    moss:    { h: 0.16, hit: { cy: 0.10, rx: 0.55, ry: 0.17 } },
    grass:   { h: 0.34, hit: { cy: 0.18, rx: 0.26, ry: 0.22 } },
    flower:  { h: 0.44, hit: { cy: 0.28, rx: 0.30, ry: 0.30 } },
    tree:    { h: 1.00, hit: { cy: 0.53, rx: 0.43, ry: 0.50 } },
    mushroom:{ h: 0.28, hit: { cy: 0.13, rx: 0.32, ry: 0.22 } },
    deer:    { h: 0.58, hit: { cy: 0.29, rx: 0.35, ry: 0.31 } },
    human:   { h: 0.50, hit: { cy: 0.25, rx: 0.18, ry: 0.28 } },
    fish:    { h: 0.22, hit: { cy: 0.14, rx: 0.55, ry: 0.15 } },
    butterfly:{ h: 0.20, hit: { cy: 0.00, rx: 0.46, ry: 0.30 } },
    bird:    { h: 0.30, hit: { cy: 0.00, rx: 0.63, ry: 0.27 } }
  };

  const DUR = {
    moss:    { grow: [2.1, 3.0], hold: [6.0, 10.0], fade: [2.4, 3.4] },
    grass:   { grow: [2.4, 3.4], hold: [7.0, 12.0], fade: [2.7, 3.8] },
    flower:  { grow: [3.0, 4.2], hold: [8.0, 13.0], fade: [3.0, 4.0] },
    tree:    { grow: [4.8, 6.2], hold: [14.0, 21.0], fade: [4.6, 6.0] },
    mushroom:{ grow: [2.0, 3.0], hold: [5.5, 9.5], fade: [2.4, 3.4] },
    fish:    { grow: [2.0, 3.0], hold: [9.0, 15.0], fade: [2.4, 3.5] },
    butterfly:{ grow: [1.6, 2.4], hold: [7.0, 11.0], fade: [2.2, 3.0] },
    bird:    { grow: [2.0, 3.0], hold: [9.0, 14.0], fade: [2.6, 3.6] },
    deer:    { grow: [2.8, 3.8], hold: [10.0, 15.0], fade: [3.0, 4.0] },
    human:   { grow: [3.4, 4.6], hold: [11.0, 16.0], fade: [3.4, 4.4] }
  };

  const W = { moss: 0.9, grass: 1.1, flower: 1.25, tree: 1.0, mushroom: 0.95, fish: 0.9, deer: 0.48, human: 0.27 };
  const CAP = function (kind, mode) {
    if (kind === 'tree') return mode === 'wide' ? 2 : 1;
    if (kind === 'deer' || kind === 'human' || kind === 'fish') return 1;
    if (kind === 'mushroom') return 2;
    if (kind === 'flower') return 3;
    if (kind === 'grass') return 4;
    return 3;
  };

  const SLOT_DEFS = [
    { zone: 'water', allowed: ['fish', 'flower', 'grass', 'moss'] },
    { allowed: ['tree', 'human', 'deer', 'flower', 'mushroom', 'grass'] },
    { allowed: ['flower', 'grass', 'mushroom', 'moss'] },
    { allowed: ['deer', 'human', 'tree', 'flower', 'grass', 'mushroom'] },
    { allowed: ['mushroom', 'flower', 'grass', 'moss'] },
    { allowed: ['tree', 'deer', 'human', 'flower', 'grass', 'mushroom'] },
    { allowed: ['grass', 'flower', 'moss', 'mushroom'] }
  ];

  const INITIAL = {
    7: { kinds: ['fish', 'tree', 'flower', 'human', 'mushroom', 'deer', 'grass'], age: [0.53, 0.46, 0.36, 0.47, 0.45, 0.45, 0.52] },
    5: { kinds: ['fish', 'tree', 'flower', 'deer', 'grass'], age: [0.53, 0.45, 0.35, 0.45, 0.48] },
    4: { kinds: ['fish', 'tree', 'flower', 'deer'], age: [0.53, 0.45, 0.36, 0.45] }
  };

  /* ============================================================
     布局：一颗巨大的圆，镜头停在它的弧上
     ============================================================ */

  function computeLayout(w, h) {
    const short = h < 480;
    const tall = !short && (w / h < 1.15);
    const mode = short ? 'short' : tall ? 'tall' : 'wide';
    const compact = tall && w < 600;

    const horizon0 = h * (mode === 'wide' ? 0.57 : mode === 'tall' ? 0.55 : 0.53);
    const rFactor = mode === 'wide' ? 0.86 : mode === 'tall' ? (compact ? 0.85 : 0.86) : 1.25;
    const R = Math.max(w * 0.52, w * rFactor);
    const cx = w * 0.5;
    const cy = horizon0 + R;

    let xs;
    let lanes;
    if (mode === 'wide') {
      xs = [0.09, 0.235, 0.375, 0.515, 0.645, 0.77, 0.90];
      lanes = [
        { kind: 'butterfly', baseX: 0.24, amp: 0.055, alt: 0.55, speed: 0.17, phase: 0.2 },
        { kind: 'bird', baseX: 0.635, amp: 0.115, alt: 0.83, speed: 0.115, phase: 1.7 },
        { kind: 'butterfly', baseX: 0.84, amp: 0.036, alt: 0.43, speed: 0.22, phase: 3.1 }
      ];
    } else if (mode === 'tall') {
      xs = compact ? [0.17, 0.40, 0.58, 0.82] : [0.14, 0.35, 0.52, 0.69, 0.86];
      lanes = [
        { kind: 'butterfly', baseX: 0.32, amp: 0.06, alt: 0.48, speed: 0.3, phase: 0.4 },
        { kind: 'bird', baseX: 0.67, amp: 0.12, alt: 0.83, speed: 0.16, phase: 1.8 }
      ];
    } else {
      xs = [0.10, 0.29, 0.48, 0.67, 0.86];
      lanes = [
        { kind: 'butterfly', baseX: 0.32, amp: 0.055, alt: 0.40, speed: 0.4, phase: 0.5 },
        { kind: 'bird', baseX: 0.67, amp: 0.1, alt: 0.70, speed: 0.2, phase: 1.5 }
      ];
    }

    const unit = mode === 'wide'
      ? Math.min(h * 0.27, w * 0.18)
      : mode === 'tall'
        ? Math.min(h * 0.24, w * 0.55)
        : Math.min(h * 0.38, w * 0.19);

    const slots = xs.map(function (xNorm, i) {
      const def = SLOT_DEFS[Math.min(i, SLOT_DEFS.length - 1)];
      return { xNorm: xNorm, allowed: def.allowed, zone: def.zone || 'ground' };
    });

    const pondW = Math.min(unit * 0.94, w * 0.28);
    const pondX = xs[0] * w;
    const pond = {
      x: pondX,
      y: groundYRaw(cy, R, w, pondX) + unit * 0.06,
      w: pondW,
      h: pondW * 0.25
    };

    const sunR = Math.min(w, h) * (mode === 'wide' ? 0.061 : 0.06);
    const sun = {
      x: w * (mode === 'wide' ? 0.76 : 0.79),
      y: h * (mode === 'wide' ? 0.235 : 0.205),
      r: sunR
    };

    return {
      w: w, h: h, mode: mode, compact: compact,
      key: mode + ':' + slots.length + ':' + lanes.length,
      cx: cx, cy: cy, R: R, horizon0: horizon0,
      unit: unit, slots: slots, lanes: lanes, pond: pond, sun: sun,
      skyH: horizon0
    };
  }

  function groundYRaw(cy, R, w, x) {
    const dx = x - w * 0.5;
    return cy - Math.sqrt(Math.max(0, R * R - dx * dx));
  }
  function groundY(L, x) { return groundYRaw(L.cy, L.R, L.w, x); }

  /* ============================================================
     笔：叶子、椭圆、弧线
     ============================================================ */

  function leaf(ctx, x, y, len, wid, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.22, -wid, len * 0.78, -wid * 0.92, len, 0);
    ctx.bezierCurveTo(len * 0.7, wid * 0.8, len * 0.2, wid * 0.72, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLeafAt(ctx, x, y, len, wid, rot, color) {
    leaf(ctx, x, y, len, wid, rot, color);
  }

  /* ============================================================
     物的画法：原点在地面，y 朝上为负
     ============================================================ */

  const LEAF_GREENS = ['#4e705b', '#5d8365', '#6e936e', '#82a37d', '#97b28d', '#abc29d', '#617f65'];
  const TRUNK = '#6c5640';

  function drawMoss(ctx, h, t, rnd) {
    // 一小片伏在地上的苔；起伏像很多很小的圆
    const greens = ['#486651', '#59765c', '#6d896d', '#829b7d', '#97aa88'];
    ctx.fillStyle = 'rgba(10, 24, 17, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.05, h * 0.62, h * 0.16, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const bx = (rnd() - 0.5) * h * 0.92;
      const br = h * (0.14 + rnd() * 0.11);
      const by = -h * (0.06 + rnd() * 0.12) - br * 0.35;
      ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
      ctx.beginPath();
      ctx.ellipse(bx, by, br, br * 0.63, 0, Math.PI, TAU);
      ctx.lineTo(bx + br, by + br * 0.15);
      ctx.lineTo(bx - br, by + br * 0.15);
      ctx.closePath();
      ctx.fill();
    }
    // 细细的孢蒴
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = (rnd() - 0.5) * h * 0.7;
      const bh = h * (0.25 + rnd() * 0.25);
      const bend = (rnd() - 0.5) * h * 0.1 + Math.sin(t * 0.6 + i) * h * 0.015;
      ctx.strokeStyle = 'rgba(128, 154, 112, 0.65)';
      ctx.lineWidth = Math.max(0.8, h * 0.025);
      ctx.beginPath();
      ctx.moveTo(bx, -h * 0.13);
      ctx.quadraticCurveTo(bx + bend * 0.4, -h * 0.22 - bh * 0.45, bx + bend, -h * 0.15 - bh);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214, 184, 121, 0.7)';
      ctx.beginPath();
      ctx.arc(bx + bend, -h * 0.15 - bh, Math.max(0.8, h * 0.03), 0, TAU);
      ctx.fill();
    }
  }

  function drawGrass(ctx, h, t, rnd) {
    const greens = ['#648560', '#77986c', '#8ba67a', '#a0b689', '#58795f', '#b6b98b'];
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const bx = (rnd() - 0.5) * h * 0.46;
      const bh = h * (0.46 + rnd() * 0.54);
      const bend = (rnd() - 0.5) * h * 0.42 + Math.sin(t * 0.58 + i * 0.82) * h * 0.018;
      const w = h * (0.018 + rnd() * 0.018);
      const col = greens[Math.floor(rnd() * greens.length)];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(bx - w, 0);
      ctx.quadraticCurveTo(bx + bend * 0.25 - w, -bh * 0.54, bx + bend, -bh);
      ctx.quadraticCurveTo(bx + bend * 0.38 + w, -bh * 0.48, bx + w, 0);
      ctx.closePath();
      ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(207, 178, 116, 0.7)';
        ctx.beginPath();
        ctx.ellipse(bx + bend, -bh, w * 1.5, h * 0.028, -0.3 + bend / (h * 2), 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawFlower(ctx, h, t, rnd) {
    const petalPals = [
      ['#dca59b', '#f0c9bb', '#a96059'],
      ['#e2c18a', '#f3e0b5', '#b28d56'],
      ['#d99a8a', '#efc7b0', '#a5695f'],
      ['#c7a4c2', '#e3d1dd', '#886e8c'],
      ['#dabca0', '#f1dfca', '#a08261']
    ];
    const pal = petalPals[Math.floor(rnd() * petalPals.length)];
    const stems = [
      { bx: -h * 0.14, fx: -h * 0.21, fy: -h * 0.86, r: h * 0.13 },
      { bx: h * 0.09, fx: h * 0.18, fy: -h * 0.97, r: h * 0.155 },
      { bx: h * 0.01, fx: -h * 0.02, fy: -h * 0.63, r: h * 0.105 }
    ];
    const stemCol = '#5d7e5b';

    stems.forEach(function (s, i) {
      ctx.strokeStyle = stemCol;
      ctx.lineWidth = Math.max(1, h * (i === 1 ? 0.018 : 0.013));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.bx, 0);
      ctx.bezierCurveTo(s.bx - h * 0.02, -s.fy * 0.32, s.fx - h * 0.04, s.fy * 0.6, s.fx, s.fy + s.r * 0.7);
      ctx.stroke();

      // two leaves on each stem
      for (let k = 0; k < 2; k++) {
        const f = 0.24 + k * 0.22 + rnd() * 0.04;
        const lx = s.bx + (s.fx - s.bx) * f + rnd() * h * 0.025;
        const ly = s.fy * f;
        const dir = k === 0 ? -1 : 1;
        leaf(ctx, lx, ly, h * (0.17 + rnd() * 0.04), h * 0.035, dir > 0 ? -0.55 : Math.PI + 0.55, k ? '#6b8d64' : '#54785a');
      }
    });

    stems.forEach(function (s) {
      const cx = s.fx, cy = s.fy, r = s.r;
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rnd() * 0.18;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 ? pal[0] : pal[1];
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.16);
        ctx.bezierCurveTo(-r * 0.52, -r * 0.42, -r * 0.5, -r * 0.97, 0, -r * 1.22);
        ctx.bezierCurveTo(r * 0.5, -r * 0.97, r * 0.52, -r * 0.42, 0, -r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 240, 213, 0.12)';
        ctx.lineWidth = Math.max(0.7, r * 0.035);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.27);
        ctx.quadraticCurveTo(r * 0.06, -r * 0.55, 0, -r * 0.93);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = pal[2];
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.25, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d7ae6d';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(247, 225, 167, 0.78)';
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.23, cy + Math.sin(a) * r * 0.23, Math.max(0.6, r * 0.032), 0, TAU);
        ctx.fill();
      }
    });

    // 一点散开的花粉
    ctx.fillStyle = 'rgba(231, 197, 125, 0.55)';
    for (let i = 0; i < 6; i++) {
      const a = rnd() * TAU, rr = h * (0.23 + rnd() * 0.26);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, h * 0.68 + Math.sin(a) * rr * 0.45, Math.max(0.6, h * 0.01), 0, TAU);
      ctx.fill();
    }
  }

  function drawTree(ctx, h, t, rnd, life) {
    const bend = (rnd() - 0.5) * h * 0.12;
    // trunk
    ctx.fillStyle = TRUNK;
    ctx.beginPath();
    ctx.moveTo(-h * 0.061, 0);
    ctx.bezierCurveTo(-h * 0.044, -h * 0.21, bend - h * 0.035, -h * 0.45, bend - h * 0.025, -h * 0.72);
    ctx.lineTo(bend + h * 0.025, -h * 0.72);
    ctx.bezierCurveTo(bend + h * 0.042, -h * 0.42, h * 0.04, -h * 0.21, h * 0.066, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 198, 147, 0.25)';
    ctx.lineWidth = Math.max(0.8, h * 0.006);
    ctx.beginPath();
    ctx.moveTo(-h * 0.033, -h * 0.02);
    ctx.bezierCurveTo(-h * 0.025, -h * 0.25, bend - h * 0.017, -h * 0.47, bend - h * 0.012, -h * 0.68);
    ctx.stroke();

    // branches
    const branchList = [
      { sx: -0.008, sy: -0.36, ex: -0.35, ey: -0.55, c1x: -0.14, c1y: -0.41, c2x: -0.25, c2y: -0.47 },
      { sx: 0.008, sy: -0.4, ex: 0.34, ey: -0.58, c1x: 0.15, c1y: -0.45, c2x: 0.25, c2y: -0.47 },
      { sx: 0.004, sy: -0.52, ex: -0.27, ey: -0.73, c1x: -0.09, c1y: -0.57, c2x: -0.19, c2y: -0.63 },
      { sx: 0.002, sy: -0.58, ex: 0.26, ey: -0.77, c1x: 0.1, c1y: -0.63, c2x: 0.19, c2y: -0.68 },
      { sx: 0.0, sy: -0.62, ex: bend / h + 0.02, ey: -0.94, c1x: 0.01, c1y: -0.72, c2x: -0.02, c2y: -0.85 }
    ];
    branchList.forEach(function (b, i) {
      ctx.strokeStyle = i === 4 ? '#594634' : '#624d39';
      ctx.lineWidth = h * (0.022 - i * 0.002);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bend / h * h + b.sx * h, b.sy * h);
      ctx.bezierCurveTo(bend + b.c1x * h, b.c1y * h, bend + b.c2x * h, b.c2y * h, bend + b.ex * h, b.ey * h);
      ctx.stroke();
    });

    // canopy: a few soft clumps, then many small leaves
    const clusters = [
      { cx: -h * 0.26, cy: -h * 0.73, rx: h * 0.24, ry: h * 0.17 },
      { cx: h * 0.27, cy: -h * 0.76, rx: h * 0.25, ry: h * 0.17 },
      { cx: 0.02 * h, cy: -h * 0.88, rx: h * 0.27, ry: h * 0.15 },
      { cx: -h * 0.02, cy: -h * 0.64, rx: h * 0.36, ry: h * 0.13 }
    ];
    ctx.fillStyle = 'rgba(42, 75, 56, 0.17)';
    clusters.forEach(function (c) {
      ctx.beginPath();
      ctx.ellipse(c.cx, c.cy, c.rx, c.ry, 0, 0, TAU);
      ctx.fill();
    });

    for (let i = 0; i < 100; i++) {
      const c = clusters[Math.floor(rnd() * clusters.length)];
      const a = rnd() * TAU;
      const rr = Math.sqrt(rnd());
      const x = c.cx + Math.cos(a) * c.rx * rr;
      const y = c.cy + Math.sin(a) * c.ry * rr;
      const len = h * (0.035 + rnd() * 0.045);
      const wid = len * (0.28 + rnd() * 0.1);
      const rot = rnd() * TAU;
      const color = LEAF_GREENS[Math.floor(rnd() * LEAF_GREENS.length)];
      leaf(ctx, x, y, len, wid, rot, color);
    }

    // gold leaves, a little warmer than the rest
    for (let i = 0; i < 12; i++) {
      const c = clusters[Math.floor(rnd() * clusters.length)];
      const a = rnd() * TAU, rr = Math.sqrt(rnd());
      const x = c.cx + Math.cos(a) * c.rx * rr;
      const y = c.cy + Math.sin(a) * c.ry * rr;
      leaf(ctx, x, y, h * (0.03 + rnd() * 0.035), h * 0.015, rnd() * TAU, i % 2 ? '#c7a76b' : '#ad9661');
    }

    // fruit
    const fruitN = 4;
    for (let i = 0; i < fruitN; i++) {
      const c = clusters[Math.floor(rnd() * clusters.length)];
      const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 0.75;
      const x = c.cx + Math.cos(a) * c.rx * rr;
      const y = c.cy + Math.sin(a) * c.ry * rr;
      ctx.fillStyle = i % 2 ? '#bd624c' : '#cc7855';
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, h * 0.014), 0, TAU); ctx.fill();
    }
  }

  function drawMushroom(ctx, h, t, rnd) {
    const caps = ['#b46e5c', '#c68a63', '#a98365', '#d4b78f'];
    const mush = [
      { x: -h * 0.22, top: -h * 0.68, r: h * 0.26, cap: 0 },
      { x: h * 0.12, top: -h * 0.97, r: h * 0.34, cap: 1 },
      { x: h * 0.35, top: -h * 0.50, r: h * 0.19, cap: 2 }
    ];
    mush.forEach(function (m, idx) {
      const capCol = caps[(m.cap + Math.floor(rnd() * 2)) % caps.length];
      ctx.strokeStyle = '#cfc09b';
      ctx.lineWidth = Math.max(3, m.r * 0.27);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, 0);
      ctx.quadraticCurveTo(m.x - h * 0.015, m.top * 0.5, m.x + h * 0.02, m.top + m.r * 0.38);
      ctx.stroke();
      ctx.fillStyle = 'rgba(231, 214, 180, 0.88)';
      ctx.beginPath();
      ctx.ellipse(m.x + h * 0.02, m.top + m.r * 0.38, m.r * 0.3, m.r * 0.18, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = capCol;
      ctx.beginPath();
      ctx.moveTo(m.x - m.r, m.top + m.r * 0.35);
      ctx.bezierCurveTo(m.x - m.r * 0.8, m.top - m.r * 0.12, m.x + m.r * 0.8, m.top - m.r * 0.12, m.x + m.r, m.top + m.r * 0.35);
      ctx.quadraticCurveTo(m.x, m.top + m.r * 0.58, m.x - m.r, m.top + m.r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 26, 19, 0.28)';
      ctx.lineWidth = Math.max(0.8, m.r * 0.04);
      ctx.beginPath();
      ctx.moveTo(m.x - m.r * 0.85, m.top + m.r * 0.35);
      ctx.quadraticCurveTo(m.x, m.top + m.r * 0.58, m.x + m.r * 0.85, m.top + m.r * 0.35);
      ctx.stroke();
      ctx.fillStyle = 'rgba(247, 230, 193, 0.55)';
      const dots = idx === 1 ? 5 : 3;
      for (let i = 0; i < dots; i++) {
        ctx.beginPath();
        ctx.arc(m.x + (rnd() - 0.5) * m.r * 1.3, m.top + m.r * (0.06 + rnd() * 0.2), Math.max(0.7, m.r * 0.045), 0, TAU);
        ctx.fill();
      }
    });
  }

  function drawFish(ctx, h, t, rnd, life) {
    // 鱼在池塘里游；h 是池塘/鱼群的大致尺度。
    // 三条鱼，挤在一起，却各有自己的方向。
    const fish = [
      { x: -h * 0.35, y: h * 0.14, s: 0.25, dir: 1, ph: 0.2 },
      { x: h * 0.34, y: h * 0.50, s: 0.20, dir: -1, ph: 1.9 },
      { x: h * 0.06, y: h * 0.83, s: 0.16, dir: 1, ph: 3.1 }
    ];
    ctx.lineCap = 'round';
    fish.forEach(function (f) {
      const s = h * f.s;
      const wob = Math.sin(t * 2.2 + f.ph) * s * 0.08;
      ctx.save();
      ctx.translate(f.x + Math.sin(t * 0.55 + f.ph) * s * 0.15, f.y + wob);
      ctx.scale(f.dir, 1);
      const bodyCol = canFloat(Math.sin(t * 0.3 + f.ph)) ? '#d1b27e' : '#c8b68f';
      // tail
      ctx.fillStyle = 'rgba(180, 204, 188, 0.58)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.82, 0);
      ctx.lineTo(-s * 1.55, -s * 0.55);
      ctx.quadraticCurveTo(-s * 1.3, 0, -s * 1.55, s * 0.55);
      ctx.closePath();
      ctx.fill();
      // body (a leaf)
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(s, 0);
      ctx.bezierCurveTo(s * 0.35, -s * 0.55, -s * 0.5, -s * 0.46, -s * 0.9, 0);
      ctx.bezierCurveTo(-s * 0.5, s * 0.46, s * 0.35, s * 0.55, s, 0);
      ctx.closePath();
      ctx.fill();
      // side fin
      ctx.fillStyle = 'rgba(236, 212, 159, 0.53)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, s * 0.05);
      ctx.quadraticCurveTo(s * 0.17, s * 0.63, s * 0.34, s * 0.12);
      ctx.closePath();
      ctx.fill();
      // scales / line
      ctx.strokeStyle = 'rgba(91, 72, 46, 0.24)';
      ctx.lineWidth = Math.max(0.7, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.18);
      ctx.quadraticCurveTo(-s * 0.63, 0, -s * 0.35, s * 0.18);
      ctx.stroke();
      // eye
      ctx.fillStyle = '#13221a';
      ctx.beginPath(); ctx.arc(s * 0.57, -s * 0.09, Math.max(0.8, s * 0.075), 0, TAU); ctx.fill();
      ctx.fillStyle = '#f2e2ba';
      ctx.beginPath(); ctx.arc(s * 0.59, -s * 0.11, Math.max(0.35, s * 0.025), 0, TAU); ctx.fill();
      ctx.restore();
    });
  }

  function canFloat(x) { return x > 0; }

  function drawButterfly(ctx, h, t, rnd, life) {
    const pals = [
      ['#dfb67b', '#f1d9a6', '#ad7d50'],
      ['#db9b90', '#f2c8b9', '#a96963'],
      ['#a8c8bd', '#d8e0c4', '#759b91'],
      ['#c8a8c4', '#e4d0db', '#8c7190']
    ];
    const pal = pals[Math.floor(rnd() * pals.length)];
    const flap = 0.68 + 0.32 * Math.abs(Math.sin(t * 7.5 + life.seed * 0.02));
    ctx.save();
    // body
    ctx.strokeStyle = '#2d3226';
    ctx.lineWidth = Math.max(1, h * 0.055);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.22);
    ctx.lineTo(0, h * 0.24);
    ctx.stroke();
    ctx.fillStyle = '#322e22';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.24, h * 0.065, h * 0.08, 0, 0, TAU); ctx.fill();
    // wings
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.fillStyle = pal[0];
      ctx.beginPath();
      ctx.moveTo(h * 0.04, -h * 0.06);
      ctx.bezierCurveTo(h * 0.25, -h * 0.5, h * 0.58, -h * 0.46, h * 0.57, -h * 0.16);
      ctx.bezierCurveTo(h * 0.47, -h * 0.02, h * 0.23, h * 0.03, h * 0.05, h * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal[1];
      ctx.beginPath();
      ctx.moveTo(h * 0.04, h * 0.02);
      ctx.bezierCurveTo(h * 0.28, h * 0.08, h * 0.44, h * 0.26, h * 0.36, h * 0.38);
      ctx.bezierCurveTo(h * 0.2, h * 0.4, h * 0.09, h * 0.2, h * 0.04, h * 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal[2];
      ctx.beginPath(); ctx.arc(h * 0.36, -h * 0.22, h * 0.07, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(243, 225, 180, 0.7)';
      ctx.beginPath(); ctx.arc(h * 0.43, -h * 0.31, h * 0.034, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(h * 0.26, h * 0.28, h * 0.028, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // antennae
    ctx.strokeStyle = 'rgba(214, 189, 138, 0.7)';
    ctx.lineWidth = Math.max(0.7, h * 0.026);
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(side * h * 0.04, -h * 0.28);
      ctx.quadraticCurveTo(side * h * 0.21, -h * 0.5, side * h * 0.26, -h * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBird(ctx, h, t, rnd, life) {
    const flap = 0.72 + 0.28 * Math.sin(t * 3.4 + life.seed * 0.02);
    ctx.save();
    // tail feathers
    ctx.fillStyle = 'rgba(220, 208, 178, 0.92)';
    ctx.beginPath();
    ctx.moveTo(-h * 0.18, -h * 0.02);
    ctx.lineTo(-h * 0.58, -h * 0.17);
    ctx.quadraticCurveTo(-h * 0.46, 0, -h * 0.59, h * 0.17);
    ctx.lineTo(-h * 0.17, h * 0.04);
    ctx.closePath();
    ctx.fill();
    // far wing
    ctx.fillStyle = 'rgba(207, 198, 169, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-h * 0.04, -h * 0.03);
    ctx.quadraticCurveTo(-h * 0.18, -h * 0.4 * flap, -h * 0.32, -h * 0.62 * flap);
    ctx.quadraticCurveTo(h * 0.04, -h * 0.33 * flap, h * 0.18, -h * 0.08);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.fillStyle = '#e5d7b5';
    ctx.beginPath();
    ctx.ellipse(0, 0, h * 0.3, h * 0.085, 0, 0, TAU);
    ctx.fill();
    // head and neck
    ctx.strokeStyle = '#e5d7b5';
    ctx.lineWidth = Math.max(2, h * 0.065);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h * 0.18, -h * 0.01);
    ctx.quadraticCurveTo(h * 0.36, -h * 0.03, h * 0.43, -h * 0.11);
    ctx.stroke();
    ctx.fillStyle = '#e5d7b5';
    ctx.beginPath(); ctx.arc(h * 0.45, -h * 0.125, h * 0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b98c5d';
    ctx.beginPath();
    ctx.moveTo(h * 0.49, -h * 0.13); ctx.lineTo(h * 0.6, -h * 0.09); ctx.lineTo(h * 0.49, -h * 0.09);
    ctx.closePath(); ctx.fill();
    // near wing
    ctx.fillStyle = 'rgba(238, 229, 203, 0.94)';
    ctx.beginPath();
    ctx.moveTo(-h * 0.03, -h * 0.04);
    ctx.quadraticCurveTo(-h * 0.26, -h * 0.36 * flap, -h * 0.35, -h * 0.52 * flap);
    ctx.quadraticCurveTo(h * 0.08, -h * 0.26 * flap, h * 0.22, -h * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 190, 132, 0.42)';
    ctx.lineWidth = Math.max(0.7, h * 0.015);
    ctx.beginPath();
    ctx.moveTo(-h * 0.07, -h * 0.08);
    ctx.quadraticCurveTo(-h * 0.17, -h * 0.25 * flap, -h * 0.28, -h * 0.43 * flap);
    ctx.stroke();
    // trailing legs
    ctx.strokeStyle = '#aa875a';
    ctx.lineWidth = Math.max(0.9, h * 0.025);
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(-h * 0.19, side * h * 0.025);
      ctx.quadraticCurveTo(-h * 0.36, side * h * 0.055, -h * 0.48, side * h * 0.09);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDeer(ctx, h, t, rnd, life) {
    const bodyCol = '#a38055';
    const farCol = '#7d6546';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // far legs
    ctx.strokeStyle = farCol;
    ctx.lineWidth = Math.max(2, h * 0.03);
    [[-0.2, 0.03], [0.17, 0.02]].forEach(function (p) {
      ctx.beginPath();
      ctx.moveTo(p[0] * h + p[1] * h, -h * 0.43);
      ctx.quadraticCurveTo(p[0] * h + h * 0.03, -h * 0.2, p[0] * h + h * 0.055, 0);
      ctx.stroke();
    });
    // body
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(0.01 * h, -h * 0.53, h * 0.29, h * 0.155, -0.08, 0, TAU);
    ctx.fill();
    // neck (toward left)
    ctx.beginPath();
    ctx.moveTo(-h * 0.18, -h * 0.58);
    ctx.quadraticCurveTo(-h * 0.31, -h * 0.72, -h * 0.38, -h * 0.83);
    ctx.lineTo(-h * 0.31, -h * 0.87);
    ctx.quadraticCurveTo(-h * 0.2, -h * 0.73, -h * 0.07, -h * 0.65);
    ctx.closePath();
    ctx.fill();
    // head
    ctx.fillStyle = bodyCol;
    ctx.save();
    ctx.translate(-h * 0.39, -h * 0.85);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, h * 0.095, h * 0.055, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-h * 0.08, 0.01 * h);
    ctx.quadraticCurveTo(-h * 0.15, 0.02 * h, -h * 0.17, 0.045 * h);
    ctx.quadraticCurveTo(-h * 0.12, 0.06 * h, -h * 0.06, 0.045 * h);
    ctx.closePath();
    ctx.fill();
    // ear
    ctx.fillStyle = '#b28e60';
    ctx.beginPath();
    ctx.ellipse(h * 0.035, -h * 0.07, h * 0.03, h * 0.06, 0.5, 0, TAU);
    ctx.fill();
    // eye
    ctx.fillStyle = '#1a1a11';
    ctx.beginPath(); ctx.arc(-h * 0.035, -h * 0.012, h * 0.012, 0, TAU); ctx.fill();
    ctx.restore();

    // near legs
    ctx.strokeStyle = '#947148';
    ctx.lineWidth = Math.max(2.2, h * 0.037);
    [[-0.14, 0], [0.25, 0]].forEach(function (p) {
      ctx.beginPath();
      ctx.moveTo(p[0] * h, -h * 0.45);
      ctx.quadraticCurveTo(p[0] * h - h * 0.015, -h * 0.23, p[0] * h - h * 0.03, 0);
      ctx.stroke();
    });
    // back leg silhouette
    ctx.beginPath();
    ctx.moveTo(h * 0.16, -h * 0.49);
    ctx.quadraticCurveTo(h * 0.29, -h * 0.28, h * 0.32, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(h * 0.23, -h * 0.51);
    ctx.quadraticCurveTo(h * 0.33, -h * 0.25, h * 0.385, 0);
    ctx.stroke();

    // antlers
    ctx.strokeStyle = '#d6b77c';
    ctx.lineWidth = Math.max(1.4, h * 0.016);
    const cx = -h * 0.4, cy = -h * 0.93;
    const antlers = [
      [-0.01, 0.0, -0.06, -0.09],
      [-0.035, -0.05, -0.115, -0.075],
      [-0.035, -0.05, -0.045, -0.105],
      [0.015, -0.015, 0.035, -0.095],
      [0.0, -0.055, 0.06, -0.07]
    ];
    antlers.forEach(function (a) {
      ctx.beginPath();
      ctx.moveTo(cx + a[0] * h, cy + a[1] * h);
      ctx.lineTo(cx + a[2] * h, cy + a[3] * h);
      ctx.stroke();
    });
    // tail
    ctx.fillStyle = '#d0b382';
    ctx.beginPath();
    ctx.ellipse(h * 0.27, -h * 0.57, h * 0.035, h * 0.065, 0.4, 0, TAU);
    ctx.fill();
    // white spots
    ctx.fillStyle = 'rgba(238, 219, 178, 0.55)';
    [[0.03, -0.56], [0.11, -0.51], [-0.08, -0.53], [0.17, -0.58]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0] * h, p[1] * h, h * 0.012, 0, TAU); ctx.fill();
    });
    // rim light on back
    ctx.strokeStyle = 'rgba(239, 212, 157, 0.34)';
    ctx.lineWidth = Math.max(0.9, h * 0.008);
    ctx.beginPath();
    ctx.moveTo(-h * 0.24, -h * 0.62);
    ctx.quadraticCurveTo(-h * 0.1, -h * 0.7, h * 0.17, -h * 0.66);
    ctx.stroke();
  }

  function drawHuman(ctx, h, t, rnd, life) {
    // 一个很小的人。不是主角，只是万物里的一种。
    const s = h / 360;
    const ox = 0, oy = 0;
    ctx.save();
    ctx.translate(ox - 120 * s, oy - 360 * s);
    ctx.scale(s, s);
    // staff
    ctx.strokeStyle = 'rgba(193, 157, 102, 0.75)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(196, 171);
    ctx.quadraticCurveTo(205, 250, 213, 348);
    ctx.stroke();

    const skin = '#d8c8a5';
    // head
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(120, 63, 35, 42, 0, 0, TAU);
    ctx.fill();
    // hair / bun
    ctx.beginPath();
    ctx.arc(120, 24, 17, 0, TAU);
    ctx.fill();
    // neck
    ctx.beginPath();
    ctx.rect(107, 98, 26, 43);
    ctx.fill();
    // robe
    ctx.fillStyle = '#bda885';
    ctx.beginPath();
    ctx.moveTo(94, 141);
    ctx.bezierCurveTo(76, 146, 63, 162, 58, 191);
    ctx.bezierCurveTo(54, 218, 52, 240, 48, 264);
    ctx.lineTo(37, 318);
    ctx.bezierCurveTo(65, 332, 94, 339, 120, 339);
    ctx.bezierCurveTo(146, 339, 175, 332, 203, 318);
    ctx.lineTo(192, 264);
    ctx.bezierCurveTo(188, 240, 186, 218, 182, 191);
    ctx.bezierCurveTo(177, 162, 164, 146, 146, 141);
    ctx.bezierCurveTo(133, 150, 107, 150, 94, 141);
    ctx.closePath();
    ctx.fill();
    // sash
    ctx.strokeStyle = 'rgba(167, 87, 65, 0.82)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(72, 246);
    ctx.quadraticCurveTo(120, 258, 170, 245);
    ctx.stroke();
    // arms
    ctx.fillStyle = '#b29a76';
    ctx.beginPath();
    ctx.moveTo(82, 148);
    ctx.bezierCurveTo(67, 156, 60, 177, 56, 203);
    ctx.bezierCurveTo(52, 234, 47, 271, 42, 298);
    ctx.bezierCurveTo(39, 312, 46, 322, 57, 322);
    ctx.bezierCurveTo(68, 321, 73, 310, 72, 299);
    ctx.bezierCurveTo(76, 267, 83, 220, 95, 181);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(152, 145);
    ctx.bezierCurveTo(170, 154, 180, 176, 185, 205);
    ctx.bezierCurveTo(191, 237, 196, 271, 201, 299);
    ctx.bezierCurveTo(204, 312, 198, 322, 187, 322);
    ctx.bezierCurveTo(176, 322, 171, 310, 171, 298);
    ctx.bezierCurveTo(167, 267, 160, 222, 147, 181);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(57, 306, 9.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(188, 306, 9.5, 0, TAU); ctx.fill();
    // feet
    ctx.fillStyle = '#9c815c';
    ctx.beginPath();
    ctx.moveTo(72, 336); ctx.quadraticCurveTo(90, 344, 109, 339); ctx.lineTo(108, 355); ctx.quadraticCurveTo(90, 362, 71, 352); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(131, 339); ctx.quadraticCurveTo(149, 344, 168, 336); ctx.lineTo(169, 353); ctx.quadraticCurveTo(149, 360, 132, 355); ctx.closePath(); ctx.fill();
    // robe folds
    ctx.strokeStyle = 'rgba(75, 57, 38, 0.2)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(120, 169); ctx.lineTo(120, 338); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(78, 180); ctx.quadraticCurveTo(67, 250, 63, 328); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(164, 180); ctx.quadraticCurveTo(176, 250, 182, 327); ctx.stroke();
    ctx.restore();
  }

  const DRAW = {
    moss: drawMoss, grass: drawGrass, flower: drawFlower, tree: drawTree,
    mushroom: drawMushroom, fish: drawFish, butterfly: drawButterfly,
    bird: drawBird, deer: drawDeer, human: drawHuman
  };

  const PARTICLE_COLORS = {
    moss: ['#5d7b5e', '#8aa27a', '#a7a273'],
    grass: ['#6d8b61', '#94aa7b', '#ccb274'],
    flower: ['#dca59b', '#edd0b9', '#7e9c6f', '#d2ae70'],
    tree: ['#55785a', '#78976d', '#a0865e', '#d2b37c'],
    mushroom: ['#bd7860', '#dac196', '#b5a07a'],
    fish: ['#c7b894', '#97b3ad', '#d4ba82'],
    butterfly: ['#dfb67b', '#e9b2a4', '#a9c6bb', '#e3ce9a'],
    bird: ['#e6d8b8', '#c8b28a', '#dbb475'],
    deer: ['#a4845a', '#c5a471', '#776144'],
    human: ['#d0ba92', '#a18b64', '#cbac79']
  };

  /* ============================================================
     场（Field）
     ============================================================ */

  class V5Field {
    constructor(canvas, opts) {
      opts = opts || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts;
      this.onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : null;
      this.onReset = typeof opts.onReset === 'function' ? opts.onReset : null;

      this.w = 0; this.h = 0; this.dpr = 1;
      this.layout = null;
      this.started = false;
      this.paused = true;
      this.time = 0;
      this.lives = [];
      this.particles = [];
      this.slotStates = [];
      this.laneStates = [];
      this.nextId = 1;
      this.hoverId = null;
      this.selectedId = null;
      this._rng = mulberry32((Date.now() ^ Math.floor(rand() * 0x7fffffff)) >>> 0);
      this._seeded = false;
      this._last = 0;
      this._raf = 0;
      this._tick = this._tick.bind(this);

      this._buildSeeds();
      this.resize();
      this._raf = requestAnimationFrame(this._tick);
    }

    /* —————————— 尺寸与缓存 —————————— */

    _buildSeeds() {
      let r = mulberry32(431257);
      this.rainSeeds = [];
      for (let i = 0; i < 20; i++) this.rainSeeds.push({ rel: r() - 0.5, ph: r(), speed: 0.24 + r() * 0.22, len: 0.035 + r() * 0.025 });
      this.moteSeeds = [];
      for (let i = 0; i < 9; i++) this.moteSeeds.push({ a: r() * TAU, rad: 0.2 + r() * 0.65, h: 0.2 + r() * 0.55, sp: 0.3 + r() * 0.5, ph: r() * TAU });
      this.soilSeeds = [];
      for (let i = 0; i < 14; i++) this.soilSeeds.push({ rel: r() - 0.5, h: 0.35 + r() * 0.5, ph: r(), speed: 0.045 + r() * 0.05, size: r() });
      this.windSeeds = [];
      for (let i = 0; i < 3; i++) this.windSeeds.push({ h: 0.46 + i * 0.15, speed: 0.006 + r() * 0.006, phase: r() * TAU, len: 0.95 + r() * 0.55 });
    }

    resize() {
      const cw = this.canvas.clientWidth || window.innerWidth || 1;
      const ch = this.canvas.clientHeight || window.innerHeight || 1;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cw === this.w && ch === this.h && dpr === this.dpr) return;

      const oldKey = this.layout ? this.layout.key : null;
      const wasStarted = this.started;
      this.w = cw; this.h = ch; this.dpr = dpr;
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let bg = this.bgCanvas;
      if (!bg) { bg = this.bgCanvas = document.createElement('canvas'); }
      bg.width = Math.round(cw * dpr);
      bg.height = Math.round(ch * dpr);
      this.bgCtx = bg.getContext('2d');
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const L = computeLayout(cw, ch);
      this.layout = L;
      const reset = oldKey !== L.key;

      if (reset) {
        this.lives = [];
        this.particles = [];
        this.slotStates = L.slots.map(function () { return { life: null, nextSpawnAt: 0, lastKind: null }; });
        this.laneStates = L.lanes.map(function () { return { life: null, nextSpawnAt: 0 }; });
        this.hoverId = null;
        this.selectedId = null;
        this._seeded = false;
      }

      this._buildBackdrop();
      this._syncPositions();
      this._updateHoverCursor();
      this._draw();

      if (reset && wasStarted) {
        this._seedInitial();
        this._syncPositions();
        if (this.onReset) this.onReset();
      }
    }

    /* —————————— 开场 / 运行 —————————— */

    begin() {
      if (this.started) return;
      this.started = true;
      this.time = 0;
      this._seedInitial();
      this._syncPositions();
      this._last = 0;
    }

    setPaused(v) { this.paused = !!v; }
    setHover(id) { this.hoverId = id == null ? null : id; this._updateHoverCursor(); }
    setSelected(id) { this.selectedId = id == null ? null : id; }
    getLife(id) { return this.lives.find(function (l) { return l.id === id; }) || null; }
    getLives() {
      const self = this;
      return this.lives.filter(function (l) { return !l.dead; }).map(function (l) {
        return {
          id: l.id, kind: l.kind, name: DATA.species[l.kind].name,
          air: l.air, x: l.x, y: l.air ? l.y : groundYForLife(l),
          alpha: self._alphaOf(l)
        };
      });
    }

    advance(seconds) {
      if (!this.started || !(seconds > 0)) return;
      let remain = seconds;
      while (remain > 0.0001) {
        const dt = Math.min(0.04, remain);
        this._simulate(dt);
        remain -= dt;
      }
      this._syncPositions();
      this._draw();
    }

    /* —————————— 初生 —————————— */

    _pickDuration(kind) {
      const d = DUR[kind];
      return {
        grow: range(d.grow[0], d.grow[1]),
        hold: range(d.hold[0], d.hold[1]),
        fade: range(d.fade[0], d.fade[1])
      };
    }

    _newLife(kind, opts) {
      const d = this._pickDuration(kind);
      const life = {
        id: this.nextId++, kind: kind,
        grow: d.grow, hold: d.hold, fade: d.fade,
        total: d.grow + d.hold + d.fade,
        age: 0, seed: Math.floor(this._rng() * 0x7fffffff),
        slotIndex: opts.slotIndex == null ? null : opts.slotIndex,
        laneIndex: opts.laneIndex == null ? null : opts.laneIndex,
        air: !!opts.air,
        x: 0, y: 0, gy: 0, angle: 0, h: 0, dir: 1,
        hit: null, dead: false, emitStage: 0
      };
      if (opts.ageFrac != null) life.age = life.total * clamp(opts.ageFrac, 0, 0.995);
      life.emitStage = Math.min(3, Math.floor(this._fadeOf(life) * 4));
      if (life.air && life.laneIndex != null && this.layout) {
        life.phase = this.layout.lanes[life.laneIndex].phase;
      }
      return life;
    }

    _seedInitial() {
      const L = this.layout;
      if (!L) return;
      this.lives = [];
      this.particles = [];
      this.slotStates.forEach(function (s) { s.life = null; s.nextSpawnAt = 0; s.lastKind = null; });
      this.laneStates.forEach(function (s) { s.life = null; s.nextSpawnAt = 0; });
      this.time = 0;

      const init = INITIAL[L.slots.length] || INITIAL[5];
      L.slots.forEach((slot, i) => {
        const kind = init.kinds[i] || slot.allowed[0];
        const life = this._newLife(kind, { slotIndex: i, ageFrac: init.age[i] == null ? 0.46 : init.age[i] });
        this.slotStates[i].life = life;
        this.slotStates[i].lastKind = kind;
        this.lives.push(life);
      });

      const airInit = L.lanes.length >= 3 ? [0.48, 0.38, 0.55] : [0.5, 0.4];
      L.lanes.forEach((lane, i) => {
        const life = this._newLife(lane.kind, { laneIndex: i, air: true, ageFrac: airInit[i] == null ? 0.45 : airInit[i] });
        this.laneStates[i].life = life;
        this.lives.push(life);
      });
      this._seeded = true;
    }

    _fadeOf(life) {
      return clamp((life.age - life.grow - life.hold) / life.fade, 0, 1);
    }

    _alphaOf(life) {
      const g = clamp(life.age / life.grow, 0, 1);
      const f = this._fadeOf(life);
      return easeOutCubic(clamp(g * 1.18, 0, 1)) * (1 - easeInOut(f));
    }

    _spawnGround(slotIndex, kind) {
      const life = this._newLife(kind, { slotIndex: slotIndex, ageFrac: 0 });
      this.slotStates[slotIndex].life = life;
      this.slotStates[slotIndex].lastKind = kind;
      this.lives.push(life);
      this._emit('born', life);
    }

    _spawnAir(laneIndex) {
      const lane = this.layout.lanes[laneIndex];
      const life = this._newLife(lane.kind, { laneIndex: laneIndex, air: true, ageFrac: 0 });
      this.laneStates[laneIndex].life = life;
      this.lives.push(life);
      this._emit('born', life);
    }

    _emit(type, life) {
      if (this.onEvent) this.onEvent(type, life);
    }

    _chooseKind(slotIndex) {
      const L = this.layout;
      const state = this.slotStates[slotIndex];
      const slot = L.slots[slotIndex];
      const counts = {};
      this.lives.forEach(function (l) { if (!l.dead) counts[l.kind] = (counts[l.kind] || 0) + 1; });
      let cand = slot.allowed.filter(function (kind) {
        return (counts[kind] || 0) < CAP(kind, L.mode);
      });
      if (!cand.length) return null;
      if (cand.length > 1) {
        const noRepeat = cand.filter(function (k) { return k !== state.lastKind; });
        if (noRepeat.length) cand = noRepeat;
      }
      let total = 0;
      const ws = cand.map(function (kind) {
        const w = W[kind] / (1 + (counts[kind] || 0) * 0.8);
        total += w;
        return w;
      });
      let pick = this._rng() * total;
      for (let i = 0; i < cand.length; i++) {
        pick -= ws[i];
        if (pick <= 0) return cand[i];
      }
      return cand[cand.length - 1];
    }

    /* —————————— 时间 —————————— */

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

      for (let i = 0; i < this.lives.length; i++) {
        const life = this.lives[i];
        if (life.dead) continue;
        life.age += dt;
        const f = this._fadeOf(life);
        if (f > 0) {
          const stage = Math.min(3, Math.floor(f * 4));
          if (stage > life.emitStage) {
            life.emitStage = stage;
            this._burst(life, 0.32);
          }
        }
        if (life.age >= life.total) {
          this._endLife(life);
        }
      }
      this.lives = this.lives.filter(function (l) { return !l.dead; });

      for (let i = 0; i < this.slotStates.length; i++) {
        const state = this.slotStates[i];
        if (state.life) continue;
        if (this.time < state.nextSpawnAt) continue;
        const kind = this._chooseKind(i);
        if (!kind) { state.nextSpawnAt = this.time + 1.1; continue; }
        this._spawnGround(i, kind);
        state.nextSpawnAt = 0;
      }
      for (let i = 0; i < this.laneStates.length; i++) {
        const state = this.laneStates[i];
        if (state.life) continue;
        if (this.time < state.nextSpawnAt) continue;
        this._spawnAir(i);
        state.nextSpawnAt = 0;
      }

      // dust
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.t += dt;
        if (p.t >= p.dur) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.g * dt;
        p.vx *= (1 - Math.min(0.9, p.drag * dt));
      }
    }

    _endLife(life) {
      if (life.dead) return;
      life.dead = true;
      this._burst(life, 1);
      if (life.air) {
        const s = this.laneStates[life.laneIndex];
        if (s && s.life === life) { s.life = null; s.nextSpawnAt = this.time + range(1.5, 3.4); }
      } else {
        const s = this.slotStates[life.slotIndex];
        if (s && s.life === life) { s.life = null; s.nextSpawnAt = this.time + range(1.2, 3.2); }
      }
      this._emit('died', life);
    }

    /* —————————— 位置 / 范围 —————————— */

    _syncPositions() {
      const L = this.layout;
      if (!L) return;
      for (let i = 0; i < this.lives.length; i++) {
        const life = this.lives[i];
        if (life.dead) continue;
        const kind = life.kind;
        const K = KIND[kind];
        life.h = L.unit * K.h;
        if (life.air) {
          const lane = L.lanes[life.laneIndex];
          const u = this.time * lane.speed + lane.phase;
          const xNorm = lane.baseX + Math.sin(u) * lane.amp;
          life.x = clamp(xNorm, 0.04, 0.96) * L.w;
          life.gy = groundY(L, life.x);
          life.y = life.gy - L.unit * lane.alt + Math.sin(u * 3.1 + 1.3) * L.unit * 0.014;
          life.dir = Math.cos(u) >= 0 ? 1 : -1;
          life.angle = 0;
          life.hit = {
            cx: life.x, cy: life.y,
            rx: life.h * K.hit.rx, ry: life.h * K.hit.ry
          };
        } else {
          const slot = L.slots[life.slotIndex];
          life.x = slot.xNorm * L.w;
          life.gy = groundY(L, life.x);
          life.y = life.gy;
          life.angle = Math.atan2(life.x - L.cx, L.cy - life.gy) * 0.9;
          if (kind === 'fish') {
            life.hit = {
              cx: life.x, cy: life.gy + L.unit * 0.075,
              rx: life.h * 0.62, ry: life.h * 0.38
            };
          } else {
            life.hit = {
              cx: life.x,
              cy: life.gy - life.h * K.hit.cy,
              rx: life.h * K.hit.rx,
              ry: life.h * K.hit.ry
            };
          }
        }
      }
    }

    hitTest(x, y) {
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < this.lives.length; i++) {
        const life = this.lives[i];
        if (life.dead || !life.hit) continue;
        if (this._alphaOf(life) < 0.06) continue;
        const dx = (x - life.hit.cx) / life.hit.rx;
        const dy = (y - life.hit.cy) / life.hit.ry;
        const d = dx * dx + dy * dy;
        if (d <= 1 && d < bestScore) { best = life; bestScore = d; }
      }
      return best;
    }

    _updateHoverCursor() {
      if (!this.canvas) return;
      this.canvas.style.cursor = this.hoverId ? 'pointer' : 'default';
    }

    /* —————————— 光尘与消散 —————————— */

    _burst(life, power) {
      const h = life.h || (this.layout ? this.layout.unit * KIND[life.kind].h : 20);
      const hit = life.hit;
      if (!hit) return;
      const cols = PARTICLE_COLORS[life.kind] || ['#d5b784'];
      const n = Math.round(clamp(power * (12 + h * 0.045), 3, 30));
      const unit = this.layout ? this.layout.unit : 100;
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU;
        const rr = Math.sqrt(rand());
        const x = hit.cx + Math.cos(a) * hit.rx * rr * 0.86;
        const y = hit.cy + Math.sin(a) * hit.ry * rr * 0.86;
        this.particles.push({
          x: x, y: y,
          vx: (rand() - 0.5) * unit * 0.16 * power + Math.cos(a) * unit * 0.02,
          vy: -unit * (0.025 + rand() * 0.1) * power,
          g: unit * (0.028 + rand() * 0.028),
          drag: 0.55,
          t: 0,
          dur: 1.0 + rand() * 1.5,
          size: clamp(unit * (0.003 + rand() * 0.005), 0.8, 2.8),
          color: cols[Math.floor(rand() * cols.length)],
          rot: rand() * TAU,
          len: 0.7 + rand() * 1.5
        });
      }
    }

    /* —————————— 画：底图 —————————— */

    _buildBackdrop() {
      const L = this.layout, c = this.bgCtx, w = L.w, h = L.h;
      this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      // sky
      let g = c.createLinearGradient(0, 0, 0, h * 0.82);
      g.addColorStop(0, '#02090b');
      g.addColorStop(0.46, '#081612');
      g.addColorStop(0.78, '#12231b');
      g.addColorStop(1, '#0b1712');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      // warm ground glow and upper-left darkness
      g = c.createRadialGradient(w * 0.6, h * 0.56, 0, w * 0.6, h * 0.56, h * 0.62);
      g.addColorStop(0, 'rgba(206, 166, 102, 0.14)');
      g.addColorStop(0.4, 'rgba(172, 133, 81, 0.055)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      g = c.createRadialGradient(w * 0.34, h * 0.35, 0, w * 0.34, h * 0.35, w * 0.55);
      g.addColorStop(0, 'rgba(5, 14, 19, 0.26)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      // stars — scattered only above the ground
      const rnd = mulberry32(85213);
      const starCount = Math.round(clamp((w * h) / 11000, 34, 150));
      for (let i = 0; i < starCount; i++) {
        const x = rnd() * w;
        const top = groundY(L, x) - 24;
        if (top < 8) continue;
        const y = 4 + Math.pow(rnd(), 0.8) * Math.max(1, top - 8);
        const r = 0.35 + Math.pow(rnd(), 2.4) * 1.25;
        const a = 0.13 + rnd() * 0.55;
        c.fillStyle = rnd() < 0.17 ? `rgba(241, 216, 174, ${a})` : `rgba(206, 225, 227, ${a})`;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
        if (r > 1.15) {
          c.strokeStyle = `rgba(232, 216, 181, ${a * 0.24})`;
          c.lineWidth = 0.6;
          c.beginPath(); c.moveTo(x - r * 4, y); c.lineTo(x + r * 4, y); c.moveTo(x, y - r * 4); c.lineTo(x, y + r * 4); c.stroke();
        }
      }

      // sun
      const S = L.sun;
      g = c.createRadialGradient(S.x, S.y, S.r * 0.2, S.x, S.y, S.r * 5.8);
      g.addColorStop(0, 'rgba(244, 215, 155, 0.16)');
      g.addColorStop(0.24, 'rgba(230, 190, 117, 0.075)');
      g.addColorStop(0.6, 'rgba(183, 143, 82, 0.02)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(S.x, S.y, S.r * 5.8, 0, TAU); c.fill();
      g = c.createRadialGradient(S.x - S.r * 0.3, S.y - S.r * 0.32, 0, S.x, S.y, S.r);
      g.addColorStop(0, '#f7e9c1');
      g.addColorStop(0.52, '#e1c086');
      g.addColorStop(1, '#aa7f4d');
      c.fillStyle = g;
      c.beginPath(); c.arc(S.x, S.y, S.r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255, 236, 189, 0.13)';
      c.lineWidth = 1;
      c.beginPath(); c.arc(S.x, S.y, S.r * 1.45, 0, TAU); c.stroke();

      // a faint shaft from sun towards the horizon
      c.save();
      c.globalCompositeOperation = 'lighter';
      g = c.createLinearGradient(S.x, S.y, w * 0.35, L.horizon0 + 100);
      g.addColorStop(0, 'rgba(234, 195, 124, 0.03)');
      g.addColorStop(1, 'rgba(234, 195, 124, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(S.x - S.r * 0.8, S.y + S.r * 0.5);
      c.lineTo(w * 0.4, h * 0.45);
      c.lineTo(w * 0.23, L.horizon0 + h * 0.11);
      c.lineTo(w * 0.07, L.horizon0 + h * 0.15);
      c.closePath();
      c.fill();
      c.restore();

      // horizon path
      const topPath = new Path2D();
      const step = Math.max(8, w / 110);
      topPath.moveTo(-4, groundY(L, -4));
      for (let x = 0; x <= w + 4; x += step) topPath.lineTo(x, groundY(L, x));
      const area = new Path2D(topPath);
      area.lineTo(w + 4, h + 8);
      area.lineTo(-4, h + 8);
      area.closePath();

      // outer rim light
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(142, 184, 162, 0.036)';
      c.lineWidth = Math.max(14, L.unit * 0.1);
      c.stroke(topPath);
      c.restore();

      // planet body
      g = c.createLinearGradient(0, L.horizon0, 0, h);
      g.addColorStop(0, '#1f362b');
      g.addColorStop(0.15, '#172b22');
      g.addColorStop(0.4, '#0c1d16');
      g.addColorStop(0.75, '#06100c');
      g.addColorStop(1, '#020806');
      c.fillStyle = g;
      c.fill(area);

      c.save();
      c.clip(area);

      // a warm patch of lit ground near the middle
      g = c.createRadialGradient(w * 0.55, L.horizon0 + h * 0.05, 0, w * 0.55, L.horizon0 + h * 0.05, w * 0.66);
      g.addColorStop(0, 'rgba(174, 150, 96, 0.12)');
      g.addColorStop(0.38, 'rgba(90, 110, 73, 0.055)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, L.horizon0 - 20, w, h - L.horizon0 + 20);

      // ink washes
      const washCols = ['rgba(72, 110, 86, 0.22)', 'rgba(45, 91, 79, 0.22)', 'rgba(112, 94, 62, 0.14)', 'rgba(23, 55, 42, 0.3)', 'rgba(40, 70, 74, 0.15)'];
      const wr = mulberry32(9227);
      for (let i = 0; i < 26; i++) {
        const xn = wr();
        const x = xn * w;
        const gy = groundY(L, x);
        const y = gy + L.unit * (0.03 + wr() * 0.66);
        const rx = L.unit * (0.22 + wr() * 0.45);
        const ry = rx * (0.16 + wr() * 0.22);
        c.save();
        c.translate(x, y);
        c.scale(1, ry / rx);
        const wg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        wg.addColorStop(0, washCols[i % washCols.length]);
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = wg;
        c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
        c.restore();
      }

      // contour lines, like a topographic memory of the globe
      for (let j = 0; j < 6; j++) {
        const off = L.unit * (0.14 + j * 0.115);
        c.beginPath();
        const st = Math.max(12, w / 70);
        for (let x = -20; x <= w + 20; x += st) {
          const y = groundY(L, x) + off + Math.sin(x * 0.006 + j * 1.7) * off * 0.12 + Math.sin(x * 0.015 - j) * off * 0.035;
          if (x === -20) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.strokeStyle = j === 0 ? 'rgba(211, 191, 145, 0.055)' : 'rgba(189, 195, 161, 0.038)';
        c.lineWidth = 1;
        c.stroke();
      }

      // pond
      const P = L.pond;
      c.save();
      c.translate(P.x, P.y);
      c.scale(1, P.h / P.w);
      const pg = c.createRadialGradient(-P.w * 0.1, -P.w * 0.14, 0, 0, 0, P.w * 0.52);
      pg.addColorStop(0, '#183c42');
      pg.addColorStop(0.45, '#0c292f');
      pg.addColorStop(1, '#061417');
      c.fillStyle = pg;
      c.beginPath(); c.arc(0, 0, P.w * 0.5, 0, TAU); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(166, 201, 194, 0.23)';
      c.lineWidth = 1.1;
      c.beginPath(); c.ellipse(P.x, P.y, P.w * 0.5, P.h * 0.5, 0, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(190, 216, 192, 0.13)';
      c.lineWidth = 1;
      c.beginPath(); c.ellipse(P.x - P.w * 0.09, P.y - P.h * 0.1, P.w * 0.22, P.h * 0.12, 0.06, 0.4, 2.5); c.stroke();
      c.beginPath(); c.ellipse(P.x + P.w * 0.07, P.y + P.h * 0.1, P.w * 0.14, P.h * 0.07, 0.05, 2.7, 5.1); c.stroke();
      // a glint
      c.fillStyle = 'rgba(229, 212, 166, 0.1)';
      c.beginPath(); c.ellipse(P.x - P.w * 0.05, P.y - P.h * 0.13, P.w * 0.075, P.h * 0.028, 0, 0, TAU); c.fill();

      c.restore();

      // horizon line + glow
      let hg = c.createLinearGradient(0, 0, w, 0);
      hg.addColorStop(0, 'rgba(166, 198, 176, 0)');
      hg.addColorStop(0.16, 'rgba(181, 210, 183, 0.24)');
      hg.addColorStop(0.43, 'rgba(240, 217, 167, 0.52)');
      hg.addColorStop(0.63, 'rgba(217, 199, 156, 0.4)');
      hg.addColorStop(0.84, 'rgba(171, 202, 177, 0.21)');
      hg.addColorStop(1, 'rgba(166, 198, 176, 0)');
      c.save();
      c.strokeStyle = hg;
      c.lineWidth = 1.4;
      c.stroke(topPath);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = hg;
      c.globalAlpha = 0.11;
      c.lineWidth = Math.max(14, L.unit * 0.075);
      c.stroke(topPath);
      c.restore();
    }

    /* —————————— 画：天气 —————————— */

    _drawWeather(ctx, L, t) {
      const w = L.w, h = L.h, unit = L.unit;

      // 光：地上一片会走的暖金光斑，和光里的浮尘
      const lxN = 0.5 + 0.28 * Math.sin(t * 0.05 + 0.4) + 0.06 * Math.sin(t * 0.17 + 1.1);
      const lx = clamp(lxN, 0.08, 0.92) * w;
      const lgy = groundY(L, lx);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(lx, lgy - unit * 0.04);
      ctx.scale(1, 0.27);
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.95);
      g.addColorStop(0, 'rgba(245, 200, 124, 0.23)');
      g.addColorStop(0.4, 'rgba(232, 172, 92, 0.085)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, unit * 0.95, 0, TAU); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.moteSeeds.length; i++) {
        const m = this.moteSeeds[i];
        const x = lx + Math.cos(m.a) * m.rad * unit + Math.sin(t * 0.33 + m.ph) * unit * 0.03;
        const y = lgy - unit * m.h - Math.abs(Math.sin(t * m.sp + m.ph)) * unit * 0.1;
        const a = 0.15 + 0.16 * (0.5 + 0.5 * Math.sin(t * 0.7 + m.ph));
        ctx.fillStyle = `rgba(239, 204, 137, ${a})`;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, unit * 0.008), 0, TAU); ctx.fill();
      }
      ctx.restore();

      // 水：一片会走的云和雨
      const wxN = 0.5 + 0.34 * Math.sin(t * 0.043 + 2.2);
      const wx = clamp(wxN, 0.08, 0.92) * w;
      const wgy = groundY(L, wx);
      ctx.save();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(109, 143, 147, 0.075)';
        ctx.beginPath();
        ctx.ellipse(wx + (i - 2) * unit * 0.13, wgy - unit * 1.3 + Math.sin(t * 0.13 + i) * unit * 0.022, unit * 0.25, unit * 0.062, -0.05, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.rainSeeds.length; i++) {
        const s = this.rainSeeds[i];
        const u = (t * s.speed + s.ph) % 1;
        const x = wx + s.rel * unit * 1.0 + u * unit * 0.08;
        const y = wgy - unit * 1.25 + u * unit * 1.12;
        const a = Math.sin(Math.min(1, u) * Math.PI) * 0.34;
        ctx.strokeStyle = `rgba(155, 194, 203, ${a})`;
        ctx.lineWidth = Math.max(0.8, unit * s.len * 0.055);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - unit * 0.017, y + unit * s.len);
        ctx.stroke();
      }
      ctx.restore();

      // 风：空中的几笔游丝
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.windSeeds.length; i++) {
        const s = this.windSeeds[i];
        const span = w * 0.32 + unit * s.len * 0.2;
        const xStart = ((t * 9 * s.speed + s.phase * 0.6) / (Math.PI * 2)) % 1 * (w + span * 2) - span;
        const yBase = groundY(L, clamp(xStart + span * 0.5, 0, w)) - unit * s.h + Math.sin(t * 0.21 + s.phase) * unit * 0.045;
        ctx.beginPath();
        ctx.moveTo(xStart, yBase);
        for (let k = 1; k <= 4; k++) {
          const x = xStart + span * k / 4;
          const y = yBase + Math.sin(k * 1.45 + t * 0.4 + s.phase) * unit * 0.035 - k * unit * 0.01;
          if (k === 1) ctx.quadraticCurveTo(x - span * 0.16, yBase - unit * 0.03, x, y);
          else ctx.quadraticCurveTo(x - span * 0.1, y + unit * 0.04, x, y);
        }
        ctx.strokeStyle = `rgba(213, 222, 209, ${0.075 + i * 0.035})`;
        ctx.lineWidth = Math.max(0.8, unit * 0.0065);
        ctx.stroke();
      }
      ctx.restore();

      // 土：从地面升起的细土气
      const sxN = 0.5 + 0.27 * Math.sin(t * 0.05 + 3.6);
      const sx = clamp(sxN, 0.08, 0.92) * w;
      const sgy = groundY(L, sx);
      ctx.save();
      for (let i = 0; i < this.soilSeeds.length; i++) {
        const s = this.soilSeeds[i];
        const u = (t * s.speed + s.ph) % 1;
        const x = sx + s.rel * unit * 1.25 + Math.sin(u * 4 + s.ph * 9) * unit * 0.028;
        const y = sgy - unit * s.h * u - unit * 0.01;
        const a = (1 - u) * 0.28;
        ctx.fillStyle = `rgba(198, 155, 100, ${a})`;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.7, unit * (0.004 + s.size * 0.004)), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    /* —————————— 画：万物 —————————— */

    _drawLife(ctx, life, t) {
      const L = this.layout, kind = life.kind, K = KIND[kind];
      const g = clamp(life.age / life.grow, 0, 1);
      const f = this._fadeOf(life);
      const appear = easeOutCubic(clamp(g * 1.18, 0, 1));
      const alpha = appear * (1 - easeInOut(f));
      if (alpha <= 0.002) return;
      const h = L.unit * K.h * (0.32 + 0.68 * appear) * (1 - 0.09 * f);
      const rnd = mulberry32(life.seed);
      if (!h) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (life.air) {
        ctx.translate(life.x, life.y + Math.sin(t * 0.9 + life.phase) * L.unit * 0.008);
        ctx.rotate(Math.sin(t * 0.5 + life.phase) * 0.06 * life.dir);
        ctx.scale(life.dir, 1);
        if (kind === 'butterfly') drawButterfly(ctx, h, t, rnd, life);
        else drawBird(ctx, h, t, rnd, life);
      } else {
        ctx.translate(life.x, life.gy + 1);
        let sway = Math.sin(t * 0.47 + life.seed * 0.00017) * 0.017;
        if (kind === 'grass') sway *= 2.2;
        if (kind === 'flower') sway *= 1.5;
        if (kind === 'tree') sway *= 0.8;
        if (kind === 'fish' || kind === 'deer' || kind === 'human' || kind === 'mushroom') sway = 0;
        ctx.rotate(life.angle + sway);
        DRAW[kind](ctx, h, t, rnd, life);
      }
      ctx.restore();
    }

    _drawLives(ctx, L, t) {
      const ground = [];
      const air = [];
      for (let i = 0; i < this.lives.length; i++) {
        const l = this.lives[i];
        if (l.dead) continue;
        if (l.air) air.push(l); else ground.push(l);
      }
      ground.sort(function (a, b) { return a.gy - b.gy; });
      for (let i = 0; i < ground.length; i++) this._drawLife(ctx, ground[i], t);
      for (let i = 0; i < air.length; i++) this._drawLife(ctx, air[i], t);
    }

    _drawParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const u = p.t / p.dur;
        const a = Math.pow(1 - u, 1.35);
        if (a <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.len > 1.25) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + p.t * 0.8);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * p.len, p.size * 0.5, 0, 0, TAU);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawGatherings(ctx, t) {
      // 新形未成之前：几点有色的缘，从四周围拢来。
      const L = this.layout;
      for (let i = 0; i < this.lives.length; i++) {
        const life = this.lives[i];
        if (life.dead || life.age >= life.grow || !life.hit) continue;
        const g = clamp(life.age / life.grow, 0, 1);
        if (g < 0.04) continue;
        const needs = DATA.species[life.kind].needs;
        const hit = life.hit;
        const pad = Math.max(7, L.unit * 0.035);
        const rx = hit.rx + pad;
        const ry = hit.ry + pad;
        const shrink = Math.pow(1 - g, 0.8);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < needs.length; k++) {
          const cond = DATA.conditions[needs[k]];
          if (!cond) continue;
          for (let s = 0; s < 2; s++) {
            const idx = k * 2 + s;
            const ang = idx / (needs.length * 2) * TAU + Math.sin(t * 0.27 + life.seed * 0.00001) * 0.16;
            const dist = 0.74 + shrink * (0.95 + s * 0.28) + Math.sin(t * 0.65 + idx + life.seed * 0.001) * 0.05;
            const x = hit.cx + Math.cos(ang) * rx * dist;
            const y = hit.cy + Math.sin(ang) * ry * dist;
            const a = (1 - g) * (0.45 + 0.3 * g) * (s ? 0.68 : 1);
            ctx.globalAlpha = a;
            ctx.fillStyle = cond.color;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(1, L.unit * 0.0085), 0, TAU);
            ctx.fill();
            ctx.globalAlpha = a * 0.35;
            ctx.strokeStyle = cond.color;
            ctx.lineWidth = Math.max(0.6, L.unit * 0.004);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - Math.cos(ang) * rx * 0.16, y - Math.sin(ang) * ry * 0.16);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    _drawSelection(ctx) {
      const id = this.selectedId != null ? this.selectedId : this.hoverId;
      if (id == null) return;
      const life = this.getLife(id);
      if (!life || !life.hit) return;
      const hit = life.hit;
      const selected = this.selectedId != null && life.id === this.selectedId;
      ctx.save();
      if (selected) {
        const keys = DATA.species[life.kind].needs;
        const pad = Math.max(10, this.layout.unit * 0.046);
        const rx = hit.rx + pad, ry = hit.ry + pad;
        const n = keys.length;
        for (let i = 0; i < n; i++) {
          const cond = DATA.conditions[keys[i]];
          if (!cond) continue;
          const a0 = -Math.PI / 2 + i * TAU / n + 0.1;
          const a1 = a0 + (TAU / n) * 0.68;
          ctx.strokeStyle = cond.color;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = Math.max(1.4, this.layout.unit * 0.008);
          ctx.beginPath();
          ctx.ellipse(hit.cx, hit.cy, rx, ry, 0, a0, a1);
          ctx.stroke();
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = cond.color;
          ctx.beginPath();
          ctx.arc(hit.cx + Math.cos(a0) * rx, hit.cy + Math.sin(a0) * ry, Math.max(1.5, this.layout.unit * 0.009), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#e9d8b5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(hit.cx, hit.cy, rx, ry, 0, 0, TAU);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.25;
        ctx.strokeStyle = '#eedeb8';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.ellipse(hit.cx, hit.cy, hit.rx + 7, hit.ry + 7, 0, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    /* —————————— 每帧 —————————— */

    _draw() {
      const ctx = this.ctx, L = this.layout;
      if (!ctx || !L) return;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);

      this._drawWeather(ctx, L, this.time);
      this._drawLives(ctx, L, this.time);
      this._drawGatherings(ctx, this.time);
      this._drawParticles(ctx);
      this._drawSelection(ctx);
    }
  }

  function groundYForLife(life) { return life.y; }

  window.TiandiV5Field = V5Field;
})();

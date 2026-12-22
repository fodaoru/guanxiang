/*
 * 《观天地》 · 缘起 · 天地 v7 · 生生
 * ------------------------------------------------------------
 * 只取大地的三分之一圆（120°）。
 * 天在上，日在上头；土在下。
 * 物从弧线上生起，散回土里；有时，就在原处，收成另一物。
 *
 * 没有固定的物位，也没有固定的去向。
 * 「生」是一口气从土里长出来，「灭」是收回去，「化」是同一处再长成另一个。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V7_DATA;
  const TAU = Math.PI * 2;
  const HALF = Math.PI / 3;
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
     天地：一段 120° 的弧
     ============================================================ */

  function computeLayout(w, h) {
    const short = h < 480;
    const tall = !short && w / h < 1.15;
    const mode = short ? 'short' : tall ? 'tall' : 'wide';

    // 弦宽 = 视口宽（留一点边）。弦所对的圆心角正好 120°。
    const margin = Math.max(4, Math.min(10, w * 0.006));
    const R = (w * 0.5 - margin) / Math.sin(HALF);
    const cx = w * 0.5;
    const apexRatio = mode === 'wide' ? 0.32 : mode === 'tall' ? 0.45 : 0.29;
    const apexY = h * apexRatio;
    const cy = apexY + R;
    const endY = cy - R * Math.cos(HALF);

    const U = clamp(Math.min(w * (mode === 'tall' ? 0.10 : 0.09), h * 0.10), 32, 88);
    const arcLen = R * HALF * 2;
    const cap = mode === 'wide' ? 16 : mode === 'tall' ? 12 : 10;
    const target = clamp(Math.round(arcLen / (U * 1.68)), 6, cap);
    const placeHalf = HALF * (mode === 'short' ? 0.80 : 0.88);

    const sunR = clamp(Math.min(w * 0.06, h * 0.075), 18, 46);
    const sun = {
      x: w * 0.79,
      y: mode === 'short' ? h * 0.18 : mode === 'tall' ? h * 0.18 : h * 0.235,
      r: sunR
    };

    return {
      w: w, h: h, mode: mode,
      cx: cx, cy: cy, R: R, apexY: apexY, endY: endY,
      U: U, target: target, placeHalf: placeHalf, margin: margin,
      sun: sun,
      arcLen: arcLen
    };
  }

  function xToAngle(L, x) {
    return Math.asin(clamp((x - L.cx) / L.R, -1, 1));
  }

  function surfaceY(L, x) {
    const a = xToAngle(L, x);
    return L.cy - L.R * Math.cos(a);
  }

  function surfacePoint(L, a) {
    return { x: L.cx + L.R * Math.sin(a), y: L.cy - L.R * Math.cos(a) };
  }

  function traceGround(ctx, L) {
    const xL = L.cx - L.R * Math.sin(HALF);
    const xR = L.cx + L.R * Math.sin(HALF);
    ctx.beginPath();
    ctx.moveTo(0, L.h);
    ctx.lineTo(0, L.endY);
    ctx.lineTo(xL, L.endY);
    ctx.arc(L.cx, L.cy, L.R, -Math.PI / 2 - HALF, -Math.PI / 2 + HALF, false);
    ctx.lineTo(xR, L.endY);
    ctx.lineTo(L.w, L.endY);
    ctx.lineTo(L.w, L.h);
    ctx.closePath();
  }

  /* ============================================================
     物形：都以根/足在 (0,0)，向上（负 y）生长。
     单位是布局里的 U。
     ============================================================ */

  const GROUP_STYLE = {
    plant: { fill: 'rgba(207,222,194,0.90)', stroke: 'rgba(240,247,222,0.94)' },
    water: { fill: 'rgba(199,226,217,0.90)', stroke: 'rgba(239,250,238,0.94)' },
    small: { fill: 'rgba(248,233,200,0.90)', stroke: 'rgba(255,247,223,0.95)' },
    animal: { fill: 'rgba(243,228,198,0.90)', stroke: 'rgba(255,247,223,0.95)' },
    bird: { fill: 'rgba(244,231,204,0.90)', stroke: 'rgba(255,248,225,0.95)' },
    human: { fill: 'rgba(249,235,208,0.93)', stroke: 'rgba(255,249,231,0.96)' }
  };

  function setInk(ctx, kind) {
    const sp = DATA.species[kind];
    let s = GROUP_STYLE[sp.group] || GROUP_STYLE.animal;
    if (kind === 'firefly') s = { fill: 'rgba(250,216,128,0.94)', stroke: 'rgba(255,245,203,0.96)' };
    ctx.fillStyle = s.fill;
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = 0.035;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  function leaf(ctx, x, y, ang, len, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(len * 0.52, 0, len * 0.52, width, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function inkDot(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,8,0.76)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function quadPoint(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y
    };
  }

  function quadTangent(p0, p1, p2, t) {
    return Math.atan2(
      2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
      2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x)
    );
  }

  function formMoss(ctx) {
    const domes = [[-0.2, 0, 0.14, 0.1], [0, -0.01, 0.16, 0.12], [0.21, 0, 0.13, 0.095]];
    domes.forEach(function (d) {
      ctx.beginPath();
      ctx.ellipse(d[0], d[1], d[2], d[3], 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fill();
    });
    ctx.lineWidth = 0.022;
    const stems = [[-0.16, -0.1, -0.18, -0.25], [0, -0.12, -0.02, -0.29], [0.16, -0.1, 0.15, -0.21]];
    stems.forEach(function (s) {
      ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[2], s[3], 0.028, 0, TAU); ctx.fill();
    });
  }

  function formGrass(ctx) {
    const blades = [
      [-0.27, -0.32, -0.52], [-0.19, -0.26, -0.63], [-0.1, -0.14, -0.57],
      [-0.02, -0.01, -0.71], [0.07, 0.11, -0.62], [0.17, 0.22, -0.68], [0.26, 0.33, -0.54]
    ];
    ctx.lineWidth = 0.048;
    blades.forEach(function (b, i) {
      ctx.beginPath();
      ctx.moveTo(b[0], 0.01);
      ctx.quadraticCurveTo(b[0] + (b[1] - b[0]) * 0.3, -0.26, b[1], b[2]);
      ctx.stroke();
      if (i % 2 === 1) {
        ctx.save();
        ctx.translate(b[1], b[2]);
        ctx.rotate(0.15);
        ctx.beginPath(); ctx.ellipse(0, -0.055, 0.042, 0.082, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    });
  }

  function formFern(ctx) {
    const p0 = { x: 0, y: -0.02 };
    const fronds = [
      { p1: { x: -0.2, y: -0.36 }, p2: { x: -0.42, y: -0.64 } },
      { p1: { x: -0.04, y: -0.47 }, p2: { x: -0.08, y: -0.85 } },
      { p1: { x: 0.14, y: -0.37 }, p2: { x: 0.38, y: -0.61 } },
      { p1: { x: -0.26, y: -0.2 }, p2: { x: -0.45, y: -0.35 } }
    ];
    ctx.lineWidth = 0.03;
    fronds.forEach(function (f) {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(f.p1.x, f.p1.y, f.p2.x, f.p2.y);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const t = 0.3 + i * 0.135;
        const p = quadPoint(p0, f.p1, f.p2, t);
        const ang = quadTangent(p0, f.p1, f.p2, t);
        for (let side = -1; side <= 1; side += 2) {
          leaf(ctx, p.x, p.y, ang + side * 1.05, 0.14 - i * 0.012, 0.032);
        }
      }
    });
  }

  function formBamboo(ctx) {
    const stalks = [
      { x: -0.17, top: -1.36, lean: -0.05 },
      { x: 0.03, top: -1.7, lean: 0.02 },
      { x: 0.19, top: -1.16, lean: 0.06 }
    ];
    stalks.forEach(function (s) {
      const p0 = { x: s.x, y: 0 };
      const p1 = { x: s.x + s.lean * 0.3, y: s.top * 0.55 };
      const p2 = { x: s.x + s.lean, y: s.top };
      ctx.lineWidth = 0.055;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); ctx.stroke();
      ctx.lineWidth = 0.022;
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        const p = quadPoint(p0, p1, p2, t);
        ctx.beginPath(); ctx.moveTo(p.x - 0.033, p.y); ctx.lineTo(p.x + 0.033, p.y + 0.004); ctx.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const t = 0.68 + k * 0.1;
        const p = quadPoint(p0, p1, p2, t);
        const ang = quadTangent(p0, p1, p2, t);
        const side = k % 2 ? 1 : -1;
        leaf(ctx, p.x, p.y, ang + side * 0.92, 0.23 - k * 0.025, 0.042);
      }
    });
  }

  function formFlower(ctx) {
    ctx.lineWidth = 0.042;
    ctx.beginPath(); ctx.moveTo(0, 0.01); ctx.quadraticCurveTo(-0.06, -0.22, 0, -0.43); ctx.stroke();
    leaf(ctx, -0.01, -0.24, -2.35, 0.22, 0.058);
    leaf(ctx, 0.01, -0.33, -0.68, 0.2, 0.052);
    const hx = 0, hy = -0.57;
    ctx.save();
    ctx.translate(hx, hy);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 6 + 0.2);
      ctx.beginPath(); ctx.ellipse(0, -0.16, 0.083, 0.18, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    inkDot(ctx, hx, hy, 0.052);
  }

  function formTree(ctx) {
    // roots and trunk
    ctx.beginPath();
    ctx.moveTo(-0.16, 0);
    ctx.quadraticCurveTo(-0.075, -0.02, -0.065, -0.14);
    ctx.quadraticCurveTo(-0.045, -0.42, -0.035, -0.63);
    ctx.lineTo(0.035, -0.63);
    ctx.quadraticCurveTo(0.045, -0.42, 0.065, -0.14);
    ctx.quadraticCurveTo(0.075, -0.02, 0.16, 0);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.moveTo(0, -0.56); ctx.quadraticCurveTo(-0.15, -0.76, -0.36, -0.96); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.01, -0.56); ctx.quadraticCurveTo(0.16, -0.78, 0.35, -0.95); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.02, -0.75); ctx.lineTo(0.04, -1.02); ctx.stroke();

    const clumps = [
      [-0.36, -1.25, 0.32, 0.24], [0.35, -1.27, 0.34, 0.25],
      [-0.08, -1.5, 0.39, 0.25], [0.11, -1.68, 0.3, 0.21],
      [-0.27, -1.64, 0.24, 0.18], [0.28, -1.55, 0.23, 0.18],
      [0.01, -1.22, 0.27, 0.2]
    ];
    clumps.forEach(function (c) {
      ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2], c[3], 0, 0, TAU); ctx.fill();
    });
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + i * Math.PI / 8;
      ctx.save();
      ctx.translate(Math.cos(a) * 0.57, -1.44 + Math.sin(a) * 0.43);
      ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, 0, 0.085, 0.034, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function formMushroom(ctx) {
    const shrooms = [
      { x: -0.17, top: -0.23, cap: -0.28, rx: 0.21, ry: 0.12 },
      { x: 0.06, top: -0.36, cap: -0.42, rx: 0.17, ry: 0.1 },
      { x: 0.22, top: -0.12, cap: -0.16, rx: 0.12, ry: 0.075 }
    ];
    shrooms.forEach(function (s) {
      ctx.lineWidth = 0.062;
      ctx.beginPath(); ctx.moveTo(s.x, 0); ctx.quadraticCurveTo(s.x - 0.025, s.top * 0.5, s.x - 0.015, s.top); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s.x, s.cap, s.rx, s.ry, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.fillStyle = 'rgba(7,13,10,0.38)';
      ctx.beginPath(); ctx.ellipse(s.x, s.cap, s.rx * 0.82, s.ry * 0.2, 0, 0, Math.PI); ctx.fill();
      ctx.restore();
    });
  }

  function formVine(ctx) {
    ctx.lineWidth = 0.036;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-0.06, -0.16, 0.1, -0.3, -0.12, -0.4);
    ctx.bezierCurveTo(-0.28, -0.48, -0.12, -0.61, 0.06, -0.56);
    ctx.bezierCurveTo(0.18, -0.52, 0.14, -0.66, 0.06, -0.68);
    ctx.bezierCurveTo(-0.02, -0.7, -0.04, -0.61, 0.02, -0.58);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -0.03);
    ctx.quadraticCurveTo(0.22, -0.15, 0.44, -0.1);
    ctx.stroke();
    leaf(ctx, -0.02, -0.18, -0.8, 0.16, 0.04);
    leaf(ctx, 0.02, -0.3, -2.1, 0.15, 0.038);
    leaf(ctx, -0.14, -0.43, -2.5, 0.15, 0.037);
    leaf(ctx, 0.08, -0.57, -0.7, 0.14, 0.036);
    leaf(ctx, 0.25, -0.12, -0.45, 0.14, 0.035);
  }

  function formLotus(ctx) {
    // little pool
    ctx.lineWidth = 0.025;
    ctx.beginPath(); ctx.ellipse(0, -0.005, 0.37, 0.05, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -0.005, 0.26, 0.032, 0, 0, TAU); ctx.stroke();

    ctx.lineWidth = 0.032;
    ctx.beginPath(); ctx.moveTo(0, -0.02); ctx.quadraticCurveTo(-0.1, -0.24, -0.19, -0.47); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.02, -0.02); ctx.quadraticCurveTo(0.1, -0.28, 0.2, -0.5); ctx.stroke();

    ctx.save();
    ctx.translate(-0.2, -0.5);
    ctx.rotate(-0.16);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.28, 0.085, 0, 0, TAU); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(0.2, -0.53);
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * 0.33);
      ctx.beginPath(); ctx.ellipse(0, -0.13, 0.072, 0.16, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    inkDot(ctx, 0.2, -0.55, 0.038);
  }

  function formFirefly(ctx) {
    ctx.lineWidth = 0.03;
    [-0.1, 0, 0.1].forEach(function (x, i) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + (i - 1) * 0.06, -0.16, x + (i - 1) * 0.14, -0.31 - i * 0.035);
      ctx.stroke();
    });
    const pts = [[-0.2, -0.56], [0.14, -0.66], [0.26, -0.36], [-0.04, -0.81], [0.05, -0.45]];
    pts.forEach(function (p, i) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(249,206,112,0.14)';
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(252,217,123,0.96)';
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.04, 0, TAU); ctx.fill();
      if (i === 1 || i === 3) {
        ctx.strokeStyle = 'rgba(255,241,195,0.76)';
        ctx.lineWidth = 0.02;
        ctx.beginPath(); ctx.ellipse(p[0] - 0.045, p[1] - 0.025, 0.05, 0.026, 0.5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p[0] + 0.045, p[1] - 0.025, 0.05, 0.026, -0.5, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function formButterfly(ctx) {
    ctx.lineWidth = 0.026;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-0.03, -0.1, 0.01, -0.22); ctx.stroke();
    leaf(ctx, 0.01, -0.18, -0.6, 0.11, 0.03);
    leaf(ctx, 0, -0.15, -2.4, 0.1, 0.028);

    ctx.save();
    ctx.translate(0, -0.4);
    ctx.scale(0.37, 0.37);
    ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(0, -0.26); ctx.lineTo(0, 0.32); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -0.3, 0.07, 0, TAU); ctx.fill();
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(0.025, -0.1);
      ctx.bezierCurveTo(0.2, -0.58, 0.66, -0.46, 0.6, -0.08);
      ctx.bezierCurveTo(0.5, 0.07, 0.18, 0.05, 0.025, 0.015);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.025, 0.025);
      ctx.bezierCurveTo(0.27, 0.07, 0.43, 0.26, 0.34, 0.38);
      ctx.bezierCurveTo(0.19, 0.4, 0.08, 0.2, 0.025, 0.09);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 0.034;
      ctx.beginPath();
      ctx.moveTo(0.07, -0.26); ctx.quadraticCurveTo(0.22, -0.48, 0.28, -0.55); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function formBird(ctx) {
    ctx.lineWidth = 0.027;
    ctx.beginPath(); ctx.moveTo(-0.04, 0); ctx.lineTo(-0.03, -0.17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.04, 0); ctx.lineTo(0.05, -0.17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.06, 0); ctx.lineTo(-0.03, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.02, 0); ctx.lineTo(0.06, 0); ctx.stroke();

    ctx.beginPath(); ctx.ellipse(0, -0.32, 0.2, 0.13, -0.08, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.16, -0.27); ctx.lineTo(-0.37, -0.21); ctx.lineTo(-0.31, -0.37); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.06, -0.31); ctx.quadraticCurveTo(-0.18, -0.42, -0.1, -0.22);
    ctx.quadraticCurveTo(0.02, -0.28, 0.03, -0.39); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0.15, -0.49, 0.085, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.22, -0.52); ctx.lineTo(0.37, -0.48); ctx.lineTo(0.22, -0.45); ctx.closePath(); ctx.fill();
    inkDot(ctx, 0.18, -0.505, 0.022);
  }

  function formCrane(ctx) {
    ctx.lineWidth = 0.026;
    ctx.beginPath(); ctx.moveTo(-0.035, 0); ctx.lineTo(-0.035, -0.66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.065, 0); ctx.lineTo(0.055, -0.65); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.035, 0); ctx.lineTo(-0.11, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.055, 0); ctx.lineTo(0.115, 0); ctx.stroke();

    ctx.beginPath(); ctx.ellipse(0, -0.82, 0.22, 0.115, -0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.2, -0.84); ctx.lineTo(-0.39, -0.76); ctx.lineTo(-0.31, -0.91); ctx.closePath(); ctx.fill();

    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.1, -0.86);
    ctx.bezierCurveTo(0.22, -1.02, 0.18, -1.23, 0.1, -1.44);
    ctx.stroke();

    ctx.beginPath(); ctx.arc(0.1, -1.47, 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.15, -1.49); ctx.lineTo(0.34, -1.455); ctx.lineTo(0.15, -1.43); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0.11, -1.49, 0.022, 0, TAU); ctx.fill();
    ctx.lineWidth = 0.024;
    ctx.beginPath(); ctx.moveTo(-0.1, -0.77); ctx.quadraticCurveTo(-0.03, -0.69, 0.07, -0.78); ctx.stroke();
    inkDot(ctx, 0.13, -1.49, 0.022);
  }

  function formFish(ctx) {
    ctx.lineWidth = 0.025;
    ctx.beginPath(); ctx.ellipse(0, -0.008, 0.34, 0.05, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -0.008, 0.24, 0.031, 0, 0, TAU); ctx.stroke();

    ctx.save();
    ctx.translate(0, -0.31);
    ctx.scale(0.53, 0.53);
    ctx.rotate(-0.08);
    ctx.beginPath();
    ctx.moveTo(-0.4, 0); ctx.lineTo(-0.67, -0.26); ctx.quadraticCurveTo(-0.57, 0, -0.67, 0.26); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.54, 0); ctx.bezierCurveTo(0.28, -0.3, -0.18, -0.29, -0.48, 0);
    ctx.bezierCurveTo(-0.18, 0.29, 0.28, 0.3, 0.54, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.06, -0.25); ctx.quadraticCurveTo(0.02, -0.47, 0.22, -0.23); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 0.028;
    ctx.beginPath(); ctx.moveTo(0.16, -0.17); ctx.quadraticCurveTo(0.02, 0, 0.16, 0.17); ctx.stroke();
    inkDot(ctx, 0.34, -0.065, 0.05);
    ctx.restore();
  }

  function formFrog(ctx) {
    ctx.beginPath(); ctx.ellipse(0, -0.17, 0.22, 0.16, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.25, -0.08, 0.14, 0.07, 0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.25, -0.08, 0.14, 0.07, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-0.12, -0.31, 0.065, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.12, -0.31, 0.065, 0, TAU); ctx.fill();
    ctx.lineWidth = 0.022;
    ctx.beginPath(); ctx.moveTo(-0.28, 0.005); ctx.lineTo(-0.16, -0.03); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.18, -0.035); ctx.lineTo(0.3, 0.005); ctx.stroke();
    inkDot(ctx, -0.1, -0.34, 0.018);
    inkDot(ctx, 0.14, -0.34, 0.018);
  }

  function formSnake(ctx) {
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-0.55, -0.06);
    ctx.bezierCurveTo(-0.4, -0.24, -0.28, -0.18, -0.14, -0.07);
    ctx.bezierCurveTo(-0.02, 0.02, 0.02, -0.14, 0.14, -0.16);
    ctx.bezierCurveTo(0.27, -0.19, 0.28, -0.34, 0.23, -0.42);
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0.22, -0.43, 0.06, 0.045, -0.2, 0, TAU); ctx.fill();
    inkDot(ctx, 0.235, -0.445, 0.016);
  }

  function formTurtle(ctx) {
    [-0.16, 0.16].forEach(function (x) {
      ctx.beginPath(); ctx.ellipse(x, -0.015, 0.075, 0.05, 0, 0, TAU); ctx.fill();
    });
    ctx.beginPath(); ctx.ellipse(0, -0.2, 0.27, 0.17, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.33, -0.21, 0.08, 0.055, -0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.26, -0.23); ctx.lineTo(-0.37, -0.19); ctx.lineTo(-0.27, -0.15); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(7,14,11,0.34)';
    ctx.lineWidth = 0.022;
    ctx.beginPath(); ctx.ellipse(0, -0.2, 0.18, 0.115, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.17, -0.2); ctx.quadraticCurveTo(0, -0.28, 0.17, -0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.1, -0.32); ctx.quadraticCurveTo(0, -0.2, -0.1, -0.07); ctx.stroke();
    ctx.restore();
    inkDot(ctx, 0.35, -0.225, 0.018);
  }

  function formRabbit(ctx) {
    ctx.beginPath(); ctx.ellipse(0, -0.22, 0.2, 0.22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.16, -0.43, 0.11, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(0.11, -0.57); ctx.rotate(0.12); ctx.beginPath(); ctx.ellipse(0, 0, 0.05, 0.16, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(0.22, -0.56); ctx.rotate(-0.15); ctx.beginPath(); ctx.ellipse(0, 0, 0.05, 0.16, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(-0.12, -0.01, 0.11, 0.05, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.12, -0.01, 0.11, 0.05, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-0.21, -0.12, 0.06, 0, TAU); ctx.fill();
    inkDot(ctx, 0.2, -0.45, 0.021);
  }

  function formDeer(ctx) {
    ctx.lineWidth = 0.042;
    [-0.23, -0.11, 0.17, 0.28].forEach(function (x) {
      ctx.beginPath(); ctx.moveTo(x, -0.52); ctx.quadraticCurveTo(x + 0.025, -0.28, x + 0.01, 0); ctx.stroke();
    });
    ctx.beginPath(); ctx.ellipse(0.02, -0.67, 0.28, 0.145, -0.06, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.16, -0.76); ctx.quadraticCurveTo(-0.26, -0.92, -0.31, -1.08);
    ctx.lineTo(-0.25, -1.15); ctx.quadraticCurveTo(-0.13, -0.98, -0.04, -0.82); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.34, -1.11, 0.095, 0.06, -0.18, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.44, -1.075, 0.045, 0.03, -0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.27, -1.18, 0.035, 0.065, 0.5, 0, TAU); ctx.fill();
    ctx.lineWidth = 0.028;
    const antlers = [
      [-0.33, -1.15, -0.42, -1.34], [-0.42, -1.34, -0.53, -1.28], [-0.4, -1.27, -0.35, -1.4],
      [-0.3, -1.15, -0.23, -1.34], [-0.23, -1.34, -0.13, -1.27], [-0.25, -1.27, -0.28, -1.4]
    ];
    antlers.forEach(function (a) {
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.stroke();
    });
    ctx.beginPath(); ctx.ellipse(0.29, -0.61, 0.05, 0.033, 0.5, 0, TAU); ctx.fill();
    inkDot(ctx, -0.35, -1.12, 0.022);
  }

  function formFox(ctx) {
    ctx.lineWidth = 0.04;
    [-0.2, -0.06, 0.15, 0.27].forEach(function (x) {
      ctx.beginPath(); ctx.moveTo(x, -0.31); ctx.lineTo(x + 0.005, 0); ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(-0.2, -0.43);
    ctx.bezierCurveTo(-0.36, -0.32, -0.5, -0.55, -0.37, -0.62);
    ctx.bezierCurveTo(-0.25, -0.68, -0.14, -0.52, -0.14, -0.4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -0.43, 0.27, 0.14, -0.05, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.3, -0.55, 0.115, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.24, -0.62); ctx.lineTo(0.2, -0.78); ctx.lineTo(0.34, -0.65); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.36, -0.61); ctx.lineTo(0.43, -0.77); ctx.lineTo(0.41, -0.59); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.38, -0.54); ctx.lineTo(0.53, -0.5); ctx.lineTo(0.38, -0.47); ctx.closePath(); ctx.fill();
    inkDot(ctx, 0.33, -0.57, 0.018);
  }

  function formHuman(ctx) {
    ctx.beginPath(); ctx.arc(0, -1.25, 0.11, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -1.37, 0.045, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.075, -1.14); ctx.quadraticCurveTo(-0.19, -1.08, -0.2, -0.86);
    ctx.quadraticCurveTo(-0.24, -0.47, -0.28, -0.1);
    ctx.quadraticCurveTo(0, 0.0, 0.28, -0.1);
    ctx.quadraticCurveTo(0.24, -0.47, 0.2, -0.86);
    ctx.quadraticCurveTo(0.19, -1.08, 0.075, -1.14);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 0.068;
    ctx.beginPath(); ctx.moveTo(-0.16, -1.04); ctx.quadraticCurveTo(-0.28, -0.8, -0.28, -0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.16, -1.04); ctx.quadraticCurveTo(0.28, -0.82, 0.26, -0.62); ctx.stroke();
    ctx.lineWidth = 0.034;
    ctx.beginPath(); ctx.moveTo(0.3, -1.05); ctx.quadraticCurveTo(0.32, -0.5, 0.35, -0.08); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-0.12, -0.09, 0.1, 0.04, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.12, -0.09, 0.1, 0.04, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(7,15,12,0.55)';
    ctx.lineWidth = 0.032;
    ctx.beginPath(); ctx.moveTo(-0.16, -0.75); ctx.quadraticCurveTo(0, -0.68, 0.16, -0.75); ctx.stroke();
    ctx.restore();
  }

  const FORMS = {
    moss: formMoss, grass: formGrass, fern: formFern, bamboo: formBamboo, flower: formFlower,
    tree: formTree, mushroom: formMushroom, vine: formVine, lotus: formLotus, firefly: formFirefly,
    butterfly: formButterfly, bird: formBird, crane: formCrane, fish: formFish, frog: formFrog,
    snake: formSnake, turtle: formTurtle, rabbit: formRabbit, deer: formDeer, fox: formFox, human: formHuman
  };

  function drawForm(ctx, kind) {
    const fn = FORMS[kind];
    if (!fn) return;
    setInk(ctx, kind);
    fn(ctx);
  }

  /* ============================================================
     生生：一块 120° 的土、一个日头、许多来去的物
     ============================================================ */

  class V7Field {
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

      this.lives = [];
      this.ghosts = [];
      this.motes = [];
      this.pulses = [];
      this.sunRays = [];
      this.nextSpawnAt = 0;
      this.nextId = 1;

      this.skyCanvas = document.createElement('canvas');
      this.skyCtx = this.skyCanvas.getContext('2d');
      this.earthCanvas = document.createElement('canvas');
      this.earthCtx = this.earthCanvas.getContext('2d');

      this._rng = mulberry32((Date.now() ^ Math.floor(rand() * 0x7fffffff)) >>> 0);
      this._last = 0;
      this._raf = 0;
      this._tick = this._tick.bind(this);

      this.resize();
      this._raf = requestAnimationFrame(this._tick);
    }

    /* —————————— 尺寸与底图 —————————— */

    resize() {
      const cw = this.canvas.clientWidth || window.innerWidth || 1;
      const ch = this.canvas.clientHeight || window.innerHeight || 1;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cw === this.w && ch === this.h && dpr === this.dpr) return;

      this.w = cw; this.h = ch; this.dpr = dpr;
      for (const c of [this.canvas, this.skyCanvas, this.earthCanvas]) {
        c.width = Math.round(cw * dpr);
        c.height = Math.round(ch * dpr);
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const L = computeLayout(cw, ch);
      this.layout = L;
      if (this.started) {
        // a smaller screen (or a taller phrase) can no longer hold every old form
        this.lives = this.lives.filter((l) => this._fitsAtAngle(l.kind, l.scale, l.angle));
        if (this.lives.length > L.target + 2) this.lives.length = L.target + 2;
        this.ghosts = [];
        this.pulses = [];
      }
      this.motes = [];
      this._buildBackground();
      this._buildSunRays();
      this._draw();
    }

    _buildBackground() {
      const L = this.layout, w = L.w, h = L.h, cx = L.cx, R = L.R, U = L.U;
      const sky = this.skyCtx, earth = this.earthCtx;
      sky.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      earth.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sky.clearRect(0, 0, w, h);
      earth.clearRect(0, 0, w, h);

      // — 天 —
      let g = sky.createLinearGradient(0, 0, 0, h * 0.82);
      g.addColorStop(0, '#060708');
      g.addColorStop(0.35, '#0c0a09');
      g.addColorStop(0.72, '#17110d');
      g.addColorStop(1, '#22160f');
      sky.fillStyle = g;
      sky.fillRect(0, 0, w, h);

      g = sky.createRadialGradient(L.sun.x, L.sun.y, 0, L.sun.x, L.sun.y, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(245, 186, 105, 0.18)');
      g.addColorStop(0.3, 'rgba(188, 114, 60, 0.08)');
      g.addColorStop(0.68, 'rgba(84, 50, 30, 0.02)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sky.fillStyle = g;
      sky.fillRect(0, 0, w, h);

      g = sky.createRadialGradient(w * 0.15, h * 0.16, 0, w * 0.15, h * 0.16, w * 0.6);
      g.addColorStop(0, 'rgba(48, 64, 70, 0.07)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sky.fillStyle = g;
      sky.fillRect(0, 0, w, h);

      // quiet dust in the sky
      const rnd = mulberry32(50821);
      for (let i = 0; i < 95; i++) {
        const x = rnd() * w, y = rnd() * h * 0.64;
        const r = 0.35 + Math.pow(rnd(), 2.3) * 1.25;
        const a = 0.07 + rnd() * 0.25;
        sky.fillStyle = rnd() < 0.28 ? `rgba(235, 191, 130, ${a})` : `rgba(222, 212, 187, ${a * 0.62})`;
        sky.beginPath(); sky.arc(x, y, r, 0, TAU); sky.fill();
      }

      // a few almost invisible night-clouds
      sky.save();
      sky.lineCap = 'round';
      const clouds = [
        [0.13, 0.37, 0.31, 0.012], [0.61, 0.27, 0.44, 0.008],
        [0.36, 0.5, 0.53, 0.007], [0.7, 0.55, 0.33, 0.006]
      ];
      clouds.forEach(function (c) {
        sky.strokeStyle = `rgba(215, 183, 137, ${c[3]})`;
        sky.lineWidth = Math.max(1.2, h * c[3] * 1.8);
        sky.beginPath();
        sky.moveTo(w * c[0], h * c[1]);
        sky.bezierCurveTo(w * (c[0] + c[2] * 0.31), h * (c[1] - 0.03), w * (c[0] + c[2] * 0.67), h * (c[1] + 0.03), w * (c[0] + c[2]), h * c[1]);
        sky.stroke();
      });
      sky.restore();

      // — 地 —
      traceGround(earth, L);
      g = earth.createLinearGradient(0, L.apexY, 0, h);
      g.addColorStop(0, '#2e1d13');
      g.addColorStop(0.24, '#21150f');
      g.addColorStop(0.64, '#130d0a');
      g.addColorStop(1, '#080605');
      earth.fillStyle = g;
      earth.fill();

      earth.save();
      traceGround(earth, L);
      earth.clip();

      // sun-warmed dust and soil
      g = earth.createRadialGradient(L.sun.x, L.sun.y, 0, L.sun.x, L.sun.y, Math.max(w, h) * 1.08);
      g.addColorStop(0, 'rgba(246, 185, 108, 0.19)');
      g.addColorStop(0.34, 'rgba(201, 121, 65, 0.075)');
      g.addColorStop(0.69, 'rgba(105, 58, 34, 0.025)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      earth.fillStyle = g;
      earth.fillRect(0, 0, w, h);

      // faint strata that follow the curve
      for (let k = 0; k < 4; k++) {
        const d = U * (0.55 + k * 0.72);
        earth.strokeStyle = `rgba(230, 185, 126, ${0.043 + k * 0.01})`;
        earth.lineWidth = 1.15;
        earth.beginPath();
        for (let i = 0; i <= 64; i++) {
          const x = (w * i / 64);
          const y = surfaceY(L, x) + d + Math.sin(i * 0.36 + k) * U * 0.025;
          if (i === 0) earth.moveTo(x, y); else earth.lineTo(x, y);
        }
        earth.stroke();
      }

      // earth speckles
      const srnd = mulberry32(3317);
      for (let i = 0; i < 240; i++) {
        const x = srnd() * w;
        const sy = surfaceY(L, x);
        const depth = h - sy;
        if (depth < 4) continue;
        const y = sy + Math.pow(srnd(), 1.4) * depth;
        if (y > h + 2) continue;
        const r = 0.35 + Math.pow(srnd(), 2) * 1.6;
        const a = 0.035 + srnd() * 0.12;
        earth.fillStyle = srnd() < 0.22 ? `rgba(242, 184, 111, ${a})` : `rgba(224, 190, 145, ${a * 0.62})`;
        earth.beginPath(); earth.arc(x, y, r, 0, TAU); earth.fill();
      }
      earth.restore();

      // horizon: a warm edge, lit on the side of the sun
      earth.save();
      earth.beginPath();
      earth.arc(cx, L.cy, R, -Math.PI / 2 - HALF, -Math.PI / 2 + HALF, false);
      const hg = earth.createLinearGradient(0, 0, w, 0);
      hg.addColorStop(0, 'rgba(220, 180, 122, 0.06)');
      hg.addColorStop(0.2, 'rgba(220, 180, 122, 0.18)');
      hg.addColorStop(0.5, 'rgba(232, 193, 134, 0.33)');
      hg.addColorStop(0.79, 'rgba(243, 201, 139, 0.6)');
      hg.addColorStop(1, 'rgba(231, 178, 112, 0.2)');
      earth.strokeStyle = hg;
      earth.lineWidth = 1.6;
      earth.stroke();
      earth.globalCompositeOperation = 'lighter';
      earth.strokeStyle = 'rgba(235, 166, 94, 0.07)';
      earth.lineWidth = U * 0.1;
      earth.stroke();
      earth.restore();
    }

    _buildSunRays() {
      const rnd = mulberry32(1229);
      this.sunRays = [];
      for (let i = 0; i < 26; i++) {
        this.sunRays.push({
          a: rnd() * TAU,
          inner: 1.25 + rnd() * 0.18,
          len: 1.55 + Math.pow(rnd(), 1.7) * 1.25,
          width: 0.7 + rnd() * 1.2,
          alpha: 0.035 + rnd() * 0.12,
          spin: (rnd() - 0.5) * 0.015
        });
      }
    }

    /* —————————— 开始 —————————— */

    begin() {
      if (this.started) return;
      this.started = true;
      this.time = 0;
      this._seed();
    }

    setPaused(v) { this.paused = !!v; }

    _seed() {
      this.lives = [];
      this.ghosts = [];
      this.motes = [];
      this.pulses = [];
      this.nextId = 1;
      const pool = DATA.order.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(this._rng() * (i + 1));
        const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      const n = this.layout.target;
      let attempts = 0;
      for (let i = 0; this.lives.length < n && attempts < n * 10; i++, attempts++) {
        const kind = i < pool.length ? pool[i] : this._chooseKind();
        this._spawnLife(kind, { ageFrac: 0.1 + this._rng() * 0.55 });
      }
      this.nextSpawnAt = 0.35;
    }

    _chooseKind() {
      const ids = Object.keys(DATA.species);
      const counts = {};
      for (const l of this.lives) counts[l.kind] = (counts[l.kind] || 0) + 1;
      let total = 0;
      for (const id of ids) total += DATA.species[id].weight / (1 + (counts[id] || 0) * 0.55);
      let pick = this._rng() * total;
      for (const id of ids) {
        pick -= DATA.species[id].weight / (1 + (counts[id] || 0) * 0.55);
        if (pick <= 0) return id;
      }
      return ids[ids.length - 1];
    }

    _chooseNext(kind) {
      const sp = DATA.species[kind];
      let id = null;
      if (this._rng() < 0.72 && sp.next && sp.next.length) {
        id = sp.next[Math.floor(this._rng() * sp.next.length)];
      } else {
        const ids = Object.keys(DATA.species).filter((x) => x !== kind);
        id = ids[Math.floor(this._rng() * ids.length)];
      }
      if (id === kind) id = Object.keys(DATA.species).find((x) => x !== kind) || kind;
      return id;
    }

    _extentX(kind, scale, a) {
      const L = this.layout, sp = DATA.species[kind], U = L.U;
      return (sp.w * U * scale * 0.5 * Math.abs(Math.cos(a)) +
        sp.h * U * scale * Math.abs(Math.sin(a))) * 1.07 + 5;
    }

    _fitsAtAngle(kind, scale, a) {
      const L = this.layout;
      if (Math.abs(a) > HALF) return false;
      const x = L.cx + L.R * Math.sin(a);
      const e = this._extentX(kind, scale, a);
      return x >= e && x <= L.w - e;
    }

    _clearAt(kind, scale, a, ignore) {
      const L = this.layout;
      if (!this._fitsAtAngle(kind, scale, a)) return false;
      const W = DATA.species[kind].w * L.U * scale;
      for (const l of this.lives) {
        if (l === ignore) continue;
        const lsp = DATA.species[l.kind];
        const req = (W + lsp.w * L.U * l.scale) * 0.5 * 0.9;
        if (Math.abs(a - l.angle) * L.R < req) return false;
      }
      return true;
    }

    _findSpot(kind, scale) {
      const L = this.layout;
      for (let k = 0; k < 90; k++) {
        const a = (this._rng() * 2 - 1) * L.placeHalf;
        if (this._clearAt(kind, scale, a, null)) return a;
      }
      return null;
    }

    _spawnLife(kind, opts) {
      opts = opts || {};
      const sp = DATA.species[kind];
      if (!sp) return null;
      const scale = opts.scale != null ? opts.scale : range(0.88, 1.08);
      const baseGrow = range(sp.grow[0], sp.grow[1]);
      const grow = opts.fast ? Math.min(baseGrow, range(0.55, 1.15)) : baseGrow;
      const hold = range(sp.hold[0], sp.hold[1]) * (opts.fast ? 0.88 : 1);
      const life = {
        id: this.nextId++, kind: kind, age: 0,
        grow: grow, hold: hold, total: grow + hold,
        scale: scale, phase: this._rng() * TAU,
        flip: this._rng() < 0.5 ? -1 : 1,
        angle: 0
      };
      if (opts.angle != null) {
        life.angle = clamp(opts.angle, -HALF, HALF);
      } else {
        const found = this._findSpot(kind, scale);
        if (found === null) return null;
        life.angle = found;
      }
      if (opts.ageFrac != null) life.age = life.total * clamp(opts.ageFrac, 0, 0.97);
      this.lives.push(life);
      return life;
    }

    /* —————————— 生 / 化 / 散 —————————— */

    _addPulse(a, strength) {
      this.pulses.push({ a: a, age: 0, life: 1.05 + strength * 0.45, strength: strength });
    }

    _addMotesFromLife(life, count, mode) {
      const L = this.layout, sp = DATA.species[life.kind], U = L.U;
      const p = surfacePoint(L, life.angle);
      const ca = Math.cos(life.angle), sa = Math.sin(life.angle);
      for (let i = 0; i < count; i++) {
        const lx = range(-sp.w * 0.46, sp.w * 0.46) * U * life.scale;
        const ly = -Math.pow(this._rng(), 0.7) * sp.h * U * life.scale * 0.95;
        const x = p.x + lx * ca - ly * sa;
        const y = p.y + lx * sa + ly * ca;
        const birthlike = mode === 'birth';
        const m = {
          x: x, y: y,
          vx: birthlike ? range(-U * 0.12, U * 0.12) : range(-U * 0.2, U * 0.2),
          vy: birthlike ? range(-U * 0.55, -U * 0.15) : range(-U * 0.28, U * 0.1),
          r: clamp(U * (0.012 + this._rng() * 0.025), 0.9, 3.2),
          age: 0,
          life: birthlike ? range(0.8, 1.8) : range(1.0, 2.4),
          warm: this._rng() < (mode === 'morph' ? 0.86 : 0.56) ? 1 : 0,
          mode: mode
        };
        this.motes.push(m);
      }
    }

    _addMoundsAt(a, n) {
      // small soil breaths: warmer motes lifting out of the ground at birth
      const L = this.layout, p = surfacePoint(L, a), U = L.U;
      for (let i = 0; i < n; i++) {
        this.motes.push({
          x: p.x + range(-U * 0.18, U * 0.18), y: p.y + range(-2, 2),
          vx: range(-U * 0.1, U * 0.1), vy: range(-U * 0.4, -U * 0.1),
          r: clamp(U * (0.012 + this._rng() * 0.018), 0.8, 2.4),
          age: 0, life: range(0.7, 1.5),
          warm: 1, mode: 'birth'
        });
      }
    }

    _birthAtAngle(a, kind, opts) {
      opts = opts || {};
      if (kind == null) kind = this._chooseKind();
      const life = this._spawnLife(kind, {
        angle: a, scale: opts.scale, fast: opts.fast !== false,
        ageFrac: opts.ageFrac
      });
      if (!life) return null;
      this._addPulse(life.angle, 0.55);
      this._addMoundsAt(life.angle, 5);
      if (this.onEvent && !opts.silent) this.onEvent('birth', life);
      return life;
    }

    _finishLife(life) {
      let doTransform = this._rng() < 0.48;
      let nextKind = null;
      if (doTransform) {
        nextKind = this._chooseNext(life.kind);
        for (let k = 0; k < 14 && !this._clearAt(nextKind, 1.08, life.angle, life); k++) {
          nextKind = this._chooseNext(life.kind);
        }
        if (!this._clearAt(nextKind, 1.08, life.angle, life)) {
          const options = Object.keys(DATA.species).filter((id) => this._clearAt(id, 1.08, life.angle, life));
          nextKind = options.length ? options[Math.floor(this._rng() * options.length)] : null;
        }
        if (!nextKind) doTransform = false;
      }
      const mode = doTransform ? 'morph' : 'return';

      this.ghosts.push({
        kind: life.kind, angle: life.angle, scale: life.scale,
        age: 0, life: doTransform ? 1.25 : 0.8, mode: mode
      });
      this._addPulse(life.angle, doTransform ? 0.9 : 0.4);
      this._addMotesFromLife(life, doTransform ? 11 : 7, mode);

      if (doTransform) {
        this._birthAtAngle(life.angle, nextKind, { fast: true, silent: true });
        if (this.onEvent) this.onEvent('morph', { from: life.kind, to: nextKind, angle: life.angle });
      } else if (this.onEvent) {
        this.onEvent('return', life);
      }
    }

    /* —————————— 鼓 / 点地 —————————— */

    _groundAngleAtPoint(x, y) {
      const L = this.layout;
      if (!L) return null;
      if (x < 0 || x > this.w) return null;
      const sy = surfaceY(L, x);
      if (y < sy - 10) return null;
      const a = xToAngle(L, x);
      if (Math.abs(a) > HALF) return null;
      return a;
    }

    isGroundPoint(x, y) { return this._groundAngleAtPoint(x, y) !== null; }

    plantAt(x, y) {
      const a = this._groundAngleAtPoint(x, y);
      if (a === null) return false;
      let kind = this._chooseKind();
      for (let i = 0; i < 22 && !this._fitsAtAngle(kind, 1.08, a); i++) kind = this._chooseKind();
      if (!this._fitsAtAngle(kind, 1.08, a)) return false;
      const life = this._birthAtAngle(a, kind, { fast: true });
      if (life) return true;
      return false;
    }

    sproutRandom() {
      const L = this.layout;
      if (!L) return null;
      const kind = this._chooseKind();
      const scale = range(0.88, 1.08);
      const a = this._findSpot(kind, scale);
      if (a === null) return null;
      return this._birthAtAngle(a, kind, { fast: true, scale: scale });
    }

    _spotFreeEnough(a, factor) {
      const L = this.layout;
      for (const l of this.lives) {
        const lsp = DATA.species[l.kind];
        const req = (lsp.w * L.U * l.scale + L.U * 0.4) * factor;
        if (Math.abs(a - l.angle) * L.R < req) return false;
      }
      return true;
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

      for (let i = this.lives.length - 1; i >= 0; i--) {
        const life = this.lives[i];
        life.age += dt;
        if (life.age >= life.total) {
          this._finishLife(life);
          this.lives.splice(i, 1);
        }
      }

      // refill the emptied ground; a boil of life does not wait long
      if (this.lives.length < L.target) {
        if (this.time >= this.nextSpawnAt) {
          const life = this._spawnLife(this._chooseKind(), {});
          if (life) {
            this._addPulse(life.angle, 0.32);
            this._addMoundsAt(life.angle, 3);
            this.nextSpawnAt = this.time + range(0.05, 0.16);
          } else {
            this.nextSpawnAt = this.time + range(0.35, 0.8);
          }
        }
      } else if (this.nextSpawnAt < this.time + 0.14) {
        this.nextSpawnAt = this.time + 0.14;
      }

      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        const gh = this.ghosts[i];
        gh.age += dt;
        if (gh.age >= gh.life) this.ghosts.splice(i, 1);
      }
      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const p = this.pulses[i];
        p.age += dt;
        if (p.age >= p.life) this.pulses.splice(i, 1);
      }
      const grav = L.U * 0.62;
      for (let i = this.motes.length - 1; i >= 0; i--) {
        const m = this.motes[i];
        m.age += dt;
        m.vy += grav * dt;
        m.vx *= (1 - Math.min(0.8, 0.55 * dt));
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.age >= m.life || m.y > this.h + 12) this.motes.splice(i, 1);
      }
    }

    /* —————————— 画 —————————— */

    _drawSun(ctx, t) {
      const S = this.layout.sun;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.42);

      ctx.save();
      // halo
      let g = ctx.createRadialGradient(S.x, S.y, S.r * 0.3, S.x, S.y, S.r * 5.8);
      g.addColorStop(0, `rgba(249, 201, 123, ${0.17 + 0.035 * pulse})`);
      g.addColorStop(0.22, 'rgba(228, 151, 84, 0.095)');
      g.addColorStop(0.52, 'rgba(158, 89, 54, 0.035)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 5.8, 0, TAU); ctx.fill();

      // very quiet rays
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const r of this.sunRays) {
        const a = r.a + t * r.spin;
        ctx.strokeStyle = `rgba(238, 188, 108, ${r.alpha * (0.78 + 0.22 * pulse)})`;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.moveTo(S.x + Math.cos(a) * S.r * r.inner, S.y + Math.sin(a) * S.r * r.inner);
        ctx.lineTo(S.x + Math.cos(a) * S.r * r.len, S.y + Math.sin(a) * S.r * r.len);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(247, 204, 135, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 1.7, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 2.15, 0, TAU); ctx.stroke();

      // disc
      ctx.globalCompositeOperation = 'source-over';
      const dg = ctx.createRadialGradient(S.x - S.r * 0.28, S.y - S.r * 0.34, 0, S.x, S.y, S.r);
      dg.addColorStop(0, '#fff5d8');
      dg.addColorStop(0.34, '#f5dda9');
      dg.addColorStop(0.7, '#dfb16f');
      dg.addColorStop(1, '#a66e3d');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 212, 0.46)';
      ctx.lineWidth = 1.15;
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 0.99, 0, TAU); ctx.stroke();

      // a thin warm ring just outside the disc
      ctx.strokeStyle = `rgba(247, 206, 139, ${0.12 + pulse * 0.05})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 1.16, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    _drawPulses(ctx) {
      const L = this.layout;
      ctx.save();
      ctx.lineCap = 'round';
      for (const p of this.pulses) {
        const u = clamp(p.age / p.life, 0, 1);
        const w = (0.035 + 0.115 * p.strength) * easeOutCubic(u);
        const a = Math.pow(1 - u, 1.6) * (0.22 + p.strength * 0.38);
        if (a < 0.005) continue;
        ctx.strokeStyle = `rgba(247, 202, 134, ${a})`;
        ctx.lineWidth = Math.max(0.8, L.U * 0.023 * (1 - u * 0.4));
        ctx.beginPath();
        ctx.arc(L.cx, L.cy, L.R, p.a - w - Math.PI / 2, p.a + w - Math.PI / 2, false);
        ctx.stroke();
        ctx.strokeStyle = `rgba(247, 202, 134, ${a * 0.28})`;
        ctx.lineWidth = Math.max(2, L.U * 0.085 * (1 - u * 0.5));
        ctx.beginPath();
        ctx.arc(L.cx, L.cy, L.R, p.a - w * 0.7 - Math.PI / 2, p.a + w * 0.7 - Math.PI / 2, false);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawGhosts(ctx) {
      const L = this.layout, U = L.U;
      for (const gh of this.ghosts) {
        const p = clamp(gh.age / gh.life, 0, 1);
        const e = easeInOut(p);
        const alpha = Math.pow(1 - p, gh.mode === 'morph' ? 0.75 : 0.95) * (gh.mode === 'morph' ? 0.86 : 0.72);
        if (alpha < 0.01) continue;
        const a = gh.angle;
        const pt = surfacePoint(L, a);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(a + (gh.mode === 'morph' ? Math.sin(p * 9) * 0.006 : 0));
        // the old form collapses down into the same piece of ground
        ctx.scale(U * gh.scale * (1 + e * 0.12), U * gh.scale * (1 - e * 0.86));
        setInk(ctx, gh.kind);
        if (gh.mode === 'morph') {
          ctx.fillStyle = 'rgba(247, 214, 160, 0.96)';
          ctx.strokeStyle = 'rgba(255, 244, 215, 0.97)';
          ctx.lineWidth = 0.032;
        }
        const fn = FORMS[gh.kind];
        if (fn) fn(ctx);
        ctx.restore();
      }
    }

    _drawLives(ctx, t) {
      const L = this.layout, U = L.U;
      for (const l of this.lives) {
        const sp = DATA.species[l.kind];
        const pt = surfacePoint(L, l.angle);
        const g = clamp(l.age / l.grow, 0, 1);
        const grow = easeOutCubic(g);
        const breathe = 1 + 0.004 * Math.sin(t * 0.8 + l.phase);
        const sc = U * l.scale * (0.12 + 0.88 * grow) * breathe;
        const sway = (sp.sway || 0.3) * 0.013 * Math.sin(t * 1.08 + l.phase);

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(l.angle + sway);
        ctx.scale(l.flip, 1);
        ctx.scale(sc, sc);

        // contact glow — the point where the form still belongs to the ground
        ctx.save();
        ctx.globalAlpha = 0.105 * (0.4 + 0.6 * grow);
        ctx.fillStyle = 'rgba(247, 191, 115, 0.95)';
        ctx.beginPath(); ctx.ellipse(0, 0.006, sp.w * 0.54, 0.07, 0, 0, TAU); ctx.fill();
        ctx.restore();

        setInk(ctx, l.kind);
        ctx.globalAlpha = 0.95;
        const fn = FORMS[l.kind];
        if (fn) fn(ctx);
        ctx.restore();
      }
    }

    _drawMotes(ctx) {
      ctx.save();
      for (const m of this.motes) {
        const u = clamp(m.age / m.life, 0, 1);
        const a = Math.pow(1 - u, 1.4) * 0.82;
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = m.warm ? 'rgba(250, 207, 131, 0.95)' : 'rgba(233, 230, 202, 0.86)';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
        if (m.mode === 'morph' && m.r > 1.6) {
          ctx.globalAlpha = a * 0.45;
          ctx.strokeStyle = m.warm ? 'rgba(250, 207, 131, 0.8)' : 'rgba(233, 230, 202, 0.6)';
          ctx.lineWidth = Math.max(0.6, m.r * 0.35);
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.045, m.y - m.vy * 0.045); ctx.stroke();
        }
      }
      ctx.restore();
    }

    _draw() {
      const ctx = this.ctx, L = this.layout;
      if (!ctx || !L) return;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.drawImage(this.skyCanvas, 0, 0, this.w, this.h);
      this._drawSun(ctx, this.time);
      ctx.drawImage(this.earthCanvas, 0, 0, this.w, this.h);
      this._drawPulses(ctx);
      this._drawGhosts(ctx);
      this._drawLives(ctx, this.time);
      this._drawMotes(ctx);
    }
  }

  window.TiandiV7Field = V7Field;
})();

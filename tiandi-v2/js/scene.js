/*
 * 《观天地》 · 缘起 · 天地 v2
 * 以天地为本，以万物为叶。
 * ------------------------------------------------------------
 * 没有「天地节点」。整棵树就是天地；三十六片叶就是万物。
 *   一 → 根 → 干 → 枝 → 叶
 * 点一片叶：光从根走到它，再整棵树同亮一下。
 * 起风：所有叶子翻过来，背面都是「天地」。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V2_DATA;
  const IDS = DATA.ids;
  const LEAVES = DATA.leaves;
  const KINDS = DATA.kinds;
  const INDEX = new Map(IDS.map((id, i) => [id, i]));

  const KAI = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';
  const SONG = '"Songti SC", "STSong", "Noto Serif SC", "SimSun", serif';

  const LEAF_W = 52;
  const LEAF_H = 25;

  /* 每一枝上六片叶的位置：沿枝的 t，以及从枝条两侧轮流长出。 */
  const TS = [0.34, 0.47, 0.60, 0.73, 0.86, 0.985];
  const SIDES = [1, -1, 1, -1, 1, -1];

  const BRANCHES = [
    { p0: [0, 170], p1: [-110, 125], p2: [-350, -10] },
    { p0: [0, 110], p1: [-150, 40], p2: [-275, -230] },
    { p0: [0, 70], p1: [-55, -100], p2: [-90, -330] },
    { p0: [0, 70], p1: [55, -100], p2: [90, -330] },
    { p0: [0, 110], p1: [150, 40], p2: [275, -230] },
    { p0: [0, 170], p1: [110, 125], p2: [350, -10] }
  ];

  const ROOTS = [
    { p0: [0, 298], p1: [-18, 318], p2: [-55, 332], w0: 9, w1: 3 },
    { p0: [0, 300], p1: [-50, 338], p2: [-140, 355], w0: 12, w1: 3.5 },
    { p0: [0, 300], p1: [-115, 357], p2: [-235, 378], w0: 11, w1: 3 },
    { p0: [0, 300], p1: [40, 330], p2: [92, 343], w0: 8, w1: 2.6 },
    { p0: [0, 300], p1: [60, 339], p2: [155, 355], w0: 11, w1: 3.2 },
    { p0: [0, 300], p1: [110, 357], p2: [230, 376], w0: 10, w1: 3 },
    { p0: [0, 300], p1: [0, 332], p2: [-12, 359], w0: 7, w1: 2.4 },
    { p0: [0, 300], p1: [4, 337], p2: [20, 360], w0: 7, w1: 2.4 }
  ];

  const TRUNK = { p0: [0, 300], p1: [0, 185], p2: [0, 68], w0: 22, w1: 8.5 };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexInt(s) { return parseInt(String(s).replace('#', ''), 16); }

  function sampleQuadratic(p0, p1, p2, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push({
        x: u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
        y: u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]
      });
    }
    return pts;
  }

  function quadPoint(spec, t) {
    const u = 1 - t;
    return {
      x: u * u * spec.p0[0] + 2 * u * t * spec.p1[0] + t * t * spec.p2[0],
      y: u * u * spec.p0[1] + 2 * u * t * spec.p1[1] + t * t * spec.p2[1]
    };
  }

  function quadTangent(spec, t) {
    const x = 2 * (1 - t) * (spec.p1[0] - spec.p0[0]) + 2 * t * (spec.p2[0] - spec.p1[0]);
    const y = 2 * (1 - t) * (spec.p1[1] - spec.p0[1]) + 2 * t * (spec.p2[1] - spec.p1[1]);
    return Math.atan2(y, x);
  }

  function leafOutline(w, h) {
    const pts = [];
    const N = 18;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const k = Math.pow(Math.sin(Math.PI * t), 0.78);
      pts.push({ x: (t - 0.5) * w, y: -k * h * 0.5 });
    }
    for (let i = N - 1; i >= 1; i--) {
      const t = i / N;
      const k = Math.pow(Math.sin(Math.PI * t), 0.78);
      pts.push({ x: (t - 0.5) * w, y: k * h * 0.5 });
    }
    return pts;
  }

  const LEAF_POLY = leafOutline(LEAF_W, LEAF_H);

  function rotatePoint(p, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
  }

  class TiandiV2Scene extends Phaser.Scene {
    constructor() {
      super({ key: 'tiandi-v2' });
    }

    create() {
      this.reduceMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

      this._dpr = Math.min(window.devicePixelRatio || 1, 2);
      this._w = Math.max(1, (this.scale.width || 1) / this._dpr);
      this._h = Math.max(1, (this.scale.height || 1) / this._dpr);

      this.phase = 'seed'; // seed | growing | grown
      this.growth = 0;
      this.growthStart = 0;
      this.growthDuration = 4400;
      this.selectedId = null;
      this.hoverId = null;
      this.windOn = false;
      this.windAnim = null;
      this.flow = null;
      this.response = null;
      this.yearAnim = null;
      this._down = null;

      this._makeGlowTexture();

      this.groundG = this.add.graphics().setDepth(0.5);
      this.glowG = this.add.graphics().setDepth(0.7);
      this.branchG = this.add.graphics().setDepth(2);
      this.stemG = this.add.graphics().setDepth(3.05);
      this.flowG = this.add.graphics().setDepth(3.25);
      this.haloG = this.add.graphics().setDepth(3.6);

      this.canopyGlow = this.add.image(0, -70, 'tiandi-v2-glow').setDepth(0.3).setAlpha(0).setScale(2.35);
      this.seedGlow = this.add.image(0, 282, 'tiandi-v2-glow').setDepth(1.2).setAlpha(0).setScale(0.75);
      this.leafGlow = this.add.image(0, 0, 'tiandi-v2-glow').setDepth(3.0).setAlpha(0).setScale(0.48);
      this.flowGlow = this.add.image(0, 0, 'tiandi-v2-glow').setDepth(3.5).setAlpha(0).setScale(0.28);

      this.oneText = this.add.text(0, 278, '一', {
        fontFamily: KAI,
        fontSize: '92px',
        color: '#7f6337'
      }).setOrigin(0.5).setDepth(6).setAlpha(0.92);
      this.oneText.setResolution(2);

      this.trunkInscription = this.add.text(0, 198, '天\n地', {
        fontFamily: KAI,
        fontSize: '19px',
        color: '#ecd6a5',
        align: 'center',
        lineSpacing: -4
      }).setOrigin(0.5).setDepth(2.6).setAlpha(0);
      this.trunkInscription.setResolution(2);

      this.tip = this.add.container(0, 0).setDepth(10).setAlpha(0);
      this.tipBg = this.add.graphics();
      this.tipText = this.add.text(0, 0, '', {
        fontFamily: KAI,
        fontSize: '20px',
        color: '#3b2b1c'
      }).setOrigin(0.5);
      this.tipText.setResolution(2);
      this.tip.add([this.tipBg, this.tipText]);

      this._buildGeometry();
      this._buildPaths();
      this._buildLeaves();
      this._buildGround();
      this._resetToSeed();

      this.input.on('pointerdown', this._onPointerDown, this);
      this.input.on('pointerup', this._onPointerUp, this);
      this.input.on('pointermove', this._onPointerMove, this);
      this.input.on('gameout', () => {
        this._down = null;
        this.hoverId = null;
        this.input.setDefaultCursor('default');
      });

      window.dispatchEvent(new CustomEvent('tiandi-v2-scene-ready', { detail: this }));
    }

    _makeGlowTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,205,112,0.75)');
      g.addColorStop(0.2, 'rgba(250,190,94,0.48)');
      g.addColorStop(0.45, 'rgba(235,170,70,0.19)');
      g.addColorStop(1, 'rgba(235,170,70,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      this.textures.addCanvas('tiandi-v2-glow', c);
    }

    /* ------------------------------------------------------------------ */
    /* 树：连续的几根线，不是节点图                                        */
    /* ------------------------------------------------------------------ */

    _buildGeometry() {
      // 窄屏：把树收瘦、拔高一点，让整棵树能真正占满一块竖屏。
      const smooth = this._w < 700;
      const sx = smooth ? 0.62 : 1;
      const sy = smooth ? 1.08 : 1;
      const scale = (s) => Object.assign({}, s, {
        p0: [s.p0[0] * sx, s.p0[1] * sy],
        p1: [s.p1[0] * sx, s.p1[1] * sy],
        p2: [s.p2[0] * sx, s.p2[1] * sy]
      });
      this.geom = {
        branches: BRANCHES.map(scale),
        roots: ROOTS.map(scale),
        trunk: scale(TRUNK)
      };
    }

    _buildPaths() {
      this.trunkPts = sampleQuadratic(this.geom.trunk.p0, this.geom.trunk.p1, this.geom.trunk.p2, 34);
      this.trunkPts = this.trunkPts.slice().reverse(); // 从根向梢
      this.trunkPts.unshift({ x: 0, y: this.geom.trunk.p0[1] + 58 });
      this.trunkPts.unshift({ x: 0, y: this.geom.trunk.p0[1] + 48 });

      this.branchPts = this.geom.branches.map((b) => sampleQuadratic(b.p0, b.p1, b.p2, 28));
      this.rootPts = this.geom.roots.map((r) => sampleQuadratic(r.p0, r.p1, r.p2, 20));

      const branchStartY = this.geom.branches.map((b) => b.p0[1]);
      const yTop = this.geom.trunk.p2[1];
      const yBase = this.geom.trunk.p0[1];
      const branchG0 = branchStartY.map((y) => 0.34 - ((y - yTop) / (yBase - yTop)) * 0.28);
      this.branchTimes = branchG0.map((g0) => ({ g0: g0, g1: Math.min(1, g0 + 0.54) }));

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const add = (p, r) => {
        minX = Math.min(minX, p.x - r); maxX = Math.max(maxX, p.x + r);
        minY = Math.min(minY, p.y - r); maxY = Math.max(maxY, p.y + r);
      };
      this.trunkPts.forEach((p) => add(p, 12));
      this.branchPts.forEach((pts) => pts.forEach((p) => add(p, 5)));
      this.rootPts.forEach((pts) => pts.forEach((p) => add(p, 6)));
      this.treeExtremes = { minX: minX - 30, maxX: maxX + 30, minY: minY - 18, maxY: maxY + 12 };
    }

    _buildGround() {
      this.groundG.clear();
      this.groundG.fillStyle(0x806d4d, 0.045);
      this.groundG.fillEllipse(0, 335, 620, 58);
      this.groundG.lineStyle(1.1, 0x7f6a45, 0.17);
      for (let i = 0; i < 3; i++) {
        const pts = [];
        for (let x = -360; x <= 360; x += 20) {
          pts.push({ x: x, y: 333 + i * 15 + Math.sin(x * 0.025 + i) * 3 });
        }
        this.groundG.strokePoints(pts, false, false);
      }
      // 几粒土 / 种子
      this.groundG.fillStyle(0x8c7148, 0.32);
      [[-170, 350], [190, 343], [-56, 372], [30, 388], [117, 368], [-250, 380]].forEach((p) => {
        this.groundG.fillCircle(p[0], p[1], 1.8 + ((p[0] * 7) % 3 + 3) % 3 * 0.4);
      });
      this.groundG.fillStyle(0x8c7148, 0.06);
      this.groundG.fillEllipse(0, 370, 720, 30);
    }

    _buildLeaves() {
      this.leaves = [];
      this.leafById = new Map();

      IDS.forEach((id, i) => {
        const info = LEAVES[id];
        const bi = Math.floor(i / 6);
        const t = TS[i % 6];
        const side = SIDES[i % 6];
        const b = this.geom.branches[bi];

        const attach = quadPoint(b, t);
        const tangent = quadTangent(b, t);
        const nx = Math.cos(tangent + Math.PI / 2);
        const ny = Math.sin(tangent + Math.PI / 2);
        const off = LEAF_H / 2 + 8;
        const x = attach.x + nx * side * off;
        const y = attach.y + ny * side * off;
        const angle = tangent + side * (55 * Math.PI / 180);
        const kindHex = hexInt(KINDS[info.kind].color);
        const appearAt = Math.min(0.86, 0.8 * (this.branchTimes[bi].g0 + (this.branchTimes[bi].g1 - this.branchTimes[bi].g0) * t) + 0.025 + (i % 6) * 0.002);

        const c = this.add.container(x, y).setDepth(4).setAlpha(0);
        const frontShape = this.add.graphics();
        frontShape.rotation = angle;
        const backShape = this.add.graphics();
        backShape.rotation = angle;
        backShape.setVisible(false);
        const backLabel = this.add.text(0, 0, '天地', {
          fontFamily: KAI,
          fontSize: '12.5px',
          color: '#75483a'
        }).setOrigin(0.5).setVisible(false);
        backLabel.setResolution(2);
        c.add([frontShape, backShape, backLabel]);

        this._drawFrontShape(frontShape, kindHex);
        this._drawBackShape(backShape);

        const leaf = {
          id: id, index: i, c: c,
          frontShape: frontShape, backShape: backShape, backLabel: backLabel,
          x: x, y: y, angle: angle,
          attach: attach, branchIndex: bi, t: t, side: side,
          kindHex: kindHex, appearAt: appearAt,
          shown: false, back: false
        };
        this.leaves.push(leaf);
        this.leafById.set(id, leaf);
      });
    }

    _drawFrontShape(g, kindHex) {
      g.clear();
      g.fillStyle(kindHex, 0.93);
      g.fillPoints(LEAF_POLY, true);
      g.lineStyle(1.15, 0x4d422f, 0.7);
      g.strokePoints(LEAF_POLY, true, true);
      g.lineStyle(0.85, 0x463c2c, 0.42);
      g.beginPath();
      g.moveTo(-LEAF_W * 0.43, 0);
      g.lineTo(LEAF_W * 0.43, 0);
      g.strokePath();
      // 叶脉
      g.lineStyle(0.7, 0x4d422f, 0.25);
      [-0.21, -0.05, 0.13, 0.29].forEach((t) => {
        const x = t * LEAF_W;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + LEAF_W * 0.13, -LEAF_H * 0.24);
        g.moveTo(x, 0);
        g.lineTo(x + LEAF_W * 0.13, LEAF_H * 0.24);
        g.strokePath();
      });
    }

    _drawBackShape(g) {
      g.clear();
      g.fillStyle(0xeddbb5, 1);
      g.fillPoints(LEAF_POLY, true);
      g.lineStyle(1.2, 0x987544, 0.75);
      g.strokePoints(LEAF_POLY, true, true);
      g.lineStyle(0.8, 0x987544, 0.35);
      g.beginPath();
      g.moveTo(-LEAF_W * 0.42, 0);
      g.lineTo(LEAF_W * 0.42, 0);
      g.strokePath();
    }

    _setLeafSide(leaf, back) {
      if (leaf.back === back) return;
      leaf.back = back;
      leaf.frontShape.setVisible(!back);
      leaf.backShape.setVisible(back);
      leaf.backLabel.setVisible(back);
    }

    _drawStem(leaf) {
      this.stemG.lineStyle(1.2, 0x625133, 0.6);
      this.stemG.beginPath();
      this.stemG.moveTo(leaf.attach.x, leaf.attach.y);
      this.stemG.lineTo(leaf.x, leaf.y);
      this.stemG.strokePath();
    }

    /* ------------------------------------------------------------------ */
    /* 生长                                                                */
    /* ------------------------------------------------------------------ */

    _resetToSeed() {
      this.phase = 'seed';
      this.growth = 0;
      this.growthStart = 0;
      this.selectedId = null;
      this.hoverId = null;
      this.windOn = false;
      this.windAnim = null;
      this.flow = null;
      this.response = null;
      if (this.yearAnim) {
        if (this.yearAnim.clone) this.yearAnim.clone.destroy();
        this.yearAnim = null;
      }
      this._down = null;

      this.branchG.clear();
      this.stemG.clear();
      this.flowG.clear();
      this.haloG.clear();
      this.oneText.setAlpha(0.92).setScale(1);
      this.seedGlow.setAlpha(0.62);
      this.canopyGlow.setAlpha(0);
      this.leafGlow.setAlpha(0);
      this.flowGlow.setAlpha(0);
      this.trunkInscription.setAlpha(0);
      this.tip.setAlpha(0);

      this.leaves.forEach((leaf) => {
        leaf.shown = false;
        leaf.back = false;
        leaf.c.setVisible(true).setAlpha(0).setScale(0.3);
        this._setLeafSide(leaf, false);
      });
    }

    grow() {
      this._resetToSeed();
      this.phase = 'growing';
      this.growth = 0;
      this.growthStart = performance.now();

      if (this.reduceMotion) {
        this._finishGrowth();
      }
    }

    _revealLeaf(leaf) {
      leaf.shown = true;
      this._drawStem(leaf);
      if (this.reduceMotion) {
        leaf.c.setAlpha(1).setScale(1);
        leaf.c.scaleX = 1;
        return;
      }
      leaf.c.setAlpha(0).setScale(0.3);
      this.tweens.killTweensOf(leaf.c);
      this.tweens.add({
        targets: leaf.c,
        alpha: 1,
        scale: 1,
        duration: 450,
        ease: 'Sine.easeOut'
      });
    }

    _finishGrowth() {
      this.phase = 'grown';
      this.growth = 1;
      this._drawTreeProgress(1);
      this.leaves.forEach((leaf) => {
        if (!leaf.shown) this._revealLeaf(leaf);
      });
      if (this.reduceMotion) {
        this.leaves.forEach((leaf) => leaf.c.setAlpha(1).setScale(1));
      }
      this.oneText.setAlpha(0);
      this.seedGlow.setAlpha(0);
      this.trunkInscription.setAlpha(0.82);
      this.canopyGlow.setAlpha(0.1);
      if (typeof this.onGrowDone === 'function') this.onGrowDone();
    }

    _drawTreeProgress(treeP) {
      const g = this.branchG;
      g.clear();

      const drawTapered = (pts, w0, w1, color, alpha, u) => {
        if (u <= 0 || pts.length < 2) return;
        const raw = u * (pts.length - 1);
        const full = Math.floor(raw);
        const frac = raw - full;
        for (let i = 0; i < full; i++) {
          const a = pts[i], b = pts[i + 1];
          const width = lerp(w0, w1, i / (pts.length - 1));
          g.lineStyle(Math.max(0.9, width), color, alpha);
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.strokePath();
        }
        if (frac > 0 && full < pts.length - 1) {
          const a = pts[full], b = pts[full + 1];
          const px = lerp(a.x, b.x, frac), py = lerp(a.y, b.y, frac);
          const width = lerp(w0, w1, raw / (pts.length - 1));
          g.lineStyle(Math.max(0.9, width), color, alpha);
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(px, py);
          g.strokePath();
        }
        // 圆润的梢点
        if (frac > 0) {
          const a = pts[full], b = pts[full + 1];
          const px = lerp(a.x, b.x, frac), py = lerp(a.y, b.y, frac);
          const width = lerp(w0, w1, raw / (pts.length - 1));
          g.fillStyle(color, alpha);
          g.fillCircle(px, py, Math.max(0.5, width / 2));
        }
      };

      // 根
      this.rootPts.forEach((pts, i) => {
        const u = clamp(treeP / 0.25, 0, 1);
        drawTapered(pts, this.geom.roots[i].w0, this.geom.roots[i].w1, 0x4c3d2c, 0.82, u);
      });

      // 干
      if (treeP > 0.04) {
        const u = clamp((treeP - 0.04) / 0.32, 0, 1);
        drawTapered(this.trunkPts, this.geom.trunk.w0, this.geom.trunk.w1, 0x3d3327, 0.96, u);
      }

      // 枝
      this.branchPts.forEach((pts, i) => {
        const { g0, g1 } = this.branchTimes[i];
        const u = clamp((treeP - g0) / (g1 - g0), 0, 1);
        drawTapered(pts, 9 - (i === 2 || i === 3 ? 1.5 : 0), 1.6, 0x493c2c, 0.95, u);
      });
    }

    /* ------------------------------------------------------------------ */
    /* 光：点叶 → 根到叶 → 全树同亮                                       */
    /* ------------------------------------------------------------------ */

    _pathToLeaf(leaf) {
      const pts = [];
      const branch = this.geom.branches[leaf.branchIndex];
      const startY = branch.p0[1];
      const trunkPrefix = this.trunkPts.filter((p) => p.y >= startY);
      trunkPrefix.forEach((p) => pts.push({ x: p.x, y: p.y }));

      const branchSamples = this.branchPts[leaf.branchIndex];
      const last = Math.max(1, Math.floor(leaf.t * (branchSamples.length - 1)));
      for (let i = 0; i <= last; i++) pts.push({ x: branchSamples[i].x, y: branchSamples[i].y });

      pts.push({ x: leaf.x, y: leaf.y });
      return pts;
    }

    selectLeaf(id) {
      if (this.phase !== 'grown') return;
      this.hoverId = null;
      this.selectedId = id || null;
      this.flow = null;
      this.response = null;
      this.flowG.clear();
      this.flowGlow.setAlpha(0);
      this.leafGlow.setAlpha(0);
      this.canopyGlow.setAlpha(0.1);
      if (this.leaves.length) this.leaves.forEach((l) => l.c.setScale(1));

      if (!id) {
        this.tweens.killTweensOf(this.tip);
        this.tip.setAlpha(0);
        return;
      }

      const leaf = this.leafById.get(id);
      if (!leaf) return;

      this.flow = {
        leafId: id,
        points: this._pathToLeaf(leaf),
        start: performance.now(),
        duration: this.reduceMotion ? 0 : 1300,
        done: false
      };

      if (this.reduceMotion) {
        this.flow.done = true;
        this._drawFlowStatic();
        this._startResponse();
      }
    }

    _drawFlowStatic() {
      if (!this.flow) return;
      const pts = this.flow.points;
      this.flowG.clear();
      this.flowG.lineStyle(11, 0xf0c66f, 0.15);
      this.flowG.strokePoints(pts, false, false);
      this.flowG.lineStyle(2.4, 0xc37c1d, 0.82);
      this.flowG.strokePoints(pts, false, false);
    }

    _drawFlowPartial(progress) {
      if (!this.flow) return;
      const pts = this.flow.points;
      this.flowG.clear();
      if (pts.length < 4) return;
      const raw = clamp(progress, 0, 1) * (pts.length - 1);
      const full = Math.floor(raw);
      const frac = raw - full;
      const partial = [];
      for (let i = 0; i <= full; i++) partial.push(pts[i]);
      if (frac > 0 && full < pts.length - 1) {
        partial.push({
          x: lerp(pts[full].x, pts[full + 1].x, frac),
          y: lerp(pts[full].y, pts[full + 1].y, frac)
        });
      }
      if (partial.length >= 2) {
        this.flowG.lineStyle(14, 0xf0c66f, 0.18);
        this.flowG.strokePoints(partial, false, false);
        this.flowG.lineStyle(3.3, 0xc37c1d, 0.95);
        this.flowG.strokePoints(partial, false, false);

        const tip = partial[partial.length - 1];
        this.flowGlow.setPosition(tip.x, tip.y).setAlpha(0.98);
      }
    }

    _startResponse() {
      if (this.reduceMotion) return;
      this.response = { start: performance.now(), duration: 1000 };
      this.canopyGlow.setAlpha(0.1);
    }

    /* ------------------------------------------------------------------ */
    /* 起风：每一片叶子的背面，都是天地                                    */
    /* ------------------------------------------------------------------ */

    setWind(on, done) {
      if (this.phase !== 'grown' || this.windAnim) {
        if (typeof done === 'function') done(false);
        return;
      }
      on = Boolean(on);
      if (this.windOn === on) {
        if (typeof done === 'function') done(true);
        return;
      }
      this.windOn = on;
      this.hoverId = null;
      this.tip.setAlpha(0);
      this.haloG.clear();
      this.leafGlow.setAlpha(0);
      this.response = null;
      this.leaves.forEach((leaf) => leaf.c.setScale(1));
      if (this.reduceMotion) {
        this.leaves.forEach((leaf) => {
          this._setLeafSide(leaf, on);
          leaf.c.scaleX = 1;
        });
        if (typeof done === 'function') done(true);
        return;
      }
      this.windAnim = { on: on, start: performance.now(), done: done || null };
    }

    /* 一岁：一片叶落归根，来年又生。 */
    yearCycle(id, done) {
      if (this.phase !== 'grown' || this.windAnim || this.yearAnim) {
        if (typeof done === 'function') done(false);
        return;
      }
      const leaf = this.leafById.get(id) || this.leafById.get('flower');
      if (!leaf) {
        if (typeof done === 'function') done(false);
        return;
      }

      this.hoverId = null;
      this.tip.setAlpha(0);
      this.haloG.clear();
      this.leafGlow.setAlpha(0);

      if (this.reduceMotion) {
        if (typeof done === 'function') done(true);
        return;
      }

      const clone = this.add.container(leaf.x, leaf.y).setDepth(5.5);
      const g = this.add.graphics();
      g.rotation = leaf.angle;
      this._drawFrontShape(g, leaf.kindHex);
      clone.add(g);
      leaf.c.setVisible(false);

      this.yearAnim = {
        leaf: leaf,
        clone: clone,
        shape: g,
        start: performance.now(),
        phase: 'fall',
        fallMs: 2500,
        sinkMs: 380,
        returnMs: 900,
        done: typeof done === 'function' ? done : null
      };
    }

    /* ------------------------------------------------------------------ */
    /* 交互                                                                */
    /* ------------------------------------------------------------------ */

    _pointerWorld(pointer) {
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      return { x: p.x, y: p.y };
    }

    _hitLeaf(wx, wy) {
      if (this.phase !== 'grown' || this.windAnim) return null;
      let best = null;
      let bestD = Infinity;
      this.leaves.forEach((leaf) => {
        if (!leaf.shown) return;
        const dx = wx - leaf.x;
        const dy = wy - leaf.y;
        const c = Math.cos(leaf.angle);
        const s = Math.sin(leaf.angle);
        const lx = dx * c + dy * s;
        const ly = -dx * s + dy * c;
        const val = (lx / (LEAF_W / 2 + 4)) ** 2 + (ly / (LEAF_H / 2 + 5)) ** 2;
        if (val <= 1 && val < bestD) {
          bestD = val;
          best = leaf;
        }
      });
      return best ? best.id : null;
    }

    _onPointerDown(pointer) {
      if (pointer.button !== undefined && pointer.button !== 0) return;
      this._down = { pointerId: pointer.id, x: pointer.x, y: pointer.y, moved: false };
    }

    _onPointerMove(pointer) {
      if (this._down && this._down.pointerId === pointer.id) {
        if (Math.hypot(pointer.x - this._down.x, pointer.y - this._down.y) > 8) this._down.moved = true;
        return;
      }
      if (this.phase !== 'grown') return;
      const w = this._pointerWorld(pointer);
      const hit = this._hitLeaf(w.x, w.y);
      if (hit !== this.hoverId) {
        this.hoverId = hit;
        this.input.setDefaultCursor(hit ? 'pointer' : 'default');
      }
    }

    _onPointerUp(pointer) {
      const down = this._down;
      this._down = null;
      if (!down || down.pointerId !== pointer.id || down.moved) return;
      if (this.phase !== 'grown' || this.windAnim) return;
      const w = this._pointerWorld(pointer);
      const hit = this._hitLeaf(w.x, w.y);
      if (typeof this.onLeafClick === 'function') this.onLeafClick(hit);
    }

    /* ------------------------------------------------------------------ */
    /* 每帧                                                                */
    /* ------------------------------------------------------------------ */

    update(time, delta) {
      const now = performance.now();

      if (this.phase === 'growing') {
        const g = clamp((now - this.growthStart) / this.growthDuration, 0, 1);
        this.growth = g;
        const treeP = clamp(g / 0.8, 0, 1);
        this._drawTreeProgress(treeP);

        this.leaves.forEach((leaf) => {
          if (!leaf.shown && g >= leaf.appearAt) this._revealLeaf(leaf);
        });

        const a = clamp(1 - g * 5, 0, 1);
        this.oneText.setAlpha(0.92 * a);
        this.oneText.setScale(1 + g * 0.3);
        this.seedGlow.setAlpha(0.62 * a);
        this.seedGlow.setScale(0.75 + g * 1.6);

        if (g >= 1) this._finishGrowth();
      }

      if (this.flow) {
        if (!this.flow.done) {
          const p = this.flow.duration <= 0 ? 1 : clamp((now - this.flow.start) / this.flow.duration, 0, 1);
          this._drawFlowPartial(p);
          if (p >= 1) {
            this.flow.done = true;
            this._drawFlowStatic();
            this.flowGlow.setAlpha(0);
            this._startResponse();
          }
        } else {
          this._drawFlowStatic();
        }
      }

      if (this.response) {
        const t = clamp((now - this.response.start) / this.response.duration, 0, 1);
        const pulse = Math.sin(Math.PI * t);
        this.leaves.forEach((leaf) => leaf.c.setScale(1 + 0.095 * pulse));
        this.canopyGlow.setAlpha(0.1 + 0.24 * pulse);
        if (t >= 1) {
          this.leaves.forEach((leaf) => leaf.c.setScale(1));
          this.canopyGlow.setAlpha(0.1);
          this.response = null;
        }
      }

      if (this.windAnim) {
        const elapsed = now - this.windAnim.start;
        const target = this.windAnim.on;
        let last = 0;
        this.leaves.forEach((leaf, i) => {
          const delay = i * 7.5;
          const flip = 360;
          const p = clamp((elapsed - delay) / flip, 0, 1);
          const s = Math.abs(1 - 2 * p);
          leaf.c.scaleX = Math.max(0.001, s);
          if (p >= 0.5) this._setLeafSide(leaf, target);
          last = Math.max(last, delay + flip);
        });
        if (elapsed >= last + 20) {
          this.leaves.forEach((leaf) => {
            leaf.c.scaleX = 1;
            this._setLeafSide(leaf, target);
          });
          const done = this.windAnim.done;
          this.windAnim = null;
          if (typeof done === 'function') done(true);
        }
      }

      if (this.yearAnim) {
        const ya = this.yearAnim;
        const t = now - ya.start;
        if (ya.phase === 'fall') {
          const p = clamp(t / ya.fallMs, 0, 1);
          const groundY = this.geom.trunk.p0[1] - 8;
          const swaySign = ya.leaf.x >= 0 ? 1 : -1;
          const x = ya.leaf.x * (1 - p) + Math.sin(p * Math.PI) * 26 * swaySign;
          const y = ya.leaf.y + (groundY - ya.leaf.y) * Math.pow(p, 1.15) - Math.sin(p * Math.PI) * 12;
          ya.clone.setPosition(x, y);
          ya.shape.rotation = ya.leaf.angle + p * 2.5 * swaySign;
          ya.clone.setAlpha(1 - Math.max(0, (p - 0.88) / 0.12) * 0.45);
          if (p >= 1) {
            ya.phase = 'sink';
            ya.sinkStart = now;
          }
        } else if (ya.phase === 'sink') {
          const q = clamp((now - ya.sinkStart) / ya.sinkMs, 0, 1);
          ya.clone.setAlpha(1 - q);
          ya.clone.setScale(1 - q * 0.35);
          if (q >= 1) {
            ya.clone.destroy();
            ya.phase = 'return';
            ya.returnStart = now;
            ya.leaf.c.setVisible(true).setAlpha(0).setScale(0.22);
          }
        } else {
          const p = clamp((now - ya.returnStart) / ya.returnMs, 0, 1);
          const e = 1 - Math.pow(1 - p, 3);
          ya.leaf.c.setAlpha(p).setScale(0.22 + 0.78 * e);
          if (p >= 1) {
            ya.leaf.c.setAlpha(1).setScale(1);
            this.yearAnim = null;
            if (typeof ya.done === 'function') ya.done(true);
          }
        }
      }

      // 提示框与叶缘光
      this.haloG.clear();
      const tipId = (!this.yearAnim && !this.windOn && !this.windAnim)
        ? (this.hoverId || this.selectedId)
        : null;
      if (tipId && this.phase === 'grown') {
        const leaf = this.leafById.get(tipId);
        if (leaf) this._drawLeafHighlight(leaf, tipId === this.selectedId && !this.hoverId);
      } else if (this.leafGlow.alpha > 0) {
        this.leafGlow.setAlpha(0);
      }
      this._updateTip(tipId);

      if (this.leafGlow.alpha > 0) {
        const glowPulse = this.reduceMotion ? 1 : 0.87 + 0.13 * Math.sin(time * 0.0021);
        this.leafGlow.setAlpha((this._leafGlowAlpha || 0.2) * glowPulse);
      }
    }

    _drawLeafHighlight(leaf, selected) {
      const g = this.haloG;
      const scale = selected ? 1.15 : 1.09;
      const pts = LEAF_POLY.map((p) => rotatePoint(p, leaf.angle)).map((p) => ({
        x: leaf.x + p.x * scale,
        y: leaf.y + p.y * scale
      }));
      if (selected) {
        g.lineStyle(6.5, 0xe6b65c, 0.2);
        g.strokePoints(pts, true, true);
        g.lineStyle(2.05, 0xa56a20, 0.96);
        g.strokePoints(pts, true, true);
      } else {
        g.lineStyle(1.55, 0xa47b3f, 0.82);
        g.strokePoints(pts, true, true);
      }
      if (selected) {
        this.leafGlow.setPosition(leaf.x, leaf.y).setScale(0.7 + 0.05 * Math.sin(performance.now() * 0.002));
        this._leafGlowAlpha = 0.4;
      } else {
        this.leafGlow.setPosition(leaf.x, leaf.y).setScale(0.5);
        this._leafGlowAlpha = 0.2;
      }
      this.leafGlow.setAlpha(this._leafGlowAlpha);
    }

    _updateTip(id) {
      if (!id) {
        this.tip.setAlpha(0);
        return;
      }
      const leaf = this.leafById.get(id);
      if (!leaf) return;
      const name = LEAVES[leaf.id].name;
      if (this.tipText.text !== name) {
        this.tipText.setText(name);
        const w = Math.max(42, this.tipText.width + 20);
        const h = 27;
        this.tipBg.clear();
        this.tipBg.fillStyle(0xf7ecd4, 0.96);
        this.tipBg.fillRoundedRect(-w / 2, -h / 2, w, h, 9);
        this.tipBg.lineStyle(1.1, 0xb18c52, 0.62);
        this.tipBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 9);
      }
      this.tip.setPosition(leaf.x, leaf.y - 28).setAlpha(1);
    }

    /* ------------------------------------------------------------------ */
    /* 镜头                                                                */
    /* ------------------------------------------------------------------ */

    _computeFit() {
      const b = this.treeExtremes;
      const width = b.maxX - b.minX;
      const height = b.maxY - b.minY;
      const padX = clamp(this._w * 0.03, 14, 40);
      const padY = clamp(this._h * 0.03, 14, 28) + 4;
      const z = clamp(Math.min((this._w - padX * 2) / width, (this._h - padY * 2) / height), 0.24, 1.55);
      return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, z: z };
    }

    _setCameraTarget(immediate) {
      this.camTarget = this._computeFit();
      if (!this.camState || immediate || this.reduceMotion) {
        this.camState = { x: this.camTarget.x, y: this.camTarget.y, z: this.camTarget.z };
        this._applyCamera();
      }
    }

    _applyCamera() {
      if (!this.camState) return;
      const cam = this.cameras.main;
      cam.setZoom(this.camState.z * this._dpr);
      cam.centerOn(this.camState.x, this.camState.y);
    }

    handleResize(w, h, dpr) {
      w = Math.max(1, w);
      h = Math.max(1, h);
      const changed = !this.stateReady || Math.abs(w - this._w) > 0.5 || Math.abs(h - this._h) > 0.5 || dpr !== this._dpr;
      if (!changed) return;
      this._w = w; this._h = h; this._dpr = dpr;
      const W = Math.max(2, Math.round(w * dpr));
      const H = Math.max(2, Math.round(h * dpr));
      if (Math.round(this.scale.width) !== W || Math.round(this.scale.height) !== H) this.scale.resize(W, H);
      this.camTarget = this._computeFit();
      if (!this.camState) {
        this.camState = { x: this.camTarget.x, y: this.camTarget.y, z: this.camTarget.z };
      } else {
        this.camState.x = this.camTarget.x;
        this.camState.y = this.camTarget.y;
        this.camState.z = this.camTarget.z;
      }
      this._applyCamera();
      this.stateReady = true;
    }
  }

  window.TiandiV2Scene = TiandiV2Scene;
})();

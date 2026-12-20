/*
 * 《观天地》 · 缘起 · 天地 v1
 * ------------------------------------------------------------
 * 三种画面：
 *   field  —— 二十四物围成一圈，没有中心；圆心只写一个淡淡的「一」
 *   focus  —— 点一物：整张网以它为中心，按关系的远近重新排布
 *   unity  —— 归一：万物淡成微光，收成一环，中间只余一个「一」
 *
 * 这里没有根节点。每一物都可以做一次中心。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V1_DATA;
  const IDS = DATA.ids;
  const NODES = DATA.nodes;
  const INDEX = new Map(IDS.map(function (id, i) { return [id, i]; }));
  const NEIGHBOURS = DATA.neighbours;
  const PAIRS = DATA.pairs;
  const KIND = DATA.kinds;
  const REL = DATA.relationMeta;

  const KAI = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';

  /* ---- 尺寸与排布 ----
   * 桌面：焦点图是一个横向椭圆；窄屏：更竖、更紧凑。
   * 半径在同层均匀按弧长摆开，避免椭圆两端互相压住。
   */
  const FOCUS_R = [0, 170, 270, 345, 410, 460, 510];
  const FOCUS_R_NARROW = [0, 155, 265, 345, 405, 450, 485];
  const FOCUS_NODE_R = [44, 27, 22, 18, 15, 13, 11];
  const FOCUS_NODE_R_NARROW = [44, 22, 17, 14, 11, 9, 8];
  const FOCUS_FONT = [30, 19, 17, 15, 13, 12, 11];
  const FOCUS_FONT_NARROW = [30, 17, 15, 13, 11, 9, 8];
  const FOCUS_YSQ = 0.62;
  const FOCUS_XS_NARROW = 0.55;
  const FOCUS_YS_NARROW = 0.85;

  const FIELD_R = 27;
  const FIELD_FONT = 20.5;
  const UNITY_NODE_R = 14;
  const UNITY_FONT = 15;

  const COL = {
    cream: '#f3e6cf',
    creamBright: '#fff4e1',
    creamDim: '#e3d3bb',
    darkText: '#1b140d',
    centreFill: 0xf2dfbe,
    fieldFill: 0x13212c,
    nearFill: 0x182a35,
    farFill: 0x0f1b25,
    unityFill: 0x14222d,
    unityLine: 0xe4c38e
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function fontFor(name, base, r) {
    return Math.max(7, Math.min(base, (r * 1.78) / Math.max(1, name.length)));
  }

  /* 等弧长地把 n 个点布在一个椭圆上；从正上方开始，顺时针。 */
  function ellipseArcPoints(n, rx, ry) {
    const out = [];
    const STEPS = 720;
    const pts = [];
    let total = 0;
    let prev = null;
    for (let i = 0; i <= STEPS; i++) {
      const a = -Math.PI / 2 + (i / STEPS) * Math.PI * 2;
      const p = { x: Math.cos(a) * rx, y: Math.sin(a) * ry };
      if (prev) total += Math.hypot(p.x - prev.x, p.y - prev.y);
      pts.push({ x: p.x, y: p.y, s: total });
      prev = p;
    }
    let j = 0;
    for (let k = 0; k < n; k++) {
      const target = (k * total) / n;
      while (j < pts.length - 2 && pts[j + 1].s < target) j++;
      const p = pts[j];
      const q = pts[j + 1];
      const t = (target - p.s) / (q.s - p.s || 1);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
    return out;
  }

  class TiandiScene extends Phaser.Scene {
    constructor() {
      super({ key: 'tiandi-v1' });
    }

    create() {
      this.reduceMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

      this._w = Math.max(1, this.scale.width || 1);
      this._h = Math.max(1, this.scale.height || 1);
      this._dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.mode = 'field';
      this.centerId = null;
      this.stateReady = false;
      this.initialized = false;
      this.lockUntil = 0;
      this._down = null;
      this.hoverId = null;
      this.positions = new Map();
      this.depths = null;

      this._makeGlowTexture();

      this.edgeG = this.add.graphics().setDepth(1);
      this.edgeHiG = this.add.graphics().setDepth(2);
      this.glow = this.add.image(0, 0, 'tiandi-glow').setDepth(2.5).setBlendMode(Phaser.BlendModes.ADD);
      this.unityG = this.add.graphics().setDepth(2.8);
      this.yiText = this.add.text(0, 0, '一', {
        fontFamily: KAI,
        fontSize: '200px',
        color: '#f0dfc1'
      }).setOrigin(0.5).setDepth(3).setAlpha(0);
      this.yiText.setResolution(2);

      this.haloG = this.add.graphics().setDepth(4);

      this.nodes = new Map();
      IDS.forEach((id) => { this._createNode(id); });

      this._glowBaseAlpha = 0.16;
      this.camTarget = null;
      this.camState = null;

      this.input.on('pointerdown', this._onPointerDown, this);
      this.input.on('pointerup', this._onPointerUp, this);
      this.input.on('pointermove', this._onPointerMove, this);
      this.input.on('gameout', () => {
        this._down = null;
        this.hoverId = null;
        this.input.setDefaultCursor('default');
      });

      window.dispatchEvent(new CustomEvent('tiandi-v1-scene-ready', { detail: this }));
    }

    _makeGlowTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,238,200,0.86)');
      g.addColorStop(0.18, 'rgba(255,227,178,0.42)');
      g.addColorStop(0.43, 'rgba(245,200,128,0.13)');
      g.addColorStop(1, 'rgba(240,190,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      this.textures.addCanvas('tiandi-glow', c);
    }

    _createNode(id) {
      const g = this.add.graphics();
      const txt = this.add.text(0, 0, NODES[id].name, {
        fontFamily: KAI,
        fontSize: '20px',
        color: COL.cream
      }).setOrigin(0.5);
      txt.setResolution(3);
      const c = this.add.container(0, 0, [g, txt]).setDepth(5).setAlpha(0);
      const node = { id: id, g: g, txt: txt, c: c, r: FIELD_R, role: 'field', kindHex: KIND[NODES[id].kind].hex };
      this.nodes.set(id, node);
    }

    /* ------------------------------------------------------------------ */
    /* 状态入口                                                            */
    /* ------------------------------------------------------------------ */

    setState(mode, centerId, immediate) {
      this.mode = mode === 'focus' || mode === 'unity' ? mode : 'field';
      this.centerId = this.mode === 'focus' ? (centerId || null) : null;
      if (this.mode === 'focus' && !this.centerId) this.mode = 'field';
      this._applyState(Boolean(immediate));
    }

    _applyState(immediate) {
      const mode = this.mode;
      const center = this.centerId;
      const animate = !immediate && this.stateReady && !this.reduceMotion;

      let layout;

      if (mode === 'field') {
        const narrow = this._w < 640;
        const rx = narrow ? 148 : 330;
        const ry = narrow ? 292 : 205;
        const pts = ellipseArcPoints(IDS.length, rx, ry);
        const positions = new Map();
        IDS.forEach((id, i) => positions.set(id, pts[i]));
        layout = { positions: positions, depths: null, role: 'normal' };
      } else if (mode === 'focus') {
        const bfs = this._bfsLayout(center);
        layout = { positions: bfs.positions, depths: bfs.dist, role: null };
      } else {
        const narrow = this._w < 700;
        const rx = narrow ? 128 : 180;
        const ry = narrow ? 140 : 112;
        const pts = ellipseArcPoints(IDS.length, rx, ry);
        const positions = new Map();
        IDS.forEach((id, i) => positions.set(id, pts[i]));
        layout = { positions: positions, depths: null, role: 'unity' };
      }

      const narrow = this._w < 700;
      const nodeR = mode === 'field' ? null
        : mode === 'unity' ? null
          : (narrow ? FOCUS_NODE_R_NARROW : FOCUS_NODE_R);
      const fontArr = narrow ? FOCUS_FONT_NARROW : FOCUS_FONT;

      this.positions = layout.positions;
      this.depths = layout.depths;

      IDS.forEach((id) => {
        const node = this.nodes.get(id);
        const p = layout.positions.get(id);
        const name = NODES[id].name;

        let r;
        let role;
        let fs;

        if (mode === 'field') {
          r = FIELD_R;
          role = 'normal';
          fs = fontFor(name, FIELD_FONT, r);
        } else if (mode === 'unity') {
          r = UNITY_NODE_R;
          role = 'unity';
          fs = fontFor(name, UNITY_FONT, r);
        } else {
          const d = Math.min(layout.depths.get(id) ?? 99, nodeR.length - 1);
          r = nodeR[d];
          role = d === 0 ? 'center' : d === 1 ? 'near' : 'far';
          fs = fontFor(name, fontArr[d], r);
        }

        node.r = r;
        node.role = role;

        this._styleNode(node, role, r, fs);

        const targetAlpha = mode === 'unity' ? 0.36 : 1;

        if (animate) {
          this.tweens.killTweensOf(node.c);
          this.tweens.add({
            targets: node.c,
            x: p.x,
            y: p.y,
            alpha: targetAlpha,
            duration: 820,
            ease: 'Sine.easeInOut'
          });
        } else {
          this.tweens.killTweensOf(node.c);
          node.c.setPosition(p.x, p.y);
          node.c.setAlpha(targetAlpha);
        }
        node.c.setVisible(true);
      });

      this._drawEdges(mode, center);
      this._updateYiAndGlow(mode, narrow);

      this._down = null;
      this.hoverId = null;
      this.input.setDefaultCursor('default');
      this.haloG.clear();

      if (animate) this.lockUntil = performance.now() + 320;

      this._setCameraTarget(Boolean(immediate) || !this.stateReady);

      this.stateReady = true;
      this.initialized = true;
    }

    _bfsLayout(center) {
      const dist = new Map([[center, 0]]);
      const q = [center];
      for (let i = 0; i < q.length; i++) {
        const id = q[i];
        const neighbours = NEIGHBOURS[id] ? Array.from(NEIGHBOURS[id]) : [];
        for (const n of neighbours) {
          if (!dist.has(n)) {
            dist.set(n, dist.get(id) + 1);
            q.push(n);
          }
        }
      }

      const groups = new Map();
      IDS.forEach((id) => {
        const d = dist.get(id) ?? 0;
        if (!groups.has(d)) groups.set(d, []);
        groups.get(d).push(id);
      });

      const positions = new Map([[center, { x: 0, y: 0 }]]);
      const narrow = this._w < 700;
      const radii = narrow ? FOCUS_R_NARROW : FOCUS_R;
      const xs = narrow ? FOCUS_XS_NARROW : 1;
      const ys = narrow ? FOCUS_YS_NARROW : FOCUS_YSQ;

      const depths = Array.from(groups.keys()).sort(function (a, b) { return a - b; });
      depths.forEach((d) => {
        if (d === 0) return;
        const arr = groups.get(d).slice().sort(function (a, b) { return INDEX.get(a) - INDEX.get(b); });
        const radius = radii[Math.min(d, radii.length - 1)];
        const pts = ellipseArcPoints(arr.length, radius * xs, radius * ys);
        arr.forEach((id, i) => positions.set(id, pts[i]));
      });

      this._lastGroups = groups;
      return { positions: positions, dist: dist, groups: groups };
    }

    _styleNode(node, role, r, fs) {
      const g = node.g;
      const k = node.kindHex;
      let textColor = COL.cream;

      g.clear();

      if (role === 'center') {
        g.fillStyle(COL.centreFill, 1);
        g.fillCircle(0, 0, r);
        g.lineStyle(2.2, 0xfff0d4, 0.96);
        g.strokeCircle(0, 0, r);
        g.lineStyle(1.1, k, 0.62);
        g.strokeCircle(0, 0, r + 6);
        textColor = COL.darkText;
      } else if (modeIs(this, 'unity')) {
        g.fillStyle(COL.unityFill, 0.92);
        g.fillCircle(0, 0, r);
        g.lineStyle(1.1, k, 0.54);
        g.strokeCircle(0, 0, r);
        textColor = COL.creamDim;
      } else if (role === 'near') {
        g.fillStyle(COL.nearFill, 0.97);
        g.fillCircle(0, 0, r);
        g.lineStyle(1.8, k, 0.95);
        g.strokeCircle(0, 0, r);
        g.lineStyle(0.85, k, 0.25);
        g.strokeCircle(0, 0, r + 4);
        textColor = COL.creamBright;
      } else if (role === 'far') {
        g.fillStyle(COL.farFill, 0.95);
        g.fillCircle(0, 0, r);
        g.lineStyle(1.15, k, 0.47);
        g.strokeCircle(0, 0, r);
        textColor = COL.creamDim;
      } else {
        g.fillStyle(COL.fieldFill, 0.94);
        g.fillCircle(0, 0, r);
        g.lineStyle(1.35, k, 0.66);
        g.strokeCircle(0, 0, r);
        g.lineStyle(0.75, k, 0.16);
        g.strokeCircle(0, 0, Math.max(1, r - 4));
        textColor = COL.cream;
      }

      node.txt.setFontSize(fs);
      node.txt.setColor(textColor);
    }

    /* ------------------------------------------------------------------ */
    /* 关系线                                                              */
    /* ------------------------------------------------------------------ */

    _edgeGeometry(aId, bId, bow) {
      const pa = this.positions.get(aId);
      const pb = this.positions.get(bId);
      const ra = this.nodes.get(aId).r;
      const rb = this.nodes.get(bId).r;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const sx = pa.x + ux * (ra + 1.5);
      const sy = pa.y + uy * (ra + 1.5);
      const ex = pb.x - ux * (rb + 1.5);
      const ey = pb.y - uy * (rb + 1.5);

      let cx = null;
      let cy = null;
      if (bow) {
        const mx = (sx + ex) / 2;
        const my = (sy + ey) / 2;
        cx = mx - uy * bow;
        cy = my + ux * bow;
      }

      const pts = [];
      const steps = cx === null ? 1 : 14;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (cx === null) {
          pts.push({ x: sx + (ex - sx) * t, y: sy + (ey - sy) * t });
        } else {
          const it = 1 - t;
          pts.push({
            x: it * it * sx + 2 * it * t * cx + t * t * ex,
            y: it * it * sy + 2 * it * t * cy + t * t * ey
          });
        }
      }
      return { pts: pts, sx: sx, sy: sy, ex: ex, ey: ey };
    }

    _bowFor(aId, bId, kind, mode) {
      const sign = ((INDEX.get(aId) + INDEX.get(bId)) % 2 === 0) ? 1 : -1;
      const factor = kind === 'resonate' ? 0.085 : kind === 'contain' ? 0.07 : 0.045;
      const full = Math.hypot(
        this.positions.get(bId).x - this.positions.get(aId).x,
        this.positions.get(bId).y - this.positions.get(aId).y
      );
      return sign * Math.min(26, Math.max(9, full * factor));
    }

    _arrow(g, geo, atStart, color) {
      const pts = atStart ? geo.pts.slice().reverse() : geo.pts;
      if (pts.length < 2) return;
      const end = pts[pts.length - 1];
      const prev = pts[Math.max(0, pts.length - 3)];
      let dx = end.x - prev.x;
      let dy = end.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const size = 7.5;
      const spread = 0.52;
      const ca = Math.cos(spread);
      const sa = Math.sin(spread);
      const bx = -dx * size;
      const by = -dy * size;
      // 从箭尖往后退，向两边张开
      const p1x = end.x + bx * ca - by * sa;
      const p1y = end.y + bx * sa + by * ca;
      const p2x = end.x + bx * ca + by * sa;
      const p2y = end.y - bx * sa + by * ca;
      g.lineStyle(1.6, color, 0.9);
      g.beginPath();
      g.moveTo(p1x, p1y);
      g.lineTo(end.x, end.y);
      g.lineTo(p2x, p2y);
      g.strokePath();
    }

    _drawEdges(mode, center) {
      this.edgeG.clear();
      this.edgeHiG.clear();
      this.unityG.clear();

      if (mode === 'unity') {
        const pts = IDS.map((id) => this.positions.get(id));
        this.unityG.lineStyle(6, COL.unityLine, 0.07);
        this.unityG.strokePoints(pts, true, true);
        this.unityG.lineStyle(1.15, COL.unityLine, 0.62);
        this.unityG.strokePoints(pts, true, true);
        return;
      }

      PAIRS.forEach((pair) => {
        const { a, b, kind } = pair;
        const color = REL[kind].hex;

        if (mode === 'focus' && (a === center || b === center)) return;

        const geo = this._edgeGeometry(a, b, this._bowFor(a, b, kind, mode));
        if (mode === 'field') {
          this.edgeG.lineStyle(0.95, color, 0.16);
        } else {
          this.edgeG.lineStyle(0.85, color, 0.06);
        }
        this.edgeG.strokePoints(geo.pts, false, false);
      });

      if (mode !== 'focus') return;

      PAIRS.forEach((pair) => {
        const { a, b, kind } = pair;
        if (a !== center && b !== center) return;

        const other = a === center ? b : a;
        const color = REL[kind].hex;
        const geo = this._edgeGeometry(a, b, 0);
        this.edgeHiG.lineStyle(1.65, color, 0.92);
        this.edgeHiG.strokePoints(geo.pts, false, false);

        if (kind === 'dep') {
          const centerDependsOnOther = (DATA.dep[center] || []).includes(other);
          const otherDependsOnCenter = (DATA.dep[other] || []).includes(center);
          if (centerDependsOnOther) {
            // 箭尖指向被依的那一物；几何线的两端顺序不一定以中心为起点。
            this._arrow(this.edgeHiG, geo, a !== center, color);
          } else if (otherDependsOnCenter) {
            this._arrow(this.edgeHiG, geo, a === center, color);
          }
        }
      });
    }

    /* ------------------------------------------------------------------ */
    /* 中央的字、光                                                        */
    /* ------------------------------------------------------------------ */

    _updateYiAndGlow(mode, narrow) {
      if (mode === 'field') {
        this.yiText.setFontSize(narrow ? 126 : 198).setAlpha(0.105).setColor('#f0dfc1');
        this._glowBaseAlpha = 0.17;
        this.glow.setScale(1.9);
      } else if (mode === 'unity') {
        this.yiText.setFontSize(narrow ? 102 : 156).setAlpha(0.93).setColor('#f4e5ca');
        this._glowBaseAlpha = 0.52;
        this.glow.setScale(2.35);
      } else {
        this.yiText.setAlpha(0);
        this._glowBaseAlpha = 0.38;
        this.glow.setScale(1.95);
      }
      this.glow.setPosition(0, 0);
      this.glow.setAlpha(this._glowBaseAlpha);
    }

    /* ------------------------------------------------------------------ */
    /* 镜头、缩放                                                          */
    /* ------------------------------------------------------------------ */

    _computeFit() {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      IDS.forEach((id) => {
        const node = this.nodes.get(id);
        const p = this.positions.get(id);
        if (!node || !p) return;
        const r = node.r + 8;
        minX = Math.min(minX, p.x - r);
        maxX = Math.max(maxX, p.x + r);
        minY = Math.min(minY, p.y - r);
        maxY = Math.max(maxY, p.y + r);
      });
      if (!Number.isFinite(minX)) return { x: 0, y: 0, z: 1 };

      const padX = clamp(this._w * 0.045, 16, 58);
      const padY = clamp(this._h * 0.05, 16, 46) + 14;
      const zx = (this._w - padX * 2) / Math.max(1, maxX - minX);
      const zy = (this._h - padY * 2) / Math.max(1, maxY - minY);
      const z = clamp(Math.min(zx, zy), 0.22, this.mode === 'field' ? 1.7 : 1.9);

      return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: z };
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
      if (!cam) return;
      cam.setZoom(this.camState.z * this._dpr);
      cam.centerOn(this.camState.x, this.camState.y);
    }

    handleResize(w, h, dpr) {
      w = Math.max(1, w);
      h = Math.max(1, h);
      const changed = !this.stateReady || Math.abs(w - this._w) > 0.5 || Math.abs(h - this._h) > 0.5 || dpr !== this._dpr;
      if (!changed) return;

      this._w = w;
      this._h = h;
      this._dpr = dpr;

      const W = Math.max(2, Math.round(w * dpr));
      const H = Math.max(2, Math.round(h * dpr));
      if (Math.round(this.scale.width) !== W || Math.round(this.scale.height) !== H) {
        this.scale.resize(W, H);
      }

      if (this.stateReady) {
        // 只重新取景，不在 resize 时重排节点，免得打断正在进行的过渡。
        this._setCameraTarget(true);
      }
    }

    /* ------------------------------------------------------------------ */
    /* 每帧                                                                */
    /* ------------------------------------------------------------------ */

    update(time, delta) {
      if (!this.camState || !this.camTarget) return;

      const k = this.reduceMotion ? 1 : 1 - Math.exp(-delta / 135);
      this.camState.x += (this.camTarget.x - this.camState.x) * k;
      this.camState.y += (this.camTarget.y - this.camState.y) * k;
      this.camState.z += (this.camTarget.z - this.camState.z) * k;
      if (Math.abs(this.camTarget.x - this.camState.x) < 0.02) this.camState.x = this.camTarget.x;
      if (Math.abs(this.camTarget.y - this.camState.y) < 0.02) this.camState.y = this.camTarget.y;
      if (Math.abs(this.camTarget.z - this.camState.z) < 0.0005) this.camState.z = this.camTarget.z;
      this._applyCamera();

      const pulse = this.reduceMotion ? 1 : 0.92 + 0.08 * Math.sin(time * 0.00125);
      this.glow.setAlpha(this._glowBaseAlpha * pulse);

      this.haloG.clear();
      if (this.hoverId && this.mode !== 'unity') {
        const node = this.nodes.get(this.hoverId);
        const p = this.positions.get(this.hoverId);
        if (node && p) {
          this.haloG.lineStyle(1.2, 0xe9c98e, 0.56);
          this.haloG.strokeCircle(p.x, p.y, node.r + 5.5);
        }
      }
    }

    /* ------------------------------------------------------------------ */
    /* 指针：只用来点一物。没有拖动、没有滚轮 —— 每次点击都是一次“换中心”。 */
    /* ------------------------------------------------------------------ */

    _hitNode(px, py) {
      if (this.mode === 'unity') return null;
      let best = null;
      let bestDist = Infinity;
      IDS.forEach((id) => {
        const p = this.positions.get(id);
        const node = this.nodes.get(id);
        if (!p || !node) return;
        const d = Math.hypot(px - p.x, py - p.y);
        const hitR = node.r + Math.max(6, node.r * 0.38);
        if (d <= hitR && d < bestDist) {
          best = id;
          bestDist = d;
        }
      });
      return best;
    }

    _pointerWorld(pointer) {
      const cam = this.cameras.main;
      return { x: cam.getWorldPoint(pointer.x, pointer.y).x, y: cam.getWorldPoint(pointer.x, pointer.y).y };
    }

    _onPointerDown(pointer) {
      if (pointer.button !== undefined && pointer.button !== 0) return;
      if (performance.now() < this.lockUntil) return;
      const w = this._pointerWorld(pointer);
      const hit = this._hitNode(w.x, w.y);
      this._down = { pointerId: pointer.id, hit: hit, x: pointer.x, y: pointer.y, moved: false };
    }

    _onPointerMove(pointer) {
      if (this._down && this._down.pointerId === pointer.id) {
        if (Math.hypot(pointer.x - this._down.x, pointer.y - this._down.y) > 9) this._down.moved = true;
        return;
      }
      const w = this._pointerWorld(pointer);
      const hit = this._hitNode(w.x, w.y);
      if (hit !== this.hoverId) {
        this.hoverId = hit;
        this.input.setDefaultCursor(hit ? 'pointer' : 'default');
      }
    }

    _onPointerUp(pointer) {
      const down = this._down;
      this._down = null;
      if (!down || down.pointerId !== pointer.id || down.moved || !down.hit) return;
      if (performance.now() < this.lockUntil) return;
      const w = this._pointerWorld(pointer);
      const hit = this._hitNode(w.x, w.y);
      if (hit && hit === down.hit && typeof this.onThingClick === 'function') {
        this.onThingClick(hit);
      }
    }
  }

  function modeIs(scene, mode) {
    return scene.mode === mode;
  }

  window.TiandiScene = TiandiScene;
  window.TiandiLayout = { ellipseArcPoints: ellipseArcPoints };
})();

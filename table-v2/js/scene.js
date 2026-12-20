/*
 * 《照见一张桌》 · 缘起 · 桌 v2 · Phaser 场景
 * ------------------------------------------------------------
 * 两种看法：
 *   全景（focus === 'table'）—— 已铺开的整张网，离桌近的大、远的小；
 *   聚焦（点了某个条件）—— 保留整张网，推近它和它直接依赖的条件，别处退后变淡。
 *   窄屏上，聚焦时改用一小圈局部星图，免得字被镜头挤得太小。
 *
 * 同一条件只有一个节点（网状）；主父母（primary）只在全景里决定径向树的角度与大小。
 */
(function () {
  'use strict';

  const DATA = window.TABLE_V2_DATA;
  const NODES = DATA.nodes;
  const IDS = Object.keys(NODES);
  const INDEX = new Map(IDS.map(function (id, i) { return [id, i]; }));

  const YSQ = 0.62;
  const RING = [0, 168, 342, 540, 758, 1000, 1270, 1570, 1900, 2260, 2650, 3070];
  const NODE_R = [46, 38, 31, 26, 22, 18, 15, 13, 11, 10, 9, 8];
  const FONT_BASE = [31, 25, 21, 18, 15, 13.5, 12, 10.5, 9.5, 8.5, 8, 7];

  const COL = {
    dark: 0x3b2a1f,
    light: 0xfcf5e5,
    lightCond: 0xfdf4e0,
    line: 0xa47a4e,
    amber: 0xc08a46,
    amberDeep: 0xa3672e,
    dimFill: 0xf2e7d3,
    dimLine: 0xbf9f79
  };

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function atDepth(arr, depth) { return arr[Math.min(Math.max(0, depth), arr.length - 1)]; }

  function ringRadius(depth) {
    if (depth <= 0) return 0;
    if (depth < RING.length) return RING[depth];
    const last = RING.length - 1;
    return RING[last] + (depth - last) * 330;
  }

  class GraphScene extends Phaser.Scene {
    constructor() {
      super({ key: 'table-v2' });
    }

    create() {
      this.reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      this.edgeG = this.add.graphics().setDepth(1);
      this.edgeHiG = this.add.graphics().setDepth(2);
      this.haloG = this.add.graphics().setDepth(3);

      this.nodes = new Map();      // id → { g, txt, container, r, er, depth }
      this.visible = new Set();    // 页面已铺开的全部条件
      this.primary = {};           // 全景里的主父母
      this.active = new Set();     // 这一刻可以点、可以画的节点
      this.fitIds = new Set();     // 镜头这一次要装进来的节点
      this.starMode = false;       // 窄屏聚焦：局部星图
      this.positions = new Map();  // 当前 active 的目标位置
      this.globalPositions = new Map();
      this.globalDepths = new Map();
      this.globalChildren = new Map();
      this.focusId = 'table';
      this.mode = 'overview';
      this.overview = true;
      this.hoverId = null;
      this.initialized = false;

      this._w = 1;
      this._h = 1;
      this.dpr = 1;
      this.camState = null;
      this.camTarget = null;
      this.lockUntil = 0;
      this.onNodeClick = null;
      this._drag = null;

      this.input.on('pointerdown', (pointer) => {
        if (pointer.button !== 0) return;
        if (performance.now() < this.lockUntil) return;
        this._updatePointer(pointer);
        this._drag = {
          id: pointer.id,
          hit: this.hitNode(pointer.worldX, pointer.worldY),
          sx: pointer.x, sy: pointer.y,
          wx: pointer.worldX, wy: pointer.worldY,
          moved: false
        };
      });

      this.input.on('pointermove', (pointer) => {
        this._updatePointer(pointer);
        const drag = this._drag;
        if (drag && drag.id === pointer.id && pointer.isDown) {
          if (!drag.moved) {
            const movedPx = Math.hypot(pointer.x - drag.sx, pointer.y - drag.sy);
            if (movedPx > 6) drag.moved = true;
          }
          if (drag.moved && this.camState) {
            const dx = drag.wx - pointer.worldX;
            const dy = drag.wy - pointer.worldY;
            this.camState.x += dx;
            this.camState.y += dy;
            this.camTarget = { x: this.camState.x, y: this.camState.y, z: this.camState.z };
            this._applyCamera();
            this.hoverId = null;
            if (this.game && this.game.canvas) this.game.canvas.style.cursor = 'grabbing';
          }
          return;
        }
        const id = this.hitNode(pointer.worldX, pointer.worldY);
        if (id !== this.hoverId) {
          this.hoverId = id;
          if (this.game && this.game.canvas) this.game.canvas.style.cursor = id ? 'pointer' : 'default';
        }
      });

      this.input.on('pointerup', (pointer) => {
        const drag = this._drag;
        this._drag = null;
        if (!drag || drag.id !== pointer.id) return;
        this._updatePointer(pointer);
        const id = this.hitNode(pointer.worldX, pointer.worldY);
        if (!drag.moved && drag.hit) {
          if (this.onNodeClick) this.onNodeClick(drag.hit);
        }
        this.hoverId = id;
        if (this.game && this.game.canvas) this.game.canvas.style.cursor = id ? 'pointer' : 'default';
      });

      // 滚轮：以指针为中心缩放整张图（不改变各节点的真实位置）
      if (this.game && this.game.canvas) {
        this.game.canvas.addEventListener('wheel', (e) => {
          if (!this.initialized || !this.camState) return;
          e.preventDefault();
          const rect = this.game.canvas.getBoundingClientRect();
          const sx = (e.clientX - rect.left) * (this._w / rect.width);
          const sy = (e.clientY - rect.top) * (this._h / rect.height);
          const dy = Math.max(-110, Math.min(110, e.deltaY));
          this.zoomBy(Math.exp(-dy * 0.0016), sx, sy);
        }, { passive: false });
      }

      window.dispatchEvent(new CustomEvent('table-v2-scene-ready', { detail: this }));
    }

    _updatePointer(pointer) {
      try { pointer.updateWorldPoint(this.cameras.main); } catch (e) { /* ignore */ }
    }

    hitNode(wx, wy) {
      let best = null;
      let bestD = Infinity;
      this.active.forEach((id) => {
        const p = this.positions.get(id);
        const node = this.nodes.get(id);
        if (!p || !node) return;
        const d = Math.hypot(wx - p.x, wy - p.y);
        const hitR = node.er + Math.max(7, node.er * 0.3);
        if (d <= hitR && d < bestD) { bestD = d; best = id; }
      });
      return best;
    }

    /* ------------------------------------------------------------
       视口与镜头
       ------------------------------------------------------------ */
    handleResize(w, h, dpr) {
      this._w = w;
      this._h = h;
      this.dpr = dpr;
      const W = Math.max(2, Math.round(w * dpr));
      const H = Math.max(2, Math.round(h * dpr));
      if (Math.round(this.scale.width) !== W || Math.round(this.scale.height) !== H) {
        this.scale.resize(W, H);
      }
      if (this.initialized) {
        const t = this._computeCameraTarget();
        this._setCamera(t, true);
      } else if (this.camState) {
        this._applyCamera();
      }
    }

    _applyCamera() {
      if (!this.camState) return;
      const cam = this.cameras.main;
      cam.setZoom(this.dpr * this.camState.z);
      cam.centerOn(this.camState.x, this.camState.y);
    }

    _setCamera(target, immediate) {
      this.camTarget = target;
      if (immediate || !this.camState || this.reduceMotion) {
        this.camState = { x: target.x, y: target.y, z: target.z };
        this._applyCamera();
      }
    }

    /* 手动缩放（滚轮 / 加减按钮）。sx, sy 是舞台内的 CSS 像素。 */
    zoomBy(factor, sx, sy) {
      if (!this.camState) return;
      const z0 = this.camState.z;
      const z1 = clamp(z0 * factor, 0.28, 3.2);
      if (z1 === z0) return;
      const ax = (sx == null) ? this._w / 2 : sx;
      const ay = (sy == null) ? this._h / 2 : sy;
      const wx = this.camState.x + (ax - this._w / 2) / z0;
      const wy = this.camState.y + (ay - this._h / 2) / z0;
      this.camState = {
        x: wx - (ax - this._w / 2) / z1,
        y: wy - (ay - this._h / 2) / z1,
        z: z1
      };
      this.camTarget = { x: this.camState.x, y: this.camState.y, z: this.camState.z };
      this._applyCamera();
    }

    _computeCameraTarget() {
      const cap = this.overview ? 1.62 : (this.starMode ? 1.9 : 1.5);
      const out = this._measureFit(this.positions, this.fitIds, (id) => this.nodes.get(id).er, cap);
      return { x: out.x, y: out.y, z: out.z };
    }

    /* 给一组节点算「装进舞台」的镜头。单独的纯量算法，方便先比较两种取景。 */
    _measureFit(positions, ids, radiusOf, cap) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      ids.forEach((id) => {
        const p = positions.get(id);
        if (!p) return;
        const m = radiusOf(id) + 8;
        minX = Math.min(minX, p.x - m); maxX = Math.max(maxX, p.x + m);
        minY = Math.min(minY, p.y - m); maxY = Math.max(maxY, p.y + m);
      });
      if (!isFinite(minX)) return { x: 0, y: 0, z: 1 };
      const bw = Math.max(40, maxX - minX);
      const bh = Math.max(40, maxY - minY);
      const padX = clamp(this._w * 0.045, 16, 58);
      const padY = clamp(this._h * 0.05, 16, 46) + 8;
      const zFit = Math.min((this._w - padX * 2) / bw, (this._h - padY * 2) / bh);
      return {
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        z: clamp(zFit, 0.24, cap)
      };
    }

    /* ------------------------------------------------------------
       全景的径向树：按叶子数分配角度，离桌越远越小
       ------------------------------------------------------------ */
    _computeGlobalLayout() {
      const vis = this.visible;
      const children = new Map();
      vis.forEach((id) => children.set(id, []));

      vis.forEach((id) => {
        if (id === 'table') return;
        const p = this.primary[id];
        if (p && vis.has(p)) children.get(p).push(id);
        else children.get('table').push(id);
      });

      children.forEach((arr, parent) => {
        const order = NODES[parent] ? NODES[parent].deps : [];
        arr.sort((a, b) => {
          const ia = order.indexOf(a), ib = order.indexOf(b);
          if (ia !== ib) return ia - ib;
          return (INDEX.get(a) || 0) - (INDEX.get(b) || 0);
        });
      });

      const weights = new Map();
      const calc = (id) => {
        const ch = children.get(id) || [];
        if (!ch.length) { weights.set(id, 1); return 1; }
        let w = 0;
        ch.forEach((c) => { w += calc(c); });
        // 每个节点自己也算一份：小枝不至于被挤成一条缝（例如风、阳光）。
        w += 1;
        weights.set(id, w);
        return w;
      };
      calc('table');

      const positions = new Map();
      const depths = new Map();

      const place = (id, depth, angle, span) => {
        const r = ringRadius(depth);
        positions.set(id, { x: Math.cos(angle) * r, y: Math.sin(angle) * r * YSQ });
        depths.set(id, depth);
        const ch = children.get(id) || [];
        if (!ch.length) return;
        let total = 0;
        ch.forEach((c) => { total += weights.get(c); });
        let start = angle - span / 2;
        ch.forEach((c) => {
          const s = span * weights.get(c) / total;
          place(c, depth + 1, start + s / 2, s);
          start += s;
        });
      };

      // 按叶子数分角度：哪一支枝叶多，哪一支的扇面就宽一点，免得挤在一起。
      place('table', 0, -Math.PI / 2, Math.PI * 2);

      this.globalChildren = children;
      this.globalPositions = positions;
      this.globalDepths = depths;
    }

    /* 聚焦时：焦点在中间，直接依赖的条件围成一圈 */
    _computeFocusLayout(focus) {
      const deps = NODES[focus].deps.filter((d) => this.visible.has(d));
      const n = deps.length;
      const positions = new Map();
      positions.set(focus, { x: 0, y: 0 });
      if (!n) return positions;
      // 竖屏时把星系收窄、拉高，别为了摆一圈把字挤小。
      const portrait = this._w / Math.max(1, this._h) < 1.05;
      const rx = portrait
        ? clamp(122 + (n - 4) * 8, 118, 190)
        : clamp(246 + (n - 4) * 14, 238, 344);
      const ry = portrait
        ? clamp(186 + (n - 4) * 16, 176, 285)
        : clamp(142 + (n - 4) * 10, 134, 234);
      const offset = (n % 2 === 0) ? Math.PI / n : 0;
      deps.forEach((d, i) => {
        const a = -Math.PI / 2 + offset + (i * Math.PI * 2) / n;
        positions.set(d, { x: Math.cos(a) * rx, y: Math.sin(a) * ry });
      });
      return positions;
    }

    /* ------------------------------------------------------------
       节点
       ------------------------------------------------------------ */
    _createNode(id, depth) {
      const name = NODES[id].name;
      const d = Math.min(Math.max(0, depth), NODE_R.length - 1);
      const r = NODE_R[d];
      const baseFont = FONT_BASE[d];
      const factor = name.length > 1 ? (r * 1.78 / name.length) : baseFont;
      const fs = Math.max(8, Math.min(baseFont, factor));

      const g = this.add.graphics();
      const txt = this.add.text(0, 0, name, {
        fontFamily: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
        fontSize: fs.toFixed(1) + 'px',
        color: '#3b2a1f'
      }).setOrigin(0.5, 0.5);
      if (txt.setResolution) txt.setResolution(3);

      const container = this.add.container(0, 0, [g, txt]).setDepth(5).setVisible(false).setAlpha(0);

      this.nodes.set(id, {
        id: id, g: g, txt: txt, container: container,
        r: r, er: r, depth: depth
      });
    }

    /* ------------------------------------------------------------
       页面每次改变状态就调用：
       { visible, primary, focus, immediate }
       ------------------------------------------------------------ */
    setGraph(opts) {
      const wasInitialized = this.initialized;
      const newVisible = new Set(opts.visible);
      const newPrimary = Object.assign({}, opts.primary);
      const focus = opts.focus || 'table';
      const immediate = !!opts.immediate;
      const overview = focus === 'table';

      // 画面里的旧位置（新节点从父母处“长”出来）
      const oldPos = new Map();
      this.nodes.forEach((n, id) => oldPos.set(id, { x: n.container.x, y: n.container.y }));
      const oldActive = new Set(this.active);
      const oldHadNode = new Set(Array.from(this.nodes.keys()));

      this.visible = newVisible;
      this.primary = newPrimary;
      this.focusId = focus;
      this.overview = overview;
      this.mode = overview ? 'overview' : 'focus';
      this.hoverId = null;
      if (this.game && this.game.canvas) this.game.canvas.style.cursor = 'default';

      this._computeGlobalLayout();

      // 新节点：先建出来
      newVisible.forEach((id) => {
        if (!this.nodes.has(id)) this._createNode(id, this.globalDepths.get(id) || 0);
      });

      // 宽屏：保留整张网，只推近「焦点 + 它直接依赖的条件」，其余退后变淡。
      // 窄屏：那一圈放大后字仍不够大，于是焦点和条件单独围成一个小星图。
      const useStar = !overview && this._w < 700;
      let active, targetPos, targetScale, fitIds;
      if (overview) {
        active = Array.from(newVisible);
        targetPos = this.globalPositions;
        targetScale = new Map(active.map((id) => [id, 1]));
        fitIds = active;
      } else {
        const deps = NODES[focus].deps.filter((d) => newVisible.has(d));
        if (useStar) {
          active = [focus].concat(deps);
          targetPos = this._computeFocusLayout(focus);
          targetScale = new Map();
          active.forEach((id) => targetScale.set(id, 1));
          const fn = this.nodes.get(focus);
          if (fn) targetScale.set(focus, clamp(44 / fn.r, 1.12, 2.4));
          fitIds = active;
        } else {
          // 整张网都在：位置不动，镜头只装焦点和它的条件。
          active = Array.from(newVisible);
          targetPos = this.globalPositions;
          targetScale = new Map(active.map((id) => [id, 1]));
          fitIds = [focus].concat(deps);
        }
      }
      this.starMode = useStar;
      const activeSet = new Set(active);
      this.active = activeSet;
      this.positions = new Map();
      active.forEach((id) => {
        const p = targetPos.get(id);
        if (p) this.positions.set(id, p);
      });
      this.fitIds = new Set(fitIds);
      // er：这一画面里的实际半径（聚焦节点用放大后的视觉尺寸）
      this.active.forEach((id) => {
        const node = this.nodes.get(id);
        if (node) node.er = node.r * (targetScale.get(id) || 1);
      });

      // 小星图在竖屏 / 矮屏上，若摆得太开，镜头会被迫拉远到字太小。
      // 这里只收紧「位置」，不动字号与圆的尺寸；保留一点最小间距。
      if (useStar) {
        const pre = this._computeCameraTarget();
        const minZ = 1.04;
        if (pre.z < minZ) {
          const f = clamp(pre.z / minZ, 0.64, 1);
          if (f < 0.999) {
            active.forEach((id) => {
              if (id === focus) return;
              const p = this.positions.get(id);
              if (p) { p.x *= f; p.y *= f; }
            });
          }
        }
      }

      // 这一画面里，每个节点是什么角色、该亮还是该暗。
      const roleMap = new Map();
      const depSet = new Set(NODES[focus] ? NODES[focus].deps : []);
      active.forEach((id) => {
        let role;
        if (overview) role = id === 'table' ? 'root' : (depSet.has(id) ? 'cond' : 'normal');
        else if (useStar) role = id === focus ? 'focus' : 'cond';
        else role = id === focus ? 'focus' : (depSet.has(id) ? 'cond' : 'dim');
        roleMap.set(id, role);
      });
      const alphaFor = (id) => (roleMap.get(id) === 'dim' ? 0.24 : 1);

      const animate = wasInitialized && !immediate && !this.reduceMotion;

      // 目标节点：出现 / 移动 / 缩放
      active.forEach((id) => {
        const node = this.nodes.get(id);
        const p = this.positions.get(id);
        if (!node || !p) return;
        const targetS = targetScale.get(id) || 1;
        const isNew = !oldHadNode.has(id);
        const wasActive = oldActive.has(id);

        if (!wasInitialized) {
          node.container.setPosition(p.x, p.y).setScale(targetS).setAlpha(alphaFor(id)).setVisible(true);
          return;
        }

        this.tweens.killTweensOf(node.container);
        node.container.setVisible(true);

        if (isNew) {
          const parent = this.primary[id];
          const start = oldPos.get(parent) || oldPos.get(focus) || oldPos.get('table') || { x: 0, y: 0 };
          node.container.setPosition(start.x, start.y).setScale(0.32).setAlpha(0);
          if (animate) {
            this.tweens.add({
              targets: node.container, x: p.x, y: p.y, scale: targetS, alpha: alphaFor(id),
              duration: 680, ease: 'Cubic.easeInOut'
            });
          } else {
            node.container.setPosition(p.x, p.y).setScale(targetS).setAlpha(alphaFor(id));
          }
        } else if (wasActive) {
          if (animate) {
            this.tweens.add({
              targets: node.container, x: p.x, y: p.y, scale: targetS, alpha: alphaFor(id),
              duration: 640, ease: 'Cubic.easeInOut'
            });
          } else {
            node.container.setPosition(p.x, p.y).setScale(targetS).setAlpha(alphaFor(id));
          }
        } else {
          // 从“退场”中回来：在目标位置淡入
          node.container.setPosition(p.x, p.y).setScale(targetS * 0.86).setAlpha(0);
          if (animate) {
            this.tweens.add({
              targets: node.container, scale: targetS, alpha: alphaFor(id),
              duration: 480, ease: 'Cubic.easeOut'
            });
          } else {
            node.container.setScale(targetS).setAlpha(alphaFor(id));
          }
        }
      });

      // 不再 active 的节点：淡出后退场
      oldActive.forEach((id) => {
        if (activeSet.has(id)) return;
        const node = this.nodes.get(id);
        if (!node) return;
        this.tweens.killTweensOf(node.container);
        if (animate) {
          this.tweens.add({
            targets: node.container, alpha: 0,
            duration: 260, ease: 'Sine.easeIn',
            onComplete: () => { if (!this.active.has(id)) node.container.setVisible(false); }
          });
        } else {
          node.container.setAlpha(0).setVisible(false);
        }
      });

      this._refreshStyles(roleMap);
      this._drawEdges();

      const target = this._computeCameraTarget();
      this._setCamera(target, immediate || !wasInitialized);

      this.initialized = true;
      if (animate) this.lockUntil = performance.now() + 430;
    }

    /* ------------------------------------------------------------
       样式：root / normal / focus / cond / dim
       ------------------------------------------------------------ */
    _refreshStyles(roleMap) {
      this.active.forEach((id) => {
        const node = this.nodes.get(id);
        if (!node) return;
        const g = node.g;
        const r = node.r;
        g.clear();
        const role = roleMap.get(id) || 'normal';

        let textColor = '#3b2a1f';
        if (role === 'root' || role === 'focus') {
          g.fillStyle(COL.dark, 1);
          g.fillCircle(0, 0, r);
          g.lineStyle(1.7, COL.dark, 1);
          g.strokeCircle(0, 0, r);
          textColor = '#fbf3e3';
        } else if (role === 'cond') {
          g.fillStyle(COL.lightCond, 1);
          g.fillCircle(0, 0, r);
          g.lineStyle(2.2, COL.amber, 1);
          g.strokeCircle(0, 0, r);
          g.lineStyle(1.1, COL.amber, 0.3);
          g.strokeCircle(0, 0, r + 4.5);
        } else if (role === 'dim') {
          g.fillStyle(COL.dimFill, 1);
          g.fillCircle(0, 0, r);
          g.lineStyle(1.2, COL.dimLine, 0.7);
          g.strokeCircle(0, 0, r);
        } else {
          g.fillStyle(COL.light, 1);
          g.fillCircle(0, 0, r);
          g.lineStyle(1.5, COL.line, 0.82);
          g.strokeCircle(0, 0, r);
        }
        node.txt.setColor(textColor);
      });
    }

    /* ------------------------------------------------------------
       连线。全景：主树 + 淡淡的交叉缘；
       宽屏聚焦：整张网还在，焦点 → 条件亮起来，其余退淡；
       小星图：只画焦点 → 它的条件。
       ------------------------------------------------------------ */
    _drawEdges() {
      this.edgeG.clear();
      this.edgeHiG.clear();
      const focus = this.focusId;

      if (!this.overview) {
        if (this.starMode) {
          NODES[focus].deps.forEach((to) => {
            if (!this.active.has(to)) return;
            const geo = this._edgeGeoFor(focus, to, true);
            if (!geo) return;
            this.edgeHiG.lineStyle(2.1, COL.amberDeep, 0.94);
            this.edgeHiG.strokePoints(geo.points, false, false);
            this._arrowHead(this.edgeHiG, geo, COL.amberDeep, 0.94);
          });
          return;
        }

        // 宽屏：整张网没有重排，只是别处退淡。
        this.active.forEach((from) => {
          NODES[from].deps.forEach((to) => {
            if (!this.active.has(to)) return;
            const isPrimary = this.primary[to] === from;
            const geo = this._edgeGeoFor(from, to, isPrimary);
            if (!geo) return;
            if (from === focus) {
              this.edgeHiG.lineStyle(2.05, COL.amberDeep, 0.94);
              this.edgeHiG.strokePoints(geo.points, false, false);
              this._arrowHead(this.edgeHiG, geo, COL.amberDeep, 0.94);
            } else {
              this.edgeG.lineStyle(0.9, 0xa47a4e, 0.075);
              this.edgeG.strokePoints(geo.points, false, false);
            }
          });
        });
        return;
      }

      // 全景
      this.active.forEach((from) => {
        const deps = NODES[from].deps;
        deps.forEach((to) => {
          if (!this.active.has(to)) return;
          const hi = from === 'table';
          const isPrimary = this.primary[to] === from;
          const geo = this._edgeGeoFor(from, to, isPrimary);
          if (!geo) return;
          if (hi) {
            this.edgeHiG.lineStyle(2.0, COL.amberDeep, 0.92);
            this.edgeHiG.strokePoints(geo.points, false, false);
            this._arrowHead(this.edgeHiG, geo, COL.amberDeep, 0.92);
            return;
          }
          if (isPrimary) {
            this.edgeG.lineStyle(1.25, 0xa47a4e, 0.46);
            this.edgeG.strokePoints(geo.points, false, false);
          } else {
            this.edgeG.lineStyle(0.9, 0xa47a4e, 0.15);
            this.edgeG.strokePoints(geo.points, false, false);
          }
        });
      });
    }

    _edgeGeoFor(from, to, isPrimary) {
      const pa = this.positions.get(from);
      const pb = this.positions.get(to);
      const na = this.nodes.get(from);
      const nb = this.nodes.get(to);
      if (!pa || !pb || !na || !nb) return null;

      let dx = pb.x - pa.x, dy = pb.y - pa.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const sx = pa.x + ux * (na.er + 2.5), sy = pa.y + uy * (na.er + 2.5);
      const ex = pb.x - ux * (nb.er + 4.5), ey = pb.y - uy * (nb.er + 4.5);
      let qx = (sx + ex) / 2, qy = (sy + ey) / 2;
      if (!isPrimary && len > na.er + nb.er + 22) {
        const sign = (hashStr(from + '>' + to) % 2) ? 1 : -1;
        const bow = sign * Math.min(46, len * 0.115);
        qx += (-uy) * bow;
        qy += ux * bow;
      }
      const pts = [];
      const n = 22;
      for (let k = 0; k <= n; k++) {
        const t = k / n, mt = 1 - t;
        pts.push(new Phaser.Math.Vector2(
          mt * mt * sx + 2 * mt * t * qx + t * t * ex,
          mt * mt * sy + 2 * mt * t * qy + t * t * ey
        ));
      }
      return { sx: sx, sy: sy, qx: qx, qy: qy, ex: ex, ey: ey, points: pts };
    }

    _arrowHead(g, geo, color, alpha) {
      const ang = Math.atan2(geo.ey - geo.qy, geo.ex - geo.qx);
      const size = 8.5;
      g.lineStyle(1.8, color, alpha);
      [-1, 1].forEach((s) => {
        const a = ang + Math.PI + s * 0.46;
        g.lineBetween(geo.ex, geo.ey, geo.ex + Math.cos(a) * size, geo.ey + Math.sin(a) * size);
      });
    }

    /* ------------------------------------------------------------
       每帧：镜头缓动 + 焦点光晕 + hover 环
       ------------------------------------------------------------ */
    update(time, delta) {
      if (this.camTarget && this.camState) {
        if (this.reduceMotion) {
          if (this.camState.x !== this.camTarget.x || this.camState.y !== this.camTarget.y || this.camState.z !== this.camTarget.z) {
            this.camState = { x: this.camTarget.x, y: this.camTarget.y, z: this.camTarget.z };
            this._applyCamera();
          }
        } else {
          const k = 1 - Math.exp(-Math.max(8, delta) / 155);
          const cs = this.camState, tg = this.camTarget;
          cs.x += (tg.x - cs.x) * k;
          cs.y += (tg.y - cs.y) * k;
          cs.z += (tg.z - cs.z) * k;
          if (Math.abs(tg.x - cs.x) < 0.15 && Math.abs(tg.y - cs.y) < 0.15 && Math.abs(tg.z - cs.z) < 0.0012) {
            cs.x = tg.x; cs.y = tg.y; cs.z = tg.z;
          }
          this._applyCamera();
        }
      }

      this.haloG.clear();
      if (this.initialized) {
        if (!this.overview) {
          const f = this.focusId;
          const p = this.positions.get(f);
          const node = this.nodes.get(f);
          if (p && node) {
            const a = this.reduceMotion ? 0.34 : 0.24 + 0.1 * Math.sin(time * 0.0032);
            this.haloG.lineStyle(2.4, COL.amber, a);
            this.haloG.strokeCircle(p.x, p.y, node.er + 8);
          }
        }
        if (this.hoverId && this.active.has(this.hoverId) && this.hoverId !== this.focusId) {
          const p = this.positions.get(this.hoverId);
          const node = this.nodes.get(this.hoverId);
          if (p && node) {
            this.haloG.lineStyle(1.5, COL.amber, 0.45);
            this.haloG.strokeCircle(p.x, p.y, node.er + 5);
          }
        }
      }
    }
  }

  window.TableV2Scene = GraphScene;
})();

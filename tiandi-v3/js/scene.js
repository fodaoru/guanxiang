/*
 * 《观天地》 · 缘起 · 天地 v3 · 一息
 * ------------------------------------------------------------
 * 不画天地。天地是那一口空着的风箱。
 * 不种一棵树。每次只聚一物；众缘同起，同灭，再成下一物。
 *
 * 相位：void → gather → form → release →（下一物）→ final → void
 * 粒子只是 Canvas 2D 里的尘。形来自 shapes.js 的墨影采样。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V3_DATA;
  const SHAPES = window.TIANDI_V3_SHAPES;

  const TAU = Math.PI * 2;
  const DUR = { void: 4300, gather: 4400, form: 3600, release: 3400, final: 6200 };
  const DUST = ['#a7b7b3', '#bab5a3', '#8e9e99', '#c3b698', '#a7a091'];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickEven(points, count) {
    if (!points.length) return [];
    if (points.length <= count) return points;
    const copy = points.slice();
    // 让尘没有整齐的格眼。取哪一些点不必均匀——它本来就是散着聚来的。
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy.slice(0, count);
  }

  class TiandiV3Field {
    constructor(canvas, opts) {
      opts = opts || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onPhase = typeof opts.onPhase === 'function' ? opts.onPhase : null;
      this.reduceMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

      this.w = 0; this.h = 0; this.dpr = 1;
      this.particles = [];
      this.layout = null;
      this.phase = 'dormant';
      this.phaseElapsed = 0;
      this.mainIndex = 0;
      this.mainId = null;
      this.energy = 0;
      this.ripples = [];
      this.lastTime = performance.now();
      this.running = true;

      this.resize();
      this._initParticles();
      this._tick = this._tick.bind(this);
      this._raf = requestAnimationFrame(this._tick);
    }

    /* ------------------------------------------------------------------ */
    /* 尺寸与粒子                                                          */
    /* ------------------------------------------------------------------ */

    resize() {
      const w = Math.max(1, this.canvas.clientWidth || 1);
      const h = Math.max(1, this.canvas.clientHeight || 1);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === this.w && h === this.h && dpr === this.dpr) return;

      const oldW = this.w, oldH = this.h;
      this.w = w; this.h = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (this.particles.length) {
        if (oldW > 0 && oldH > 0) {
          const sx = w / oldW, sy = h / oldH;
          this.particles.forEach((p) => {
            p.x *= sx; p.y *= sy;
            p.vx *= sx; p.vy *= sy;
          });
        }
        if (this.mainId) {
          this.layout = this._layoutFor(this.mainId);
          this._setTargetCoords();
        }
      }
    }

    _initParticles() {
      const count = Math.round(clamp((this.w * this.h) / 560, 1100, 2000));
      this.particles = [];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          tx: 0, ty: 0,
          hasTarget: false, role: null,
          nx: 0, ny: 0,
          color: DUST[Math.floor(Math.random() * DUST.length)],
          r: 0.65 + Math.random() * 1.2,
          seed: Math.random() * 1000
        });
      }
    }

    /* ------------------------------------------------------------------ */
    /* 相位                                                                */
    /* ------------------------------------------------------------------ */

    _emitPhase(phase) {
      if (this.onPhase) this.onPhase({ phase: phase, mainId: this.mainId, index: this.mainIndex });
    }

    beginSession() {
      this.phase = 'void';
      this.phaseElapsed = 0;
      this.mainIndex = 0;
      this.mainId = null;
      this.layout = null;
      this.energy = 0;
      this.ripples = [];
      this.particles.forEach((p) => {
        p.hasTarget = false; p.role = null; p.tx = 0; p.ty = 0;
        p.color = DUST[Math.floor(Math.random() * DUST.length)];
      });
      this._emitPhase('void');
    }

    _layoutFor(id) {
      const form = DATA.forms[id];
      const w = this.w, h = this.h, m = Math.min(w, h);
      const narrow = w < 700;
      const cx = w * 0.5;
      const cy = h * (narrow ? 0.42 : 0.445);
      const mainSize = m * (narrow ? 0.48 : 0.56);
      const condSize = m * (narrow ? 0.145 : 0.16);
      const rx = Math.max(w * 0.30, m * 0.43);
      const ry = m * 0.33;
      const n = form.sources.length;
      let angles;
      if (n === 4) angles = [-135, -45, 45, 135];
      else if (n === 3) angles = [-90, 30, 150];
      else angles = Array.from({ length: n }, (_, i) => -90 + (i * 360) / Math.max(1, n));

      const slots = {};
      form.sources.forEach((sid, i) => {
        const a = angles[i] * Math.PI / 180;
        slots[sid] = {
          x: cx + Math.cos(a) * rx,
          y: cy + Math.sin(a) * ry,
          size: condSize
        };
      });
      return { cx: cx, cy: cy, mainSize: mainSize, condSize: condSize, slots: slots };
    }

    _setTargetCoords() {
      const L = this.layout;
      if (!L) return;
      this.particles.forEach((p) => {
        if (!p.hasTarget) return;
        if (p.role === 'main') {
          p.tx = L.cx + p.nx * L.mainSize;
          p.ty = L.cy + p.ny * L.mainSize;
        } else {
          const slot = L.slots[p.role];
          if (slot) {
            p.tx = slot.x + p.nx * slot.size;
            p.ty = slot.y + p.ny * slot.size;
          }
        }
      });
    }

    _beginObject(index) {
      this.mainIndex = index;
      this.mainId = DATA.mainOrder[index];
      this.phase = 'gather';
      this.phaseElapsed = 0;
      this.layout = this._layoutFor(this.mainId);

      const form = DATA.forms[this.mainId];
      const N = this.particles.length;
      const mainCount = Math.floor(N * 0.58);
      const condCount = Math.floor(N * 0.085);
      const order = shuffle(Array.from({ length: N }, (_, i) => i));
      let k = 0;

      this.particles.forEach((p) => {
        p.hasTarget = false; p.role = null; p.tx = 0; p.ty = 0;
      });

      const mainColors = form.sources.map((s) => DATA.beings[s].color).concat([DATA.beings[this.mainId].color]);
      const mainPts = pickEven(SHAPES.sample(this.mainId), mainCount);
      mainPts.forEach((pt) => {
        if (k >= N) return;
        const p = this.particles[order[k++]];
        p.hasTarget = true; p.role = 'main';
        p.nx = pt.x + (Math.random() - 0.5) * 0.007;
        p.ny = pt.y + (Math.random() - 0.5) * 0.007;
        p.color = mainColors[Math.floor(Math.random() * mainColors.length)];
      });

      form.sources.forEach((sid) => {
        const pts = pickEven(SHAPES.sample(sid), condCount);
        pts.forEach((pt) => {
          if (k >= N) return;
          const p = this.particles[order[k++]];
          p.hasTarget = true; p.role = sid;
          p.nx = pt.x + (Math.random() - 0.5) * 0.007;
          p.ny = pt.y + (Math.random() - 0.5) * 0.007;
          p.color = DATA.beings[sid].color;
        });
      });

      for (; k < N; k++) {
        const p = this.particles[order[k]];
        p.color = DUST[Math.floor(Math.random() * DUST.length)];
      }

      this._setTargetCoords();
      this._emitPhase('gather');
    }

    _startRelease() {
      if (this.phase !== 'gather' && this.phase !== 'form') return;
      const C = this.layout || { cx: this.w / 2, cy: this.h / 2 };
      this.phase = 'release';
      this.phaseElapsed = 0;
      this.particles.forEach((p) => {
        if (p.hasTarget) {
          const dx = p.x - C.cx, dy = p.y - C.cy;
          const d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d) * (1.15 + Math.random() * 2.0) + (Math.random() - 0.5) * 1.2;
          p.vy += (dy / d) * (0.85 + Math.random() * 1.7) + (Math.random() - 0.5) * 1.2 - 0.25;
        }
        p.hasTarget = false; p.role = null; p.tx = 0; p.ty = 0;
      });
      this._emitPhase('release');
    }

    _advanceFromRelease() {
      if (this.mainIndex < DATA.mainOrder.length - 1) {
        this._beginObject(this.mainIndex + 1);
      } else {
        this.phase = 'final';
        this.phaseElapsed = 0;
        this.mainIndex = DATA.mainOrder.length - 1;
        this.mainId = null;
        this.layout = null;
        this._emitPhase('final');
      }
    }

    _advance() {
      this.phaseElapsed = 0;
      if (this.phase === 'void') this._beginObject(0);
      else if (this.phase === 'gather') {
        this.phase = 'form';
        this._emitPhase('form');
      } else if (this.phase === 'form') this._startRelease();
      else if (this.phase === 'release') this._advanceFromRelease();
      else if (this.phase === 'final') {
        this.phase = 'void';
        this.mainIndex = 0;
        this.mainId = null;
        this.layout = null;
        this._emitPhase('void');
      }
    }

    /* 换一物：把现在的一息提前散掉，进入下一物。 */
    nextObject() {
      if (this.phase === 'dormant') return;
      if (this.phase === 'void' || this.phase === 'final') {
        this._beginObject(0);
      } else if (this.phase === 'gather' || this.phase === 'form') {
        this._startRelease();
      } else if (this.phase === 'release') {
        this._advanceFromRelease();
      }
    }

    /* ------------------------------------------------------------------ */
    /* 动而愈出                                                            */
    /* ------------------------------------------------------------------ */

    pulseAt(x, y) {
      if (this.phase === 'dormant') return;
      this.energy = Math.min(2.4, this.energy + 0.5);
      this.ripples.push({ x: x, y: y, start: performance.now(), seed: Math.random() });
      if (this.ripples.length > 18) this.ripples.shift();

      const R = 120;
      this.particles.forEach((p) => {
        const dx = p.x - x, dy = p.y - y;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          const f = (1 - d / R) * 0.055;
          p.vx += dx * f - dy * f * 0.7;
          p.vy += dy * f + dx * f * 0.7;
        }
      });
    }

    stir(x, y, dx, dy) {
      if (!dx && !dy) return;
      const R = 120;
      this.particles.forEach((p) => {
        const qx = p.x - x, qy = p.y - y;
        const d = Math.hypot(qx, qy);
        if (d < R) {
          const f = (1 - d / R);
          p.vx += dx * 0.055 * f - dy * 0.035 * f;
          p.vy += dy * 0.055 * f + dx * 0.035 * f;
        }
      });
    }

    /* ------------------------------------------------------------------ */
    /* 每帧                                                                */
    /* ------------------------------------------------------------------ */

    _tick(now) {
      if (!this.running) return;
      this._raf = requestAnimationFrame(this._tick);
      const delta = Math.min(64, Math.max(1, now - this.lastTime));
      this.lastTime = now;
      this._update(delta, now);
      this._draw(now);
    }

    _update(delta, now) {
      const dt = Math.min(2.4, delta / 16.6667);
      const sec = now / 1000;
      let phaseActive = this.phase !== 'dormant';

      if (phaseActive) {
        this.energy *= Math.exp(-delta / 2600);
        this.phaseElapsed += delta * (1 + this.energy * 0.9);
      }

      this.ripples = this.ripples.filter((r) => now - r.start < 1050);

      const hasShapePhase = this.phase === 'gather' || this.phase === 'form';
      const motion = this.reduceMotion ? 0.22 : 1;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        if (p.hasTarget && hasShapePhase) {
          const jit = (this.phase === 'gather' ? 1.25 : 0.75) * motion;
          const tx = p.tx + Math.sin(now * 0.0011 + p.seed) * jit;
          const ty = p.ty + Math.cos(now * 0.0010 + p.seed * 1.7) * jit;
          const dx = tx - p.x, dy = ty - p.y;
          const k = this.phase === 'gather' ? 0.0105 : 0.036;
          const sw = (this.phase === 'gather' ? 0.00135 : 0.00022) * motion;
          p.vx += (dx * k - dy * sw) * dt;
          p.vy += (dy * k + dx * sw) * dt;
          const damp = Math.pow(this.phase === 'gather' ? 0.905 : 0.83, dt);
          p.vx *= damp; p.vy *= damp;
        } else {
          // 自由的尘：慢慢游，轻轻回旋。
          p.vx += Math.cos(p.seed * 2.3 + sec * 0.35) * 0.0023 * dt * motion;
          p.vy += Math.sin(p.seed * 1.3 + sec * 0.29) * 0.0023 * dt * motion;
          const damp = Math.pow(0.985, dt);
          p.vx *= damp; p.vy *= damp;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.x < -32) p.x = this.w + 32;
        else if (p.x > this.w + 32) p.x = -32;
        if (p.y < -32) p.y = this.h + 32;
        else if (p.y > this.h + 32) p.y = -32;
      }

      if (phaseActive && this.phaseElapsed >= DUR[this.phase]) this._advance();
    }

    _labelAlpha() {
      const d = DUR[this.phase] || 1;
      const t = this.phaseElapsed / d;
      if (this.phase === 'gather') return clamp((t - 0.64) / 0.28, 0, 1);
      if (this.phase === 'form') return 1;
      if (this.phase === 'release') {
        const r = this.phaseElapsed / DUR.release;
        return clamp(1 - r / 0.34, 0, 1);
      }
      return 0;
    }

    _draw(now) {
      const ctx = this.ctx;
      const w = this.w, h = this.h;
      ctx.clearRect(0, 0, w, h);

      // 鼓风留下的涟漪
      this.ripples.forEach((r) => {
        const q = clamp((now - r.start) / 1050, 0, 1);
        const rr = 10 + q * 120;
        ctx.beginPath();
        ctx.arc(r.x, r.y, rr, 0, TAU);
        ctx.strokeStyle = 'rgba(231,208,164,' + (0.24 * (1 - q)).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 尘。按颜色合批；叠亮会像一点微光。
      const groups = new Map();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        let arr = groups.get(p.color);
        if (!arr) { arr = []; groups.set(p.color, arr); }
        arr.push(p);
      }

      let alpha;
      if (this.phase === 'dormant') alpha = 0.42;
      else if (this.phase === 'void' || this.phase === 'final') alpha = 0.56;
      else if (this.phase === 'form') alpha = 0.93;
      else if (this.phase === 'gather') alpha = 0.82;
      else alpha = 0.86;

      ctx.globalCompositeOperation = 'lighter';
      groups.forEach((arr, color) => {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;

        // 淡淡的柔光
        ctx.beginPath();
        for (let j = 0; j < arr.length; j++) {
          const p = arr[j];
          if (!p.hasTarget) continue;
          const r = p.r * 2.6;
          ctx.moveTo(p.x + r, p.y);
          ctx.arc(p.x, p.y, r, 0, TAU);
        }
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.055;
        ctx.fill();

        // 亮点本体
        ctx.beginPath();
        for (let j = 0; j < arr.length; j++) {
          const p = arr[j];
          const r = p.r * (p.hasTarget ? 1.28 : 1);
          ctx.moveTo(p.x + r, p.y);
          ctx.arc(p.x, p.y, r, 0, TAU);
        }
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // 名字只在这一物将成时浮出来。字不夺物。
      const la = this._labelAlpha();
      if (la > 0.01 && this.mainId && this.layout) {
        const L = this.layout;
        const m = Math.min(w, h);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = Math.max(17, Math.min(28, m * 0.032)) + 'px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
        ctx.fillStyle = 'rgba(235,225,205,' + (la * 0.92).toFixed(3) + ')';
        ctx.fillText(DATA.forms[this.mainId].name, L.cx, L.cy + L.mainSize * 0.56);

        ctx.font = Math.max(11, Math.min(16, m * 0.017)) + 'px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
        DATA.forms[this.mainId].sources.forEach((sid) => {
          const s = L.slots[sid];
          if (!s) return;
          ctx.fillStyle = 'rgba(226,217,200,' + (la * 0.68).toFixed(3) + ')';
          ctx.fillText(DATA.beings[sid].name, s.x, s.y + s.size * 0.585);
        });
      }
    }
  }

  window.TiandiV3Field = TiandiV3Field;
})();

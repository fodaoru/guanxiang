/*
 * 《照见一张桌》 · Phaser 场景
 * ------------------------------------------------------------
 * Phaser 负责：暖木色的场景、木牌、中心小画、连线、浮尘、光。
 * DOM 负责：文字、按钮、无障碍。两边共用同一份版面坐标（CSS 像素）。
 */
(function () {
  'use strict';

  const ICON_KEYS = [
    'table', 'tree', 'soil', 'water', 'cloud', 'sun',
    'wind', 'time', 'artisan', 'tools', 'home', 'you'
  ];
  const ICON_TEX = 480; // SVG 载入尺寸

  class TableScene extends Phaser.Scene {
    constructor() {
      super({ key: 'table-scene' });
    }

    preload() {
      ICON_KEYS.forEach((key) => {
        this.load.svg(key, 'assets/icons/' + key + '.svg', { width: ICON_TEX, height: ICON_TEX });
      });
    }

    create() {
      this.dpr = 1;
      this._w = 0;
      this._h = 0;
      this.reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      this._buildGeneratedTextures();

      // 光晕
      this.glow = this.add.image(0, 0, 'gen-glow').setDepth(0).setAlpha(0.4);

      // 中心小画：放在容器里，方便做淡入与呼吸
      this.centerImg = this.add.image(0, 0, 'table').setOrigin(0.5, 0.5);
      this.centerWrap = this.add.container(0, 0, [this.centerImg]).setDepth(6);
      this.centerKey = 'table';
      this.centerSize = 190;

      // 缘：木牌
      this.tokens = [];
      this.tokenShown = [];
      this.tokenBusy = [];
      this.lines = [];

      // 浮尘
      this.dust = [];
      this._dustDims = { w: 0, h: 0 };

      // 变量
      this.layout = null;
      this.holdProgress = 0;
      this.holdHeld = false;
      this.nodeId = null;

      // 场景准备好了，交给页面壳子
      window.dispatchEvent(new CustomEvent('table-scene-ready', { detail: this }));
    }

    /* ------------------------------------------------------------
       生成纹理（木牌的圆盘、暖光、浮尘点）——没有外部图片依赖
       ------------------------------------------------------------ */
    _buildGeneratedTextures() {
      // 木牌：奶油色圆盘 + 暖褐描边 + 细圈 + 柔影
      if (!this.textures.exists('gen-plate')) {
        const ct = this.textures.createCanvas('gen-plate', 512, 512);
        const g = ct.getContext();
        g.clearRect(0, 0, 512, 512);

        // 影子
        g.save();
        g.shadowColor = 'rgba(86, 57, 29, 0.30)';
        g.shadowBlur = 30;
        g.shadowOffsetY = 16;
        const fill = g.createRadialGradient(196, 172, 30, 256, 256, 236);
        fill.addColorStop(0, '#fffaf0');
        fill.addColorStop(0.7, '#f7ecd6');
        fill.addColorStop(1, '#ecd6b3');
        g.fillStyle = fill;
        g.beginPath();
        g.arc(256, 256, 218, 0, Math.PI * 2);
        g.fill();
        g.restore();

        // 外圈
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(142, 98, 58, 0.86)';
        g.beginPath();
        g.arc(256, 256, 218, 0, Math.PI * 2);
        g.stroke();

        // 内虚线圈
        g.save();
        g.setLineDash([4, 13]);
        g.lineWidth = 2.4;
        g.strokeStyle = 'rgba(152, 108, 66, 0.36)';
        g.beginPath();
        g.arc(256, 256, 193, 0, Math.PI * 2);
        g.stroke();
        g.restore();

        // 左上方的高光
        g.save();
        g.strokeStyle = 'rgba(255, 255, 248, 0.65)';
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(256, 256, 202, Math.PI * 1.12, Math.PI * 1.48);
        g.stroke();
        g.restore();

        ct.refresh();
      }

      // 暖光晕
      if (!this.textures.exists('gen-glow')) {
        const ct = this.textures.createCanvas('gen-glow', 512, 512);
        const g = ct.getContext();
        g.clearRect(0, 0, 512, 512);
        const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
        gr.addColorStop(0, 'rgba(255, 218, 144, 0.58)');
        gr.addColorStop(0.32, 'rgba(248, 198, 116, 0.30)');
        gr.addColorStop(0.62, 'rgba(244, 185, 96, 0.11)');
        gr.addColorStop(1, 'rgba(244, 185, 96, 0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 512);
        ct.refresh();
      }

      // 浮尘的小点
      if (!this.textures.exists('gen-mote')) {
        const ct = this.textures.createCanvas('gen-mote', 64, 64);
        const g = ct.getContext();
        g.clearRect(0, 0, 64, 64);
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(160, 115, 65, 0.9)');
        gr.addColorStop(0.35, 'rgba(160, 115, 65, 0.45)');
        gr.addColorStop(1, 'rgba(160, 115, 65, 0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        ct.refresh();
      }
    }

    /* ------------------------------------------------------------
       页面壳子每次量好版面，就把它交进来（CSS 像素）
       geo = { w, h, c:{x,y}, sat, centerSize, positions:[{x,y}], lines:[{sx,sy,qx,qy,ex,ey}|null] }
       ------------------------------------------------------------ */
    resizeScene(w, h, dpr) {
      const W = Math.max(2, Math.round(w * dpr));
      const H = Math.max(2, Math.round(h * dpr));
      if (Math.round(this.scale.width) !== W || Math.round(this.scale.height) !== H) {
        this.scale.resize(W, H);
      }
      this.dpr = dpr;
      const cam = this.cameras.main;
      cam.setZoom(dpr);
      cam.centerOn(w / 2, h / 2);
    }

    applyLayout(geo) {
      this.layout = geo;
      this._w = geo.w;
      this._h = geo.h;
      this.centerSize = geo.centerSize;

      this.centerWrap.setPosition(geo.c.x, geo.c.y);
      this.centerImg.setDisplaySize(geo.centerSize, geo.centerSize);

      this.glow.setPosition(geo.c.x, geo.c.y);
      this.glow.setDisplaySize(geo.centerSize * 2.95, geo.centerSize * 2.95);

      this.tokens.forEach((t, i) => {
        const p = geo.positions[i];
        if (!p) return;
        t.container.setPosition(p.x, p.y);
        t.plate.setDisplaySize(geo.sat * 1.07, geo.sat * 1.07);
        t.icon.setDisplaySize(geo.sat * 0.74, geo.sat * 0.74);
      });

      this.lines.forEach((g, i) => this._drawLine(i));

      // 尘：第一次或尺寸变化较大时重新撒
      const dd = this._dustDims;
      if (!this.dust.length || Math.abs(dd.w - geo.w) > 60 || Math.abs(dd.h - geo.h) > 60) {
        this._initDust(geo.w, geo.h);
      }
    }

    /* ------------------------------------------------------------
       换一处：中心小画 + 空的缘位
       ------------------------------------------------------------ */
    showNode(id, keys) {
      this.nodeId = id;
      this.holdProgress = 0;
      this.holdHeld = false;

      if (this.centerKey !== id) {
        this.centerKey = id;
        this.centerImg.setTexture(id);
        this.centerWrap.setAlpha(0);
        this.tweens.add({
          targets: this.centerWrap,
          alpha: 1,
          duration: 520,
          ease: 'Sine.easeOut'
        });
      }

      this._clearTokens();
      keys.forEach((key) => {
        const plate = this.add.image(0, 0, 'gen-plate');
        const icon = this.add.image(0, 0, key);
        const container = this.add.container(0, 0, [plate, icon])
          .setDepth(8).setVisible(false).setAlpha(0).setScale(0.6);
        this.tokens.push({ container: container, plate: plate, icon: icon });
        this.tokenShown.push(false);
        this.tokenBusy.push(false);
      });
    }

    _clearTokens() {
      this.tokens.forEach((t) => {
        this.tweens.killTweensOf(t.container);
        t.container.destroy(true);
      });
      this.lines.forEach((g) => {
        this.tweens.killTweensOf(g);
        g.destroy();
      });
      this.tokens = [];
      this.tokenShown = [];
      this.tokenBusy = [];
      this.lines = [];
    }

    /* ------------------------------------------------------------
       照见一个缘：木牌弹出、线描出来
       ------------------------------------------------------------ */
    revealToken(i) {
      if (!this.tokens[i] || this.tokenShown[i]) return;
      this.tokenShown[i] = true;
      this.tokenBusy[i] = true;

      const t = this.tokens[i];
      t.container.setVisible(true).setAlpha(0).setScale(0.58);
      this.tweens.add({
        targets: t.container,
        alpha: 1,
        scale: 1,
        duration: 660,
        ease: 'Back.easeOut',
        onComplete: () => { this.tokenBusy[i] = false; }
      });

      this._ensureLine(i);
      const g = this.lines[i];
      if (g) {
        g.setAlpha(0);
        this.tweens.add({ targets: g, alpha: 0.55, duration: 900, ease: 'Sine.easeOut' });
      }
    }

    _ensureLine(i) {
      if (this.lines[i]) return;
      const g = this.add.graphics().setDepth(3);
      this.lines[i] = g;
      this._drawLine(i);
    }

    _drawLine(i) {
      const g = this.lines[i];
      if (!g) return;
      g.clear();
      const line = this.layout && this.layout.lines && this.layout.lines[i];
      if (!line) return;

      g.lineStyle(1.15, 0xb5844f, 1);
      const pts = [];
      for (let k = 0; k <= 26; k++) {
        const t = k / 26;
        const mt = 1 - t;
        const x = mt * mt * line.sx + 2 * mt * t * line.qx + t * t * line.ex;
        const y = mt * mt * line.sy + 2 * mt * t * line.qy + t * t * line.ey;
        pts.push(new Phaser.Math.Vector2(x, y));
      }
      g.strokePoints(pts, false, false);
    }

    /* ------------------------------------------------------------
       DOM 按钮的 hover / focus 反映到 Phaser 的木牌上
       ------------------------------------------------------------ */
    setHover(i, on) {
      const t = this.tokens[i];
      if (!t || !this.tokenShown[i] || this.tokenBusy[i]) return;
      this.tweens.killTweensOf(t.container);
      this.tweens.add({
        targets: t.container,
        scale: on ? 1.075 : 1,
        duration: 220,
        ease: 'Sine.easeOut'
      });
    }

    setHold(progress, holding) {
      this.holdProgress = progress;
      this.holdHeld = !!holding;
    }

    /* ------------------------------------------------------------
       浮尘
       ------------------------------------------------------------ */
    _initDust(w, h) {
      this.dust.forEach((d) => d.img.destroy());
      this.dust = [];
      this._dustDims = { w: w, h: h };
      const count = Math.round(Math.min(30, Math.max(12, (w * h) / 38000)));
      for (let i = 0; i < count; i++) {
        const img = this.add.image(Math.random() * w, Math.random() * h, 'gen-mote')
          .setDepth(9)
          .setAlpha(0.14 + Math.random() * 0.2);
        const size = 5 + Math.random() * 12;
        img.setDisplaySize(size, size);
        this.dust.push({
          img: img,
          vy: 2 + Math.random() * 7,
          amp: 0.25 + Math.random() * 0.9,
          sp: 0.12 + Math.random() * 0.24,
          tw: 0.6 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          baseAlpha: 0.12 + Math.random() * 0.22
        });
      }
    }

    update(time, delta) {
      if (this.reduceMotion) {
        if (!this.layout) return;
        const still = this.holdHeld ? this.holdProgress : 0;
        this.glow.setDisplaySize(this.centerSize * 2.82, this.centerSize * 2.82);
        this.glow.setAlpha(0.38 + still * 0.28);
        this.centerWrap.setScale(1 + still * 0.03);
        return;
      }

      if (this.layout) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.0011);
        const hold = this.holdHeld ? this.holdProgress : 0;
        const glowSize = this.centerSize * (2.72 + pulse * 0.14 + hold * 0.45);
        this.glow.setDisplaySize(glowSize, glowSize);
        this.glow.setAlpha(0.32 + pulse * 0.1 + hold * 0.3);

        // 中心小画轻轻呼吸；按住时略微放大
        this.centerWrap.setScale(1 + pulse * 0.008 + hold * 0.035);
      }

      if (this.dust.length) {
        for (let i = 0; i < this.dust.length; i++) {
          const d = this.dust[i];
          const img = d.img;
          img.y -= d.vy * delta * 0.001;
          img.x += Math.sin(time * 0.001 * d.sp + d.phase) * d.amp * delta * 0.001 * 8;
          img.alpha = d.baseAlpha * (0.65 + 0.35 * Math.sin(time * 0.001 * d.tw + d.phase));
          if (img.y < -24) {
            img.y = this._h + 24;
            img.x = Math.random() * this._w;
          }
          if (img.x < -24) img.x = this._w + 24;
          if (img.x > this._w + 24) img.x = -24;
        }
      }
    }
  }

  window.TableScene = TableScene;
  window.TABLE_ICON_KEYS = ICON_KEYS;
})();

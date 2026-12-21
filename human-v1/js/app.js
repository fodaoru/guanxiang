/*
 * 观人 · 缘起 · 人 v1 · 天地之子
 * 布局、链条、节点、溯源、星空、声音、开场。
 */
(function () {
  'use strict';

  const DATA = window.HUMAN_V1_DATA;
  const TAU = Math.PI * 2;

  const $ = function (id) { return document.getElementById(id); };
  const dom = {
    app: $('app'),
    stage: $('stage'),
    sky: $('sky'),
    lines: $('lines'),
    nodes: $('nodes'),
    halo: $('halo'),
    note: $('note'),
    noteLabel: $('noteLabel'),
    noteText: $('noteText'),
    traceBtn: $('traceBtn'),
    soundBtn: $('soundBtn'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    personElder: $('personElder'),
    personChild: $('personChild')
  };

  const reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const state = {
    started: false,
    reduce: !!(reduceMQ && reduceMQ.matches),
    hover: null,
    focus: null,
    pin: null,
    traceStep: null,
    traceIndex: 0
  };

  let layout = null;
  let nodeEls = [];
  let rootEl = null;
  let traceTimer = 0;
  let traceEndTimer = 0;
  let autoTraceTimer = 0;
  let pathLen = { left: 0, right: 0 };
  let sparkEls = [];
  let lineEls = {};

  /* ============================================================
     声：合成的低鸣与钟声，没有音频文件
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let ambientOn = false;
    let muted = false;
    try { muted = localStorage.getItem('human-v1-sound') === 'off'; } catch (e) { /* ignore */ }

    function ensure() {
      try {
        if (ctx) {
          if (ctx.state === 'suspended') ctx.resume();
          return ctx;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.8;
        master.connect(ctx.destination);

        const len = Math.floor(ctx.sampleRate * 3);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        startAmbient();
        return ctx;
      } catch (e) { ctx = null; return null; }
    }

    function startAmbient() {
      if (!ctx || ambientOn) return;
      ambientOn = true;
      const t = ctx.currentTime;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(0.032, t + 6);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 0.4; lp.connect(bus);

      [[55.0, 0.30], [82.41, 0.24], [110.0, 0.13], [164.81, 0.03]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = p[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain(); g.gain.value = p[1];
        o.connect(g); g.connect(lp); o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.4;
      const ng = ctx.createGain(); ng.gain.value = 0.012;
      src.connect(bp); bp.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.038;
      const lg = ctx.createGain(); lg.gain.value = 0.009;
      lfo.connect(lg); lg.connect(bus.gain); lfo.start();
    }

    function bell(freq, level, dur, when) {
      if (!ctx) return;
      const t0 = when == null ? ctx.currentTime : when;
      [[1, 1, 1], [2.01, 0.3, 0.64], [3.01, 0.12, 0.43], [4.14, 0.045, 0.3]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = freq * p[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        const v = Math.max(0.0002, 0.026 * level * p[1]);
        const d = Math.max(0.2, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + d + 0.06);
      });
    }

    const STEP_FREQ = [110.0, 138.59, 155.56, 174.61, 196.0, 220.0];

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(110.0, 0.48, 4.6, ctx.currentTime + 0.08);
        bell(164.81, 0.2, 3.2, ctx.currentTime + 0.55);
      },
      stepTone: function (step) {
        if (!ctx) return;
        bell(STEP_FREQ[step] || 174.61, 0.24, 2.7);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('human-v1-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
        if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.08);
        if (!muted) ensure();
        syncSoundButton();
      }
    };
  })();

  function syncSoundButton() {
    const muted = Sound.isMuted();
    dom.soundBtn.textContent = muted ? '声 · 关' : '声 · 开';
    dom.soundBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
    dom.soundBtn.setAttribute('aria-label', muted ? '声音已关闭，点击打开' : '声音已开启，点击关闭');
  }

  /* ============================================================
     布局
     ============================================================ */

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function makeLayout(w, h) {
    let mode;
    if (h < 500) mode = 'short';
    else if (w / h < 1.15) mode = 'tall';
    else mode = 'wide';

    let xs, ys, rootY, nodeD, elderH, childH, bottom;
    if (mode === 'wide') {
      xs = [0.390, 0.325, 0.274, 0.244, 0.236];
      ys = [0.235, 0.318, 0.401, 0.483, 0.558];
      rootY = 0.145;
      nodeD = clamp(Math.min(w, h) * 0.064, 40, 72);
      elderH = h * 0.255;
      childH = h * 0.17;
      bottom = h * 0.845;
    } else if (mode === 'tall') {
      xs = [0.325, 0.255, 0.198, 0.176, 0.202];
      ys = [0.235, 0.315, 0.395, 0.475, 0.552];
      rootY = 0.17;
      nodeD = clamp(w * 0.11, 36, 56);
      elderH = h * 0.235;
      childH = h * 0.155;
      bottom = h * 0.845;
    } else {
      xs = [0.390, 0.325, 0.274, 0.244, 0.236];
      ys = [0.27, 0.345, 0.42, 0.495, 0.565];
      rootY = 0.16;
      nodeD = clamp(h * 0.083, 26, 42);
      elderH = h * 0.255;
      childH = h * 0.17;
      bottom = h * 0.85;
    }

    const root = { x: w * 0.5, y: h * rootY };
    const leftNodes = xs.map(function (x, i) { return { x: w * x, y: h * ys[i] }; });
    const rightNodes = xs.map(function (x, i) { return { x: w * (1 - x), y: h * ys[i] }; });

    const elderW = elderH * (240 / 360);
    const childW = childH * (180 / 270);
    const elder = { cx: w * 0.28, top: bottom - elderH, height: elderH, width: elderW };
    const child = { cx: w * 0.72, top: bottom - childH, height: childH, width: childW };

    return {
      mode: mode, w: w, h: h,
      root: root,
      nodes: { left: leftNodes, right: rightNodes },
      nodeD: nodeD,
      rootD: nodeD * 1.16,
      leftEnd: { x: elder.cx, y: elder.top + elder.height * 0.08 },
      rightEnd: { x: child.cx, y: child.top + child.height * 0.08 },
      elder: elder,
      child: child,
      halo: nodeD * 6.0
    };
  }

  function smoothPath(points) {
    if (!points.length) return '';
    let d = 'M ' + points[0].x.toFixed(2) + ' ' + points[0].y.toFixed(2);
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const c1x = p1.x + (p2.x - p0.x) / 6;
      const c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6;
      const c2y = p2.y - (p3.y - p1.y) / 6;
      d += ' C ' + c1x.toFixed(2) + ' ' + c1y.toFixed(2) + ', ' +
        c2x.toFixed(2) + ' ' + c2y.toFixed(2) + ', ' +
        p2.x.toFixed(2) + ' ' + p2.y.toFixed(2);
    }
    return d;
  }

  /* ============================================================
     构造：节点与线
     ============================================================ */

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function makeButton(step, side) {
    const info = DATA.chain[step];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node';
    if (step === 0) b.classList.add('root');
    b.dataset.step = String(step);
    if (side) b.dataset.side = side;
    b.setAttribute('aria-label', info.label + '：' + info.note + '（点按看它的来处）');
    b.title = info.label + ' · ' + info.sub;
    b.innerHTML =
      '<span class="node-label">' + escapeHtml(info.label) + '</span>' +
      '<span class="node-sub">' + escapeHtml(info.sub) + '</span>';
    dom.nodes.appendChild(b);
    return b;
  }

  function initNodes() {
    rootEl = makeButton(0, null);
    nodeEls.push(rootEl);

    const steps = [1, 2, 3, 4, 5];
    ['left', 'right'].forEach(function (side) {
      steps.forEach(function (step) {
        const b = makeButton(step, side);
        nodeEls.push(b);
        b.addEventListener('pointerenter', function () {
          state.hover = step;
          refreshActive();
        });
        b.addEventListener('pointerleave', function () {
          if (state.hover === step) state.hover = null;
          refreshActive();
        });
        b.addEventListener('focus', function () {
          state.focus = step;
          refreshActive();
        });
        b.addEventListener('blur', function () {
          if (state.focus === step) state.focus = null;
          refreshActive();
        });
        b.addEventListener('click', function () {
          if (state.traceStep !== null) stopTrace();
          state.pin = step;
          Sound.stepTone(step);
          refreshActive();
        });
      });
    });

    rootEl.addEventListener('pointerenter', function () { state.hover = 0; refreshActive(); });
    rootEl.addEventListener('pointerleave', function () { if (state.hover === 0) state.hover = null; refreshActive(); });
    rootEl.addEventListener('focus', function () { state.focus = 0; refreshActive(); });
    rootEl.addEventListener('blur', function () { if (state.focus === 0) state.focus = null; refreshActive(); });
    rootEl.addEventListener('click', function () {
      if (state.traceStep !== null) stopTrace();
      state.pin = 0;
      Sound.stepTone(0);
      refreshActive();
    });
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  function initLines() {
    dom.lines.innerHTML = '';
    lineEls = {};
    sparkEls = [];

    ['left', 'right'].forEach(function (side) {
      const glow = svgEl('path', { class: 'chain-glow chain-' + side });
      const base = svgEl('path', { class: 'chain-base chain-' + side });
      dom.lines.appendChild(glow);
      dom.lines.appendChild(base);
      lineEls[side] = { glow: glow, base: base };

      for (let i = 0; i < 2; i++) {
        const sp = svgEl('circle', {
          class: 'spark', r: '2.6', cx: '0', cy: '0',
          fill: side === 'left' ? '#f0d59f' : '#b6d5c2',
          opacity: '0'
        });
        dom.lines.appendChild(sp);
        sparkEls.push({ el: sp, side: side, phase: i * 0.47 + (side === 'left' ? 0 : 0.2) });
      }
    });
  }

  /* ============================================================
     布局更新
     ============================================================ */

  function placePerson(el, P) {
    el.style.left = (P.cx - P.width / 2) + 'px';
    el.style.top = P.top + 'px';
    el.style.width = P.width + 'px';
    el.style.height = P.height + 'px';
  }

  function applyLayout() {
    const w = window.innerWidth || document.documentElement.clientWidth;
    const h = window.innerHeight || document.documentElement.clientHeight;
    layout = makeLayout(w, h);
    document.body.dataset.layout = layout.mode;
    dom.app.style.setProperty('--node-d', layout.nodeD + 'px');
    dom.app.style.setProperty('--root-d', layout.rootD + 'px');

    rootEl.style.left = layout.root.x + 'px';
    rootEl.style.top = layout.root.y + 'px';

    const leftEls = nodeEls.filter(function (el) { return el.dataset.side === 'left'; });
    const rightEls = nodeEls.filter(function (el) { return el.dataset.side === 'right'; });
    leftEls.forEach(function (el, i) {
      el.style.left = layout.nodes.left[i].x + 'px';
      el.style.top = layout.nodes.left[i].y + 'px';
    });
    rightEls.forEach(function (el, i) {
      el.style.left = layout.nodes.right[i].x + 'px';
      el.style.top = layout.nodes.right[i].y + 'px';
    });

    placePerson(dom.personElder, layout.elder);
    placePerson(dom.personChild, layout.child);

    const leftPts = [layout.root].concat(layout.nodes.left, [layout.leftEnd]);
    const rightPts = [layout.root].concat(layout.nodes.right, [layout.rightEnd]);
    const dl = smoothPath(leftPts);
    const dr = smoothPath(rightPts);
    lineEls.left.glow.setAttribute('d', dl);
    lineEls.left.base.setAttribute('d', dl);
    lineEls.right.glow.setAttribute('d', dr);
    lineEls.right.base.setAttribute('d', dr);
    pathLen.left = lineEls.left.base.getTotalLength();
    pathLen.right = lineEls.right.base.getTotalLength();

    dom.halo.style.left = layout.root.x + 'px';
    dom.halo.style.top = layout.root.y + 'px';
    dom.halo.style.width = layout.halo + 'px';
    dom.halo.style.height = layout.halo + 'px';

    resizeSky(w, h);
  }

  /* ============================================================
     天幕：星与浮尘（Canvas 2D）
     ============================================================ */

  const skyCtx = dom.sky.getContext('2d');
  let skyW = 0, skyH = 0, skyDpr = 1;
  let stars = [], motes = [];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function resizeSky(w, h) {
    skyW = w; skyH = h;
    skyDpr = Math.min(2, window.devicePixelRatio || 1);
    dom.sky.width = Math.round(w * skyDpr);
    dom.sky.height = Math.round(h * skyDpr);
    skyCtx.setTransform(skyDpr, 0, 0, skyDpr, 0, 0);

    const rnd = mulberry32(17231);
    const count = Math.round(clamp((w * h) / 5100, 90, 420));
    stars = [];
    for (let i = 0; i < count; i++) {
      const r = rnd();
      stars.push({
        x: rnd() * w,
        y: rnd() * h,
        r: 0.35 + Math.pow(r, 3) * 1.45,
        a: 0.18 + rnd() * 0.62,
        phase: rnd() * TAU,
        warm: rnd() < 0.18
      });
    }
    motes = [];
    for (let i = 0; i < 16; i++) {
      motes.push({
        x: rnd() * w,
        y: h * (0.35 + rnd() * 0.5),
        r: 0.6 + rnd() * 1.3,
        a: 0.12 + rnd() * 0.22,
        phase: rnd() * TAU,
        speed: 0.3 + rnd() * 0.5
      });
    }
    drawSky(0);
  }

  function drawSky(time) {
    const c = skyCtx;
    if (!c) return;
    c.clearRect(0, 0, skyW, skyH);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.74 + 0.26 * Math.sin(time * 0.7 + s.phase);
      c.globalAlpha = s.a * tw;
      c.fillStyle = s.warm ? '#f0ddbb' : '#dce9f4';
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const x = (m.x + time * 5 * m.speed) % (skyW + 30) - 15;
      const y = m.y + Math.sin(time * 0.24 * m.speed + m.phase) * 14;
      c.globalAlpha = m.a * (0.65 + 0.35 * Math.sin(time * 0.5 + m.phase));
      c.fillStyle = '#f4dba5';
      c.beginPath();
      c.arc(x, y, m.r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  /* ============================================================
     节点点亮、念白、溯源
     ============================================================ */

  function activeStep() {
    if (state.traceStep !== null) return state.traceStep;
    if (state.hover !== null) return state.hover;
    if (state.focus !== null) return state.focus;
    if (state.pin !== null) return state.pin;
    return null;
  }

  function refreshActive() {
    const step = activeStep();
    dom.app.classList.toggle('has-active', step !== null);
    nodeEls.forEach(function (el) {
      el.classList.toggle('is-active', step !== null && Number(el.dataset.step) === step);
    });

    if (step === null) {
      dom.noteLabel.textContent = DATA.defaultNote.label;
      dom.noteText.textContent = DATA.defaultNote.text;
    } else {
      const info = DATA.chain[step];
      dom.noteLabel.textContent = info.label + ' · ' + info.sub;
      dom.noteText.textContent = info.note;
    }
  }

  function stopTrace() {
    if (traceTimer) { window.clearInterval(traceTimer); traceTimer = 0; }
    if (traceEndTimer) { window.clearTimeout(traceEndTimer); traceEndTimer = 0; }
    state.traceStep = null;
    state.traceIndex = 0;
    dom.traceBtn.textContent = '溯源';
    dom.traceBtn.removeAttribute('aria-busy');
  }

  function startTrace() {
    if (!state.started) return;
    if (traceTimer || traceEndTimer) stopTrace();
    state.hover = null;
    state.focus = null;
    state.pin = null;
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('node')) {
      document.activeElement.blur();
    }
    dom.traceBtn.textContent = '溯源中…';
    dom.traceBtn.setAttribute('aria-busy', 'true');

    state.traceIndex = 0;
    state.traceStep = DATA.traceOrder[0];
    Sound.stepTone(state.traceStep);
    refreshActive();

    traceTimer = window.setInterval(function () {
      state.traceIndex++;
      if (state.traceIndex < DATA.traceOrder.length) {
        state.traceStep = DATA.traceOrder[state.traceIndex];
        Sound.stepTone(state.traceStep);
        refreshActive();
      } else {
        window.clearInterval(traceTimer);
        traceTimer = 0;
        traceEndTimer = window.setTimeout(function () {
          traceEndTimer = 0;
          state.traceStep = null;
          state.traceIndex = 0;
          dom.traceBtn.textContent = '溯源';
          dom.traceBtn.removeAttribute('aria-busy');
          refreshActive();
        }, 1250);
      }
    }, 1250);
  }

  /* ============================================================
     开场
     ============================================================ */

  function begin(ev) {
    if (state.started) return;
    const byKeyboard = !!(ev && ev.detail === 0);
    state.started = true;
    state.hover = null; state.focus = null; state.pin = null; state.traceStep = null;

    Sound.ensure();
    Sound.introTone();

    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1100);
    dom.traceBtn.disabled = false;
    refreshActive();

    if (!state.reduce) {
      autoTraceTimer = window.setTimeout(function () {
        autoTraceTimer = 0;
        if (state.started && state.traceStep === null && state.pin === null && state.hover === null && state.focus === null) {
          startTrace();
        }
      }, 1100);
    }

    window.setTimeout(function () {
      if (byKeyboard) {
        dom.traceBtn.focus({ preventScroll: true });
      } else if (document.activeElement === dom.startBtn) {
        dom.startBtn.blur();
      }
    }, 200);
  }

  /* ============================================================
     指针与键盘
     ============================================================ */

  dom.traceBtn.addEventListener('click', function () {
    startTrace();
  });
  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
  });
  dom.startBtn.addEventListener('click', begin);

  window.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      stopTrace();
      state.hover = null; state.focus = null; state.pin = null;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      refreshActive();
    }
  });

  dom.stage.addEventListener('pointerdown', function (ev) {
    if (!state.started) return;
    if (ev.target && ev.target.closest && ev.target.closest('.node')) return;
    if (state.traceStep !== null) return;
    if (document.activeElement && document.activeElement.classList &&
        document.activeElement.classList.contains('node')) {
      document.activeElement.blur();
    }
    state.pin = null;
    state.hover = null;
    state.focus = null;
    refreshActive();
  });

  /* ============================================================
     动画循环：星、浮尘、光点
     ============================================================ */

  function tick(now) {
    const t = state.reduce ? 0 : now / 1000;
    drawSky(t);

    for (let i = 0; i < sparkEls.length; i++) {
      const s = sparkEls[i];
      if (!state.started || state.reduce || !pathLen[s.side]) {
        s.el.setAttribute('opacity', '0');
        continue;
      }
      const u = ((t * 0.12 + s.phase) % 1 + 1) % 1;
      const p = lineEls[s.side].base.getPointAtLength(u * pathLen[s.side]);
      s.el.setAttribute('cx', p.x.toFixed(2));
      s.el.setAttribute('cy', p.y.toFixed(2));
      const fade = Math.min(1, Math.sin(u * Math.PI) * 1.8);
      s.el.setAttribute('opacity', (0.25 + 0.68 * fade).toFixed(2));
    }
    window.requestAnimationFrame(tick);
  }

  /* ============================================================
     启动
     ============================================================ */

  function boot() {
    initNodes();
    initLines();
    applyLayout();

    dom.app.inert = true;
    dom.traceBtn.disabled = true;
    syncSoundButton();
    refreshActive();

    window.addEventListener('resize', applyLayout);
    window.addEventListener('orientationchange', applyLayout);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(applyLayout);
      ro.observe(dom.stage);
    }

    window.setTimeout(function () {
      if (!state.started) {
        try { dom.startBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
    }, 70);

    window.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.__human1 = {
    state: state,
    begin: function () { if (!state.started) begin(null); },
    trace: function () { if (state.started) startTrace(); },
    stop: function () { stopTrace(); state.hover = state.focus = state.pin = null; refreshActive(); },
    getLayout: function () { return layout; },
    getNodes: function () { return nodeEls.slice(); },
    data: DATA
  };
})();

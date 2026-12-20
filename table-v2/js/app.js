/*
 * 《照见一张桌》 · 缘起 · 桌 v2
 * ------------------------------------------------------------
 * 页面壳：状态、来路、条件按钮、开场、声音。
 * 画面在 js/scene.js（Phaser）；数据在 js/data.js。
 *
 * 状态很简单：
 *   visible      已经在图上的条件
 *   primary      每个节点的「主父母」——径向树用它排版
 *   focus        现在盯着谁；focus === 'table' 时是整个可见的网
 */
(function () {
  'use strict';

  const DATA = window.TABLE_V2_DATA;
  const NODES = DATA.nodes;
  const IDS = Object.keys(NODES);
  const START = DATA.start;

  const $ = (id) => document.getElementById(id);
  const dom = {
    app: $('app'), stage: $('stage'), sceneEl: $('scene'), stageHint: $('stageHint'),
    trail: $('trail'), depLabel: $('depLabel'), chips: $('depChips'), alsoLine: $('alsoLine'),
    homeBtn: $('homeBtn'), soundBtn: $('soundBtn'), brand: $('brand'),
    zoomOutBtn: $('zoomOutBtn'), zoomInBtn: $('zoomInBtn'),
    intro: $('intro'), startBtn: $('startBtn'), srStatus: $('srStatus')
  };

  const state = {
    focus: START,
    visible: new Set(),
    primaryParent: {},
    trail: [START],
    started: false,
    initialised: false
  };

  let game = null;
  let scene = null;
  let sceneReady = false;
  let pendingStart = false;
  let resizeRaf = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ============================================================
     声 · Web Audio 合成，无音频文件
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noise = null;
    let ambientOn = false;
    let muted = false;
    try { muted = localStorage.getItem('table-v2-sound') === 'off'; } catch (e) { /* ignore */ }

    const SCALE = [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77];

    function makeNoise() {
      const len = Math.floor(ctx.sampleRate * 3);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    function startAmbient() {
      if (ambientOn) return;
      ambientOn = true;
      const t = ctx.currentTime;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(0.05, t + 4);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 410; lp.Q.value = 0.4;
      lp.connect(bus);

      [[73.42, 0.36], [98.0, 0.27], [146.83, 0.2], [196.0, 0.08]].forEach(function (pair) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        g.gain.value = pair[1];
        o.connect(g); g.connect(lp); o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = noise || makeNoise();
      noise = src.buffer;
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 330; nf.Q.value = 0.45;
      const ng = ctx.createGain(); ng.gain.value = 0.012;
      src.connect(nf); nf.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045;
      const lg = ctx.createGain(); lg.gain.value = 0.01;
      lfo.connect(lg); lg.connect(bus.gain); lfo.start();
    }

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
        master.gain.value = muted ? 0 : 0.85;
        master.connect(ctx.destination);

        const delay = ctx.createDelay(1.2);
        delay.delayTime.value = 0.4;
        const fb = ctx.createGain(); fb.gain.value = 0.28;
        const wet = ctx.createGain(); wet.gain.value = 0.19;
        const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1900;
        master.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay);
        dlp.connect(wet); wet.connect(ctx.destination);

        noise = makeNoise();
        startAmbient();
        return ctx;
      } catch (e) {
        ctx = null;
        return null;
      }
    }

    function bell(freq, level, dur, when) {
      if (!ctx) return;
      const t0 = when || ctx.currentTime;
      const partials = [[1, 1, 1], [2.02, 0.34, 0.68], [2.98, 0.16, 0.5], [4.18, 0.07, 0.36]];
      partials.forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * p[0];
        o.detune.value = Math.random() * 6 - 3;
        const g = ctx.createGain();
        const v = Math.max(0.0002, 0.048 * level * p[1]);
        const d = Math.max(0.15, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0);
        o.stop(t0 + d + 0.06);
      });
    }

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(196.0, 0.55, 3.2, ctx.currentTime + 0.1);
      },
      focusTone: function (id, expanded) {
        if (!ctx) return;
        const i = Math.max(0, IDS.indexOf(id));
        const f = SCALE[i % SCALE.length];
        bell(f, 0.44, 2.2);
        if (expanded) bell(f * 1.5, 0.2, 1.8, ctx.currentTime + 0.13);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('table-v2-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
        if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.08);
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
     从「桌」按依赖走一遍：得到默认的来路、层级
     ============================================================ */

  function bfsAll() {
    const depth = {};
    const parent = {};
    depth[START] = 0;
    const q = [START];
    for (let i = 0; i < q.length; i++) {
      const a = q[i];
      const deps = NODES[a].deps;
      for (let j = 0; j < deps.length; j++) {
        const b = deps[j];
        if (depth[b] === undefined) {
          depth[b] = depth[a] + 1;
          parent[b] = a;
          q.push(b);
        }
      }
    }
    return { depth: depth, parent: parent };
  }

  function initGraphState() {
    const narrow = dom.stage.clientWidth < 640;
    const wide = dom.stage.clientWidth >= 1180 && dom.stage.clientHeight >= 500;
    // 宽屏先铺四层（桌 + 三层条件）；一般桌面三层；窄屏两层；以后点击可再长。
    const limit = narrow ? 1 : (wide ? 3 : 2);
    const bfs = bfsAll();
    state.visible = new Set();
    state.primaryParent = {};
    IDS.forEach(function (id) {
      if (bfs.depth[id] !== undefined && bfs.depth[id] <= limit) {
        state.visible.add(id);
        if (id !== START && bfs.parent[id]) state.primaryParent[id] = bfs.parent[id];
      }
    });
    state.focus = START;
    state.trail = [START];
    state.initialised = true;
  }

  function addConditions(id) {
    const deps = NODES[id].deps;
    let added = 0;
    deps.forEach(function (dep) {
      if (!state.visible.has(dep)) {
        state.visible.add(dep);
        if (!state.primaryParent[dep]) state.primaryParent[dep] = id;
        added++;
      }
    });
    return added;
  }

  /* ============================================================
     文字：来路、它依赖的条件、也被谁需要
     ============================================================ */

  // 一条从桌走到 id 的「主父母」链，用来在总览里点开任意节点时补出来路。
  function primaryChainFor(id) {
    const chain = [];
    let cur = id;
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.unshift(cur);
      if (cur === START) break;
      cur = state.primaryParent[cur] || START;
    }
    if (chain[0] !== START) chain.unshift(START);
    return chain;
  }

  function updateDock() {
    const focus = state.focus;
    const node = NODES[focus];

    // 来路
    const chain = state.trail;
    dom.trail.innerHTML = '';
    chain.forEach(function (id, i) {
      if (i > 0) {
        const sep = document.createElement('span');
        sep.className = 'trail-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '›';
        dom.trail.appendChild(sep);
      }
      if (i === chain.length - 1) {
        const cur = document.createElement('span');
        cur.className = 'trail-btn trail-cur';
        cur.setAttribute('aria-current', 'page');
        cur.textContent = NODES[id].name;
        dom.trail.appendChild(cur);
      } else {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'trail-btn';
        b.dataset.id = id;
        b.textContent = NODES[id].name;
        dom.trail.appendChild(b);
      }
    });

    // 它依赖的条件
    dom.depLabel.textContent = node.name + ' 依赖';
    dom.chips.innerHTML = '';
    node.deps.forEach(function (dep) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.id = dep;
      b.textContent = NODES[dep].name;
      dom.chips.appendChild(b);
    });

    // 它也是谁的缘
    const dependents = IDS.filter(function (id) { return NODES[id].deps.indexOf(focus) !== -1; });
    if (focus !== START && dependents.length) {
      const shown = dependents.slice(0, 6).map(function (id) { return NODES[id].name; }).join('、');
      dom.alsoLine.textContent = dependents.length > 6
        ? '它也是 ' + shown + ' 等 ' + dependents.length + ' 处条件的缘。'
        : '它也是 ' + shown + ' 的条件。';
      dom.alsoLine.title = dependents.map(function (id) { return NODES[id].name; }).join('、');
      dom.alsoLine.hidden = false;
    } else {
      dom.alsoLine.hidden = true;
      dom.alsoLine.textContent = '';
      dom.alsoLine.removeAttribute('title');
    }

    dom.homeBtn.hidden = focus === START;
    if (dom.srStatus) {
      dom.srStatus.textContent = focus === START
        ? '现在看桌。它依赖' + node.deps.map(function (d) { return NODES[d].name; }).join('、') + '。'
        : '现在看' + node.name + '。它依赖' + node.deps.map(function (d) { return NODES[d].name; }).join('、') + '。';
    }
  }

  /* ============================================================
     和 Phaser 对齐
     ============================================================ */

  function graphPayload(immediate) {
    return {
      visible: Array.from(state.visible),
      primary: Object.assign({}, state.primaryParent),
      focus: state.focus,
      immediate: !!immediate
    };
  }

  function renderGraph(immediate) {
    if (!scene) return;
    scene.setGraph(graphPayload(immediate));
  }

  function applyResize() {
    resizeRaf = 0;
    if (!sceneReady || !scene) return;
    const w = dom.stage.clientWidth, h = dom.stage.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scene.handleResize(w, h, dpr);
  }

  function requestResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(applyResize);
  }

  // 底部条件变多、变少会改变舞台高度。在重排镜头之前先把新尺寸量准。
  function syncViewportNow() {
    if (resizeRaf) {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    applyResize();
  }

  /* ============================================================
     聚焦：点一个节点，或者点它的名字
     ============================================================ */

  function focusNode(id, opts) {
    opts = opts || {};
    if (!NODES[id]) return;
    if (!state.started) return;
    if (state.focus === id) return;

    const added = addConditions(id);
    const prevFocus = state.focus;
    let nextTrail;
    if (id === START) {
      nextTrail = [START];
    } else if (state.trail.indexOf(id) !== -1) {
      // 点回已经走过的某一段：来路在它那里截断。
      nextTrail = state.trail.slice(0, state.trail.indexOf(id) + 1);
    } else if (prevFocus !== START && NODES[prevFocus].deps.indexOf(id) !== -1) {
      nextTrail = state.trail.concat(id);
    } else {
      // 从总览里直接点一个更远的条件：把它的依赖主路补成来路。
      nextTrail = primaryChainFor(id);
    }
    state.focus = id;
    state.trail = nextTrail;

    updateDock();
    syncViewportNow();
    renderGraph(false);

    dom.stageHint.classList.add('is-hidden');
    Sound.focusTone(id, added > 0);

    if (opts.keyboard) {
      // 条件按钮会在 updateDock 里被重建，稍等一拍再把焦点交给新的第一个条件。
      window.setTimeout(function () {
        const first = dom.chips.querySelector('.chip');
        if (first) first.focus({ preventScroll: true });
      }, 40);
    }
  }

  function goHome(opts) {
    opts = opts || {};
    if (state.focus === START) {
      // 人在桌上，但可能手动缩放 / 拖过了：回桌也把镜头收回全景。
      renderGraph(false);
      return;
    }
    focusNode(START, opts);
  }

  /* ============================================================
     开场与事件
     ============================================================ */

  function beginPlay(startEvent) {
    if (state.started) return;
    state.started = true;
    Sound.ensure();
    Sound.introTone();

    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1000);

    if (startEvent && startEvent.detail === 0) {
      window.setTimeout(function () {
        const first = dom.chips.querySelector('.chip');
        if (first) first.focus({ preventScroll: true });
      }, 180);
    }
    requestResize();
  }

  dom.startBtn.addEventListener('click', function (e) {
    if (state.started) return;
    if (!sceneReady) { pendingStart = true; pendingStartEvent = e; return; }
    beginPlay(e);
  });
  let pendingStartEvent = null;

  dom.chips.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.chip') : null;
    if (!b) return;
    focusNode(b.dataset.id, { keyboard: e.detail === 0 });
  });

  dom.trail.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('button.trail-btn') : null;
    if (!b) return;
    focusNode(b.dataset.id, { keyboard: e.detail === 0 });
  });

  dom.homeBtn.addEventListener('click', function (e) { goHome({ keyboard: e.detail === 0 }); });
  dom.brand.addEventListener('click', function (e) { goHome({ keyboard: e.detail === 0 }); });

  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    if (!Sound.isMuted()) Sound.ensure();
  });

  function manualZoom(factor) {
    if (!state.started || !scene) return;
    scene.zoomBy(factor);
  }
  dom.zoomOutBtn.addEventListener('click', function () { manualZoom(0.86); });
  dom.zoomInBtn.addEventListener('click', function () { manualZoom(1.16); });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.started) goHome();
  });

  window.addEventListener('resize', requestResize);
  window.addEventListener('orientationchange', requestResize);

  if (window.ResizeObserver) {
    const ro = new ResizeObserver(function () { requestResize(); });
    ro.observe(dom.stage);
  }

  /* ============================================================
     启动 Phaser
     ============================================================ */

  function onSceneReady(e) {
    scene = e.detail;
    sceneReady = true;
    scene.onNodeClick = function (id) { focusNode(id); };

    // 先把底部填起来；舞台真正的高度要等它占好位置后再量。
    updateDock();
    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scene.handleResize(w, h, dpr);

    initGraphState();
    renderGraph(true);
    requestResize();

    if (pendingStart) {
      pendingStart = false;
      beginPlay(pendingStartEvent);
      pendingStartEvent = null;
    }
  }

  function boot() {
    if (!window.Phaser || !window.TableV2Scene) {
      if (dom.stageHint) dom.stageHint.textContent = '场景没有载入，请刷新试试。';
      return;
    }
    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    window.addEventListener('table-v2-scene-ready', onSceneReady, { once: true });

    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'scene',
      transparent: true,
      banner: false,
      scale: {
        mode: Phaser.Scale.NONE,
        width: Math.max(2, Math.round(w * dpr)),
        height: Math.max(2, Math.round(h * dpr))
      },
      render: { antialias: true, powerPreference: 'high-performance' },
      scene: [window.TableV2Scene]
    });
  }

  /* ============================================================
     调试把手（不影响正常游玩）
     ============================================================ */

  window.__tableV2 = {
    state: state,
    focus: focusNode,
    home: goHome,
    getScene: function () { return scene; },
    expandAllForTest: function () {
      const bfs = bfsAll();
      state.visible = new Set(IDS);
      state.primaryParent = {};
      IDS.forEach(function (id) { if (id !== START) state.primaryParent[id] = bfs.parent[id]; });
      state.focus = START;
      state.trail = [START];
      updateDock();
      renderGraph(true);
    }
  };

  /* ============================================================
     开始
     ============================================================ */

  syncSoundButton();
  document.body.classList.add('veil-open');
  dom.intro.setAttribute('aria-hidden', 'false');
  dom.app.inert = true;

  boot();
})();

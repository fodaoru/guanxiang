/*
 * 《观天地》 · 缘起 · 天地 v1
 * 页面壳：名录、三关系底栏、声音、键盘可达、开场。
 *
 * 天地没有观众。看的人也在万物里。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V1_DATA;
  const IDS = DATA.ids;
  const NODES = DATA.nodes;
  const KIND = DATA.kinds;
  const INDEX = new Map(IDS.map(function (id, i) { return [id, i]; }));

  const $ = function (id) { return document.getElementById(id); };

  const dom = {
    app: $('app'),
    brand: $('brand'),
    indexBtn: $('indexBtn'),
    unityBtn: $('unityBtn'),
    homeBtn: $('homeBtn'),
    soundBtn: $('soundBtn'),
    stage: $('stage'),
    sceneHost: $('scene'),
    stageHint: $('stageHint'),
    dock: $('dock'),
    dockInner: $('dockInner'),
    srStatus: $('srStatus'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    atlas: $('atlas'),
    atlasClose: $('atlasClose'),
    atlasGroups: $('atlasGroups')
  };

  const state = {
    started: false,
    mode: 'field',      // field | focus | unity
    center: null
  };

  let game = null;
  let scene = null;
  let sceneReady = false;
  let pendingStartEvent = null;
  let resizeRaf = 0;
  let lastStageWidth = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  /* ============================================================
     声 · Web Audio 合成，无音频文件
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noise = null;
    let ambientOn = false;
    let muted = false;
    try { muted = localStorage.getItem('tiandi-v1-sound') === 'off'; } catch (e) { /* ignore */ }

    const SCALE = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25];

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
      bus.gain.exponentialRampToValueAtTime(0.045, t + 4.5);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      lp.Q.value = 0.35;
      lp.connect(bus);

      [[55.0, 0.34], [82.41, 0.27], [110.0, 0.2], [146.83, 0.08]].forEach(function (pair) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        g.gain.value = pair[1];
        o.connect(g);
        g.connect(lp);
        o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = noise || makeNoise();
      noise = src.buffer;
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 390;
      nf.Q.value = 0.42;
      const ng = ctx.createGain();
      ng.gain.value = 0.013;
      src.connect(nf);
      nf.connect(ng);
      ng.connect(bus);
      src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.04;
      const lg = ctx.createGain();
      lg.gain.value = 0.012;
      lfo.connect(lg);
      lg.connect(bus.gain);
      lfo.start();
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
        delay.delayTime.value = 0.44;
        const fb = ctx.createGain();
        fb.gain.value = 0.27;
        const wet = ctx.createGain();
        wet.gain.value = 0.17;
        const dlp = ctx.createBiquadFilter();
        dlp.type = 'lowpass';
        dlp.frequency.value = 1750;
        master.connect(delay);
        delay.connect(dlp);
        dlp.connect(fb);
        fb.connect(delay);
        dlp.connect(wet);
        wet.connect(ctx.destination);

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
        const v = Math.max(0.0002, 0.047 * level * p[1]);
        const d = Math.max(0.15, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g);
        g.connect(master);
        o.start(t0);
        o.stop(t0 + d + 0.06);
      });
    }

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(146.83, 0.58, 3.8, ctx.currentTime + 0.12);
        bell(220.0, 0.24, 3.1, ctx.currentTime + 0.55);
      },
      focusTone: function (id) {
        if (!ctx) return;
        const i = Math.max(0, INDEX.get(id) || 0);
        const f = SCALE[i % SCALE.length];
        bell(f, 0.4, 2.4);
        bell(f * 1.5, 0.14, 1.8, ctx.currentTime + 0.14);
      },
      unityTone: function () {
        if (!ctx) return;
        const t = ctx.currentTime;
        [110.0, 164.81, 220.0, 293.66].forEach(function (f, i) {
          bell(f, 0.33 - i * 0.045, 4.2, t + 0.08 + i * 0.16);
        });
      },
      fieldTone: function () {
        if (!ctx) return;
        bell(196.0, 0.26, 2.4);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v1-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     关系：从一物出发的五种说法
     ============================================================ */

  function relationGroups(id) {
    const depOut = (DATA.dep[id] || []).slice();
    const depIn = IDS.filter(function (x) { return x !== id && (DATA.dep[x] || []).includes(id); });
    const containOut = (DATA.contain[id] || []).slice();
    const containIn = IDS.filter(function (x) { return x !== id && (DATA.contain[x] || []).includes(id); });
    const reson = [];
    DATA.resonate.forEach(function (pair) {
      if (pair[0] === id) reson.push(pair[1]);
      else if (pair[1] === id) reson.push(pair[0]);
    });
    reson.sort(function (a, b) { return INDEX.get(a) - INDEX.get(b); });

    return [
      { kind: 'dep', label: '它依', ids: depOut },
      { kind: 'dep', label: '依它', ids: depIn },
      { kind: 'contain', label: '它含', ids: containOut },
      { kind: 'contain', label: '它在', ids: containIn },
      { kind: 'resonate', label: '相应', ids: reson }
    ].filter(function (g) { return g.ids.length > 0; });
  }

  function chipsHtml(ids) {
    return ids.map(function (x) {
      return '<button class="rel-chip" type="button" data-id="' + esc(x) + '" title="以「' + esc(NODES[x].name) + '」为中心">' + esc(NODES[x].name) + '</button>';
    }).join('');
  }

  function buildAtlas() {
    dom.atlasGroups.innerHTML = DATA.kindOrder.map(function (kind) {
      const list = IDS.filter(function (id) { return NODES[id].kind === kind; });
      return '<section class="atlas-kind kind-' + kind + '">' +
        '<h3>' + esc(KIND[kind].name) + '</h3>' +
        '<div class="atlas-chips">' +
        list.map(function (id) {
          return '<button class="atlas-chip" type="button" data-id="' + esc(id) + '">' + esc(NODES[id].name) + '</button>';
        }).join('') +
        '</div></section>';
    }).join('');
  }

  /* ============================================================
     底栏与顶栏
     ============================================================ */

  function updateDock() {
    if (state.mode === 'field') {
      dom.dockInner.innerHTML =
        '<div class="field-bar">' +
          '<div class="field-kinds">' +
            DATA.kindOrder.map(function (kind) {
              return '<span class="kind-tag kind-' + kind + '">' + esc(KIND[kind].name) + '</span>';
            }).join('') +
          '</div>' +
          '<p class="field-line">没有中心。任一物，都可以是入口。</p>' +
        '</div>';
      dom.srStatus.textContent = '没有中心。二十四物围成一圈。点任一物，或打开万物名录。';
    } else if (state.mode === 'focus') {
      const node = NODES[state.center];
      const groups = relationGroups(state.center);
      dom.dockInner.innerHTML =
        '<div class="focus-bar">' +
          '<div class="focus-head">' +
            '<span class="focus-name">' + esc(node.name) + '</span>' +
            '<span class="kind-tag kind-' + node.kind + '">' + esc(KIND[node.kind].name) + '</span>' +
            '<p class="focus-note">' + esc(node.note) + '</p>' +
          '</div>' +
          '<div class="rel-groups">' +
            groups.map(function (g) {
              return '<div class="rel-group ' + g.kind + '">' +
                '<span class="rel-key">' + esc(g.label) + '</span>' +
                '<div class="rel-chips">' + chipsHtml(g.ids) + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
      dom.srStatus.textContent = '正在看' + node.name + '。' + node.note;
    } else {
      dom.dockInner.innerHTML =
        '<div class="unity-bar">' +
          '<p class="unity-main">一即一切，一切即一</p>' +
          '<p class="unity-sub">万物各在其位，又彼此相在。</p>' +
        '</div>';
      dom.srStatus.textContent = '归一。一即一切，一切即一。';
    }
  }

  function refreshChrome() {
    const inField = state.mode === 'field';
    dom.homeBtn.hidden = inField;
    dom.unityBtn.hidden = state.mode === 'unity';
    dom.brand.setAttribute('aria-label', inField ? '观天地' : '回万象');
    dom.stageHint.classList.toggle('is-hidden', !state.started || state.mode !== 'field');
    document.body.dataset.mode = state.mode;
  }

  /* ============================================================
     换中心
     ============================================================ */

  function focusAfter(keyboard, mode) {
    if (!keyboard) return;
    window.setTimeout(function () {
      let target = null;
      if (mode === 'focus') target = dom.dockInner.querySelector('.rel-chip');
      else if (mode === 'unity') target = dom.homeBtn;
      else target = dom.indexBtn;
      if (target && !target.hidden) target.focus({ preventScroll: true });
    }, 45);
  }

  function applyState(mode, center, opts) {
    opts = opts || {};
    state.mode = mode;
    state.center = center || null;

    updateDock();
    refreshChrome();
    syncViewportNow();

    if (sceneReady && scene) {
      scene.setState(state.mode, state.center, Boolean(opts.immediate));
    }

    focusAfter(Boolean(opts.keyboard), mode);
  }

  function centerThing(id, opts) {
    opts = opts || {};
    if (!state.started || !NODES[id]) return;
    if (state.mode === 'focus' && state.center === id) return;

    applyState('focus', id, { keyboard: Boolean(opts.keyboard) });
    if (Sound) Sound.focusTone(id);
  }

  function goField(opts) {
    opts = opts || {};
    if (!state.started) return;
    if (state.mode === 'field') {
      focusAfter(Boolean(opts.keyboard), 'field');
      return;
    }
    applyState('field', null, { keyboard: Boolean(opts.keyboard) });
    Sound.fieldTone();
  }

  function goUnity(opts) {
    opts = opts || {};
    if (!state.started || state.mode === 'unity') return;
    applyState('unity', null, { keyboard: Boolean(opts.keyboard) });
    Sound.unityTone();
  }

  /* ============================================================
     尺寸
     ============================================================ */

  function applyResize() {
    if (!sceneReady || !scene) return;
    const w = dom.stage.clientWidth;
    const h = dom.stage.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scene.handleResize(w, h, dpr);
    // 只有舞台宽度真的变了（窗口 / 横竖屏变化）才重新排版：
    // 底栏变高变矮只换镜头，不打断刚点开的那张星图。
    if (scene.stateReady && lastStageWidth && Math.abs(w - lastStageWidth) > 4) {
      scene.setState(state.mode, state.center, true);
    }
    lastStageWidth = w;
  }

  function requestResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      applyResize();
    });
  }

  // 底栏高度变了：先同步测量舞台，再画新的中心。这样镜头刚好收在可见区域里。
  function syncViewportNow() {
    if (resizeRaf) {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    applyResize();
  }

  /* ============================================================
     万物名录
     ============================================================ */

  function openAtlas() {
    if (dom.atlas.open || !state.started) return;
    dom.atlas.showModal();
    window.setTimeout(function () {
      if (!dom.atlas.open) return;
      const first = dom.atlasGroups.querySelector('.atlas-chip');
      if (first) first.focus({ preventScroll: true });
    }, 30);
  }

  function closeAtlas() {
    if (dom.atlas.open) dom.atlas.close();
  }

  /* ============================================================
     开场
     ============================================================ */

  function beginPlay(ev) {
    if (state.started) return;
    state.started = true;

    Sound.ensure();
    Sound.introTone();

    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1000);

    refreshChrome();
    requestResize();

    if (ev && ev.detail === 0) {
      window.setTimeout(function () {
        dom.indexBtn.focus({ preventScroll: true });
      }, 160);
    }
  }

  /* ============================================================
     启动 Phaser
     ============================================================ */

  function onSceneReady(e) {
    scene = e.detail;
    sceneReady = true;
    scene.onThingClick = function (id) {
      if (!state.started) return;
      centerThing(id, { keyboard: false });
    };

    updateDock();
    refreshChrome();

    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scene.handleResize(w, h, dpr);
    scene.setState(state.mode, state.center, true);
    requestResize();

    if (pendingStartEvent) {
      const ev = pendingStartEvent;
      pendingStartEvent = null;
      beginPlay(ev);
    }
  }

  function boot() {
    if (!window.Phaser || !window.TiandiScene) {
      if (dom.stageHint) dom.stageHint.textContent = '场景没有载入，请刷新试试。';
      return;
    }
    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    window.addEventListener('tiandi-v1-scene-ready', onSceneReady, { once: true });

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
      scene: [window.TiandiScene]
    });
  }

  /* ============================================================
     事件
     ============================================================ */

  dom.startBtn.addEventListener('click', function (e) {
    if (state.started) return;
    if (!sceneReady) {
      pendingStartEvent = e;
      return;
    }
    beginPlay(e);
  });

  dom.dockInner.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.rel-chip') : null;
    if (!b) return;
    centerThing(b.dataset.id, { keyboard: e.detail === 0 });
  });

  dom.indexBtn.addEventListener('click', openAtlas);
  dom.atlasClose.addEventListener('click', function () { closeAtlas(); });

  dom.atlasGroups.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.atlas-chip') : null;
    if (!b) return;
    const keyboard = e.detail === 0;
    closeAtlas();
    centerThing(b.dataset.id, { keyboard: keyboard });
  });

  dom.atlas.addEventListener('click', function (e) {
    if (e.target === dom.atlas) closeAtlas();
  });

  dom.unityBtn.addEventListener('click', function (e) {
    goUnity({ keyboard: e.detail === 0 });
  });
  dom.homeBtn.addEventListener('click', function (e) {
    goField({ keyboard: e.detail === 0 });
  });
  dom.brand.addEventListener('click', function (e) {
    goField({ keyboard: e.detail === 0 });
  });

  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    if (!Sound.isMuted()) Sound.ensure();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !state.started) return;
    if (dom.atlas.open) return; // 交给 dialog 自己的关闭逻辑
    if (state.mode !== 'field') {
      e.preventDefault();
      goField({ keyboard: true });
    }
  });

  window.addEventListener('resize', requestResize);
  window.addEventListener('orientationchange', requestResize);

  if (window.ResizeObserver) {
    const ro = new ResizeObserver(function () { requestResize(); });
    ro.observe(dom.stage);
  }

  /* ============================================================
     调试把手（不影响正常游玩）
     ============================================================ */

  window.__tiandi = {
    state: state,
    center: centerThing,
    field: goField,
    unity: goUnity,
    relationsOf: relationGroups,
    openAtlas: openAtlas,
    closeAtlas: closeAtlas,
    start: function () { beginPlay(null); },
    getScene: function () { return scene; },
    getGame: function () { return game; }
  };

  /* ============================================================
     开始
     ============================================================ */

  buildAtlas();
  syncSoundButton();
  updateDock();
  refreshChrome();

  document.body.classList.add('veil-open');
  dom.intro.setAttribute('aria-hidden', 'false');
  dom.app.inert = true;

  boot();

  window.setTimeout(function () {
    if (!state.started) dom.startBtn.focus({ preventScroll: true });
  }, 80);
})();

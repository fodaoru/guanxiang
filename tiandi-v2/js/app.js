/*
 * 《观天地》 · 缘起 · 天地 v2
 * 页面壳：开场、底栏、万叶名录、起风 / 一岁、声音、键盘。
 *
 * 天没有在上面。地在下面。它们长成了这棵树。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V2_DATA;
  const IDS = DATA.ids;
  const LEAVES = DATA.leaves;
  const KINDS = DATA.kinds;

  const $ = function (id) { return document.getElementById(id); };

  const dom = {
    app: $('app'),
    brand: $('brand'),
    atlasBtn: $('atlasBtn'),
    windBtn: $('windBtn'),
    yearBtn: $('yearBtn'),
    soundBtn: $('soundBtn'),
    stage: $('stage'),
    sceneHost: $('scene'),
    caption: $('caption'),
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
    grown: false,
    busy: null,          // null | growing | wind | year
    selected: null,
    windOn: false
  };

  let game = null;
  let scene = null;
  let sceneReady = false;
  let pendingStartEvent = null;
  let resizeRaf = 0;
  let captionTimer = 0;
  let selectionCaptionTimer = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  /* ============================================================
     声 · Web Audio 合成
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noise = null;
    let ambientOn = false;
    let muted = false;
    try { muted = localStorage.getItem('tiandi-v2-sound') === 'off'; } catch (e) { /* ignore */ }

    const SCALE = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];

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
      bus.gain.exponentialRampToValueAtTime(0.038, t + 4.5);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 360;
      lp.Q.value = 0.35;
      lp.connect(bus);

      [[65.41, 0.32], [98.0, 0.26], [130.81, 0.19], [196.0, 0.07]].forEach(function (pair) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain();
        g.gain.value = pair[1];
        o.connect(g); g.connect(lp); o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = noise || makeNoise();
      noise = src.buffer;
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 420; nf.Q.value = 0.4;
      const ng = ctx.createGain(); ng.gain.value = 0.012;
      src.connect(nf); nf.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.055;
      const lg = ctx.createGain(); lg.gain.value = 0.008;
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
        delay.delayTime.value = 0.42;
        const fb = ctx.createGain(); fb.gain.value = 0.26;
        const wet = ctx.createGain(); wet.gain.value = 0.16;
        const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1650;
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
        const v = Math.max(0.0002, 0.042 * level * p[1]);
        const d = Math.max(0.15, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + d + 0.06);
      });
    }

    function windSound() {
      if (!ctx || !noise) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(480, t);
      nf.frequency.exponentialRampToValueAtTime(860, t + 0.35);
      nf.frequency.exponentialRampToValueAtTime(520, t + 1.3);
      nf.Q.value = 0.55;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.065, t + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
      src.connect(nf); nf.connect(g); g.connect(master);
      src.start(t); src.stop(t + 1.6);
    }

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(130.81, 0.5, 3.6, ctx.currentTime + 0.12);
        bell(196.0, 0.22, 3.0, ctx.currentTime + 0.5);
      },
      growTone: function () {
        if (!ctx) return;
        const t = ctx.currentTime;
        window.setTimeout(function () {
          if (!ctx) return;
          bell(196.0, 0.28, 2.8, t + 0.6);
          bell(293.66, 0.18, 2.4, t + 1.3);
        }, 500);
      },
      leafTone: function (id) {
        if (!ctx) return;
        const i = Math.max(0, IDS.indexOf(id));
        const f = SCALE[i % SCALE.length];
        bell(f, 0.36, 2.5);
        bell(f * 1.5, 0.14, 2.0, ctx.currentTime + 0.15);
      },
      fieldTone: function () {
        if (!ctx) return;
        bell(164.81, 0.22, 2.3);
      },
      windTone: function () { windSound(); },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v2-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     万叶名录
     ============================================================ */

  function buildAtlas() {
    dom.atlasGroups.innerHTML = DATA.kindOrder.map(function (kind) {
      const list = IDS.filter(function (id) { return LEAVES[id].kind === kind; });
      return '<section class="atlas-kind kind-' + kind + '">' +
        '<h3>' + esc(KINDS[kind].name) + '</h3>' +
        '<div class="atlas-chips">' +
        list.map(function (id) {
          return '<button class="atlas-chip" type="button" data-id="' + esc(id) + '">' + esc(LEAVES[id].name) + '</button>';
        }).join('') +
        '</div></section>';
    }).join('');
  }

  function openAtlas() {
    if (dom.atlas.open || !state.grown || state.busy || state.windOn) return;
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
     底栏与顶栏
     ============================================================ */

  function updateDock() {
    if (!state.grown) {
      dom.dockInner.innerHTML =
        '<div class="grow-bar">' +
          '<p class="grow-main">天地相合，万物生</p>' +
          '<p class="grow-sub">天光落下，地气升起</p>' +
        '</div>';
      dom.srStatus.textContent = '天地相合，万物生。';
      return;
    }

    if (state.windOn) {
      dom.dockInner.innerHTML =
        '<div class="wind-bar">' +
          '<p class="wind-main">每一片叶子的背面，都是天地。</p>' +
          '<p class="wind-sub">再点「收风」，翻回来。</p>' +
        '</div>';
      dom.srStatus.textContent = '风起。每一片叶子的背面，都是天地。';
      return;
    }

    if (state.selected) {
      const id = state.selected;
      const leaf = LEAVES[id];
      const from = leaf.from || [];
      const origins = from.map(function (src) {
        return '<button class="birth-origin" type="button" data-id="' + esc(src) + '">' + esc(LEAVES[src].name) + '</button>';
      }).join('<span class="birth-dot" aria-hidden="true">·</span>');

      dom.dockInner.innerHTML =
        '<div class="focus-bar">' +
          '<div class="focus-head">' +
            '<span class="focus-name">' + esc(leaf.name) + '</span>' +
            '<span class="kind-tag kind-' + leaf.kind + '">' + esc(KINDS[leaf.kind].name) + '</span>' +
            '<p class="focus-note">' + esc(leaf.note) + '</p>' +
            '<span class="focus-spacer"></span>' +
            '<button class="back-btn" type="button">回天地</button>' +
          '</div>' +
          '<div class="birth-row">' +
            '<span class="birth-key">生路</span>' +
            '<span class="birth-root">天地</span>' +
            '<span class="birth-arrow" aria-hidden="true">→</span>' +
            (origins ? origins + '<span class="birth-arrow" aria-hidden="true">→</span>' : '') +
            '<span class="birth-self">' + esc(leaf.name) + '</span>' +
          '</div>' +
        '</div>';

      dom.srStatus.textContent = '正在看' + leaf.name + '。' + leaf.note +
        (from.length
          ? '它从天地，经由' + from.map(function (s) { return LEAVES[s].name; }).join('、') + '而生。'
          : '它直接从天地而生。');
      return;
    }

    dom.dockInner.innerHTML =
      '<div class="field-bar">' +
        '<div class="field-left">' +
          '<div class="field-kinds">' +
            DATA.kindOrder.map(function (kind) {
              return '<span class="kind-tag kind-' + kind + '">' + esc(KINDS[kind].name) + '</span>';
            }).join('') +
          '</div>' +
          '<p class="field-line">点一片叶，看它从何而生。</p>' +
        '</div>' +
        '<button class="link-btn replay-btn" type="button">再看它生一次</button>' +
      '</div>';
    dom.srStatus.textContent = '树已长成。三十六片叶。点一片叶，看它从何而生。';
  }

  function refreshChrome() {
    const canAct = state.grown && !state.busy;
    dom.atlasBtn.disabled = !canAct || state.windOn;
    dom.windBtn.disabled = !state.grown || (state.busy && state.busy !== 'wind');
    dom.yearBtn.disabled = !canAct || state.windOn;
    dom.windBtn.textContent = state.windOn ? '收风' : '起风';
    dom.windBtn.setAttribute('aria-pressed', state.windOn ? 'true' : 'false');
    dom.brand.setAttribute('aria-label', state.selected ? '回天地' : '观天地');
    document.body.dataset.phase = state.busy || (state.grown ? 'grown' : 'seed');
  }

  /* ============================================================
     提示文字
     ============================================================ */

  function hideCaption() {
    if (captionTimer) { window.clearTimeout(captionTimer); captionTimer = 0; }
    if (selectionCaptionTimer) { window.clearTimeout(selectionCaptionTimer); selectionCaptionTimer = 0; }
    dom.caption.classList.remove('is-on');
    dom.caption.textContent = '';
  }

  function showCaption(text, ms) {
    if (captionTimer) window.clearTimeout(captionTimer);
    dom.caption.textContent = text;
    dom.caption.classList.add('is-on');
    if (ms) {
      captionTimer = window.setTimeout(function () {
        dom.caption.classList.remove('is-on');
        captionTimer = 0;
      }, ms);
    }
  }

  /* ============================================================
     选择 / 回到天地
     ============================================================ */

  function selectLeaf(id, opts) {
    opts = opts || {};
    if (!state.grown || state.busy || state.windOn) return;
    if (!LEAVES[id]) return;
    if (state.selected === id) return;

    state.selected = id;
    hideCaption();
    updateDock();
    refreshChrome();
    syncViewportNow();

    if (scene) scene.selectLeaf(id);
    Sound.leafTone(id);

    // 光走完根 → 叶之后，再说这一句。
    const delay = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 0 : 1320;
    selectionCaptionTimer = window.setTimeout(function () {
      selectionCaptionTimer = 0;
      if (state.selected !== id || state.windOn || state.busy) return;
      showCaption('它从天地生，也是天地的一部分。', 3400);
    }, delay);

    if (opts.keyboard) {
      window.setTimeout(function () {
        const first = dom.dockInner.querySelector('.birth-origin') || dom.dockInner.querySelector('.back-btn');
        if (first) first.focus({ preventScroll: true });
      }, 45);
    }
  }

  function clearSelection(opts) {
    opts = opts || {};
    if (!state.selected) return;
    state.selected = null;
    hideCaption();
    updateDock();
    refreshChrome();
    syncViewportNow();
    if (scene) scene.selectLeaf(null);
    Sound.fieldTone();
    if (opts.keyboard) {
      window.setTimeout(function () { dom.atlasBtn.focus({ preventScroll: true }); }, 45);
    }
  }

  /* ============================================================
     生长 / 起风 / 一岁
     ============================================================ */

  function onGrowDone() {
    state.busy = null;
    state.grown = true;
    state.selected = null;
    state.windOn = false;
    updateDock();
    refreshChrome();
    syncViewportNow();
  }

  function replayGrowth(opts) {
    opts = opts || {};
    if (state.busy || !state.grown) return;
    state.grown = false;
    state.busy = 'growing';
    state.selected = null;
    state.windOn = false;
    hideCaption();
    updateDock();
    refreshChrome();
    syncViewportNow();
    state._focusAfterGrowth = Boolean(opts.keyboard);
    if (scene) scene.grow();
    Sound.growTone();
  }

  function toggleWind() {
    if (!state.grown || state.busy || state.windOn && state.busy) return;
    const target = !state.windOn;
    state.busy = 'wind';
    state.windOn = target;
    state.selected = null;
    hideCaption();
    updateDock();
    refreshChrome();
    syncViewportNow();
    if (scene) scene.selectLeaf(null);
    if (target) Sound.windTone(); else Sound.fieldTone();
    if (scene) {
      scene.setWind(target, function (ok) {
        if (ok === false) state.windOn = !target;
        state.busy = null;
        updateDock();
        refreshChrome();
        syncViewportNow();
      });
    } else {
      state.busy = null;
    }
  }

  function oneYear(ev) {
    if (!state.grown || state.busy || state.windOn) return;
    if (!scene || typeof scene.yearCycle !== 'function') return;
    state.busy = 'year';
    hideCaption();
    updateDock();
    refreshChrome();
    syncViewportNow();
    Sound.fieldTone();
    showCaption('一岁：叶落，归根；来年，又生。', 4200);
    scene.yearCycle(state.selected || 'flower', function () {
      state.busy = null;
      updateDock();
      refreshChrome();
      syncViewportNow();
      if (ev && ev.detail === 0) {
        window.setTimeout(function () { dom.yearBtn.focus({ preventScroll: true }); }, 30);
      }
    });
  }

  /* ============================================================
     开场
     ============================================================ */

  function beginPlay(ev) {
    if (state.started) return;
    state.started = true;
    state.busy = 'growing';
    state.grown = false;
    state.selected = null;
    state.windOn = false;

    Sound.ensure();
    Sound.introTone();

    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1000);

    updateDock();
    refreshChrome();
    syncViewportNow();

    state._focusAfterGrowth = Boolean(ev && ev.detail === 0);
    if (scene) scene.grow();
    Sound.growTone();
  }

  /* ============================================================
     镜头与窗口
     ============================================================ */

  function applyResize() {
    if (!sceneReady || !scene) return;
    const w = dom.stage.clientWidth;
    const h = dom.stage.clientHeight;
    if (!w || !h) return;
    scene.handleResize(w, h, Math.min(2, window.devicePixelRatio || 1));
  }

  function requestResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      applyResize();
    });
  }

  function syncViewportNow() {
    if (resizeRaf) {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
    }
    applyResize();
  }

  /* ============================================================
     启动
     ============================================================ */

  function onSceneReady(e) {
    scene = e.detail;
    sceneReady = true;
    scene.onLeafClick = function (id) {
      if (!state.started) return;
      if (id) selectLeaf(id, { keyboard: false });
      else if (state.selected) clearSelection();
    };
    scene.onGrowDone = function () {
      state.busy = null;
      state.grown = true;
      updateDock();
      refreshChrome();
      syncViewportNow();
      if (state._focusAfterGrowth) {
        state._focusAfterGrowth = false;
        window.setTimeout(function () { dom.atlasBtn.focus({ preventScroll: true }); }, 60);
      }
    };

    updateDock();
    refreshChrome();

    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    scene.handleResize(w, h, Math.min(2, window.devicePixelRatio || 1));
    requestResize();

    if (pendingStartEvent) {
      const ev = pendingStartEvent;
      pendingStartEvent = null;
      beginPlay(ev);
    }
  }

  function boot() {
    if (!window.Phaser || !window.TiandiV2Scene) {
      dom.srStatus.textContent = '场景没有载入，请刷新试试。';
      return;
    }
    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(360, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    window.addEventListener('tiandi-v2-scene-ready', onSceneReady, { once: true });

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
      scene: [window.TiandiV2Scene]
    });
  }

  /* ============================================================
     事件
     ============================================================ */

  dom.startBtn.addEventListener('click', function (e) {
    if (state.started) return;
    if (!sceneReady) { pendingStartEvent = e; return; }
    beginPlay(e);
  });

  dom.dockInner.addEventListener('click', function (e) {
    const origin = e.target.closest ? e.target.closest('.birth-origin') : null;
    if (origin) {
      selectLeaf(origin.dataset.id, { keyboard: e.detail === 0 });
      return;
    }
    if (e.target.closest && e.target.closest('.back-btn')) {
      clearSelection({ keyboard: e.detail === 0 });
      return;
    }
    if (e.target.closest && e.target.closest('.replay-btn')) {
      replayGrowth({ keyboard: e.detail === 0 });
    }
  });

  dom.atlasBtn.addEventListener('click', openAtlas);
  dom.atlasClose.addEventListener('click', closeAtlas);

  dom.atlasGroups.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.atlas-chip') : null;
    if (!b) return;
    const keyboard = e.detail === 0;
    closeAtlas();
    selectLeaf(b.dataset.id, { keyboard: keyboard });
  });

  dom.atlas.addEventListener('click', function (e) {
    if (e.target === dom.atlas) closeAtlas();
  });

  dom.windBtn.addEventListener('click', toggleWind);
  dom.yearBtn.addEventListener('click', oneYear);

  dom.brand.addEventListener('click', function (e) {
    if (state.selected) clearSelection({ keyboard: e.detail === 0 });
  });

  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    if (!Sound.isMuted()) Sound.ensure();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !state.started) return;
    if (dom.atlas.open) return;
    if (state.selected) {
      e.preventDefault();
      clearSelection({ keyboard: true });
    } else if (state.windOn && state.busy !== 'wind') {
      e.preventDefault();
      toggleWind();
    }
  });

  window.addEventListener('resize', requestResize);
  window.addEventListener('orientationchange', requestResize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(function () { requestResize(); });
    ro.observe(dom.stage);
  }

  /* ============================================================
     调试把手
     ============================================================ */

  window.__tiandi2 = {
    state: state,
    select: selectLeaf,
    clear: clearSelection,
    replay: replayGrowth,
    wind: toggleWind,
    year: oneYear,
    start: function () { beginPlay(null); },
    getScene: function () { return scene; },
    getGame: function () { return game; }
  };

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

/*
 * 天地 v4 · 生生
 * 页面壳：布局、时间轴、六候念白、换一候、声音、调试把手。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V4_DATA;
  const CYCLE = DATA.cycleMs;

  const $ = function (id) { return document.getElementById(id); };
  const dom = {
    app: $('app'),
    stage: $('stage'),
    earth: $('earth'),
    fx: $('fx'),
    earthFallback: $('earthFallback'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    nextBtn: $('nextBtn'),
    soundBtn: $('soundBtn'),
    story: $('story'),
    storyNum: $('storyNum'),
    storyLine: $('storyLine'),
    storyPair: $('storyPair'),
    introFoot: $('introFoot'),
    reduceNote: $('reduceNote')
  };

  const reduceMQ = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const state = {
    started: false,
    globeReady: false,
    fallback: false,
    reduce: !!(reduceMQ && reduceMQ.matches),
    stage: 0,
    startAt: performance.now(),
    frozenP: 0
  };

  let earth = null;
  let life = null;
  let layout = null;
  let w = 0, h = 0;
  let storyTimer = 0;
  let storyToken = 0;
  let lastStageShown = -1;
  let startedOnce = false;

  /* ============================================================
     声：Web Audio 合成。没有音频文件。
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let ambientOn = false;
    let muted = false;
    try { muted = localStorage.getItem('tiandi-v4-sound') === 'off'; } catch (e) { /* ignore */ }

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
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        startAmbient();
        return ctx;
      } catch (e) {
        ctx = null;
        return null;
      }
    }

    function startAmbient() {
      if (ambientOn || !ctx) return;
      ambientOn = true;
      const t = ctx.currentTime;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(0.032, t + 6);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 280;
      lp.Q.value = 0.4;
      lp.connect(bus);

      [[55.0, 0.30], [82.41, 0.22], [110.0, 0.12], [164.81, 0.035]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = p[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain();
        g.gain.value = p[1];
        o.connect(g); g.connect(lp); o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 210; bp.Q.value = 0.4;
      const ng = ctx.createGain(); ng.gain.value = 0.011;
      src.connect(bp); bp.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.037;
      const lg = ctx.createGain(); lg.gain.value = 0.009;
      lfo.connect(lg); lg.connect(bus.gain); lfo.start();
    }

    function bell(freq, level, dur, when) {
      if (!ctx) return;
      const t0 = when == null ? ctx.currentTime : when;
      [[1, 1, 1], [2.01, 0.32, 0.68], [3.03, 0.13, 0.46], [4.15, 0.05, 0.32]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * p[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        const v = Math.max(0.0002, 0.025 * level * p[1]);
        const d = Math.max(0.2, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + d + 0.06);
      });
    }

    const STAGE_FREQ = {
      vapor: 220.0,
      cloud: 196.0,
      rain: 174.61,
      grow: 261.63,
      bloom: 329.63,
      'return': 146.83
    };

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(110.0, 0.55, 5.2, ctx.currentTime + 0.08);
        bell(164.81, 0.22, 3.8, ctx.currentTime + 0.55);
      },
      stageTone: function (key) {
        if (!ctx) return;
        const f = STAGE_FREQ[key] || 196.0;
        bell(f, 0.25, 3.1);
        if (key === 'grow' || key === 'bloom') bell(f * 1.5, 0.075, 2.4, ctx.currentTime + 0.18);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v4-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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

  function makeLayout(width, height) {
    const portrait = width / height < 1.15;
    if (!portrait) {
      const R = Math.min(width * 0.30, height * 0.385);
      const cx = width * 0.43;
      const cy = height * 0.50;
      let lensR = Math.min(width, height) * 0.185;
      const rightSpace = width - (cx + R);
      if (lensR * 2 + 24 > rightSpace) lensR = Math.max(70, (rightSpace - 24) / 2);
      const lensX = Math.max(width * 0.80, cx + R + lensR + 14);
      const lensY = height * 0.685;
      const sunR = Math.min(width, height) * 0.075;
      const sunX = width * 0.86;
      const sunY = height * 0.145;
      return {
        portrait: false,
        earth: { cx: cx, cy: cy, r: R },
        sun: { x: sunX, y: sunY, r: sunR },
        lens: { x: lensX, y: lensY, r: lensR }
      };
    }

    const R = Math.min(width * 0.43, height * 0.22);
    const cx = width * 0.5;
    const cy = height * 0.35;
    const lensR = Math.min(width * 0.31, height * 0.145);
    const sunR = Math.min(width, height) * 0.065;
    return {
      portrait: true,
      earth: { cx: cx, cy: cy, r: R },
      sun: { x: width * 0.83, y: height * 0.115, r: sunR },
      lens: { x: width * 0.5, y: height * 0.735, r: lensR }
    };
  }

  function placeFallback() {
    if (!dom.earthFallback || !layout) return;
    const E = layout.earth;
    dom.earthFallback.style.left = (E.cx - E.r) + 'px';
    dom.earthFallback.style.top = (E.cy - E.r) + 'px';
    dom.earthFallback.style.width = (E.r * 2) + 'px';
    dom.earthFallback.style.height = (E.r * 2) + 'px';
  }

  function resize() {
    w = window.innerWidth || document.documentElement.clientWidth;
    h = window.innerHeight || document.documentElement.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    layout = makeLayout(w, h);
    document.body.dataset.layout = layout.portrait ? 'portrait' : 'landscape';
    if (life) life.resize(w, h, dpr);
    if (earth) earth.resize(w, h, dpr);
    placeFallback();
  }

  /* ============================================================
     六候
     ============================================================ */

  function stageAt(p) {
    let idx = 0;
    for (let i = 0; i < DATA.stages.length; i++) if (p >= DATA.stages[i].at) idx = i;
    return idx;
  }

  function fillStory(stage) {
    dom.storyNum.textContent = stage.numeral + ' · ' + stage.name;
    dom.storyLine.textContent = stage.line;
    dom.storyPair.textContent = stage.pair;
  }

  function showStory(index) {
    const stage = DATA.stages[index];
    if (!stage) return;
    storyToken++;
    const token = storyToken;
    if (storyTimer) window.clearTimeout(storyTimer);
    dom.story.classList.remove('is-on');
    storyTimer = window.setTimeout(function () {
      if (token !== storyToken) return;
      fillStory(stage);
      dom.story.classList.add('is-on');
      if (state.started) dom.story.setAttribute('data-stage', stage.key);
    }, 240);
  }

  function setStage(index) {
    if (index === state.stage && lastStageShown === index) return;
    state.stage = index;
    lastStageShown = index;
    showStory(index);
    if (state.started) Sound.stageTone(DATA.stages[index].key);
  }

  function nextStage() {
    if (!state.started) return;
    let p;
    if (state.reduce) {
      p = state.frozenP;
    } else {
      p = (((performance.now() - state.startAt) % CYCLE) + CYCLE) % CYCLE / CYCLE;
    }
    const current = stageAt(p);
    const next = (current + 1) % DATA.stages.length;
    const at = DATA.stages[next].at;
    if (state.reduce) {
      state.frozenP = at;
    } else {
      state.startAt = performance.now() - at * CYCLE;
    }
    state.stage = -1;
    lastStageShown = -1;
    setStage(next);
  }

  /* ============================================================
     入场
     ============================================================ */

  function enableStart() {
    if (dom.startBtn.disabled) {
      dom.startBtn.disabled = false;
      dom.startBtn.removeAttribute('aria-busy');
    }
    if (!state.started && document.activeElement !== dom.startBtn) {
      try { dom.startBtn.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
    }
  }

  function useFallback() {
    state.fallback = true;
    document.body.classList.add('no-webgl');
    if (dom.earthFallback) dom.earthFallback.hidden = false;
    placeFallback();
    enableStart();
    state.globeReady = true;
  }

  function begin(ev) {
    if (state.started || !state.globeReady) return;
    const byKeyboard = !!(ev && ev.detail === 0);
    state.started = true;
    startedOnce = true;
    state.startAt = performance.now();
    state.frozenP = 0;
    state.stage = -1;
    lastStageShown = -1;

    Sound.ensure();
    Sound.introTone();

    document.body.classList.add('started');
    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1200);
    dom.nextBtn.disabled = false;

    setStage(0);
    window.setTimeout(function () {
      if (byKeyboard) {
        dom.nextBtn.focus({ preventScroll: true });
      } else if (document.activeElement === dom.startBtn) {
        dom.startBtn.blur();
      }
    }, 200);
  }

  dom.startBtn.addEventListener('click', begin);
  dom.nextBtn.addEventListener('click', nextStage);
  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
  });

  if (state.reduce) {
    document.body.classList.add('reduce-motion');
    if (dom.introFoot) {
      dom.introFoot.textContent = '减少动效：地球不转，自动换候暂停 · 入观后按「换一候」逐候看';
    }
    if (dom.reduceNote) dom.reduceNote.hidden = false;
  }

  /* ============================================================
     主循环
     ============================================================ */

  function frame(now) {
    requestAnimationFrame(frame);
    if (!layout) return;
    const globalT = now / 1000;
    let p;
    if (state.started) {
      if (state.reduce) {
        p = state.frozenP;
      } else {
        p = (((now - state.startAt) % CYCLE) + CYCLE) % CYCLE / CYCLE;
      }
    } else {
      p = 0.72; // 开场遮幕背后：一株正开着花的树
    }

    const animT = state.reduce ? 0 : globalT;

    if (earth) {
      earth.render(animT, {
        cx: layout.earth.cx,
        cy: layout.earth.cy,
        radius: layout.earth.r,
        sunX: layout.sun.x,
        sunY: layout.sun.y,
        cloudShift: -animT * 0.0032
      });
    }
    if (life) life.render(animT, p, layout);

    if (state.started && !state.reduce) {
      const idx = stageAt(p);
      if (idx !== state.stage) setStage(idx);
    }
  }

  function boot() {
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(resize);
      ro.observe(dom.stage);
    }

    dom.app.inert = true;
    dom.nextBtn.disabled = true;
    dom.startBtn.disabled = true;
    dom.startBtn.setAttribute('aria-busy', 'true');
    syncSoundButton();

    if (dom.startBtn && document.readyState !== 'loading') {
      try { dom.startBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    if (window.TiandiV4Life) life = new window.TiandiV4Life(dom.fx);
    if (window.TiandiV4Earth) {
      earth = new window.TiandiV4Earth(dom.earth);
      earth.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      Promise.resolve(earth.initPromise).then(function () {
        if (earth.ready) {
          state.globeReady = true;
          if (dom.earthFallback) dom.earthFallback.hidden = true;
          enableStart();
        } else {
          useFallback();
        }
      }).catch(function () { useFallback(); });
    } else {
      useFallback();
    }

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.__tiandi4 = {
    state: state,
    begin: function () { if (state.globeReady && !state.started) begin(null); },
    next: nextStage,
    seek: function (p) {
      if (!state.started) begin(null);
      if (!state.started) return;
      const v = ((p % 1) + 1) % 1;
      if (state.reduce) state.frozenP = v;
      else state.startAt = performance.now() - v * CYCLE;
      state.stage = -1;
      lastStageShown = -1;
      setStage(stageAt(v));
    },
    getEarth: function () { return earth; },
    getLife: function () { return life; },
    getLayout: function () { return layout; },
    stages: DATA.stages
  };
})();

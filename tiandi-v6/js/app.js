/*
 * 观天地 · 缘起 · 天地 v6 · 沸
 * 页面壳：开场、鼓一息、停 / 续、声音、减少动效与调试把手。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V6_DATA;

  const $ = function (id) { return document.getElementById(id); };
  const dom = {
    app: $('app'),
    stage: $('stage'),
    canvas: $('scene'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    stirBtn: $('stirBtn'),
    pauseBtn: $('pauseBtn'),
    soundBtn: $('soundBtn'),
    noteLabel: $('noteLabel'),
    noteText: $('noteText'),
    reduceNote: $('reduceNote')
  };

  const reduceMQ = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const state = {
    started: false,
    paused: true,
    reduce: !!(reduceMQ && reduceMQ.matches)
  };

  /* ============================================================
     声：低鸣、水声、泡破。没有音频文件。
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let ambientOn = false;
    let muted = false;
    let lastPop = 0;
    try { muted = localStorage.getItem('tiandi-v6-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.042, t + 5);
      bus.connect(master);

      // low simmering rumble
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 190; lp.Q.value = 0.4; lp.connect(bus);
      [[41.2, 0.34], [61.74, 0.24], [82.41, 0.13]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = p[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain(); g.gain.value = p[1];
        o.connect(g); g.connect(lp); o.start();
      });

      // the water surface: low-passed noise with a slow convection pulse
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 230; bp.Q.value = 0.35;
      const wg = ctx.createGain(); wg.gain.value = 0.026;
      src.connect(bp); bp.connect(wg); wg.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lg = ctx.createGain(); lg.gain.value = 0.014;
      lfo.connect(lg); lg.connect(wg.gain); lfo.start();

      // a thin hiss of steam above
      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = noiseBuf; hissSrc.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1800;
      const hg = ctx.createGain(); hg.gain.value = 0.007;
      hissSrc.connect(hp); hp.connect(hg); hg.connect(bus); hissSrc.start();
      const hl = ctx.createOscillator();
      hl.frequency.value = 0.055;
      const hlg = ctx.createGain(); hlg.gain.value = 0.006;
      hl.connect(hlg); hlg.connect(hg.gain); hl.start();
    }

    function blip(base, level, dur, when) {
      if (!ctx) return;
      const t0 = when == null ? ctx.currentTime : when;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * 0.82, t0);
      o.frequency.exponentialRampToValueAtTime(base * 1.22, t0 + 0.035);
      o.frequency.exponentialRampToValueAtTime(base * 0.62, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(level, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.04);
    }

    const KIND_FREQ = {
      moss: 290, grass: 330, flower: 430, tree: 150, mushroom: 270,
      fish: 245, butterfly: 560, bird: 480, deer: 185, human: 225
    };

    return {
      ensure: ensure,
      enterTone: function () {
        if (!ctx) return;
        const t = ctx.currentTime;
        blip(76, 0.34, 0.55, t + 0.2);
        blip(112, 0.18, 0.8, t + 0.48);
        blip(168, 0.1, 0.45, t + 0.85);
      },
      pop: function (kind, size) {
        if (!ctx) return;
        const now = performance.now();
        if (now - lastPop < 55) return;
        lastPop = now;
        const f = KIND_FREQ[kind] || 300;
        blip(f * (0.92 + (size || 0.13) * 0.7), 0.075 + (size || 0.1) * 0.15, 0.18 + (size || 0.1) * 0.5);
      },
      stir: function () {
        if (!ctx) return;
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(105, t);
        o.frequency.exponentialRampToValueAtTime(55, t + 0.38);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5);
        blip(230, 0.09, 0.28, t + 0.06);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v6-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     页面与小场
     ============================================================ */

  let field = null;

  function showDefaultNote() {
    dom.noteLabel.textContent = DATA.defaultNote.label;
    dom.noteText.textContent = DATA.defaultNote.text;
  }

  function syncPauseButton() {
    if (state.reduce) {
      dom.pauseBtn.textContent = '移一息';
      dom.pauseBtn.setAttribute('aria-label', '动效已减，按一下向前移一息');
      dom.pauseBtn.removeAttribute('aria-pressed');
    } else {
      dom.pauseBtn.textContent = state.paused ? '续' : '停';
      dom.pauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
      dom.pauseBtn.setAttribute('aria-label', state.paused ? '继续沸腾' : '停一息');
    }
  }

  function resumeScene() {
    if (state.reduce) return;
    state.paused = false;
    field.setPaused(false);
    syncPauseButton();
  }

  function onFirstBegin(ev) {
    if (state.started) return;
    const byKeyboard = !!(ev && ev.detail === 0);
    state.started = true;

    Sound.ensure();
    Sound.enterTone();

    dom.app.inert = false;
    dom.intro.classList.add('is-leaving');
    dom.intro.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1580);

    field.begin();
    state.paused = state.reduce;
    field.setPaused(state.paused);
    dom.stirBtn.disabled = false;
    dom.pauseBtn.disabled = false;
    dom.reduceNote.hidden = !state.reduce;
    syncPauseButton();
    showDefaultNote();

    window.setTimeout(function () {
      if (byKeyboard) dom.stirBtn.focus({ preventScroll: true });
      else if (document.activeElement === dom.startBtn) dom.startBtn.blur();
    }, 220);
  }

  function stirByButton() {
    if (!state.started) return;
    Sound.stir();
    field.stirRandom();
    if (state.paused) field.advance(state.reduce ? 0.8 : 0.22);
  }

  function onFieldEvent(type, life) {
    if (type === 'pop') Sound.pop(life.kind, life.rNorm);
  }

  function onResize() {
    if (!field) return;
    field.resize();
    dom.app.dataset.mode = field.layout.mode;
  }

  function onPointerMove(ev) {
    if (!state.started) return;
    const r = dom.canvas.getBoundingClientRect();
    const inside = field.isInsideGlobe(ev.clientX - r.left, ev.clientY - r.top);
    dom.canvas.style.cursor = inside ? 'pointer' : 'default';
  }

  function onCanvasClick(ev) {
    if (!state.started) return;
    const r = dom.canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (!field.isInsideGlobe(x, y)) return;
    Sound.stir();
    field.stirAt(x, y);
    if (state.paused) field.advance(state.reduce ? 0.8 : 0.22);
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' && state.started && !state.reduce && state.paused) resumeScene();
  }

  function boot() {
    field = new window.TiandiV6Field(dom.canvas, { onEvent: onFieldEvent });
    dom.app.dataset.mode = field.layout.mode;
    dom.app.inert = true;
    dom.stirBtn.disabled = true;
    dom.pauseBtn.disabled = true;
    syncSoundButton();
    syncPauseButton();
    showDefaultNote();
    dom.reduceNote.textContent = DATA.reducedNote;
    dom.reduceNote.hidden = !state.reduce;

    dom.startBtn.addEventListener('click', onFirstBegin);
    dom.stirBtn.addEventListener('click', stirByButton);
    dom.soundBtn.addEventListener('click', function () { Sound.setMuted(!Sound.isMuted()); });
    dom.pauseBtn.addEventListener('click', function () {
      if (!state.started) return;
      if (state.reduce) { field.advance(0.8); return; }
      if (state.paused) resumeScene();
      else {
        state.paused = true;
        field.setPaused(true);
        syncPauseButton();
      }
    });
    dom.canvas.addEventListener('pointermove', onPointerMove);
    dom.canvas.addEventListener('click', onCanvasClick);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(function () { onResize(); });
      ro.observe(dom.canvas);
    }

    window.setTimeout(function () {
      if (!state.started) {
        try { dom.startBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
    }, 70);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__tiandi6 = {
    state: state,
    get field() { return field; },
    begin: function () { onFirstBegin(null); },
    stir: stirByButton,
    resume: resumeScene,
    getLayout: function () { return field ? field.layout : null; },
    getBubbles: function () { return field ? field.lifeBubbles.slice() : []; }
  };
})();

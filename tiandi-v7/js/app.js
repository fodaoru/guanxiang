/*
 * 观天地 · 缘起 · 天地 v7 · 生生
 * 页面壳：开场、生一息、停 / 续、声音、减少动效与调试把手。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V7_DATA;

  const $ = function (id) { return document.getElementById(id); };
  const dom = {
    app: $('app'),
    stage: $('stage'),
    canvas: $('scene'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    sproutBtn: $('sproutBtn'),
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
     声：土的低鸣、风、日头一点亮，与物生、化、回的微响。
     没有音频文件。
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let ambientOn = false;
    let muted = false;
    let lastTone = 0;
    try { muted = localStorage.getItem('tiandi-v7-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.04, t + 5);
      bus.connect(master);

      // low earth bed
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 165; lp.Q.value = 0.4; lp.connect(bus);
      [[36.7, 0.3], [55.0, 0.22], [73.4, 0.12]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = p[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain(); g.gain.value = p[1];
        o.connect(g); g.connect(lp); o.start();
      });

      // wind over the curve
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 340; bp.Q.value = 0.28;
      const wg = ctx.createGain(); wg.gain.value = 0.018;
      src.connect(bp); bp.connect(wg); wg.connect(bus); src.start();
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(wg.gain); lfo.start();

      // the air near the sun
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = noiseBuf; airSrc.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2100;
      const hg = ctx.createGain(); hg.gain.value = 0.004;
      airSrc.connect(hp); hp.connect(hg); hg.connect(bus); airSrc.start();
    }

    function blip(base, level, dur, when) {
      if (!ctx) return;
      const t0 = when == null ? ctx.currentTime : when;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * 0.84, t0);
      o.frequency.exponentialRampToValueAtTime(base * 1.18, t0 + 0.045);
      o.frequency.exponentialRampToValueAtTime(base * 0.68, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(level, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.04);
    }

    const GROUP_FREQ = { plant: 320, water: 250, small: 600, animal: 215, bird: 420, human: 175 };

    function kindFreq(kind) {
      const sp = DATA.species[kind];
      const base = GROUP_FREQ[sp.group] || 280;
      return base / (0.82 + 0.2 * clampNum(sp.h));
    }

    function clampNum(v) { return v < 0.4 ? 0.4 : v > 2 ? 2 : v; }

    function tooSoon() {
      const now = performance.now();
      if (now - lastTone < 62) return true;
      lastTone = now;
      return false;
    }

    return {
      ensure: ensure,
      enterTone: function () {
        if (!ctx) return;
        const t = ctx.currentTime;
        blip(70, 0.29, 0.7, t + 0.2);
        blip(104, 0.17, 0.85, t + 0.52);
        blip(154, 0.075, 0.52, t + 0.95);
        blip(415, 0.028, 0.4, t + 0.72);
      },
      birth: function (life) {
        if (!ctx || tooSoon()) return;
        const f = kindFreq(life.kind);
        blip(f, 0.055 + Math.min(0.05, life.scale * 0.04), 0.2 + life.age * 0.2);
      },
      morph: function (payload) {
        if (!ctx || tooSoon()) return;
        const t = ctx.currentTime;
        const f = kindFreq(payload.from);
        const g = kindFreq(payload.to);
        blip(f, 0.065, 0.3, t);
        blip(g, 0.06, 0.36, t + 0.16);
        blip((f + g) * 0.5, 0.025, 0.22, t + 0.08);
      },
      returning: function (life) {
        if (!ctx || tooSoon()) return;
        blip(kindFreq(life.kind) * 0.42, 0.045, 0.36);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v7-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
      dom.pauseBtn.setAttribute('aria-label', state.paused ? '继续生生' : '停一息');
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
    dom.sproutBtn.disabled = false;
    dom.pauseBtn.disabled = false;
    dom.reduceNote.hidden = !state.reduce;
    syncPauseButton();
    showDefaultNote();

    window.setTimeout(function () {
      if (byKeyboard) dom.sproutBtn.focus({ preventScroll: true });
      else if (document.activeElement === dom.startBtn) dom.startBtn.blur();
    }, 220);
  }

  function sproutByButton() {
    if (!state.started) return;
    Sound.ensure();
    field.sproutRandom();
    if (state.paused) field.advance(state.reduce ? 0.8 : 0.24);
  }

  function onFieldEvent(type, payload) {
    if (type === 'birth') Sound.birth(payload);
    else if (type === 'morph') Sound.morph(payload);
    else if (type === 'return') Sound.returning(payload);
  }

  function onResize() {
    if (!field) return;
    field.resize();
    dom.app.dataset.mode = field.layout.mode;
  }

  function onPointerMove(ev) {
    if (!state.started) return;
    const r = dom.canvas.getBoundingClientRect();
    const inside = field.isGroundPoint(ev.clientX - r.left, ev.clientY - r.top);
    dom.canvas.style.cursor = inside ? 'pointer' : 'default';
  }

  function onCanvasClick(ev) {
    if (!state.started) return;
    const r = dom.canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (!field.isGroundPoint(x, y)) return;
    field.plantAt(x, y);
    if (state.paused) field.advance(state.reduce ? 0.8 : 0.24);
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' && state.started && !state.reduce && state.paused) resumeScene();
  }

  function boot() {
    field = new window.TiandiV7Field(dom.canvas, { onEvent: onFieldEvent });
    dom.app.dataset.mode = field.layout.mode;
    dom.app.inert = true;
    dom.sproutBtn.disabled = true;
    dom.pauseBtn.disabled = true;
    syncSoundButton();
    syncPauseButton();
    showDefaultNote();
    dom.reduceNote.textContent = DATA.reducedNote;
    dom.reduceNote.hidden = !state.reduce;

    dom.startBtn.addEventListener('click', onFirstBegin);
    dom.sproutBtn.addEventListener('click', sproutByButton);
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

  window.addEventListener('load', function () { onResize(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__tiandi7 = {
    state: state,
    get field() { return field; },
    begin: function () { onFirstBegin(null); },
    sprout: sproutByButton,
    resume: resumeScene,
    getLayout: function () { return field ? field.layout : null; },
    getLives: function () { return field ? field.lives.slice() : []; }
  };
})();

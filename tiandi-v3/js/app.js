/*
 * 《观天地》 · 缘起 · 天地 v3 · 一息
 * 页面壳：入息、念白、换一物、声音、轻点鼓风。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V3_DATA;

  const $ = function (id) { return document.getElementById(id); };

  const dom = {
    app: $('app'),
    stage: $('stage'),
    canvas: $('field'),
    hint: $('hint'),
    quote: $('quote'),
    quoteText: $('quoteText'),
    srStatus: $('srStatus'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    nextBtn: $('nextBtn'),
    soundBtn: $('soundBtn')
  };

  const state = { started: false };

  let field = null;
  let hintTimer = 0;
  let quoteTimer = 0;
  let quoteToken = 0;
  let lastPointer = null;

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
    try { muted = localStorage.getItem('tiandi-v3-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.035, t + 5);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 330; lp.Q.value = 0.4;
      lp.connect(bus);

      [[55.0, 0.30], [82.41, 0.24], [110.0, 0.16], [146.83, 0.05]].forEach(function (pair) {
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
      nf.type = 'bandpass'; nf.frequency.value = 360; nf.Q.value = 0.35;
      const ng = ctx.createGain(); ng.gain.value = 0.014;
      src.connect(nf); nf.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.055;
      const lg = ctx.createGain(); lg.gain.value = 0.011;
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
        delay.delayTime.value = 0.43;
        const fb = ctx.createGain(); fb.gain.value = 0.27;
        const wet = ctx.createGain(); wet.gain.value = 0.17;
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
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        const v = Math.max(0.0002, 0.036 * level * p[1]);
        const d = Math.max(0.15, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + d + 0.06);
      });
    }

    function puff() {
      if (!ctx || !noise) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(540, t);
      f.frequency.exponentialRampToValueAtTime(850, t + 0.2);
      f.frequency.exponentialRampToValueAtTime(480, t + 0.65);
      f.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.033, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + 0.9);
    }

    return {
      ensure: ensure,
      introTone: function () {
        if (!ctx) return;
        bell(98.0, 0.52, 4.0, ctx.currentTime + 0.1);
        bell(146.83, 0.24, 3.2, ctx.currentTime + 0.55);
      },
      phaseTone: function (phase) {
        if (!ctx) return;
        const map = { void: 98.0, gather: 196.0, form: 293.66, release: 130.81, final: 110.0 };
        const f = map[phase] || 146.83;
        bell(f, phase === 'final' ? 0.42 : 0.26, phase === 'final' ? 4.6 : 3.0);
        if (phase === 'form') bell(f * 1.5, 0.1, 2.6, ctx.currentTime + 0.16);
      },
      pulseTone: puff,
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v3-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     念白
     ============================================================ */

  function linesFor(phase, mainId) {
    if (phase === 'void') return DATA.quotes.void;
    if (phase === 'gather') {
      // 花与种子先问「从哪里来」；果与我先说「依他而起」。
      return mainId === 'flower' || mainId === 'seed' ? DATA.quotes.gather : DATA.quotes.dependent;
    }
    if (phase === 'form') return mainId === 'self' ? DATA.quotes.self : DATA.quotes.form;
    if (phase === 'release') return DATA.quotes.release;
    if (phase === 'final') return DATA.quotes.final;
    return [];
  }

  function statusFor(info) {
    if (info.phase === 'void') return '虚。场中只有呼吸。';
    if (info.phase === 'final') return '我散尽了。';
    const form = info.mainId ? DATA.forms[info.mainId] : null;
    if (!form) return '';
    if (info.phase === 'gather') {
      return '众缘聚成' + form.name + '。它的缘是' + form.sources.map(function (s) { return DATA.beings[s].name; }).join('、') + '。';
    }
    if (info.phase === 'form') return form.name + '已成。';
    if (info.phase === 'release') return form.name + '散了，众缘也散了。';
    return '';
  }

  function showQuote(lines) {
    quoteToken++;
    const token = quoteToken;
    if (quoteTimer) window.clearTimeout(quoteTimer);
    dom.quote.classList.remove('is-on');
    if (!lines || !lines.length) return;
    quoteTimer = window.setTimeout(function () {
      if (token !== quoteToken) return;
      dom.quoteText.innerHTML = lines.map(esc).join('<br>');
      dom.quote.classList.add('is-on');
    }, 380);
  }

  function onPhase(info) {
    if (!state.started) return;
    const lines = linesFor(info.phase, info.mainId);
    showQuote(lines);
    dom.srStatus.textContent = [statusFor(info)].concat(lines || []).join(' ');
    Sound.phaseTone(info.phase);
  }

  /* ============================================================
     入场、换物、鼓风
     ============================================================ */

  function hideHint() {
    if (hintTimer) { window.clearTimeout(hintTimer); hintTimer = 0; }
    dom.hint.classList.remove('is-on');
  }

  function beginPlay(ev) {
    if (state.started) return;
    state.started = true;

    Sound.ensure();
    Sound.introTone();

    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1100);

    dom.nextBtn.disabled = false;
    if (field) field.beginSession();

    dom.hint.classList.add('is-on');
    hintTimer = window.setTimeout(hideHint, 16000);

    window.setTimeout(function () { dom.nextBtn.focus({ preventScroll: true }); }, 180);
  }

  function nextObject() {
    if (!state.started || !field) return;
    field.nextObject();
  }

  function localPoint(ev) {
    const r = dom.canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  dom.canvas.addEventListener('pointerdown', function (ev) {
    if (!state.started || !field) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    const p = localPoint(ev);
    field.pulseAt(p.x, p.y);
    Sound.pulseTone();
    hideHint();
    lastPointer = { id: ev.pointerId, x: p.x, y: p.y };
    if (ev.cancelable) ev.preventDefault();
  });

  dom.canvas.addEventListener('pointermove', function (ev) {
    if (!state.started || !field) return;
    const p = localPoint(ev);
    if (lastPointer && lastPointer.id === ev.pointerId) {
      const dx = Math.max(-28, Math.min(28, p.x - lastPointer.x));
      const dy = Math.max(-28, Math.min(28, p.y - lastPointer.y));
      if (dx || dy) field.stir(p.x, p.y, dx, dy);
    }
    lastPointer = { id: ev.pointerId, x: p.x, y: p.y };
  });

  dom.canvas.addEventListener('pointerleave', function () { lastPointer = null; });
  dom.canvas.addEventListener('pointercancel', function () { lastPointer = null; });

  dom.startBtn.addEventListener('click', function (e) {
    beginPlay(e);
  });

  dom.nextBtn.addEventListener('click', nextObject);

  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    if (!Sound.isMuted()) Sound.ensure();
  });

  /* ============================================================
     尺寸
     ============================================================ */

  function resize() {
    if (!field) return;
    field.resize();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(resize);
    ro.observe(dom.stage);
  }

  /* ============================================================
     启动
     ============================================================ */

  window.setTimeout(function () {
    if (!state.started) dom.startBtn.focus({ preventScroll: true });
  }, 80);

  if (window.TiandiV3Field) {
    field = new window.TiandiV3Field(dom.canvas, { onPhase: onPhase });
    resize();
  } else {
    dom.srStatus.textContent = '粒子场没有载入，请刷新试试。';
  }

  syncSoundButton();
  dom.nextBtn.disabled = true;
  document.body.classList.add('veil-open');
  dom.intro.setAttribute('aria-hidden', 'false');
  dom.app.inert = true;

  window.__tiandi3 = {
    state: state,
    begin: function () { beginPlay(null); },
    next: nextObject,
    getField: function () { return field; },
    quotes: DATA.quotes
  };
})();

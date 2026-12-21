/*
 * 观天地 · 缘起 · 天地 v5 · 群生
 * 页面壳：开场、念白、看一物、停 / 续、声音、减少动效、无障碍与调试把手。
 */
(function () {
  'use strict';

  const DATA = window.TIANDI_V5_DATA;

  const $ = function (id) { return document.getElementById(id); };
  const dom = {
    app: $('app'),
    stage: $('stage'),
    canvas: $('scene'),
    intro: $('intro'),
    startBtn: $('startBtn'),
    lookBtn: $('lookBtn'),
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
    reduce: !!(reduceMQ && reduceMQ.matches),
    selectedId: null,
    hoverId: null
  };

  /* ============================================================
     声：低鸣、风、与很轻的钟。没有音频文件。
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let ambientOn = false;
    let muted = false;
    let lastLifeTone = 0;
    try { muted = localStorage.getItem('tiandi-v5-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.026, t + 6);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 250; lp.Q.value = 0.4; lp.connect(bus);

      [[49.0, 0.3], [73.42, 0.22], [98.0, 0.1], [146.83, 0.035]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = p[0];
        o.detune.value = Math.random() * 4 - 2;
        const g = ctx.createGain(); g.gain.value = p[1];
        o.connect(g); g.connect(lp); o.start();
      });

      // wind: band-passed noise, breathing with a very slow LFO
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 210; bp.Q.value = 0.45;
      const wg = ctx.createGain(); wg.gain.value = 0.012;
      src.connect(bp); bp.connect(wg); wg.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.026;
      const lg = ctx.createGain(); lg.gain.value = 0.007;
      lfo.connect(lg); lg.connect(bus.gain); lfo.start();
    }

    function bell(freq, level, dur, when) {
      if (!ctx) return;
      const t0 = when == null ? ctx.currentTime : when;
      [[1, 1, 1], [2.01, 0.28, 0.62], [3.01, 0.11, 0.42], [4.14, 0.035, 0.3]].forEach(function (p) {
        const o = ctx.createOscillator();
        o.type = 'sine'; o.frequency.value = freq * p[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        const v = Math.max(0.0002, 0.025 * level * p[1]);
        const d = Math.max(0.2, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + d + 0.06);
      });
    }

    const KIND_FREQ = {
      moss: 196.0, grass: 220.0, flower: 261.63, tree: 293.66, mushroom: 246.94,
      fish: 174.61, butterfly: 329.63, bird: 392.0, deer: 146.83, human: 130.81
    };

    return {
      ensure: ensure,
      enterTone: function () {
        if (!ctx) return;
        bell(98.0, 0.46, 4.4, ctx.currentTime + 0.08);
        bell(146.83, 0.18, 3.2, ctx.currentTime + 0.48);
      },
      lifeTone: function (kind, type) {
        if (!ctx) return;
        const now = performance.now();
        if (now - lastLifeTone < 280) return;
        lastLifeTone = now;
        const f = KIND_FREQ[kind] || 220;
        if (type === 'born') bell(f * 1.12, 0.12, 2.1);
        else bell(f * 0.72, 0.1, 2.4);
      },
      selectTone: function (kind) {
        if (!ctx) return;
        const f = KIND_FREQ[kind] || 220;
        bell(f, 0.3, 3.0, ctx.currentTime + 0.02);
        bell(f * 1.5, 0.09, 2.0, ctx.currentTime + 0.3);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('tiandi-v5-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     念白
     ============================================================ */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function showDefaultNote() {
    dom.noteLabel.textContent = DATA.defaultNote.label;
    dom.noteText.textContent = DATA.defaultNote.text;
  }

  function showLifeNote(life) {
    const sp = DATA.species[life.kind];
    if (!sp) return;
    const needs = sp.needs.map(function (id) {
      const c = DATA.conditions[id] || { name: id, color: '#e2d3b7' };
      return '<span class="note-need" style="color:' + c.color + '">' + esc(c.name) + '</span>';
    }).join('<span class="note-dot"> · </span>');
    dom.noteLabel.innerHTML = '<span class="note-name">' + esc(sp.name) + '</span> ' + needs;
    dom.noteText.textContent = sp.note;
  }

  /* ============================================================
     场与交互
     ============================================================ */

  let field = null;

  function syncPauseButton() {
    if (state.reduce) {
      dom.pauseBtn.textContent = '移一息';
      dom.pauseBtn.setAttribute('aria-label', '动效已减，按一下向前移一息');
      dom.pauseBtn.removeAttribute('aria-pressed');
    } else {
      dom.pauseBtn.textContent = state.paused ? '续' : '停';
      dom.pauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
      dom.pauseBtn.setAttribute('aria-label', state.paused ? '继续群生' : '停一息，看一物');
    }
  }

  function clearSelection() {
    state.selectedId = null;
    state.hoverId = null;
    if (field) { field.setSelected(null); field.setHover(null); }
  }

  function selectLife(id) {
    if (!field) return;
    const life = field.getLife(id);
    if (!life) return;
    state.selectedId = id;
    state.hoverId = null;
    field.setSelected(id);
    field.setHover(null);
    state.paused = true;
    field.setPaused(true);
    syncPauseButton();
    showLifeNote(life);
    Sound.selectTone(life.kind);
  }

  function resumeFromSelection() {
    clearSelection();
    if (!state.reduce) {
      state.paused = false;
      field.setPaused(false);
    }
    syncPauseButton();
    showDefaultNote();
  }

  function pickable() {
    if (!field) return [];
    return field.getLives()
      .filter(function (l) { return l.alpha > 0.14; })
      .sort(function (a, b) { return a.x - b.x; });
  }

  function lookOne() {
    const list = pickable();
    if (!list.length) return;
    let idx = list.findIndex(function (l) { return l.id === state.selectedId; });
    idx = (idx + 1) % list.length;
    selectLife(list[idx].id);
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
    dom.lookBtn.disabled = false;
    dom.pauseBtn.disabled = false;
    dom.reduceNote.hidden = !state.reduce;
    syncPauseButton();
    showDefaultNote();

    window.setTimeout(function () {
      if (byKeyboard) {
        dom.lookBtn.focus({ preventScroll: true });
      } else if (document.activeElement === dom.startBtn) {
        dom.startBtn.blur();
      }
    }, 220);
  }

  function onFieldEvent(type, life) {
    if (!state.started) return;
    Sound.lifeTone(life.kind, type);
    if (type === 'died' && state.selectedId === life.id) {
      state.selectedId = null;
      field.setSelected(null);
      showDefaultNote();
      if (!state.reduce) {
        state.paused = false;
        field.setPaused(false);
      }
      syncPauseButton();
    }
  }

  function onFieldReset() {
    clearSelection();
    showDefaultNote();
    if (!state.reduce) {
      state.paused = false;
      field.setPaused(false);
    }
    syncPauseButton();
  }

  function onResize() {
    if (!field) return;
    field.resize();
    dom.app.dataset.mode = field.layout.mode;
  }

  /* —————————— 指针 / 键盘 —————————— */

  function canvasPoint(ev) {
    const r = dom.canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  function onPointerMove(ev) {
    if (!state.started) return;
    const p = canvasPoint(ev);
    const hit = field.hitTest(p.x, p.y);
    const id = hit ? hit.id : null;
    if (id !== state.hoverId) {
      state.hoverId = id;
      field.setHover(id);
    }
  }

  function onCanvasClick(ev) {
    if (!state.started) return;
    const p = canvasPoint(ev);
    const hit = field.hitTest(p.x, p.y);
    if (hit) {
      selectLife(hit.id);
    } else if (state.selectedId != null) {
      resumeFromSelection();
    }
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' && state.started) {
      if (state.selectedId != null || (state.paused && !state.reduce)) {
        resumeFromSelection();
      } else if (state.reduce && state.selectedId != null) {
        resumeFromSelection();
      }
    }
  }

  /* ============================================================
     启动
     ============================================================ */

  function boot() {
    field = new window.TiandiV5Field(dom.canvas, {
      onEvent: onFieldEvent,
      onReset: onFieldReset
    });
    dom.app.dataset.mode = field.layout.mode;
    dom.app.inert = true;
    dom.lookBtn.disabled = true;
    dom.pauseBtn.disabled = true;
    syncSoundButton();
    syncPauseButton();
    showDefaultNote();
    dom.reduceNote.textContent = DATA.reducedNote;
    dom.reduceNote.hidden = !state.reduce;

    dom.canvas.addEventListener('pointermove', onPointerMove);
    dom.canvas.addEventListener('pointerleave', function () {
      state.hoverId = null;
      field.setHover(null);
    });
    dom.canvas.addEventListener('click', onCanvasClick);
    dom.startBtn.addEventListener('click', onFirstBegin);
    dom.lookBtn.addEventListener('click', lookOne);
    dom.soundBtn.addEventListener('click', function () {
      Sound.setMuted(!Sound.isMuted());
    });
    dom.pauseBtn.addEventListener('click', function () {
      if (!state.started) return;
      if (state.reduce) {
        field.advance(1.5);
        if (state.selectedId != null && !field.getLife(state.selectedId)) {
          state.selectedId = null;
          field.setSelected(null);
          showDefaultNote();
        }
        return;
      }
      if (state.paused) resumeFromSelection();
      else {
        state.paused = true;
        field.setPaused(true);
        syncPauseButton();
      }
    });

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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 调试 / 验证把手 */
  window.__tiandi5 = {
    state: state,
    get field() { return field; },
    begin: function () { onFirstBegin(null); },
    look: lookOne,
    resume: resumeFromSelection,
    getLayout: function () { return field ? field.layout : null; },
    getLives: function () { return field ? field.getLives() : []; }
  };
})();

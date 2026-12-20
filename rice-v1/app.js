/*
 * 《照见一粒米》 · app
 * 按住 = 照见；轻点一个缘 = 走进去。
 */
(function () {
  'use strict';

  const DATA = window.RICE_DATA;
  const ART = window.RICE_ART;
  const ORDER = DATA.order;
  const NODES = DATA.nodes;
  const START = DATA.start;
  const HOLD_TOTAL = 3600; // ms：把一处的缘全部照见，需要静心按住这么久

  const $ = (id) => document.getElementById(id);
  const dom = {
    app: $('app'), stage: $('stage'), look: $('look'), centerArt: $('centerArt'),
    centerName: $('centerName'), orbit: $('orbit'), threads: $('threads'),
    ringFill: $('ringFill'), hint: $('hint'), caption: $('caption'),
    line: $('line'), insight: $('insight'), roster: $('roster'),
    intro: $('intro'), introArt: $('introArt'), startBtn: $('startBtn'),
    finale: $('finale'), finaleArt: $('finaleArt'), stayBtn: $('stayBtn'),
    restartBtn: $('restartBtn'), webBtn: $('webBtn'), soundBtn: $('soundBtn'),
    brand: $('brand'), dust: $('dust')
  };

  const NS = 'http://www.w3.org/2000/svg';

  const STATE = {
    current: null,
    visited: new Set(),
    complete: new Set(),
    holdMs: new Map(),
    holding: false,
    inFinale: false,
    unlocked: false,
    finaleTimer: 0,
    focusTimer: 0,
    introClosed: false
  };

  let holdRaf = 0;
  let holdLast = 0;

  /** 当前这一处的星图：中心点、每个缘的位置、半径等 */
  let layoutInfo = { center: { x: 0, y: 0 }, geo: [], boxes: [], sat: 70, lookW: 150 };
  const threadPaths = new Map();

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ============================================================
     声
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let ambientOn = false;
    let noise = null;
    let muted = false;
    try { muted = localStorage.getItem('rice-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.055, t + 4);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      lp.Q.value = 0.4;
      lp.connect(bus);

      [[65.41, 0.5], [98.0, 0.24], [130.81, 0.18]].forEach(function (pair) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        g.gain.value = pair[1];
        o.connect(g); g.connect(lp); o.start();
      });

      // 一点空气的声音
      const src = ctx.createBufferSource();
      src.buffer = makeNoise();
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 340; nf.Q.value = 0.45;
      const ng = ctx.createGain(); ng.gain.value = 0.014;
      src.connect(nf); nf.connect(ng); ng.connect(bus); src.start();

      // 很慢的呼吸
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045;
      const lg = ctx.createGain();
      lg.gain.value = 0.012;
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

        // 一点空谷的回声
        const delay = ctx.createDelay(1.2);
        delay.delayTime.value = 0.42;
        const fb = ctx.createGain(); fb.gain.value = 0.28;
        const wet = ctx.createGain(); wet.gain.value = 0.2;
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
        const v = Math.max(0.0002, 0.05 * level * p[1]);
        const d = Math.max(0.15, dur * p[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(master);
        o.start(t0);
        o.stop(t0 + d + 0.06);
      });
    }

    function brush() {
      if (!ctx || !noise) return;
      try {
        const t = ctx.currentTime + 0.01;
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.Q.value = 0.8;
        f.frequency.setValueAtTime(1150, t);
        f.frequency.exponentialRampToValueAtTime(520, t + 0.32);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.022, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t, Math.random() * 2, 0.4);
      } catch (e) { /* ignore */ }
    }

    return {
      ensure: ensure,
      brush: brush,
      chime: function (freq, level) { bell(freq || 440, level == null ? 0.55 : level, 2.6); },
      complete: function (freq) {
        if (!ctx) return;
        const now = ctx.currentTime;
        bell((freq || 440) * 0.5, 0.62, 3.4, now);
        bell(freq || 440, 0.48, 2.8, now + 0.12);
      },
      finale: function () {
        if (!ctx) return;
        const now = ctx.currentTime + 0.15;
        ORDER.forEach(function (id, i) {
          bell(DATA.tones[id], 0.42, 4.6, now + i * 0.085);
        });
      },
      enter: function () {
        if (!ctx) return;
        bell(DATA.tones.rice, 0.55, 3.2, ctx.currentTime + 0.1);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('rice-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     尘（非常轻的浮动尘埃）
     ============================================================ */

  const Dust = (function () {
    const cv = dom.dust;
    const c = cv.getContext ? cv.getContext('2d') : null;
    if (!c) return { resize: function () {} };
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, parts = [], raf = 0, last = 0;

    function seed() {
      const count = Math.round(clamp((w * h) / 42000, 14, 40));
      parts = [];
      for (let i = 0; i < count; i++) {
        parts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.55 + Math.random() * 1.5,
          vy: 3 + Math.random() * 11,
          amp: 2 + Math.random() * 7,
          sp: 0.12 + Math.random() * 0.28,
          ph: Math.random() * Math.PI * 2,
          a: 0.06 + Math.random() * 0.13
        });
      }
    }

    function paint(t) {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (t != null) {
          p.y -= p.vy * 0.016;
          p.x += Math.sin(t * p.sp + p.ph) * p.amp * 0.016;
          if (p.y < -8) { p.y = h + 8; p.x = Math.random() * w; }
          if (p.x < -8) p.x = w + 8;
          if (p.x > w + 8) p.x = -8;
        }
        const alpha = p.a * (t == null ? 1 : 0.6 + 0.4 * Math.sin(t * 0.5 + p.ph));
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fillStyle = 'rgba(118, 88, 48, ' + alpha.toFixed(3) + ')';
        c.fill();
      }
    }

    function loop(now) {
      const t = now * 0.001;
      const dt = Math.min(0.05, (now - last) * 0.001 || 0.016);
      last = now;
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.y -= p.vy * dt;
        p.x += Math.sin(t * p.sp + p.ph) * p.amp * dt;
        if (p.y < -8) { p.y = h + 8; p.x = Math.random() * w; }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        const alpha = p.a * (0.6 + 0.4 * Math.sin(t * 0.5 + p.ph));
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fillStyle = 'rgba(118, 88, 48, ' + alpha.toFixed(3) + ')';
        c.fill();
      }
      raf = requestAnimationFrame(loop);
    }

    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (reduce) paint(null);
    }

    resize();
    if (!reduce) raf = requestAnimationFrame(loop);

    document.addEventListener('visibilitychange', function () {
      if (reduce) return;
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    });

    return { resize: resize };
  })();

  /* ============================================================
     照见的进度
     ============================================================ */

  function threshold(k, n) {
    if (n <= 1) return HOLD_TOTAL;
    if (k === n - 1) return HOLD_TOTAL;
    return HOLD_TOTAL * (0.10 + 0.90 * (k / (n - 1)));
  }

  function revealedCount(id) {
    const ms = STATE.holdMs.get(id) || 0;
    const n = NODES[id].links.length;
    let c = 0;
    for (let k = 0; k < n; k++) if (ms + 0.5 >= threshold(k, n)) c++;
    return c;
  }

  /* ============================================================
     版面：把缘放在椭圆轨道上
     ============================================================ */

  function measureSat() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--sat');
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 70;
  }

  function layout() {
    const items = dom.orbit.children;
    const n = items.length;
    if (!n) { layoutInfo.geo = []; return; }
    const w = dom.stage.clientWidth, h = dom.stage.clientHeight;
    if (!w || !h) { layoutInfo.geo = []; return; }

    const sr = dom.stage.getBoundingClientRect();
    const lr = dom.look.getBoundingClientRect();
    const c = { x: lr.left - sr.left + lr.width / 2, y: lr.top - sr.top + lr.height / 2 };
    const sat = measureSat();
    const compact = w < 700;
    let rx = Math.min(w * 0.34, w / 2 - sat / 2 - (compact ? 30 : 60), 470);
    let ry = Math.min(h / 2 - sat / 2 - (compact ? 44 : 48) - 12, 300);
    rx = Math.max(62, rx);
    ry = Math.max(56, ry);

    // 轨道上的位置由节点数决定；从正上方开始，按顺时针匀分。
    const geo = [];
    const boxes = [];
    // 偶数个缘时把轨道转半步：不让哪一个正落在"名字"的下方。
    const offset = (n % 2 === 0) ? Math.PI / n : 0;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + offset + (i * Math.PI * 2) / n;
      const p = { x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry };
      geo.push(p);
      const item = items[i];
      item.style.left = p.x.toFixed(1) + 'px';
      item.style.top = p.y.toFixed(1) + 'px';
      // 图标居中对齐在 p；名字与"缘"的短语向下延伸。
      // 用 offsetWidth/Height（不受缩放影响）算出一个带 5px 呼吸的包围盒。
      const hw = item.offsetWidth / 2 + 5;
      boxes.push({
        x0: p.x - hw, x1: p.x + hw,
        y0: p.y - sat / 2 - 5, y1: p.y - sat / 2 + item.offsetHeight + 5
      });
    }
    layoutInfo = { center: c, geo: geo, boxes: boxes, sat: sat, lookW: lr.width };
    threadPaths.forEach(function (path, i) {
      const d = pathFor(i);
      if (d) path.setAttribute('d', d);
    });
  }

  function pathFor(i) {
    const p = layoutInfo.geo[i];
    const box = layoutInfo.boxes[i];
    if (!p || !box) return '';
    const c = layoutInfo.center;
    const dx = p.x - c.x, dy = p.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const r0 = layoutInfo.lookW * 0.5 + 10;

    // 射线碰到这个小存在的包围盒时，缘的线就停下，不穿过它的名字。
    const t = rayEntry(c, dx, dy, box);
    if (t === null) return '';
    const reach = t * len;
    if (reach < r0 + 10) return '';

    const sx = c.x + ux * r0, sy = c.y + uy * r0;
    const ex = c.x + dx * t, ey = c.y + dy * t;
    const mx = (sx + ex) / 2, my = (sy + ey) / 2;
    const bow = Math.min(22, (reach - r0) * 0.12) * (i % 2 ? 1 : -1);
    const qx = mx + (-uy) * bow, qy = my + ux * bow;
    return 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) +
           ' Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) +
           ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
  }

  function rayEntry(c, dx, dy, box) {
    let tmin = 0, tmax = 1;
    if (Math.abs(dx) < 0.001) {
      if (c.x < box.x0 || c.x > box.x1) return null;
    } else {
      let t1 = (box.x0 - c.x) / dx, t2 = (box.x1 - c.x) / dx;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    }
    if (Math.abs(dy) < 0.001) {
      if (c.y < box.y0 || c.y > box.y1) return null;
    } else {
      let t1 = (box.y0 - c.y) / dy, t2 = (box.y1 - c.y) / dy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    }
    if (tmin > tmax) return null;
    return tmin;
  }

  function ensureThread(i) {
    if (threadPaths.has(i)) return;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', 'thread-line');
    path.setAttribute('pathLength', '1');
    const d = pathFor(i);
    if (d) path.setAttribute('d', d);
    path.style.transitionDelay = Math.min(i * 40, 180) + 'ms';
    dom.threads.appendChild(path);
    threadPaths.set(i, path);
    // 下一帧再让墨线描出来
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { path.classList.add('on'); });
    });
  }

  /* ============================================================
     画这一处
     ============================================================ */

  function setCaption(id, animate) {
    const node = NODES[id];
    const ins = STATE.complete.has(id);
    dom.line.textContent = node.line;
    dom.insight.textContent = node.insight;
    dom.caption.classList.toggle('is-insight', ins);
    if (animate) {
      const el = ins ? dom.insight : dom.line;
      if (el.animate) {
        el.animate(
          [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 750, easing: 'ease-out' }
        );
      }
    }
  }

  function setLookState(id) {
    const node = NODES[id];
    const done = STATE.complete.has(id);
    dom.look.dataset.complete = done ? 'true' : 'false';
    dom.look.setAttribute('aria-label', done
      ? node.char + '，它的缘已经照见。'
      : '按住，慢慢照见' + node.char + '的缘。');
    dom.ringFill.style.strokeDashoffset = String(100 - Math.min(1, (STATE.holdMs.get(id) || 0) / HOLD_TOTAL) * 100);
    dom.look.dataset.partial = (!done && (STATE.holdMs.get(id) || 0) > 0) ? 'true' : 'false';
  }

  function renderRoster() {
    dom.roster.innerHTML = '';
    const label = document.createElement('span');
    label.className = 'roster-label';
    label.textContent = '因缘谱';
    dom.roster.appendChild(label);

    ORDER.forEach(function (id) {
      if (STATE.visited.has(id)) {
        const b = document.createElement('button');
        b.type = 'button';
        const current = STATE.current === id;
        const done = STATE.complete.has(id);
        b.className = 'pearl is-visited' + (current ? ' is-current' : '') + (done ? ' is-done' : '');
        b.dataset.id = id;
        b.textContent = NODES[id].char;
        const stateText = done ? '' : '，还可以再看深一点';
        b.setAttribute('aria-label', current
          ? NODES[id].char + '，当前' + stateText
          : '回到' + NODES[id].char + stateText);
        if (current) b.setAttribute('aria-current', 'true');
        dom.roster.appendChild(b);
      } else {
        const s = document.createElement('span');
        s.className = 'pearl is-empty';
        s.setAttribute('aria-hidden', 'true');
        dom.roster.appendChild(s);
      }
    });
    dom.roster.setAttribute('aria-label', '因缘谱，已照见 ' + STATE.complete.size + ' / ' + ORDER.length);
  }

  function updateHint() {
    let text = '';
    if (!STATE.inFinale && STATE.current) {
      const id = STATE.current;
      if (!STATE.complete.has(id)) {
        if (STATE.holding) text = '慢慢照见……';
        else text = (STATE.holdMs.get(id) || 0) > 0 ? '按住 · 继续照见' : '按住 · 慢慢照见';
      } else if (STATE.complete.size < ORDER.length) {
        text = '轻点一个缘，看进去';
      }
    }
    if (dom.hint.textContent !== text) dom.hint.textContent = text;
    dom.hint.classList.toggle('is-empty', !text);
    dom.hint.classList.toggle('is-looking', STATE.holding);
  }

  function updateRing() {
    if (!STATE.current) return;
    const id = STATE.current;
    const p = STATE.complete.has(id) ? 1 : Math.min(1, (STATE.holdMs.get(id) || 0) / HOLD_TOTAL);
    dom.ringFill.style.strokeDashoffset = String(100 - p * 100);
    dom.look.dataset.partial = (!STATE.complete.has(id) && p > 0) ? 'true' : 'false';
  }

  function syncRevealed(opts) {
    opts = opts || {};
    const id = STATE.current;
    if (!id) return;
    const target = revealedCount(id);
    const items = dom.orbit.children;
    for (let i = 0; i < target && i < items.length; i++) {
      const b = items[i];
      if (b.classList.contains('on')) continue;
      b.classList.add('on');
      b.tabIndex = 0;
      b.removeAttribute('aria-hidden');
      ensureThread(i);
      if (!opts.quiet) {
        const to = b.dataset.to;
        Sound.chime(DATA.tones[to], 0.5 + i * 0.03);
        const ic = b.querySelector('.sat-icon');
        if (ic && ic.animate) {
          ic.animate(
            [{ transform: 'scale(0.86)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
            { duration: 760, easing: 'ease-out' }
          );
        }
      }
    }
    updateRing();
    updateHint();
  }

  function renderNode(id, from) {
    const node = NODES[id];
    dom.centerArt.innerHTML = ART(id);
    dom.centerName.textContent = node.char;

    dom.caption.classList.remove('is-insight');
    setCaption(id, false);

    // 先清掉旧的缘与线
    dom.orbit.innerHTML = '';
    dom.threads.innerHTML = '';
    threadPaths.clear();
    layoutInfo.geo = [];

    node.links.forEach(function (link, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'orbit-node';
      b.dataset.to = link.to;
      b.dataset.i = String(i);
      b.innerHTML =
        '<span class="sat-icon">' + ART(link.to) + '</span>' +
        '<span class="sat-name">' + NODES[link.to].char + '</span>' +
        '<span class="sat-rel">' + link.rel + '</span>';
      b.setAttribute('aria-label', NODES[link.to].char + '，' + link.rel + '。照见它');
      b.tabIndex = -1;
      b.setAttribute('aria-hidden', 'true');
      dom.orbit.appendChild(b);
    });

    setLookState(id);
    updateRing();
    // 等 DOM 落定，量一次版面，再把已经照见过的缘显出来
    requestAnimationFrame(function () {
      if (STATE.current !== id) return;
      layout();
      syncRevealed({ quiet: true });
      if (from) setCaption(id, true);
    });
    updateHint();
    renderRoster();

    if (from && dom.centerArt.animate) {
      dom.centerArt.animate(
        [{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: 850, easing: 'cubic-bezier(.22,.8,.24,1)' }
      );
      dom.centerName.animate(
        [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 700, easing: 'ease-out' }
      );
    }
  }

  /* ============================================================
     按住 · 照见
     ============================================================ */

  function completeCurrent() {
    const id = STATE.current;
    if (!id || STATE.complete.has(id)) return;
    STATE.holdMs.set(id, HOLD_TOTAL);
    STATE.complete.add(id);
    endHold();
    setLookState(id);
    updateRing();
    setCaption(id, true);
    updateHint();
    renderRoster();
    Sound.complete(DATA.tones[id]);

    if (STATE.complete.size === ORDER.length) {
      STATE.unlocked = true;
      clearTimeout(STATE.finaleTimer);
      STATE.finaleTimer = window.setTimeout(function () {
        if (STATE.complete.size === ORDER.length) openFinale();
      }, 1700);
    }
  }

  function holdTick(now) {
    if (!STATE.holding) return;
    const id = STATE.current;
    if (!id || STATE.complete.has(id)) { endHold(); return; }
    const dt = clamp(now - holdLast, 0, 80);
    holdLast = now;
    let ms = (STATE.holdMs.get(id) || 0) + dt;
    if (ms >= HOLD_TOTAL) ms = HOLD_TOTAL;
    STATE.holdMs.set(id, ms);
    syncRevealed();
    if (ms >= HOLD_TOTAL) {
      completeCurrent();
      return;
    }
    holdRaf = requestAnimationFrame(holdTick);
  }

  function beginHold() {
    if (STATE.holding || STATE.inFinale || !STATE.current) return;
    if (STATE.complete.has(STATE.current)) return;
    Sound.ensure();
    STATE.holding = true;
    dom.app.classList.add('holding');
    holdLast = performance.now();
    updateHint();
    holdRaf = requestAnimationFrame(holdTick);
  }

  function endHold() {
    if (!STATE.holding) return;
    STATE.holding = false;
    cancelAnimationFrame(holdRaf);
    dom.app.classList.remove('holding');
    updateHint();
    updateRing();
  }

  /* ============================================================
     走进去
     ============================================================ */

  function goTo(id, opts) {
    opts = opts || {};
    if (!NODES[id] || STATE.inFinale) return;
    if (STATE.current === id) return;
    endHold();
    const from = STATE.current;
    STATE.current = id;
    STATE.visited.add(id);
    renderNode(id, from);
    Sound.brush();
    if (opts.focus) {
      window.setTimeout(function () {
        if (STATE.current === id && !STATE.inFinale) dom.look.focus({ preventScroll: true });
      }, 80);
    }
  }

  /* ============================================================
     一即一切：结尾的因缘网
     ============================================================ */

  const FINALE_POS = {
    rice: { x: 300, y: 392 },
    sun: { x: 300, y: 186 },
    cloud: { x: 364, y: 216 },
    rain: { x: 407, y: 302 },
    water: { x: 417, y: 419 },
    farmer: { x: 389, y: 524 },
    soil: { x: 333, y: 587 },
    seed: { x: 267, y: 587 },
    time: { x: 211, y: 524 },
    wind: { x: 183, y: 419 },
    stalk: { x: 193, y: 302 },
    you: { x: 236, y: 216 }
  };

  function buildFinaleSVG() {
    const edges = [];
    const seen = new Set();
    let k = 0;
    ORDER.forEach(function (a) {
      NODES[a].links.forEach(function (l) {
        const b = l.to;
        const key = a < b ? a + '|' + b : b + '|' + a;
        if (seen.has(key)) return;
        seen.add(key);
        const pa = FINALE_POS[a], pb = FINALE_POS[b];
        edges.push('<line class="fv-edge" x1="' + pa.x + '" y1="' + pa.y + '" x2="' + pb.x + '" y2="' + pb.y +
          '" pathLength="1" style="--i:' + (k++) + '"></line>');
      });
    });

    const nodes = ORDER.map(function (id, i) {
      const p = FINALE_POS[id];
      const center = id === 'rice';
      return '<g class="fv-node' + (center ? ' is-center' : '') + '" style="--i:' + (ORDER.length - 1 - i) + '">' +
        '<circle class="fv-disc" cx="' + p.x + '" cy="' + p.y + '" r="' + (center ? 36 : 24) + '"></circle>' +
        '<text class="fv-char" x="' + p.x + '" y="' + (p.y + 1) + '" text-anchor="middle" dominant-baseline="central">' +
        NODES[id].char + '</text></g>';
    }).join('');

    return '<svg viewBox="0 0 600 760" aria-hidden="true" focusable="false">' +
      '<defs><radialGradient id="fvHaloGrad" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#f0c983" stop-opacity=".42"></stop>' +
      '<stop offset="100%" stop-color="#f0c983" stop-opacity="0"></stop>' +
      '</radialGradient></defs>' +
      '<circle class="fv-halo" cx="300" cy="388" r="190" fill="url(#fvHaloGrad)"></circle>' +
      '<path class="fv-grain" pathLength="1" d="M300 32 C398 126 474 250 468 388 C462 532 395 654 300 720 C205 654 138 532 132 388 C126 250 202 126 300 32 Z"></path>' +
      '<g class="fv-edges">' + edges.join('') + '</g>' +
      '<g class="fv-nodes">' + nodes + '</g>' +
      '</svg>';
  }

  function openFinale() {
    if (STATE.inFinale) return;
    endHold();
    STATE.inFinale = true;
    dom.app.inert = true;
    clearTimeout(STATE.finaleTimer);
    dom.finaleArt.innerHTML = buildFinaleSVG();
    dom.finale.classList.remove('is-open');
    void dom.finale.offsetWidth;
    dom.finale.setAttribute('aria-hidden', 'false');
    document.body.classList.add('veil-open');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (STATE.inFinale) dom.finale.classList.add('is-open');
      });
    });
    Sound.finale();
    clearTimeout(STATE.focusTimer);
    STATE.focusTimer = window.setTimeout(function () {
      if (STATE.inFinale) dom.stayBtn.focus({ preventScroll: true });
    }, 2600);
    updateHint();
  }

  function closeFinale() {
    if (!STATE.inFinale) return;
    STATE.inFinale = false;
    dom.app.inert = false;
    clearTimeout(STATE.focusTimer);
    dom.finale.classList.remove('is-open');
    dom.finale.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    dom.webBtn.hidden = !STATE.unlocked;
    dom.look.focus({ preventScroll: true });
    updateHint();
  }

  function resetState() {
    clearTimeout(STATE.finaleTimer);
    clearTimeout(STATE.focusTimer);
    endHold();
    STATE.current = null;
    STATE.visited = new Set();
    STATE.complete = new Set();
    STATE.holdMs = new Map();
    STATE.inFinale = false;
    STATE.unlocked = false;
    dom.app.inert = false;
    dom.finale.classList.remove('is-open');
    dom.finale.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    dom.webBtn.hidden = true;
    dom.finaleArt.innerHTML = '';
  }

  function restart() {
    resetState();
    goTo(START, { focus: true });
  }

  /* ============================================================
     开场
     ============================================================ */

  function closeIntro() {
    if (STATE.introClosed) return;
    STATE.introClosed = true;
    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1000);
    window.setTimeout(function () { dom.look.focus({ preventScroll: true }); }, 120);
    layout();
  }

  dom.startBtn.addEventListener('click', function () {
    Sound.ensure();
    Sound.enter();
    closeIntro();
  });

  /* ============================================================
     事件
     ============================================================ */

  // 按住中心：照见它的缘
  dom.look.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!STATE.introClosed) return;
    e.preventDefault();
    try { dom.look.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    beginHold();
  });
  window.addEventListener('pointerup', function () { if (STATE.holding) endHold(); });
  window.addEventListener('pointercancel', function () { if (STATE.holding) endHold(); });
  window.addEventListener('blur', function () { if (STATE.holding) endHold(); });
  dom.look.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // 键盘：按住空格或回车
  dom.look.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat) { e.preventDefault(); return; }
    e.preventDefault();
    beginHold();
  });
  dom.look.addEventListener('keyup', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    endHold();
  });
  dom.look.addEventListener('blur', function () { if (STATE.holding) endHold(); });

  // 读屏软件或辅助设备只会"点击"而不会按住：让它自己慢慢照见。
  dom.look.addEventListener('click', function (e) {
    if (e.detail === 0 && !STATE.holding && STATE.introClosed) {
      Sound.ensure();
      beginHold();
    }
  });

  // 点一个缘，走进去
  dom.orbit.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.orbit-node') : null;
    if (!b || !b.classList.contains('on')) return;
    e.preventDefault();
    endHold();
    goTo(b.dataset.to, { focus: e.detail === 0 });
  });

  // 因缘谱：可以走回已经照见过的地方
  dom.roster.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('button[data-id]') : null;
    if (!b) return;
    if (b.dataset.id === STATE.current) return;
    goTo(b.dataset.id, { focus: true });
  });

  dom.brand.addEventListener('click', function () {
    if (STATE.inFinale) return;
    if (STATE.current !== START) goTo(START, { focus: true });
  });

  dom.soundBtn.addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    if (!Sound.isMuted()) Sound.ensure();
  });

  dom.webBtn.addEventListener('click', function () {
    if (STATE.complete.size === ORDER.length) openFinale();
  });

  dom.stayBtn.addEventListener('click', function () {
    closeFinale();
    if (STATE.current !== START) goTo(START, { focus: true });
  });
  dom.restartBtn.addEventListener('click', function () { restart(); });

  // 把窗口调整成别的样子
  let resizeRaf = 0;
  function requestResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      Dust.resize();
      layout();
    });
  }
  window.addEventListener('resize', requestResize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(function () { layout(); });
    ro.observe(dom.stage);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) endHold();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (STATE.inFinale) closeFinale();
    }
  });

  // 测试 / 调试用的小把手（不影响游玩）
  window.__rice = {
    state: STATE,
    goTo: goTo,
    revealAll: function () {
      // 把当前这一处直接照见完（只在调试时用）
      if (!STATE.current) return;
      STATE.holdMs.set(STATE.current, HOLD_TOTAL);
      STATE.complete.add(STATE.current);
      setLookState(STATE.current);
      updateRing();
      syncRevealed();
      setCaption(STATE.current, true);
      updateHint();
      renderRoster();
      if (STATE.complete.size === ORDER.length) {
        STATE.unlocked = true;
        clearTimeout(STATE.finaleTimer);
        STATE.finaleTimer = window.setTimeout(function () { openFinale(); }, 250);
      }
    },
    openFinale: openFinale,
    closeFinale: closeFinale,
    restart: restart,
    layout: layout
  };

  /* ============================================================
     开始
     ============================================================ */

  dom.introArt.innerHTML = ART('rice');
  syncSoundButton();
  document.body.classList.add('veil-open');
  dom.intro.setAttribute('aria-hidden', 'false');
  dom.app.inert = true;

  STATE.current = START;
  STATE.visited.add(START);
  STATE.holdMs.set(START, 0);
  renderNode(START, null);

  // 让字体到位后再量一次
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (!STATE.inFinale) layout(); });
  }
})();

/*
 * 《照见一张桌》 · 缘起 · 桌 v1
 * ------------------------------------------------------------
 * 页面壳子：文字、按钮、照见进度、因缘谱、开场与结尾。
 * 场景与图形在 js/scene.js（Phaser）；这里只负责和它对齐坐标。
 */
(function () {
  'use strict';

  const DATA = window.TABLE_DATA;
  const ORDER = DATA.order;
  const NODES = DATA.nodes;
  const START = DATA.start;
  const HOLD_TOTAL = 3600; // ms：把一处的缘全部照见，需要静心按住这么久

  const $ = (id) => document.getElementById(id);
  const dom = {
    app: $('app'), stage: $('stage'), sceneEl: $('scene'), tokens: $('tokens'),
    look: $('look'), centerName: $('centerName'), ringFill: $('ringFill'),
    hint: $('hint'), caption: $('caption'), line: $('line'), insight: $('insight'),
    roster: $('roster'), intro: $('intro'), startBtn: $('startBtn'),
    finale: $('finale'), finaleArt: $('finaleArt'), stayBtn: $('stayBtn'),
    restartBtn: $('restartBtn'), webBtn: $('webBtn'), soundBtn: $('soundBtn'),
    brand: $('brand')
  };

  const STATE = {
    current: null,
    visited: new Set(),
    complete: new Set(),
    holdMs: new Map(),
    holding: false,
    inFinale: false,
    unlocked: false,
    introClosed: false,
    finaleTimer: 0,
    focusTimer: 0
  };

  let holdRaf = 0;
  let holdLast = 0;
  let game = null;
  let scene = null;
  let sceneReady = false;
  let pendingStart = false;
  let layoutRaf = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function measureVar(name) {
    // 自定义属性的 getPropertyValue 可能还是 clamp(...) 的原文，不会化成 px。
    // 所以挂一个看不见的 1px 探针，让浏览器真的把它算出来。
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;height:1px;width:var(' + name + ');';
    document.body.appendChild(probe);
    const v = probe.getBoundingClientRect().width;
    probe.remove();
    return Number.isFinite(v) ? v : 0;
  }

  /* ============================================================
     声 · Web Audio 合成，无音频文件
     ============================================================ */

  const Sound = (function () {
    let ctx = null;
    let master = null;
    let ambientOn = false;
    let noise = null;
    let muted = false;
    try { muted = localStorage.getItem('table-v1-sound') === 'off'; } catch (e) { /* ignore */ }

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
      bus.gain.exponentialRampToValueAtTime(0.052, t + 4);
      bus.connect(master);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      lp.Q.value = 0.4;
      lp.connect(bus);

      [[73.42, 0.36], [98.0, 0.28], [146.83, 0.2], [196.0, 0.08]].forEach(function (pair) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        o.detune.value = Math.random() * 5 - 2.5;
        const g = ctx.createGain();
        g.gain.value = pair[1];
        o.connect(g); g.connect(lp); o.start();
      });

      const src = ctx.createBufferSource();
      src.buffer = makeNoise();
      src.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 340; nf.Q.value = 0.45;
      const ng = ctx.createGain(); ng.gain.value = 0.012;
      src.connect(nf); nf.connect(ng); ng.connect(bus); src.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045;
      const lg = ctx.createGain();
      lg.gain.value = 0.011;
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
        g.gain.exponentialRampToValueAtTime(0.02, t + 0.04);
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
        bell((freq || 440) * 0.5, 0.6, 3.4, now);
        bell(freq || 440, 0.46, 2.8, now + 0.12);
      },
      finale: function () {
        if (!ctx) return;
        const now = ctx.currentTime + 0.15;
        ORDER.forEach(function (id, i) {
          bell(DATA.tones[id], 0.38, 4.6, now + i * 0.085);
        });
      },
      enter: function () {
        if (!ctx) return;
        bell(DATA.tones.table, 0.55, 3.2, ctx.currentTime + 0.1);
      },
      isMuted: function () { return muted; },
      setMuted: function (m) {
        muted = !!m;
        try { localStorage.setItem('table-v1-sound', muted ? 'off' : 'on'); } catch (e) { /* ignore */ }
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
     版面：DOM 按钮与 Phaser 木牌共用同一份坐标（CSS 像素）
     ============================================================ */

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

  function computeGeo(w, h) {
    const items = dom.tokens.children;
    const n = items.length;
    const sat = measureVar('--sat');
    const centerSize = measureVar('--center');
    const c = { x: w / 2, y: h / 2 };
    const compact = w < 700;
    let rx = Math.min(w * 0.34, w / 2 - sat / 2 - (compact ? 30 : 60), 470);
    let ry = Math.min(h / 2 - sat / 2 - (compact ? 44 : 48) - 12, 300);
    rx = Math.max(62, rx);
    ry = Math.max(56, ry);

    const positions = [];
    const boxes = [];
    const lines = [];
    if (!n) return { w: w, h: h, c: c, rx: rx, ry: ry, sat: sat, centerSize: centerSize, positions: positions, boxes: boxes, lines: lines };

    // 偶数个缘时把轨道转半步：不让哪一个正落在"名字"的下方。
    const offset = (n % 2 === 0) ? Math.PI / n : 0;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + offset + (i * Math.PI * 2) / n;
      const p = { x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry };
      positions.push(p);
      const item = items[i];
      item.style.left = p.x.toFixed(1) + 'px';
      item.style.top = p.y.toFixed(1) + 'px';
      const hw = item.offsetWidth / 2 + 5;
      boxes.push({
        x0: p.x - hw, x1: p.x + hw,
        y0: p.y - sat / 2 - 5, y1: p.y - sat / 2 + item.offsetHeight + 5
      });
    }

    for (let i = 0; i < n; i++) {
      const p = positions[i];
      const dx = p.x - c.x, dy = p.y - c.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      // 线从中心小画的外缘附近出发；起始段若有重叠，会被画在更上层的中心图自然遮住。
      const r0 = centerSize * 0.3 + 14;
      const t = rayEntry(c, dx, dy, boxes[i]);
      if (t === null) { lines.push(null); continue; }
      const reach = t * len;
      if (reach < r0 + 10) { lines.push(null); continue; }
      const sx = c.x + ux * r0, sy = c.y + uy * r0;
      const ex = c.x + dx * t, ey = c.y + dy * t;
      const mx = (sx + ex) / 2, my = (sy + ey) / 2;
      const bow = Math.min(24, (reach - r0) * 0.12) * (i % 2 ? 1 : -1);
      const qx = mx + (-uy) * bow, qy = my + ux * bow;
      lines.push({ sx: sx, sy: sy, qx: qx, qy: qy, ex: ex, ey: ey });
    }

    return { w: w, h: h, c: c, rx: rx, ry: ry, sat: sat, centerSize: centerSize, positions: positions, boxes: boxes, lines: lines };
  }

  function applyLayoutNow() {
    if (!scene || !sceneReady) return;
    const w = dom.stage.clientWidth, h = dom.stage.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scene.resizeScene(w, h, dpr);
    if (STATE.current) {
      const geo = computeGeo(w, h);
      scene.applyLayout(geo);
    }
  }

  function requestLayout() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(function () {
      layoutRaf = 0;
      applyLayoutNow();
    });
  }

  /* ============================================================
     文字与状态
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
        text = '顺着一条缘，看进去';
      }
    }
    if (dom.hint.textContent !== text) dom.hint.textContent = text;
    dom.hint.classList.toggle('is-empty', !text);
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
    const items = dom.tokens.children;
    for (let i = 0; i < target && i < items.length; i++) {
      const b = items[i];
      if (b.classList.contains('on')) continue;
      b.classList.add('on');
      b.tabIndex = 0;
      b.removeAttribute('aria-hidden');
      if (scene) scene.revealToken(i);
      if (!opts.quiet) Sound.chime(DATA.tones[b.dataset.to], 0.5 + i * 0.03);
    }
    updateRing();
    updateHint();
  }

  /* ============================================================
     画这一处
     ============================================================ */

  function renderNode(id, from) {
    const node = NODES[id];
    dom.centerName.textContent = node.char;

    dom.caption.classList.remove('is-insight');
    setCaption(id, false);

    // 透明的缘按钮（文字在 DOM 里；木牌由 Phaser 画）
    dom.tokens.innerHTML = '';
    node.links.forEach(function (link, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'orbit-node';
      b.dataset.to = link.to;
      b.dataset.i = String(i);
      b.innerHTML =
        '<span class="disc-space" aria-hidden="true"></span>' +
        '<span class="sat-name">' + NODES[link.to].char + '</span>' +
        '<span class="sat-rel">' + link.rel + '</span>';
      b.setAttribute('aria-label', NODES[link.to].char + '，' + link.rel + '。照见它');
      b.tabIndex = -1;
      b.setAttribute('aria-hidden', 'true');
      b.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse' && b.classList.contains('on') && scene) scene.setHover(i, true);
      });
      b.addEventListener('pointerleave', function () {
        if (scene) scene.setHover(i, false);
      });
      b.addEventListener('focus', function () {
        if (b.classList.contains('on') && scene) scene.setHover(i, true);
      });
      b.addEventListener('blur', function () {
        if (scene) scene.setHover(i, false);
      });
      dom.tokens.appendChild(b);
    });

    if (scene) scene.showNode(id, node.links.map(function (l) { return l.to; }));

    applyLayoutNow();
    setLookState(id);
    updateRing();
    updateHint();
    renderRoster();
    if (scene) scene.setHold(Math.min(1, (STATE.holdMs.get(id) || 0) / HOLD_TOTAL), STATE.holding);

    // 等一帧：把已经照见过的缘亮出来
    requestAnimationFrame(function () {
      if (STATE.current !== id) return;
      applyLayoutNow();
      syncRevealed({ quiet: true });
      if (from) setCaption(id, true);
    });

    if (from && dom.centerName.animate) {
      dom.centerName.animate(
        [{ opacity: 0, transform: 'translateX(-50%) translateY(4px)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0)' }],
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
    if (scene) scene.setHold(0, false);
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
    if (scene) scene.setHold(Math.min(1, ms / HOLD_TOTAL), true);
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
    if (scene) scene.setHold(Math.min(1, (STATE.holdMs.get(STATE.current) || 0) / HOLD_TOTAL), true);
    updateHint();
    holdRaf = requestAnimationFrame(holdTick);
  }

  function endHold() {
    if (!STATE.holding) return;
    STATE.holding = false;
    cancelAnimationFrame(holdRaf);
    dom.app.classList.remove('holding');
    if (scene && STATE.current) scene.setHold(Math.min(1, (STATE.holdMs.get(STATE.current) || 0) / HOLD_TOTAL), false);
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
    if (!STATE.holdMs.has(id)) STATE.holdMs.set(id, 0);
    renderNode(id, from);
    Sound.brush();
    if (opts.focus) {
      window.setTimeout(function () {
        if (STATE.current === id && !STATE.inFinale) dom.look.focus({ preventScroll: true });
      }, 80);
    }
  }

  /* ============================================================
     一即一切：结尾的因缘网（收在一张俯看的桌面里）
     ============================================================ */

  function buildFinaleSVG() {
    const ringIds = ORDER.filter(function (id) { return id !== 'table'; });
    const cx = 300, cy = 300, R = 186;
    const pos = { table: { x: cx, y: cy } };
    const ringIndex = {};
    ringIds.forEach(function (id, i) {
      const a = -Math.PI / 2 + i * (Math.PI * 2) / ringIds.length;
      pos[id] = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
      ringIndex[id] = i;
    });

    const seen = new Set();
    let k = 0;
    const edges = [];
    ORDER.forEach(function (a) {
      NODES[a].links.forEach(function (l) {
        const b = l.to;
        const key = a < b ? a + '|' + b : b + '|' + a;
        if (seen.has(key)) return;
        seen.add(key);
        const pa = pos[a], pb = pos[b];
        edges.push('<line class="fv-edge" x1="' + pa.x.toFixed(1) + '" y1="' + pa.y.toFixed(1) + '" x2="' + pb.x.toFixed(1) + '" y2="' + pb.y.toFixed(1) +
          '" pathLength="1" style="--i:' + (k++) + '"></line>');
      });
    });

    const nodes = ORDER.map(function (id) {
      const p = pos[id];
      const center = id === 'table';
      const orderIndex = center ? 11 : ringIndex[id];
      return '<g class="fv-node' + (center ? ' is-center' : '') + '" style="--i:' + orderIndex + '">' +
        '<circle class="fv-disc" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (center ? 36 : 24) + '"></circle>' +
        '<text class="fv-char" x="' + p.x.toFixed(1) + '" y="' + (p.y + 1).toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' +
        NODES[id].char + '</text></g>';
    }).join('');

    const grain = [
      'M62 94 C170 82 300 104 538 92',
      'M62 140 C190 128 360 150 538 136',
      'M62 188 C160 176 321 203 538 184',
      'M62 244 C200 230 371 258 538 240',
      'M62 404 C210 386 365 421 538 394',
      'M62 468 C190 454 360 480 538 460',
      'M62 512 C170 500 315 522 538 508'
    ].map(function (d, i) { return '<path class="fv-grain" d="' + d + '" stroke-width="' + (i % 2 ? 1.1 : 1.5) + '"></path>'; }).join('');
    const grainLight = [
      'M80 116 C190 106 350 122 520 114',
      'M78 216 C200 204 351 228 523 212',
      'M92 436 C220 424 350 447 512 432',
      'M106 490 C220 479 332 500 488 488'
    ].map(function (d) { return '<path class="fv-grain-light" d="' + d + '" stroke-width="1.5"></path>'; }).join('');

    return '<svg viewBox="0 0 600 600" role="presentation" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="fvTopGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#e9c08d"></stop><stop offset=".55" stop-color="#d7a66e"></stop><stop offset="1" stop-color="#c1905b"></stop>' +
      '</linearGradient>' +
      '<clipPath id="fvClip"><rect x="44" y="44" width="512" height="512" rx="42"></rect></clipPath>' +
      '</defs>' +
      '<rect class="fv-slab" x="50" y="58" width="512" height="512" rx="42"></rect>' +
      '<rect class="fv-top" x="44" y="44" width="512" height="512" rx="42"></rect>' +
      '<g clip-path="url(#fvClip)">' + grain + grainLight + '</g>' +
      '<rect class="fv-outline" x="44" y="44" width="512" height="512" rx="42" pathLength="1"></rect>' +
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

  function beginPlay() {
    if (STATE.introClosed) return;
    STATE.introClosed = true;
    Sound.ensure();
    Sound.enter();
    dom.app.inert = false;
    dom.intro.classList.remove('is-open');
    dom.intro.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('veil-open');
    window.setTimeout(function () { dom.intro.hidden = true; }, 1000);
    window.setTimeout(function () { dom.look.focus({ preventScroll: true }); }, 140);
    requestLayout();
  }

  /* ============================================================
     事件
     ============================================================ */

  dom.startBtn.addEventListener('click', function () {
    if (STATE.introClosed) return;
    if (!sceneReady) { pendingStart = true; return; }
    beginPlay();
  });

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
  dom.tokens.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.orbit-node') : null;
    if (!b || !b.classList.contains('on')) return;
    e.preventDefault();
    endHold();
    goTo(b.dataset.to, { focus: e.detail === 0 });
  });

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

  window.addEventListener('resize', requestLayout);
  window.addEventListener('orientationchange', requestLayout);

  if (window.ResizeObserver) {
    const ro = new ResizeObserver(function () { requestLayout(); });
    ro.observe(dom.stage);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) endHold();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && STATE.inFinale) closeFinale();
  });

  /* ============================================================
     Phaser 启动
     ============================================================ */

  function initStateAfterScene() {
    if (STATE.current) return;
    STATE.current = START;
    STATE.visited.add(START);
    STATE.holdMs.set(START, 0);
    renderNode(START, null);
    requestLayout();
    if (pendingStart) {
      pendingStart = false;
      beginPlay();
    }
  }

  function bootScene() {
    if (!window.Phaser || !window.TableScene) {
      dom.hint.textContent = '场景没有载入，请刷新试试。';
      return;
    }
    const w = dom.stage.clientWidth || window.innerWidth;
    const h = dom.stage.clientHeight || Math.max(400, window.innerHeight - 180);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    window.addEventListener('table-scene-ready', function onReady(e) {
      scene = e.detail;
      sceneReady = true;
      initStateAfterScene();
    }, { once: true });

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
      scene: [window.TableScene]
    });
  }

  /* ============================================================
     调试把手（不影响正常游玩）
     ============================================================ */

  window.__table = {
    state: STATE,
    goTo: goTo,
    revealAll: function () {
      if (!STATE.current) return;
      STATE.holdMs.set(STATE.current, HOLD_TOTAL);
      STATE.complete.add(STATE.current);
      endHold();
      setLookState(STATE.current);
      updateRing();
      syncRevealed({ quiet: true });
      setCaption(STATE.current, true);
      updateHint();
      renderRoster();
      if (scene) scene.setHold(0, false);
      if (STATE.complete.size === ORDER.length) {
        STATE.unlocked = true;
        clearTimeout(STATE.finaleTimer);
        STATE.finaleTimer = window.setTimeout(function () { openFinale(); }, 250);
      }
    },
    openFinale: openFinale,
    closeFinale: closeFinale,
    restart: restart,
    getScene: function () { return scene; },
    layout: applyLayoutNow
  };

  /* ============================================================
     开始
     ============================================================ */

  syncSoundButton();
  document.body.classList.add('veil-open');
  dom.intro.setAttribute('aria-hidden', 'false');
  dom.app.inert = true;

  bootScene();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { requestLayout(); });
  }
})();

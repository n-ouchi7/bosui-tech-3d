/* =========================================================
   防水テック 施工事例の動き works.js（2026-12-12・外部ライブラリなし）
   1. トップ：施工事例の自動カルーセル  [data-wcar]
   2. 一覧：カテゴリー絞り込み（モーフィング・グリッド）・到達時／ホバー時の演出  [data-wlist]
   3. 詳細：スクロール連動の Before・After  [data-wd-ba]
   4. 詳細：施工の様子（右回りに循環するギャラリー）  [data-gal]
   共通：対象に到達してから動かす（IntersectionObserver）。画面外・タブが裏のときは止める。
   prefers-reduced-motion のときは自動の動きをしない（写真と情報はそのまま見られる）。
   ========================================================= */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var onVis = function (el, cb, opt) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, opt || { threshold: 0.2 }).observe(el);
  };
  // 比較スライダー（script.js と同じ。カルーセルの複製カードにも付ける）
  var bindBA = function (ba) {
    var r = ba.querySelector('.bt-ba__range');
    if (!r || r._bt) return; r._bt = 1;
    var set = function () { ba.style.setProperty('--pos', r.value + '%'); };
    r.addEventListener('input', set); set();
  };

  // トップのカルーセル用（2026-12-14 ユーザー指示）：ふだんは施工後（AFTER）だけを見せ、
  // マウスを重ねる・指で触れると、施工前（BEFORE）が境界線とともに現れて比べられる。境界はなめらかに追いかける
  var bindPeek = function (ba, onAct) {
    if (ba._pk || !ba.querySelector('.bt-ba__before')) return; ba._pk = 1;
    var r = ba.querySelector('.bt-ba__range');
    if (r) r._bt = 1; // 通常の比較スライダーの動きは付けない（ここで扱う）
    ba.classList.add('is-peek');
    var hint = document.createElement('span');
    hint.className = 'bt-ba__hint'; hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<i></i><b class="bt-ba__hint-pc">重ねて施工前を見る</b><b class="bt-ba__hint-sp">触れて施工前を見る</b>';
    ba.appendChild(hint);
    var cur = 0, tgt = 0, rq = 0, on = false, tmr = 0;
    function frame() {
      rq = 0; cur += (tgt - cur) * 0.14;
      if (Math.abs(tgt - cur) < 0.08) cur = tgt;
      ba.style.setProperty('--pos', cur.toFixed(2) + '%');
      if (cur !== tgt) rq = requestAnimationFrame(frame);
    }
    function to(p) { tgt = clamp(p, 0, 100); if (r) r.value = Math.round(tgt); if (reduce) { cur = tgt; ba.style.setProperty('--pos', cur + '%'); return; } if (!rq) rq = requestAnimationFrame(frame); }
    function act(v) { if (on === v) return; on = v; ba.classList.toggle('is-active', v); onAct(v); if (!v) { setPull(0); to(0); } }
    // 2026-12-14 端で少し粘る（Rubber banding）：8〜92% の外は、指やマウスを動かしても少しずつしか進まない。
    // 離すと端へ戻る。つまみは引っぱられた分だけわずかに横へ縮む（水の表面張力のような手応え）
    var LO = 8, HI = 92, pull = 0;
    function soft(d) { return 6.5 * (1 - Math.exp(-d / 9)); }
    function setPull(v) { v = Math.round(v * 100) / 100; if (v !== pull) { pull = v; ba.style.setProperty('--pull', v); } }
    function at(e) {
      var b = ba.getBoundingClientRect(), raw = (e.clientX - b.left) / b.width * 100;
      if (raw < LO) { setPull(soft(LO - raw) / 6.5); return LO - soft(LO - raw); }
      if (raw > HI) { setPull(soft(raw - HI) / 6.5); return HI + soft(raw - HI); }
      setPull(0); return raw;
    }
    function settle() { setPull(0); if (on) to(clamp(tgt, LO, HI)); }
    ba.style.setProperty('--pos', '0%'); if (r) r.value = 0;
    ba.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; act(true); to(at(e)); });
    ba.addEventListener('pointermove', function (e) { if (on && (e.pointerType === 'mouse' || e.buttons)) to(at(e)); });
    ba.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') act(false); });
    ba.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; clearTimeout(tmr); act(true); to(at(e)); });
    var release = function (e) { if (e.pointerType === 'mouse') return; settle(); clearTimeout(tmr); tmr = setTimeout(function () { act(false); }, 2400); };
    ba.addEventListener('pointerup', release);
    ba.addEventListener('pointercancel', release);
    if (r) {
      r.addEventListener('input', function () { act(true); to(+r.value); });
      r.addEventListener('blur', function () { act(false); });
    }
  };

  /* ---------- 1. トップ：施工事例の自動カルーセル ---------- */
  document.querySelectorAll('[data-wcar]').forEach(function (root) {
    var vp = root.querySelector('[data-wcar-viewport]');
    var track = root.querySelector('[data-wcar-track]');
    var ctrl = root.querySelector('[data-wcar-ctrl]');
    var tgl = root.querySelector('[data-wcar-toggle]');
    var orig = Array.prototype.slice.call(track.children);
    if (!orig.length) return;
    orig.forEach(function (c, i) { c.style.setProperty('--d', i); });
    var x = 0, v = 0, setW = 0, step = 0, loop = false, maxX = 0;
    var inView = false, hover = false, userPaused = false, hold = false, focusIn = false, dragging = false;
    var started = true, tween = null, raf = 0, last = 0, suppressClick = false; // 2026-12-14：最初から流れている（到達を待たない）
    var peeking = 0, primed = false;
    var onPeek = function (on) { peeking = Math.max(0, peeking + (on ? 1 : -1)); if (on) { v = 0; tween = null; } }; // 触れたらその場で止める（比べている写真が流れていかない）
    orig.forEach(function (c) { c.querySelectorAll('[data-ba]').forEach(function (b) { bindPeek(b, onPeek); }); });
    var clones = [];

    function measure() {
      step = orig[1] ? orig[1].offsetLeft - orig[0].offsetLeft : orig[0].offsetWidth;
      var total = step * orig.length;
      // 事例が少なく、ループすると同じ事例が並んで見える場合はループしない
      var wantLoop = total > vp.clientWidth + step * 0.6;
      if (wantLoop && !clones.length) {
        orig.forEach(function (c) {
          var k = c.cloneNode(true);
          k.setAttribute('aria-hidden', 'true');
          k.removeAttribute('id');
          k.querySelectorAll('a, input, button').forEach(function (el) { el.setAttribute('tabindex', '-1'); });
          k.querySelectorAll('[data-ba]').forEach(function (b) { b._pk = 0; b.classList.remove('is-peek', 'is-active'); var h = b.querySelector('.bt-ba__hint'); if (h) h.remove(); bindPeek(b, onPeek); });
          track.appendChild(k); clones.push(k);
        });
      }
      loop = wantLoop;
      setW = loop ? clones[0].offsetLeft - orig[0].offsetLeft : 0;
      maxX = loop ? 0 : Math.max(0, track.scrollWidth - vp.clientWidth);
      if (ctrl) ctrl.hidden = !(loop || maxX > 0);
    }
    function apply() {
      if (loop) x = ((x % setW) + setW) % setW; else x = clamp(x, 0, maxX);
      track.style.transform = 'translate3d(' + (-x).toFixed(2) + 'px,0,0)';
    }
    var speed = function () { return window.innerWidth < 768 ? 28 : 36; }; // px/秒
    var running = function () { return started && loop && inView && !reduce && !hover && !peeking && !userPaused && !hold && !focusIn && !dragging && !document.hidden; };
    function tick(t) {
      raf = requestAnimationFrame(tick);
      var dt = last ? Math.min(64, t - last) : 16; last = t;
      if (tween) {
        var k = clamp((t - tween.t0) / tween.d, 0, 1), e = 1 - Math.pow(1 - k, 3);
        x = tween.from + (tween.to - tween.from) * e;
        if (k >= 1) { tween = null; v = 0; }
      } else if (!dragging) {
        // 止まる・動き出すときは速度をなめらかに変える（停止位置から自然に再開）
        var target = running() ? speed() : 0;
        v += (target - v) * Math.min(1, dt / 420);
        if (Math.abs(v) > 0.05) x += v * dt / 1000;
      }
      apply();
    }
    var startRaf = function () { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
    var stopRaf = function () { cancelAnimationFrame(raf); raf = 0; };
    function go(dir) {
      var base = tween ? tween.to : x;
      var to = Math.round(base / step) * step + dir * step;
      if (!loop) to = clamp(to, 0, maxX);
      if (reduce) { x = to; apply(); return; }
      tween = { from: x, to: to, t0: performance.now(), d: 520 };
      startRaf();
    }
    function setUser(p) {
      userPaused = p;
      if (!tgl) return;
      tgl.setAttribute('aria-pressed', p ? 'true' : 'false');
      tgl.querySelector('span').textContent = p ? '再生' : '一時停止';
    }
    // 2026-12-16 ユーザー指示：前後・一時停止のボタンは置かない（マウスを重ねる・触れると止まる。ドラッグ・スワイプでも動かせる）
    var bPrev = root.querySelector('[data-wcar-prev]'), bNext = root.querySelector('[data-wcar-next]');
    if (bPrev) bPrev.addEventListener('click', function () { go(-1); });
    if (bNext) bNext.addEventListener('click', function () { go(1); });
    if (tgl) { tgl.addEventListener('click', function () { setUser(!userPaused); }); if (reduce) tgl.hidden = true; }

    // マウスを重ねている間は止める（PC）
    vp.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') hover = true; });
    vp.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') hover = true; }, { passive: true });
    vp.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });
    // キーボード操作中は止める
    root.addEventListener('focusin', function (e) {
      var fv = true; try { fv = e.target.matches(':focus-visible'); } catch (err) {}
      if (fv) focusIn = true; // マウスでリンクを押したときのフォーカスでは止めない
    });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) focusIn = false; });

    // ドラッグ・スワイプで移動（比較スライダーの上では動かさない）
    var px = 0, py = 0, x0 = 0, pid = null, moved = false, ptype = '';
    vp.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      if (e.target.closest('.bt-ba__range, .bt-ba.is-peek')) { hold = true; return; } // 比較中（写真の上）はカルーセルを止め、横になぞる動きは比較に使う
      pid = e.pointerId; px = e.clientX; py = e.clientY; x0 = x; moved = false; ptype = e.pointerType;
      tween = null;
    });
    vp.addEventListener('pointermove', function (e) {
      if (pid !== e.pointerId) return;
      var dx = e.clientX - px, dy = e.clientY - py;
      if (!dragging) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) {
          if (Math.abs(dy) > 10) pid = null; // 縦スクロールはページに任せる
          return;
        }
        dragging = true; moved = true; v = 0;
        root.classList.add('is-drag');
        try { vp.setPointerCapture(pid); } catch (err) {}
      }
      x = x0 - dx; apply();
    });
    var endDrag = function (e) {
      if (hold) { hold = false; }
      if (pid === null || (e && pid !== e.pointerId)) return;
      var wasDrag = dragging;
      dragging = false; pid = null;
      root.classList.remove('is-drag');
      if (wasDrag) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 60); return; }
      // スマホ：カードをタップで停止・再開（リンク・ボタン・比較スライダー以外）
      if (!moved && ptype !== 'mouse' && e && e.type === 'pointerup' && !e.target.closest('a, button, input')) setUser(!userPaused);
    };
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);
    window.addEventListener('pointerup', function () { hold = false; });
    // ドラッグのあとに詳細ページへ移動しないように
    vp.addEventListener('click', function (e) { if (suppressClick) { e.preventDefault(); e.stopPropagation(); } }, true);
    // 2026-12-16 ユーザー指示：写真を押すと、その事例の詳細ページへ（写真が広がって詳細の写真になる：vt.js）。
    // 指で長く触れて施工前と比べたとき（0.35秒以上・指を動かしたとき）は移動しない
    var tDown = 0, xDown = 0, yDown = 0, baDown = null;
    vp.addEventListener('pointerdown', function (e) { tDown = performance.now(); xDown = e.clientX; yDown = e.clientY; baDown = e.target.closest('.bt-ba'); }, true);
    vp.addEventListener('click', function (e) {
      if (suppressClick || e.defaultPrevented) return;
      // カルーセルが流れているため、押した場所と離した場所の要素が変わることがある（そのときクリックの対象は外側の枠になる）→ 押したときの写真を使う
      var ba = e.target.closest('.bt-ba') || (e.target.closest('a, button') ? null : baDown); if (!ba) return;
      var touchLong = e.pointerType && e.pointerType !== 'mouse' && (performance.now() - tDown > 350 || Math.abs(e.clientX - xDown) > 8 || Math.abs(e.clientY - yDown) > 8);
      if (touchLong) return;
      var card = ba.closest('[data-wcard]'), a = card && card.querySelector('.bt-wcard__link');
      if (a) { e.preventDefault(); location.href = a.href; }
    });
    vp.addEventListener('dragstart', function (e) { e.preventDefault(); });

    measure(); apply();
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function () { var r = setW ? x / setW : 0; measure(); x = loop ? r * setW : x; apply(); }) : null;
    if (ro) ro.observe(vp);
    onVis(root, function (vis) {
      inView = vis;
      // 初めて見えたときは、ページを開いてから流れ続けていた位置から見せる（到達前から回っている）
      if (vis && !primed) { primed = true; if (loop && !reduce) { x = (performance.now() / 1000) * speed(); v = speed(); apply(); } }
      if (vis) startRaf(); else if (!tween) stopRaf();
    }, { threshold: 0.25 });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopRaf(); else if (inView) startRaf(); });
  });

  /* ---------- 2. 一覧：絞り込み（モーフィング・グリッド）と演出 ---------- */
  document.querySelectorAll('[data-wlist]').forEach(function (list) {
    var grid = list.querySelector('[data-wgrid]');
    var tiles = Array.prototype.slice.call(grid.children);
    var wrap = list.querySelector('[data-wfilter]');
    var inner = wrap.querySelector('.bt-wfilter__in');
    var btns = Array.prototype.slice.call(wrap.querySelectorAll('[data-cat]'));
    var bar = wrap.querySelector('.bt-wfilter__bar');
    list.classList.add('is-js');
    var cur = 'all', timers = [];

    function moveBar(b, instant) {
      if (instant) bar.style.transition = 'none';
      bar.style.width = b.offsetWidth + 'px';
      bar.style.transform = 'translateX(' + b.offsetLeft + 'px)';
      if (instant) { bar.offsetWidth; bar.style.transition = ''; }
      // スマホ：選んだ項目が見えるように、カテゴリー部分だけ横にスクロール
      var l = b.offsetLeft - 16, r = b.offsetLeft + b.offsetWidth + 16;
      if (l < wrap.scrollLeft || r > wrap.scrollLeft + wrap.clientWidth) wrap.scrollTo({ left: l, behavior: reduce || instant ? 'auto' : 'smooth' });
    }
    var match = function (t, c) { return c === 'all' || (' ' + t.dataset.cats + ' ').indexOf(' ' + c + ' ') > -1; };
    var empty = list.querySelector('[data-wempty]');
    function showEmpty(c) { if (empty) empty.hidden = tiles.some(function (t) { return match(t, c); }); }
    function settle() {
      timers.forEach(clearTimeout); timers = [];
      tiles.forEach(function (t) {
        t.classList.remove('is-leaving', 'is-out', 'is-entering');
        ['position', 'left', 'top', 'width', 'transform', 'transition', 'transition-delay', 'margin'].forEach(function (k) { t.style.removeProperty(k); });
        t.hidden = !match(t, cur);
      });
      grid.style.height = ''; grid.style.transition = '';
    }
    function filter(c) {
      if (c === cur) return;
      settle();
      var prevC = cur; cur = c;
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === c ? 'true' : 'false'); });
      moveBar(btns.filter(function (b) { return b.dataset.cat === c; })[0]);
      if (history.replaceState) history.replaceState(null, '', c === 'all' ? location.pathname : '?cat=' + c);
      showEmpty(c);
      if (reduce) { settle(); return; }
      var vis = tiles.filter(function (t) { return !t.hidden; });
      var gr = grid.getBoundingClientRect();
      var first = new Map();
      vis.forEach(function (t) { first.set(t, t.getBoundingClientRect()); });
      var h0 = grid.offsetHeight;
      var leaving = vis.filter(function (t) { return !match(t, c); });
      var staying = vis.filter(function (t) { return match(t, c); });
      var entering = tiles.filter(function (t) { return t.hidden && match(t, c); });
      // 1) 対象外の写真：今の位置に置いたまま、自然に消す
      leaving.forEach(function (t) {
        var r = first.get(t);
        t.style.position = 'absolute'; t.style.left = (r.left - gr.left) + 'px'; t.style.top = (r.top - gr.top) + 'px'; t.style.width = r.width + 'px'; t.style.margin = '0';
        t.classList.add('is-leaving');
      });
      // 2) 新しく表示する写真
      entering.forEach(function (t) { t.hidden = false; t.classList.add('is-entering'); });
      // 3) 残る写真：元の位置から新しい位置へ（FLIP）
      staying.forEach(function (t) {
        var a = first.get(t), b = t.getBoundingClientRect();
        t.style.transition = 'none';
        t.style.transform = 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)';
      });
      var h1 = grid.offsetHeight;
      grid.style.height = h0 + 'px';
      grid.offsetHeight; // 再計算
      requestAnimationFrame(function () {
        grid.style.transition = 'height .7s cubic-bezier(.65,0,.25,1)';
        grid.style.height = h1 + 'px';
        leaving.forEach(function (t) { t.classList.add('is-out'); });
        staying.forEach(function (t, i) {
          t.style.transition = 'transform .8s cubic-bezier(.65,0,.25,1)';
          t.style.transitionDelay = (60 + i * 28) + 'ms';
          t.style.transform = '';
        });
        entering.forEach(function (t, i) {
          timers.push(setTimeout(function () { t.classList.remove('is-entering'); t.classList.add('is-in'); t.style.transitionDelay = (i * 60) + 'ms'; }, 320));
        });
        timers.push(setTimeout(function () { var keep = cur; settle(); cur = keep; tiles.forEach(function (t) { t.style.transitionDelay = ''; }); }, 1250));
      });
      void prevC;
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { filter(b.dataset.cat); }); });
    // ?cat=roof などで開いたとき
    var q = (location.search.match(/[?&]cat=([a-z]+)/) || [])[1];
    if (q && btns.some(function (b) { return b.dataset.cat === q; })) {
      cur = q; btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === q ? 'true' : 'false'); });
      tiles.forEach(function (t) { t.hidden = !match(t, q); });
      showEmpty(q);
    }
    var sel = btns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
    requestAnimationFrame(function () { moveBar(sel, true); });
    window.addEventListener('resize', function () { moveBar(btns.filter(function (b) { return b.dataset.cat === cur; })[0], true); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveBar(btns.filter(function (b) { return b.dataset.cat === cur; })[0], true); });

    // 到達時：行ごとに、写真が下から幕を上げるように現れる（初回のみ）
    if (!reduce && 'IntersectionObserver' in window) {
      list.classList.add('is-reveal');
      var io = new IntersectionObserver(function (es) {
        var vis = es.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
        vis.sort(function (a, b) { return a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft; });
        vis.forEach(function (t, i) { t.style.setProperty('--rd', (i * 110) + 'ms'); t.classList.add('is-shown'); io.unobserve(t); });
      }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
      tiles.forEach(function (t) { io.observe(t); });
    }
    // ホバー時：施工前の写真を半分だけ重ねて見せる（施工前は、初めてマウスを重ねたときに読み込む）
    var loadBefore = function (t) {
      var im = t.querySelector('.bt-wtile__before');
      if (im && im.dataset.src) { im.srcset = im.dataset.srcset; im.src = im.dataset.src; delete im.dataset.src; }
    };
    tiles.forEach(function (t) {
      t.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') loadBefore(t); });
      t.addEventListener('focusin', function () { loadBefore(t); });
    });
  });

  /* ---------- 3. 詳細：スクロール連動の Before・After ---------- */
  document.querySelectorAll('[data-wd-ba]').forEach(function (ba) {
    bindBA(ba);
    var sec = ba.closest('.bt-wd-ba'), pin = sec.querySelector('[data-wd-pin]');
    var r = ba.querySelector('.bt-ba__range'), hint = sec.querySelector('[data-wd-hint]');
    if (reduce) return; // 動きを減らす設定：最初から比較スライダー（中央）で表示
    var manual = false, ticking = false;
    var setPos = function (p) { r.value = p; ba.style.setProperty('--pos', p + '%'); };
    var toManual = function () {
      if (manual) return;
      manual = true; sec.classList.add('is-manual');
      if (hint) hint.textContent = '中央の線を左右に動かして、施工前と施工後を比べられます。';
    };
    // 2026-12-16：トップ・一覧で写真を押して来たとき（vt.js が html に bt-vt-in を付ける）は、押した施工後の写真のまま広がって表示し、
    // 広がり終わってから比較の線を中央へ滑り込ませる（スクロール連動はしない）
    if (document.documentElement.classList.contains('bt-vt-in')) {
      setPos(0); toManual();
      var slid = false, slide = function () {
        if (slid) return; slid = true;
        var t0 = performance.now();
        (function f(t) { var k = clamp((t - t0) / 900, 0, 1), e = 1 - Math.pow(1 - k, 3); setPos(Math.round(e * 500) / 10); if (k < 1) requestAnimationFrame(f); })(t0);
      };
      document.addEventListener('bt-vt-done', function () { setTimeout(slide, 200); });
      setTimeout(slide, 1600);
      return;
    }
    setPos(100); // 最初は施工前の写真
    sec.classList.add('is-scrolly');
    if (hint) hint.textContent = 'スクロールすると、施工前から施工後の写真に切り替わります。';
    function update() {
      ticking = false;
      if (manual) return;
      var hd = parseFloat(getComputedStyle(pin).top) || 0;
      var rect = sec.getBoundingClientRect();
      var travel = sec.offsetHeight - pin.offsetHeight;
      var lead = Math.min(160, window.innerHeight * 0.2);
      var p = clamp((hd + lead - rect.top) / (travel + lead), 0, 1);
      setPos(Math.round((1 - p) * 1000) / 10);
      if (p >= 1) toManual(); // 施工後への切り替えが終わったら、閲覧者の操作に任せる
    }
    var req = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    // 閲覧者がスライダーを動かしたら、その後はスクロールで位置を変えない
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { r.addEventListener(ev, toManual, { passive: true }); });
    update();
  });

  /* ---------- 4. 詳細：施工の様子（右回りに循環するギャラリー） ---------- */
  document.querySelectorAll('[data-gal]').forEach(function (gal) {
    var stage = gal.querySelector('[data-gal-stage]');
    var items = Array.prototype.slice.call(stage.querySelectorAll('[data-gal-item]'));
    var n = items.length;
    if (n < 2) return; // 1枚なら静止表示
    var tgl = gal.querySelector('[data-gal-toggle]');
    var order = items.map(function (_, i) { return i; });
    var inView = false, hover = false, userPaused = false, timer = 0, started = false;
    gal.classList.add('is-js');

    function slots() {
      var W = stage.clientWidth, k = n - 1, cols = Math.max(4, k);
      var g = W < 600 ? 8 : 14;
      var tw = (W - (cols - 1) * g) / cols, th = tw * 0.75, mh = W * 0.75;
      var rowW = k * tw + (k - 1) * g, ox = (W - rowW) / 2;
      var s = [{ l: 0, t: 0, w: W, h: mh }];
      for (var j = 0; j < k; j++) s.push({ l: ox + j * (tw + g), t: mh + g, w: tw, h: th });
      stage.style.height = (mh + g + th) + 'px';
      return s;
    }
    function place(instant) {
      var s = slots();
      if (instant) gal.classList.add('is-instant');
      order.forEach(function (idx, pos) {
        var it = items[idx], q = s[pos];
        it.style.left = q.l + 'px'; it.style.top = q.t + 'px'; it.style.width = q.w + 'px'; it.style.height = q.h + 'px';
        it.classList.toggle('is-main', pos === 0);
        var hit = it.querySelector('[data-gal-hit]');
        if (hit) { hit.tabIndex = pos === 0 ? -1 : 0; hit.setAttribute('aria-hidden', pos === 0 ? 'true' : 'false'); }
        var z = it.querySelector('.bt-gal__zoom');
        if (z) z.tabIndex = pos === 0 ? 0 : -1;
      });
      if (instant) { stage.offsetWidth; gal.classList.remove('is-instant'); }
    }
    // 右回り：メインは右下のサムネイルへ、サムネイルは左へ、左下のサムネイルがメインへ
    function rotate(steps) {
      if (!steps) return;
      var oldMain = items[order[0]];
      order = order.slice(steps).concat(order.slice(0, steps));
      items.forEach(function (it) { it.style.zIndex = 1; });
      oldMain.style.zIndex = 2;
      items[order[0]].style.zIndex = 3;
      place(reduce);
    }
    var running = function () { return started && inView && !hover && !userPaused && !document.hidden && !reduce; };
    // 2026-12-14 一時停止ボタンは置かない（ユーザー指示）。押して選んだ写真は、次の入れ替わりまで長めに見せる
    var rest = false;
    function schedule() {
      clearTimeout(timer);
      var mob = window.matchMedia('(max-width: 767px)').matches; // 2026-12-16 携帯は速く入れ替える
      var wait = rest ? (mob ? 5000 : 6000) : (mob ? 2200 : 2400); // 2026-12-16 ユーザー指示：PCも速く（4000→2400） rest = false;
      if (running()) timer = setTimeout(function () { if (running()) rotate(1); schedule(); }, wait);
    }
    function setUser(p) {
      userPaused = p;
      gal.classList.toggle('is-paused', p);
      if (tgl) { tgl.setAttribute('aria-pressed', p ? 'true' : 'false'); tgl.querySelector('span').textContent = p ? '再生' : '一時停止'; }
      schedule();
    }
    if (tgl) { tgl.addEventListener('click', function () { setUser(!userPaused); }); if (reduce) tgl.hidden = true; }
    // キーボードで写真を選んでいる間は止める
    gal.addEventListener('focusin', function (e) { var t = e.target; try { if (!t.matches(':focus-visible')) return; } catch (x) {} hover = true; schedule(); });
    gal.addEventListener('focusout', function (e) { if (!gal.contains(e.relatedTarget)) { hover = false; schedule(); } });
    items.forEach(function (it) {
      var hit = it.querySelector('[data-gal-hit]');
      if (hit) hit.addEventListener('click', function () { rotate(order.indexOf(items.indexOf(it))); rest = true; schedule(); });
    });
    // PC：マウスを重ねている間は止める／スマホ：メイン写真をタップで停止・再開
    gal.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; schedule(); } });
    gal.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; schedule(); } });
    // （以前はスマホでメイン写真をタップすると停止・再開していたが、ボタンが無いと止まっていることが分からないため、やめた）
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); rotate(1); schedule(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); rotate(n - 1); schedule(); }
    });
    place(true);
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function () { place(true); }) : null;
    if (ro) ro.observe(stage); else window.addEventListener('resize', function () { place(true); });
    onVis(gal, function (vis) {
      inView = vis;
      if (vis && !started) { started = true; gal.classList.add('is-in'); }
      schedule();
    }, { threshold: 0.35 });
    document.addEventListener('visibilitychange', schedule);
  });
})();

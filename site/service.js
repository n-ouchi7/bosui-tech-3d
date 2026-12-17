/* =========================================================
   防水テック  OUR SERVICE（service/index.html）の動き（2026-12-12）
   すべて「閲覧者がそのセクションに着いてから」始める（IntersectionObserver）。
   - ファーストビュー：見出しが画面中央で大きく → スクロール量に合わせて縮みながら左上の定位置へ。
     途中で止めればその位置で止まり、上へ戻すと逆に動く。収まると説明文が現れる。
   - 5種類の工事：写真が大きく登場 → 縮みながら定位置へ。文章も順に。終わったら約4秒ごとに写真を切り替え。
     PCは写真にマウスを重ねると一時停止、スマホは写真をタップで停止・再開。（2026-12-16：前後・一時停止ボタンは廃止）
     自分で止めた状態は画面に戻ってきても続く。画面外・タブが裏のときは止める。
   - 工法の図：PCは3つ同時に左から0.2秒ずつ、スマホは図が画面に入ったときに1つずつ。
   - 施工の流れ：01→05 がドミノのように順に。つなぐ線も順に伸びる。
   JSが動かない・prefers-reduced-motion のとき：最初から完成形。写真は手動で切り替えられる（自動切り替えなし）。
   ========================================================= */
(function () {
  'use strict';
  var main = document.querySelector('.sv-page');
  if (!main) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var anim = hasIO && !reduced;
  var isPC = function () { return window.matchMedia('(min-width: 768px)').matches; };
  var INT = isPC() ? 2600 : 2400; // 写真の切り替え間隔（2026-12-16 ユーザー指示：PCも速く 4000→2600）
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (anim) {
    // STUDIO では本文が2つの欄に分かれ .sv-page が2つになるため、すべてに付ける（2026-12-16 2つめの欄の工法の図・施工の流れが動いていなかった）
    Array.prototype.forEach.call(document.querySelectorAll('.sv-page'), function (el) { el.classList.add('sv-anim'); });
    document.documentElement.style.scrollBehavior = 'smooth';
  }
  function each(sel, fn, root) { Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn); }
  function headerH() { var h = document.querySelector('.bt-header'); return h ? h.getBoundingClientRect().height : 0; }
  function once(el, opt, fn) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } });
    }, opt);
    io.observe(el);
  }

  /* ---------- 文章が順に現れる（[data-sv-in] の中の .sv-up） ---------- */
  each('[data-sv-in]', function (box) {
    each('.sv-up', function (el, i) { el.style.setProperty('--k', i); }, box);
    if (!anim) return;
    once(box, { rootMargin: '0px 0px -18% 0px', threshold: 0 }, function (b) { b.classList.add('is-in'); if (b.__onIn) b.__onIn(); });
  });

  /* ---------- 1 ファーストビュー ---------- */
  (function hero() {
    var sec = document.querySelector('[data-sv-hero]');
    if (!sec || !anim) return;
    var stage = sec.querySelector('[data-sv-hero-stage]'), head = sec.querySelector('[data-sv-hero-head]'), lead = sec.querySelector('[data-sv-hero-lead]');
    var hd = 0, travel = 0, k = 1, dx = 0, dy = 0, raf = 0;
    sec.classList.add('is-anim');
    function measure() {
      head.style.transform = 'none';
      sec.style.height = ''; sec.classList.remove('is-pin');
      hd = headerH();
      var vh = window.innerHeight, vw = document.documentElement.clientWidth;
      var natural = stage.offsetHeight;
      travel = Math.round(vh * 0.7);
      sec.classList.add('is-pin');
      sec.style.setProperty('--sv-hd', hd + 'px');
      sec.style.height = (natural + travel) + 'px';
      var st = stage.getBoundingClientRect(), r = head.getBoundingClientRect();
      // 中央に大きく：画面幅の80%・見える高さの55%まで
      k = Math.max(1, Math.min(2, (vw * 0.8) / r.width, ((vh - hd) * 0.55) / r.height));
      // 2026-12-17 ユーザー指示「画面中央に・ヘッダーを考慮したバランスで」：開いたときの見え方で、ヘッダーの下の見える範囲の中央（少し上寄り）へ
      var sy = window.scrollY || 0;
      dx = vw / 2 - (r.left + r.width / 2);
      dy = (hd + (vh - hd) * 0.48) - (r.top + sy + r.height / 2);
      update();
    }
    function update() {
      raf = 0;
      var top = sec.getBoundingClientRect().top;
      var p = Math.min(1, Math.max(0, (hd - top) / travel));
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      var s = k + (1 - k) * e;
      head.style.transform = e >= 1 ? '' : 'translate(' + (dx * (1 - e)).toFixed(1) + 'px,' + (dy * (1 - e)).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
      lead.classList.toggle('is-on', p >= 0.92);
    }
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    var lastW = window.innerWidth, t = 0;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return; // スマホのアドレスバーの出入りでは測り直さない
      lastW = window.innerWidth; clearTimeout(t); t = setTimeout(measure, 150);
    });
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  })();

  /* ---------- 4 写真の切り替え ---------- */
  /* 2026-12-17 ユーザー指示：スマホ（横幅767px以下）は、写真を横に並べたカルーセル。ゆっくり流れ続け、
     指で触ると自分で左右に動かせる（離して少しすると、また流れ出す）。端がないように写真を3周ぶん並べてつなぐ */
  var spMQ = window.matchMedia('(max-width: 767px)');
  function marquee(box) {
    var fr = box.querySelector('[data-sv-frame]');
    var orig = [].slice.call(fr.querySelectorAll('.sv-slide'));
    if (orig.length < 2) return;
    box.classList.add('is-mq');
    box.removeAttribute('aria-roledescription');
    orig.forEach(function (s) { s.classList.remove('is-cur', 'is-prev'); s.removeAttribute('aria-hidden'); });
    for (var r = 0; r < 2; r++) orig.forEach(function (s) {
      var c = s.cloneNode(true); c.classList.add('is-clone'); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('aria-label');
      [].forEach.call(c.querySelectorAll('img'), function (im) { im.alt = ''; });
      fr.appendChild(c);
    });
    var hint = document.createElement('p'); hint.className = 'sv-mq-hint'; hint.textContent = '指で左右に動かせます';
    fr.parentNode.insertBefore(hint, fr.nextSibling);
    var setW = 0, pos = 0, hold = false, inView = false, last = 0, tm = 0;
    function measureMQ() { var all = fr.querySelectorAll('.sv-slide'); setW = all[orig.length].offsetLeft - orig[0].offsetLeft; if (setW > 0) { pos = setW + (pos % setW); fr.scrollLeft = pos; } }
    function wrap() { if (!setW) return; if (pos >= setW * 2) pos -= setW; else if (pos < setW * 0.5) pos += setW; fr.scrollLeft = pos; }
    function release() { clearTimeout(tm); tm = setTimeout(function () { hold = false; pos = fr.scrollLeft; wrap(); last = 0; }, 1600); }
    fr.addEventListener('touchstart', function () { hold = true; clearTimeout(tm); }, { passive: true });
    fr.addEventListener('pointerdown', function () { hold = true; clearTimeout(tm); });
    fr.addEventListener('touchend', release, { passive: true });
    fr.addEventListener('pointerup', release);
    fr.addEventListener('scroll', function () { if (hold) release(); }, { passive: true });
    if (hasIO) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; }, { threshold: 0 }).observe(fr); else inView = true;
    function tick(ts) {
      if (!hold && inView && !document.hidden && !reduced && setW) {
        var dt = last ? Math.min(64, ts - last) : 16;
        pos += dt * 0.032; // 1秒に約32px
        wrap();
      }
      last = hold ? 0 : ts;
      requestAnimationFrame(tick);
    }
    measureMQ();
    window.addEventListener('load', measureMQ);
    var lw = window.innerWidth;
    window.addEventListener('resize', function () { if (window.innerWidth !== lw) { lw = window.innerWidth; measureMQ(); } });
    requestAnimationFrame(tick);
  }

  each('[data-sv-slides]', function (box) {
    if (spMQ.matches) { marquee(box); return; }
    var slides = box.querySelectorAll('.sv-slide');
    var frame = box.querySelector('[data-sv-frame]');
    var bar = box.querySelector('.sv-slides__prog i');
    var now = box.querySelector('[data-sv-now]');
    var toggle = box.querySelector('[data-sv-toggle]');
    var n = slides.length, cur = 0;
    var inView = false, entered = !anim, userPaused = false, hover = false;
    if (n < 2) return;
    var auto = !reduced;
    if (auto) box.classList.add('is-live');
    box.style.setProperty('--sv-int', INT + 'ms');

    function show(i, back) {
      i = (i + n) % n;
      if (i === cur) return;
      var prev = slides[cur], next = slides[i];
      each('.sv-slide', function (s) { s.classList.remove('is-prev', 'is-wipe', 'is-back'); }, box);
      prev.classList.remove('is-cur'); prev.classList.add('is-prev');
      next.classList.add('is-cur');
      if (!reduced) { next.classList.add('is-wipe'); if (back) next.classList.add('is-back'); }
      prev.setAttribute('aria-hidden', 'true'); next.removeAttribute('aria-hidden');
      cur = i; now.textContent = i + 1;
      restart();
    }
    function restart() { // 4秒の計り直し（進み具合の線を最初から）
      box.classList.remove('is-run'); void bar.offsetWidth; state();
    }
    function state() {
      var run = auto && entered && inView && !userPaused && !hover && !document.hidden;
      if (auto && entered) box.classList.add('is-run');
      box.classList.toggle('is-hold', !run);
      box.classList.toggle('is-paused', userPaused);
      if (toggle) {
        toggle.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
        toggle.setAttribute('aria-label', userPaused ? '写真の自動切り替えを再開' : '写真の自動切り替えを停止');
      }
    }
    bar.addEventListener('animationend', function () { show(cur + 1); });
    var bp = box.querySelector('[data-sv-prev]'), bn = box.querySelector('[data-sv-next]');
    if (bp) bp.addEventListener('click', function () { show(cur - 1, true); });
    if (bn) bn.addEventListener('click', function () { show(cur + 1); });
    if (toggle) toggle.addEventListener('click', function () { userPaused = !userPaused; state(); });
    if (finePointer) {
      frame.addEventListener('mouseenter', function () { hover = true; state(); });
      frame.addEventListener('mouseleave', function () { hover = false; state(); });
    } else if (auto) {
      // タップで停止・再開（スクロールのための指の動きは除く）
      var sx = 0, sy = 0;
      frame.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
      frame.addEventListener('pointerup', function (e) {
        if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) return;
        userPaused = !userPaused; state();
      });
    }
    // 左右キー（ボタンにフォーカスがあるとき）
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { show(cur - 1, true); } else if (e.key === 'ArrowRight') { show(cur + 1); }
    });
    if (hasIO) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; state(); }, { threshold: 0.25 }).observe(frame);
    } else { inView = true; }
    document.addEventListener('visibilitychange', state);
    // 登場の動きが終わってから自動切り替えを始める
    var media = box.closest('[data-sv-in]');
    if (anim && media) media.__onIn = function () { setTimeout(function () { entered = true; restart(); }, 1500); };
    else { entered = true; restart(); }
  });

  if (!anim) return;

  /* ---------- 5 工法の図 ---------- */
  (function methods() {
    var list = document.querySelector('[data-sv-methods]');
    if (!list) return;
    var items = list.querySelectorAll('[data-sv-method]');
    if (isPC() && window.matchMedia('(min-width: 1024px)').matches) {
      // PC：3つ並んでいるので、図の段が画面の中ほどに来たら左から0.2秒ずつ。
      // 2026-12-16 ユーザー指示（「開いたときに動きがついていない」）：一度きりにせず、画面から外れたら戻し、もう一度来たらまた動かす
      var figs = list.querySelector('.sv-m__fig');
      var pio = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        Array.prototype.forEach.call(items, function (it, i) { it.style.setProperty('--cd', (0.15 + i * 0.2) + 's'); it.classList.add('is-play'); });
      }, { rootMargin: '-15% 0px -30% 0px', threshold: 0 });
      var pout = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) return;
        Array.prototype.forEach.call(items, function (it) { it.classList.remove('is-play'); });
      }, { threshold: 0 });
      pio.observe(figs); pout.observe(list);
    } else {
      // 携帯・タブレット：図が画面の中ほどに来たら動かす。画面から外れたら戻し、もう一度来たらまた動かす（2026-12-16）
      var mio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) e.target.closest('[data-sv-method]').classList.add('is-play'); });
      }, { rootMargin: '-25% 0px -35% 0px', threshold: 0 });
      var out = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (!e.isIntersecting) e.target.closest('[data-sv-method]').classList.remove('is-play'); });
      }, { threshold: 0 });
      Array.prototype.forEach.call(items, function (it) { var f = it.querySelector('.sv-m__fig'); mio.observe(f); out.observe(f); });
    }
  })();

  /* ---------- 6 施工の流れ ---------- */
  (function flow() {
    var list = document.querySelector('[data-sv-flow]');
    if (!list) return;
    if (!anim) return;
    var spMQ = window.matchMedia('(max-width: 767px)');
    // PC・タブレット：画面の中ほどに来たら流す。画面から外れたら戻し、もう一度来たらまた流す（2026-12-16）
    new IntersectionObserver(function (es) { if (es[0].isIntersecting && !spMQ.matches) list.classList.add('is-play'); }, { rootMargin: '-10% 0px -30% 0px', threshold: 0 }).observe(list);
    new IntersectionObserver(function (es) { if (!es[0].isIntersecting) list.classList.remove('is-play'); }, { threshold: 0 }).observe(list);
    // スマホ：スクロールに合わせて縦の線が伸び、線が届いた工程が点く（2026-12-16 ユーザー指示。service.css 末尾）
    var steps = [].slice.call(list.querySelectorAll('.sv-flow__step')), raf = 0;
    function tick() {
      raf = 0;
      if (!spMQ.matches) { list.classList.remove('is-sp'); return; }
      list.classList.add('is-sp'); list.classList.remove('is-play');
      var r = list.getBoundingClientRect(), y = window.innerHeight * 0.62;
      var p = Math.min(1, Math.max(0, (y - r.top - 30) / Math.max(1, r.height - 60)));
      list.style.setProperty('--flow-p', p.toFixed(4));
      var cur = -1;
      steps.forEach(function (s, i) { var n = s.querySelector('.sv-flow__no').getBoundingClientRect(); var on = n.top + n.height / 2 <= y; s.classList.toggle('is-on', on); if (on) cur = i; });
      steps.forEach(function (s, i) { s.classList.toggle('is-cur', i === cur); });
    }
    var req = function () { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    tick();
  })();
})();

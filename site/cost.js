/* =========================================================
   防水テック  費用・工事の流れ（guide/cost.html）の動き（2026-12-13）
   1. 費用を決める要素：行が画面に入ると、ペン先が左から右へ走り、見積書に書き込むように文字と罫線が現れる
   2. 見積書の見本：読んでいる「確かめたいこと」と同じ番号の行が、見本の上で光る（PCは見本が左に残る）
   3. ご依頼の流れ：左の配管に、読んでいる位置まで水が満ちる。通ったステップの丸が満ち、PCは左に今のSTEPを大きく表示
   JSが動かない・動きを抑える設定では、すべての文字を最初から表示する（1は動かさない。2・3は状態の表示だけで、動きはCSSで止める）
   ========================================================= */
(function () {
  'use strict';
  var page = document.querySelector('.ct-page');
  if (!page) return;
  // 費用を決める要素：スマホはアコーディオン（2026-12-17 作り直し）。行の見出し全体を押すと開く・閉じる。
  // PC は表のように全部見せる（押しても何もしない）
  var spq = window.matchMedia('(max-width: 767px)');
  var fbtns = [].slice.call(page.querySelectorAll('.ct-factor__btn'));
  // 2026-12-17：PC・タブレットは左の名前を選ぶと右のパネルが切り替わる（マウスを乗せる・押す・キーボード）
  function setCur(li) { fbtns.forEach(function (b) { var x = b.closest('.ct-factor'); var on = x === li; x.classList.toggle('is-cur', on); if (!spq.matches) b.setAttribute('aria-expanded', on ? 'true' : 'false'); }); }
  function syncF() {
    fbtns.forEach(function (b) { var li = b.closest('.ct-factor'); if (spq.matches) b.setAttribute('aria-expanded', li.classList.contains('is-open') ? 'true' : 'false'); b.tabIndex = 0; });
    if (!spq.matches && fbtns.length && !page.querySelector('.ct-factor.is-cur')) setCur(fbtns[0].closest('.ct-factor'));
    else if (!spq.matches) setCur(page.querySelector('.ct-factor.is-cur'));
  }
  fbtns.forEach(function (b) {
    var li = b.closest('.ct-factor');
    li.addEventListener('mouseenter', function () { if (!spq.matches) setCur(li); });
    b.addEventListener('focus', function () { if (!spq.matches) setCur(li); });
    b.addEventListener('click', function () { if (!spq.matches) setCur(li); });
  });
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!spq.matches) return;
      var li = b.closest('.ct-factor'), open = !li.classList.contains('is-open');
      li.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) setTimeout(function () { var r = li.getBoundingClientRect(); if (r.bottom > innerHeight - 90) window.scrollBy({ top: Math.min(r.top - 90, r.bottom - innerHeight + 110), behavior: 'smooth' }); }, 420);
    });
  });
  if (spq.addEventListener) spq.addEventListener('change', syncF);
  syncF();
  if (!('IntersectionObserver' in window)) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. 見積書に書き込む ---------- */
  var factors = page.querySelector('[data-ct-factors]');
  if (factors && !reduce && spq.matches) {
    var rows = [].slice.call(factors.querySelectorAll('.ct-factor'));
    // 読み込んだ時点で画面より上にある行（途中から開いた・戻ってきた）は、動かさずにそのまま見せる
    var top = factors.getBoundingClientRect().top;
    if (top > -10) {
      factors.classList.add('is-armed');
      rows.forEach(function (r) { if (r.getBoundingClientRect().bottom < 0) r.classList.add('is-in'); });
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        });
      }, { threshold: 0.35, rootMargin: '0px 0px -8% 0px' });
      rows.forEach(function (r) { if (!r.classList.contains('is-in')) io.observe(r); });
    }
  }

  /* ---------- 適正な価格：線が左から引かれ、5つが順に現れる（2026-12-17） ---------- */
  var fair = page.querySelector('[data-ct-fair]');
  if (fair && !reduce && fair.getBoundingClientRect().top > 0) {
    fair.classList.add('is-armed');
    var fio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { fair.classList.add('is-in'); fio.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' });
    fio.observe(fair);
  }

  /* ---------- 部分補修か全面改修か：図の「直す範囲」を画面に入ったら広げる（2026-12-17） ---------- */
  var scope = page.querySelector('[data-ct-scope]');
  if (scope && !reduce) {
    scope.classList.add('is-armed');
    var sio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { scope.classList.add('is-in'); sio.disconnect(); } }, { rootMargin: '0px 0px -25% 0px' });
    sio.observe(scope);
  }

  /* ---------- 2. 見積書の見本と、確かめたいこと ---------- */
  var read = page.querySelector('[data-ct-read]');
  /* 2026-12-17 ユーザー指示：スマホは、見積書の見本を画面に止めたまま、スクロールするごとに 1〜6 の説明を
     吹き出しで見本の上に出す（吹き出しの先が、その番号の行を指す。指している行は光る）。
     説明の文は下の一覧（.ct-checks）と同じもの。吹き出しを使うときは一覧を隠す（文は HTML に残る） */
  if (read && window.matchMedia('(max-width: 767px)').matches && !reduce) (function tour() {
    var fig = read.querySelector('.ct-sheet'), paper = read.querySelector('.ct-sheet__paper');
    var checks = [].slice.call(read.querySelectorAll('[data-ct-mark]'));
    var marks = [].slice.call(read.querySelectorAll('[data-mark]'));
    if (!fig || !paper || !checks.length) return;
    var N = checks.length;
    var wrap = document.createElement('div'); wrap.className = 'ct-tour';
    fig.parentNode.insertBefore(wrap, fig); wrap.appendChild(fig);
    read.classList.add('is-tour');
    var bub = document.createElement('div'); bub.className = 'ct-bub'; bub.setAttribute('aria-live', 'polite');
    bub.innerHTML = '<div class="ct-bub__in"><span class="ct-bub__no"></span><div class="ct-bub__tx"><b></b><p></p></div></div><div class="ct-bub__foot"><span class="ct-bub__dots">' + checks.map(function () { return '<i></i>'; }).join('') + '</span><span class="ct-bub__hint">スクロールで次へ</span></div><span class="ct-bub__tail"></span>';
    paper.appendChild(bub);
    var hint = document.createElement('p'); hint.className = 'ct-tour__start'; hint.textContent = '↓ スクロールすると、見積書の見るところを順にご説明します';
    wrap.insertBefore(hint, fig);
    var dots = [].slice.call(bub.querySelectorAll('.ct-bub__dots i'));
    var cur = -1, STEP = 0, hd = 0;
    function headerH() { var h = document.querySelector('.bt-header'); return h ? h.getBoundingClientRect().height : 0; }
    function measure() {
      hd = headerH();
      STEP = Math.round(window.innerHeight * 0.55);
      fig.style.top = (hd + 8) + 'px';
      wrap.style.height = (fig.offsetHeight + hint.offsetHeight + STEP * N) + 'px';
      var c = cur; cur = -1; show(c < 0 ? 0 : c);
    }
    function show(i) {
      if (i === cur) return;
      cur = i;
      var n = String(i + 1), c = checks[i];
      marks.forEach(function (m) { m.classList.toggle('is-hl', m.getAttribute('data-mark') === n); });
      checks.forEach(function (x, k) { x.classList.toggle('is-cur', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); d.classList.toggle('is-done', k < i); });
      bub.querySelector('.ct-bub__no').textContent = n;
      bub.querySelector('.ct-bub__tx b').textContent = c.querySelector('h4').textContent;
      bub.querySelector('.ct-bub__tx p').textContent = c.querySelector('p').textContent;
      bub.querySelector('.ct-bub__hint').textContent = i < N - 1 ? 'スクロールで次へ' : '確認するところは以上です';
      // 指す行：その番号の最初の印
      var a = read.querySelector('[data-mark="' + n + '"] .ct-mk') || read.querySelector('[data-mark="' + n + '"]');
      var pr = paper.getBoundingClientRect(), ar = a.getBoundingClientRect(), row = a.closest('[data-mark]').getBoundingClientRect();
      var ax = ar.left + ar.width / 2 - pr.left;
      var below = (row.top + row.height / 2 - pr.top) < pr.height * 0.5;
      bub.classList.toggle('is-below', below); bub.classList.toggle('is-above', !below);
      bub.style.setProperty('--tx', Math.max(18, Math.min(pr.width - 18, ax)) + 'px');
      var y = below ? (row.bottom - pr.top + 10) : (row.top - pr.top - 10);
      bub.style.setProperty('--y', y + 'px');
      bub.classList.remove('is-pop'); void bub.offsetWidth; bub.classList.add('is-pop');
    }
    function update() {
      var r = wrap.getBoundingClientRect();
      var start = hd + 8 + hint.offsetHeight; // 見本が止まり始める位置
      var p = (start - r.top) / (STEP * N);
      show(Math.max(0, Math.min(N - 1, Math.floor(p * N))));
    }
    var raf = 0;
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }, { passive: true });
    var lw = window.innerWidth;
    window.addEventListener('resize', function () { if (window.innerWidth !== lw) { lw = window.innerWidth; measure(); update(); } });
    measure(); update();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); update(); });
  })();
  else if (read) {
    var marks = [].slice.call(read.querySelectorAll('[data-mark]'));
    var checks = [].slice.call(read.querySelectorAll('[data-ct-mark]'));
    var cur = null;
    var setCur = function (n) {
      if (n === cur) return;
      cur = n;
      marks.forEach(function (m) { m.classList.toggle('is-hl', m.getAttribute('data-mark') === n); });
      checks.forEach(function (c) { c.classList.toggle('is-cur', c.getAttribute('data-ct-mark') === n); });
    };
    // 画面のまん中あたりを通っている項目を「読んでいる項目」とする
    var io2 = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (e.isIntersecting) setCur(e.target.getAttribute('data-ct-mark')); });
    }, { rootMargin: '-42% 0px -48% 0px' });
    checks.forEach(function (c) { io2.observe(c); });
    // マウスを重ねた・キーボードで選んだ項目も光らせる
    checks.forEach(function (c) {
      c.addEventListener('mouseenter', function () { setCur(c.getAttribute('data-ct-mark')); });
    });
    // 範囲の外に出たら消す
    new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (!e.isIntersecting) setCur(null); });
    }).observe(read);
  }

  /* ---------- 3. ご依頼の流れ：配管に水が満ちる ---------- */
  var flow = page.querySelector('[data-ct-flow]');
  if (flow) {
    var list = flow.querySelector('.ct-steps');
    var fill = flow.querySelector('.ct-pipe__fill');
    var steps = [].slice.call(flow.querySelectorAll('.ct-step'));
    var nowNo = flow.querySelector('[data-ct-now]');
    var nowT = flow.querySelector('[data-ct-now-t]');
    flow.classList.add('is-live');
    var last = -2, ticking = false, near = false;
    var update = function () {
      ticking = false;
      var line = window.innerHeight * 0.55; // 画面の少し下の位置を「水面」にする
      var r = list.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height)));
      fill.style.setProperty('--p', p.toFixed(4));
      var idx = -1;
      steps.forEach(function (s, i) {
        var past = s.getBoundingClientRect().top < line;
        s.classList.toggle('is-past', past);
        if (past) idx = i;
      });
      var show = Math.max(0, idx);
      if (show !== last) {
        last = show;
        nowNo.textContent = String(show + 1).padStart(2, '0');
        nowT.textContent = steps[show].querySelector('.ct-step__t').textContent;
      }
    };
    var onScroll = function () { if (near && !ticking) { ticking = true; requestAnimationFrame(update); } };
    // 流れの近くにいる間だけ計算する
    new IntersectionObserver(function (ents) {
      near = ents[0].isIntersecting;
      if (near) onScroll();
    }, { rootMargin: '25% 0px 25% 0px' }).observe(flow);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }
})();

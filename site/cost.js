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
  // 費用を決める要素：携帯の「くわしく」で説明を開く・閉じる（2026-12-16）
  [].forEach.call(page.querySelectorAll('.ct-factor__more'), function (b) {
    b.addEventListener('click', function () {
      var li = b.closest('.ct-factor'), open = !li.classList.contains('is-open');
      li.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.textContent = open ? '閉じる' : 'くわしく';
    });
  });
  if (!('IntersectionObserver' in window)) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. 見積書に書き込む ---------- */
  var factors = page.querySelector('[data-ct-factors]');
  if (factors && !reduce) {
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

  /* ---------- 2. 見積書の見本と、確かめたいこと ---------- */
  var read = page.querySelector('[data-ct-read]');
  if (read) {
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

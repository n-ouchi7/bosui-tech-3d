/* =========================================================
   防水テック  お客様別のご案内 4ページ（for/*.html）の動き（2026-12-13）
   1) 見出しの水位：見出しが画面に入ると、下から水が満ちるように文字の色が変わる（1回だけ）。
   2) 読んでいる行の帯：お困りごとの表で、画面の中ほどにある行へ、白い帯が滑って移る。
      スクロールで読み進める位置を示すだけで、文字は最初から全部読める（薄くしない）。
   JSが動かない・動きを抑える設定・IntersectionObserver 非対応のとき：何もしない（最初から完成形）。
   動かすのは background-position と、帯の transform・height だけ（周りのレイアウトは変えない）。
   ========================================================= */
(function () {
  'use strict';
  if (!document.querySelector('.fp-page')) return;
  // 見積もりの5つのこと（fp-ck）：押すとチェック。確かめた数をバーで表示し、5つそろうとひとこと出す（2026-12-17）
  [].forEach.call(document.querySelectorAll('[data-fp-ck]'), function (ck) {
    ck.classList.add('is-js');
    var bs = [].slice.call(ck.querySelectorAll('.fp-ck__btn')), cnt = ck.querySelector('.fp-ck__cnt b');
    function upd() { var n = bs.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }).length; cnt.textContent = n; ck.style.setProperty('--p', n / bs.length); ck.classList.toggle('is-done', n === bs.length); }
    bs.forEach(function (b) { b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); upd(); }); });
  });
  // 優先順位（fp-tr）：急ぎ度のメーターを、画面に入ったら満たす
  [].forEach.call(document.querySelectorAll('[data-fp-tr]'), function (tr) {
    if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    tr.classList.add('is-armed');
    var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { tr.classList.add('is-in'); setTimeout(function () { tr.classList.remove('is-armed'); }, 1400); o.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' });
    o.observe(tr);
  });
  // タイムライン（fp-tl）：読んでいる位置まで線が満ち、通った番号が紺色に（2026-12-17）
  [].forEach.call(document.querySelectorAll('[data-fp-tl]'), function (tl) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { [].forEach.call(tl.children, function (li) { li.classList.add('is-on'); }); return; }
    var items = [].slice.call(tl.children), raf = 0;
    function upd() {
      raf = 0;
      var r = tl.getBoundingClientRect(), mark = innerHeight * 0.6, horiz = getComputedStyle(tl).display === 'grid';
      var f = horiz ? (r.top < mark ? 1 : 0) : Math.max(0, Math.min(1, (mark - r.top) / Math.max(1, r.height)));
      tl.style.setProperty('--fill', f.toFixed(3));
      var now = -1;
      items.forEach(function (li, i) { var on = horiz ? f > 0 : li.getBoundingClientRect().top < mark; li.classList.toggle('is-on', on); if (on) now = i; });
      items.forEach(function (li, i) { li.classList.toggle('is-now', i === now && !horiz && f < 1); });
    }
    tl.style.setProperty('--fill', 0);
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  });
  // 4つの場所（fp-sc）：押すと「気になる」の印。数に応じてご相談の方法を出す（2026-12-17）
  [].forEach.call(document.querySelectorAll('[data-fp-sc]'), function (sc) {
    sc.classList.add('is-js');
    var cards = [].slice.call(sc.querySelectorAll('.fp-sc__card')), res = sc.parentNode.querySelector('[data-fp-sc-res]'), msg = res && res.querySelector('[data-fp-sc-msg]');
    var def = msg ? msg.textContent : '';
    cards.forEach(function (c) { c.addEventListener('click', function () {
      c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      var n = cards.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }).length;
      if (!res) return;
      res.classList.toggle('is-on', n > 0);
      msg.textContent = n > 0 ? '気になる場所が ' + n + ' か所。その場所の写真を撮って、送っていただくだけでも状況が伝わります。' : def;
    }); });
  });
  // 画面に入ったら現れる欄（data-fp-in）
  if ('IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var inIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); inIO.unobserve(e.target); } }); }, { rootMargin: '0px 0px -18% 0px' });
    [].forEach.call(document.querySelectorAll('[data-fp-in]'), function (el) { el.classList.add('fp-in-armed'); inIO.observe(el); });
  }
  // 迷われること（fp-qc）：タッチの端末では、カードを押すと「防水テックでは」が紺色の面で開く（もう一度押すと閉じる）。2026-12-17
  var touchQ = window.matchMedia && !matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(hover: none), (pointer: coarse)');
  [].forEach.call(document.querySelectorAll('.fp-qc__item'), function (li) {
    if (!touchQ || !touchQ.matches) return;
    li.setAttribute('role', 'button');
    li.setAttribute('aria-expanded', 'false');
    var t = function () { var o = !li.classList.contains('is-open'); li.classList.toggle('is-open', o); li.setAttribute('aria-expanded', o ? 'true' : 'false'); };
    li.addEventListener('click', t);
    li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } });
  });
  // 画面に入ったカードの「＋」を一度だけ光らせて、押せることを知らせる
  if ('IntersectionObserver' in window && touchQ && touchQ.matches) {
    var qio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-seen'); qio.unobserve(e.target); } }); }, { rootMargin: '0px 0px -30% 0px' });
    [].forEach.call(document.querySelectorAll('.fp-qc__item'), function (li) { qio.observe(li); });
  }
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* ---------- 1) 見出しの水位 ---------- */
  var heads = [].slice.call(document.querySelectorAll('[data-fp-fill]'));
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -18% 0px' });
  heads.forEach(function (h) {
    var r = h.getBoundingClientRect();
    if (r.bottom < 0) return;               // すでに通り過ぎた見出しはそのまま
    h.classList.add('is-armed');
    io.observe(h);
  });

  /* ---------- 2) 読んでいる行の帯 ---------- */
  var ledger = document.querySelector('[data-fp-ledger]');
  if (!ledger) return;
  var rows = [].slice.call(ledger.querySelectorAll('.fp-row'));
  var band = document.createElement('div');
  band.className = 'fp-band';
  band.setAttribute('aria-hidden', 'true');
  ledger.insertBefore(band, ledger.firstChild);
  ledger.classList.add('has-band');
  var cur = -1, ticking = false, visible = false;

  function update() {
    ticking = false;
    var vh = window.innerHeight;
    var lr = ledger.getBoundingClientRect();
    var mid = vh * 0.5;
    // 表の外（上または下）にいるときは帯を消す
    if (lr.bottom < vh * 0.25 || lr.top > vh * 0.75) { band.classList.remove('is-on'); setCur(-1); return; }
    var best = -1, bestD = Infinity;
    rows.forEach(function (r, i) {
      var b = r.getBoundingClientRect();
      var d = mid < b.top ? b.top - mid : mid > b.bottom ? mid - b.bottom : 0;
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best < 0) return;
    var rb = rows[best].getBoundingClientRect();
    band.style.transform = 'translateY(' + (rb.top - lr.top) + 'px)';
    band.style.height = rb.height + 'px';
    band.classList.add('is-on');
    setCur(best);
  }
  function setCur(i) {
    if (i === cur) return;
    if (cur >= 0) rows[cur].classList.remove('is-cur');
    cur = i;
    if (cur >= 0) rows[cur].classList.add('is-cur');
  }
  function req() { if (visible && !ticking) { ticking = true; requestAnimationFrame(update); } }
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) req(); else { band.classList.remove('is-on'); setCur(-1); }
  }).observe(ledger);
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
})();

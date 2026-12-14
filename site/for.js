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

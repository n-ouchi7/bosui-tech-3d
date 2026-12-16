/* =========================================================
   防水テック  ページを開いたときの見出し（2026-12-16）
   費用・工事の流れ（guide/cost.html）と お客様別4ページ（for/*.html）用。
   OUR SERVICE と同じ動き：開いた直後は見出し（[data-ho-head]）が画面の中央に大きく出て、
   スクロールすると元の位置・大きさに収まり、そのあと説明文と目次（[data-ho-lead]）が現れる。
   JSが動かない・動きを抑える設定のとき：何もしない（最初から完成形）。
   ========================================================= */
(function () {
  'use strict';
  var sec = document.querySelector('[data-ho]');
  if (!sec) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var stage = sec.querySelector('[data-ho-stage]'), head = sec.querySelector('[data-ho-head]'), lead = sec.querySelector('[data-ho-lead]');
  if (!stage || !head || !lead) return;
  var hd = 0, travel = 0, k = 1, dx = 0, dy = 0, raf = 0, spMode = false;
  sec.classList.add('is-anim');
  /* 2026-12-16 ユーザー指示（スマホ確認）：スマホ（横幅767px以下）は、開いたときに大きな見出し（.fp-catch）だけを
     画面の中央に大きく出す（文字の大きさは for.css）。文字が1字ずつ下から浮かび上がり、最後に下線が引かれる。
     見出し（h1）・パンくず・説明文はその下にあり、スクロールすると現れる。下の固定ボタンも少しスクロールしてから（script.js）。
     拡大して見せる（transform）とスマホでは文字がぼやけるため、スマホでは拡大の動きを使わない。 */
  var cat = head.querySelector('.fp-catch');
  function isSP() { return document.documentElement.clientWidth < 768; }
  function splitChars(el) {
    if (!el || el.dataset.split) return;
    el.dataset.split = '1';
    var n = 0, walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var f = document.createDocumentFragment();
          Array.prototype.forEach.call(c.nodeValue.replace(/\s+/g, ''), function (ch) {
            var sp = document.createElement('span'); sp.className = 'fp-ch'; sp.style.setProperty('--c', n++); sp.textContent = ch; f.appendChild(sp);
          });
          node.replaceChild(f, c);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(el);
    el.style.setProperty('--fp-chars', n);
  }
  function spInit() {
    if (spMode) return;
    spMode = true;
    head.style.transform = ''; sec.style.height = ''; sec.classList.remove('is-pin');
    sec.classList.add('is-sp');
    sec.style.setProperty('--ho-hd', headerH() + 'px');
    // 説明文・目次は .is-low で現れる（for.css）
    splitChars(cat);
    requestAnimationFrame(function () { requestAnimationFrame(function () { sec.classList.add('is-go'); }); });
    // 見出し（h1）より下：画面に入ったら順に現れる
    var low = sec.querySelector('.fp-h1');
    if (low && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { sec.classList.add('is-low'); io.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' });
      io.observe(low);
    } else sec.classList.add('is-low');
  }
  function headerH() { var h = document.querySelector('.bt-header'); return h ? h.getBoundingClientRect().height : 0; }
  function measure() {
    if (isSP()) { spInit(); return; }
    if (spMode) { spMode = false; sec.classList.remove('is-sp'); }
    head.style.transform = 'none';
    sec.style.height = ''; sec.classList.remove('is-pin');
    hd = headerH();
    var vh = window.innerHeight, vw = document.documentElement.clientWidth;
    var natural = stage.offsetHeight;
    travel = Math.round(vh * 0.7);
    sec.classList.add('is-pin');
    sec.style.setProperty('--ho-hd', hd + 'px');
    sec.style.height = (natural + travel) + 'px';
    var st = stage.getBoundingClientRect(), r = head.getBoundingClientRect();
    // 中央に大きく：画面幅の86%・見える高さの55%まで
    k = Math.max(1, Math.min(2.2, (vw * 0.9) / r.width, ((vh - hd) * 0.62) / r.height)); // 2026-12-16 ユーザー指示：もっと大きく
    var cx = r.left + r.width / 2, cy = r.top - st.top + r.height / 2;
    dx = vw / 2 - cx;
    dy = (vh - hd) / 2 - cy;
    update();
  }
  function update() {
    raf = 0;
    if (spMode) return;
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

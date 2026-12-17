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
  var hd = 0, travel = 0, raf = 0, items = [];
  sec.classList.add('is-anim');
  /* 2026-12-17 ユーザー指示（OUR SERVICE のように）：スマホ（横幅767px以下）は、英字（.bt-pagehero__en）と
     見出しの言葉（.fp-catch）を一緒に画面の中央に大きく出し、スクロールすると一緒に滑らかに小さくなって元の位置へ収まる。
     パンくずは最初から見える。ページ名（h1）は小さくなり終わる直前に現れる。PC は言葉（.fp-catch）だけを中央に大きく（2026-12-17）。
     （1字ずつ出す動きは 2026-12-17 の指示でやめた） */
  var cat = head.querySelector('.fp-catch'), en = head.querySelector('.bt-pagehero__en');
  var h1 = head.querySelector('.fp-h1');
  function isSP() { return document.documentElement.clientWidth < 768 && !!cat && !!en; }
  function headerH() { var h = document.querySelector('.bt-header'); return h ? h.getBoundingClientRect().height : 0; }
  var lines = [];
  function textBox(el) { var r = document.createRange(); r.selectNodeContents(el); var b = r.getBoundingClientRect(); return b.width ? b : el.getBoundingClientRect(); }
  function lineEls() {
    var ph = cat ? cat.querySelectorAll('.fp-ph') : [];
    if (ph.length && getComputedStyle(ph[0]).display === 'block') return [].slice.call(ph);
    var l = cat ? cat.querySelectorAll('.fp-catch__l') : [];
    return l.length ? [].slice.call(l) : [];
  }
  function clear() {
    [head, cat, en].forEach(function (x) { if (x) { x.style.transform = 'none'; x.style.transformOrigin = ''; } });
    lines.forEach(function (x) { x.el.style.transform = ''; });
    lines = [];
    if (h1) h1.style.opacity = '';
    if (en) en.style.opacity = '';
  }
  function measure() {
    clear();
    sec.style.height = ''; sec.classList.remove('is-pin');
    var sp = isSP();
    sec.classList.toggle('is-sp', sp);
    hd = headerH();
    var vh = window.innerHeight, vw = document.documentElement.clientWidth;
    var natural = stage.offsetHeight;
    travel = Math.round(vh * 0.7);
    sec.classList.add('is-pin');
    sec.style.setProperty('--ho-hd', hd + 'px');
    sec.style.height = (natural + travel) + 'px';
    // 2026-12-17 ユーザー指示「画面中央に・ヘッダーを考慮したバランスで」：
    // 開いたとき（いちばん上）の見え方で、ヘッダーの下の見える範囲の中央（少しだけ上寄り）に置く。行はそれぞれ左右中央にそろえる
    var sy = window.scrollY || 0;
    var cy = hd + (vh - hd) * 0.48;
    if (cat) {
      var le = lineEls(), L = Infinity, R = -Infinity, boxes = [];
      le.forEach(function (x) { var b = textBox(x); boxes.push(b); L = Math.min(L, b.left); R = Math.max(R, b.right); });
      if (!isFinite(L)) { var bc = textBox(cat); L = bc.left; R = bc.right; }
      lines = le.map(function (x, i) { return { el: x, o: (L + R) / 2 - (boxes[i].left + boxes[i].right) / 2 }; });
    }
    var rc = cat ? cat.getBoundingClientRect() : null;
    if (!sp && cat) {
      // PC：最初は見出しの言葉（.fp-catch）だけを中央に大きく。英字とページ名（h1）は小さくなり終わる直前に現れる
      var w0 = R - L;
      var k = Math.max(1, Math.min(2.2, (vw * 0.86) / w0, ((vh - hd) * 0.62) / rc.height));
      items = [{ el: cat, origin: (L - rc.left).toFixed(1) + 'px 0', k: k, dx: (vw / 2 - k * w0 / 2) - L, dy: (cy - k * rc.height / 2) - (rc.top + sy) }];
    } else if (!sp) {
      var r = head.getBoundingClientRect();
      var k1 = Math.max(1, Math.min(2.2, (vw * 0.9) / r.width, ((vh - hd) * 0.62) / r.height));
      items = [{ el: head, k: k1, dx: vw / 2 - (r.left + r.width / 2), dy: cy - (r.top + sy + r.height / 2) }];
    } else {
      // スマホ：英字と言葉を一緒に中央へ
      var re = en.getBoundingClientRect(), te = textBox(en);
      var w = R - L, gap = 14;
      var k2 = Math.max(1, Math.min(2.4, (vw * 0.9) / w, ((vh - hd) * 0.62) / (rc.height + re.height + gap)));
      var H = k2 * (re.height + gap + rc.height);
      var top = cy - H / 2;
      items = [
        { el: en, origin: (te.left - re.left).toFixed(1) + 'px 0', k: k2, dx: (vw / 2 - k2 * te.width / 2) - te.left, dy: top - (re.top + sy) },
        { el: cat, origin: (L - rc.left).toFixed(1) + 'px 0', k: k2, dx: (vw / 2 - k2 * w / 2) - L, dy: top + k2 * (re.height + gap) - (rc.top + sy) }
      ];
    }
    items.forEach(function (it) { if (it.origin) it.el.style.transformOrigin = it.origin; });
    update();
  }
  function update() {
    raf = 0;
    var top = sec.getBoundingClientRect().top;
    var p = Math.min(1, Math.max(0, (hd - top) / travel));
    var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    items.forEach(function (it) {
      var s = it.k + (1 - it.k) * e;
      it.el.style.transform = e >= 1 ? '' : 'translate(' + (it.dx * (1 - e)).toFixed(1) + 'px,' + (it.dy * (1 - e)).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    });
    lines.forEach(function (x) { x.el.style.transform = e >= 1 || !x.o ? '' : 'translateX(' + (x.o * (1 - e)).toFixed(1) + 'px)'; });
    // 小さくなり終わる直前に現れるもの：スマホはページ名、PC は英字とページ名
    var op = Math.max(0, Math.min(1, (e - 0.55) / 0.4)).toFixed(3);
    if (h1) h1.style.opacity = op;
    if (en && cat && !sec.classList.contains('is-sp')) en.style.opacity = op;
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

/* =========================================================
   防水テック LP  script.js（外部ライブラリなし）
   - 設定は index.html の window.BT_CONFIG で一元管理
   - GA4 イベント名：bosuitech_line_click / bosuitech_form_start /
     bosuitech_form_submit / bosuitech_tel_click
   - 個人情報（氏名・メール・電話・住所・本文）はGA4に送らない
   ========================================================= */
(function () {
  'use strict';
  // STUDIOでは本文が複数の <div class="bt"> に分かれて出力されるため、ページ全体から探す
  var parts = document.querySelectorAll('.bt');
  if (!parts.length) return;
  var root = document.body;
  parts.forEach(function (p) { p.classList.add('bt-js'); });
  var CFG = window.BT_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.)/.test(location.hostname) || location.protocol === 'file:';

  /* ---------- GA4 ----------
     ・測定IDは BT_CONFIG.ga4Id（防水テック専用。本番公開時に設定）。空なら、ページにすでにあるGA4（大内技建サイト共通）へイベントだけを送る
     ・同じIDのタグがページにすでにあれば、読み込みも page_view も二重にしない
     ・専用IDを設定したときは、イベントの送り先をそのIDに限る（共通のGA4と二重に数えない） */
  var gaId = /^G-[A-Z0-9]+$/.test(CFG.ga4Id || '') ? CFG.ga4Id : '';
  if (gaId && !isLocal) {
    var hasTag = [].some.call(document.scripts, function (sc) { return (sc.src || '').indexOf('googletagmanager.com/gtag/js') >= 0 && (sc.src || '').indexOf(gaId) >= 0; });
    var configured = (window.dataLayer || []).some(function (d) { return d && d[0] === 'config' && d[1] === gaId; });
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') { window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); }
    if (!hasTag) { var gs = document.createElement('script'); gs.async = true; gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + gaId; document.head.appendChild(gs); }
    if (!configured) window.gtag('config', gaId);
  }
  function track(name, params) {
    params = params || {};
    params.brand = 'bosuitech';
    if (gaId) params.send_to = gaId;
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    } else {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: name }, params));
    }
    if (isLocal) console.info('[GA4]', name, params);
  }

  /* ---------- LINE ---------- */
  // URLは BT_CONFIG.lineUrl の1か所。未開設（空）の間は、LINEのボタンと「LINEで」の文言を出さない（style.css：html:not(.bt-line-on)）。
  // LINEへ移動するように見えるボタンで、フォームへ案内することはしない
  var lineReady = /^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(CFG.lineUrl || '');
  if (lineReady) {
    document.documentElement.classList.add('bt-line-on');
    root.querySelectorAll('[data-line]').forEach(function (a) {
      var loc = a.getAttribute('data-line');
      a.href = CFG.lineUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.addEventListener('click', function () { track('bosuitech_line_click', { link_location: loc }); });
    });
  }

  /* ---------- フォームへのリンク ---------- */
  root.querySelectorAll('[data-form-link]').forEach(function (a) {
    // お客様別ページ（data-form-type）からはお客様の種類を、工事内容ページ（data-form-topic）からはご相談内容を、選んだ状態でフォームを開く
    var type = a.getAttribute('data-form-type'), topic = a.getAttribute('data-form-topic');
    if (CFG.formPage && CFG.formPage !== '#contact') {
      var q = [];
      if (type) q.push('type=' + type);
      if (topic) q.push('topic=' + topic);
      if (a.getAttribute('data-form-work')) q.push('work=' + a.getAttribute('data-form-work')); // 施工事例のページから：どの事例を見ていたか
      // どのページのどのボタンから来たか（ページのパスと場所の名前だけ。個人情報は含まない）
      q.push('from=' + encodeURIComponent((location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '') || '/') + '#' + (a.getAttribute('data-form-link') || '')));
      a.href = CFG.formPage + (CFG.formPage.indexOf('?') < 0 ? '?' : '&') + q.join('&');
    }
    // フォームへの遷移の計測（個人情報は送らない：場所の名前だけ）
    a.addEventListener('click', function () { track('bosuitech_form_link_click', { link_location: a.getAttribute('data-form-link') }); });
  });

  /* ---------- 電話 ---------- */
  var tel = (CFG.tel || '').trim();
  if (tel) {
    var telHref = 'tel:' + tel.replace(/[^0-9+]/g, '');
    root.querySelectorAll('[data-tel]').forEach(function (a) {
      a.href = telHref; a.hidden = false;
      var loc = a.getAttribute('data-tel');
      a.addEventListener('click', function () { track('bosuitech_tel_click', { link_location: loc }); });
    });
    root.querySelectorAll('[data-tel-text]').forEach(function (s) { s.textContent = tel; });
    root.querySelectorAll('[data-tel-hours]').forEach(function (s) { s.textContent = CFG.telHours || ''; });
    var tb = root.querySelector('[data-tel-block]'); if (tb) tb.hidden = false;
  }

  /* ---------- ヘッダー・固定ボタン ---------- */
  var header = root.querySelector('[data-bt-header]');
  var fixbar = root.querySelector('[data-fixbar]');
  var contact = root.querySelector('#contact');
  // スマホの固定ボタン（LINE・フォーム）：ファーストビューから常に表示し、お問い合わせの欄が画面にある間だけ隠す（2026-12-11）
  var contactIn = false;
  // 2026-12-16 ユーザー指示（スマホ確認）：お客様別・費用のページ（開いたときに大きな見出しだけを見せるページ [data-ho]）は、
  // 少しスクロールしてから固定ボタンを出す
  var lateFix = !!root.querySelector('[data-ho]');
  function updateFix() { if (fixbar) fixbar.classList.toggle('is-hidden', contactIn || (lateFix && window.scrollY < window.innerHeight * 0.45)); }
  window.addEventListener('scroll', function () {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (lateFix) updateFix();
  }, { passive: true });
  updateFix();

  /* ---------- メニュー（ハンバーガー）2026-12-16 ユーザー指示：スマホ・タブレット（横幅1180px以下）
     ヘッダーのメニュー（.bt-nav）とボタンを写して、画面全体に広がるメニューを作る。
     動き：ボタンの3本線が「×」に変わり、ボタンの位置から円が広がって画面を覆い、項目が上から順に現れる。
     Escキー・項目を押す・もう一度ボタンで閉じる。開いている間は後ろのページをスクロールさせない。 */
  (function menu() {
    if (!header) return;
    var nav = header.querySelector('.bt-nav');
    var inner = header.querySelector('.bt-header__inner');
    if (!nav || !inner) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'bt-burger';
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'bt-menu');
    btn.innerHTML = '<span class="bt-burger__box" aria-hidden="true"><i></i><i></i><i></i></span><span class="bt-burger__t">メニュー</span>';
    inner.appendChild(btn);
    var panel = document.createElement('div');
    panel.className = 'bt-menu'; panel.id = 'bt-menu'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'メニュー');
    var items = [];
    var brand = header.querySelector('.bt-brand');
    if (brand) items.push({ href: brand.getAttribute('href'), t: 'トップ', en: 'TOP' });
    var EN = { '工事内容': 'SERVICE', '施工事例': 'WORKS', 'お客様別': 'FOR YOU', '費用・流れ': 'COST & FLOW', 'よくある質問': 'Q&A' };
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) { var t = a.textContent.trim(); items.push({ href: a.getAttribute('href'), t: t, en: EN[t] || '' }); });
    var h = '<div class="bt-menu__in"><ol class="bt-menu__list">';
    items.forEach(function (it, i) {
      h += '<li style="--i:' + i + '"><a href="' + it.href + '"><span class="bt-menu__no">' + (i < 9 ? '0' : '') + (i + 1) + '</span><span class="bt-menu__t">' + it.t + '</span>' + (it.en ? '<span class="bt-menu__en">' + it.en + '</span>' : '') + '</a></li>';
    });
    h += '</ol><div class="bt-menu__cta" style="--i:' + items.length + '"></div></div>';
    panel.innerHTML = h;
    var cta = panel.querySelector('.bt-menu__cta');
    Array.prototype.forEach.call(header.querySelectorAll('.bt-header__cta a'), function (a) {
      var c = a.cloneNode(true); c.classList.remove('bt-btn--sm');
      if (c.hasAttribute('data-line')) { c.setAttribute('data-line', 'menu'); c.addEventListener('click', function () { track('bosuitech_line_click', { link_location: 'menu' }); }); }
      if (c.hasAttribute('data-form-link')) { c.setAttribute('data-form-link', 'menu'); c.addEventListener('click', function () { track('bosuitech_form_link_click', { link_location: 'menu' }); }); }
      cta.appendChild(c);
    });
    header.parentNode.insertBefore(panel, header.nextSibling); // .bt の中に置く（色・文字の設定を引き継ぐ）
    var open = false, tm = 0;
    function set(on) {
      if (on === open) return;
      open = on; clearTimeout(tm);
      btn.setAttribute('aria-expanded', String(on));
      btn.querySelector('.bt-burger__t').textContent = on ? '閉じる' : 'メニュー';
      var r = btn.getBoundingClientRect();
      panel.style.setProperty('--bt-hdr', Math.round(header.getBoundingClientRect().bottom) + 'px');
      panel.style.setProperty('--mx', Math.round(r.left + r.width / 2) + 'px');
      panel.style.setProperty('--my', Math.round(r.top + r.height / 2) + 'px');
      document.documentElement.classList.toggle('bt-menu-open', on);
      if (on) {
        panel.hidden = false; void panel.offsetWidth; panel.classList.add('is-open');
        var f = panel.querySelector('a'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 60);
      } else {
        panel.classList.remove('is-open');
        tm = setTimeout(function () { panel.hidden = true; }, reduceMotion ? 0 : 520);
      }
    }
    btn.addEventListener('click', function () { set(!open); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); else if (e.target === panel) set(false); });
    document.addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') { set(false); btn.focus(); }
      if (e.key === 'Tab') { // メニューの中だけを行き来する
        var f = [btn].concat([].slice.call(panel.querySelectorAll('a')));
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    window.addEventListener('resize', function () { if (open && window.innerWidth > 1180) set(false); });
  })();
  if ('IntersectionObserver' in window) {
    if (contact) new IntersectionObserver(function (e) { contactIn = e[0].isIntersecting; updateFix(); }, { threshold: 0.05 }).observe(contact);
  }
  // 繰り返し続く飾りのアニメーション（雨のしずく）は、画面に入っていない間は止める（ページ上部の3Dの再生を重くしないため）
  if ('IntersectionObserver' in window) Array.prototype.forEach.call(root.querySelectorAll('.bt-rain'), function (el) {
    new IntersectionObserver(function (e) { el.classList.toggle('is-offscreen', !e[0].isIntersecting); }).observe(el.ownerSVGElement || el);
  });

  /* ---------- 「防水工事のご相談」（LINE／フォームを選ぶ枠）：外側のクリック・Escキーで閉じる。選んだら閉じる ---------- */
  Array.prototype.forEach.call(root.querySelectorAll('[data-consult]'), function (d) {
    document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
    Array.prototype.forEach.call(d.querySelectorAll('a'), function (a) { a.addEventListener('click', function () { d.open = false; }); });
  });

  /* スクロールで表示する動き・ファーストビューの演出は motion/bt-motion.js と embeds/ に移しました（2026-12-10） */

  /* ---------- お客様別タブ ---------- */
  var tabs = root.querySelector('[data-tabs]');
  if (tabs) {
    var btns = [].slice.call(tabs.querySelectorAll('[role="tab"]'));
    var select = function (btn, focus) {
      btns.forEach(function (b) {
        var on = b === btn;
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(b.getAttribute('aria-controls'));
        panel.hidden = !on;
        if (on) { panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering'); }
      });
      if (focus) btn.focus();
    };
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { select(b); });
      b.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowRight') n = btns[(i + 1) % btns.length];
        if (k === 'ArrowLeft') n = btns[(i - 1 + btns.length) % btns.length];
        if (k === 'Home') n = btns[0];
        if (k === 'End') n = btns[btns.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    // 上部ショートカット（#for-xxx）からタブを開く
    var openFromHash = function (hash) {
      var b = btns.filter(function (x) { return '#' + x.getAttribute('aria-controls') === hash; })[0];
      if (b) { select(b); document.getElementById(b.getAttribute('aria-controls')).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); return true; }
      return false;
    };
    root.querySelectorAll('a[href^="#for-"]').forEach(function (a) {
      a.addEventListener('click', function (e) { if (openFromHash(a.getAttribute('href'))) e.preventDefault(); });
    });
    if (/^#for-/.test(location.hash)) openFromHash(location.hash);
  }

  /* ---------- ページ内スクロール ---------- */
  root.addEventListener('click', function (e) {
    var a = e.target.closest('.bt a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    var t = document.querySelector(id);
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', id);
  });

  /* ---------- 施工事例カルーセル ---------- */
  var car = root.querySelector('[data-carousel]');
  if (car) {
    var prev = root.querySelector('[data-carousel-prev]');
    var next = root.querySelector('[data-carousel-next]');
    var step = function () { var c = car.querySelector('.bt-case'); return c ? c.getBoundingClientRect().width + 24 : 400; };
    var upd = function () {
      prev.disabled = car.scrollLeft < 8;
      next.disabled = car.scrollLeft + car.clientWidth > car.scrollWidth - 8;
    };
    prev.addEventListener('click', function () { car.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
    next.addEventListener('click', function () { car.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }); });
    car.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  /* ---------- Before / After ---------- */
  root.querySelectorAll('[data-ba]').forEach(function (ba) {
    var r = ba.querySelector('.bt-ba__range');
    var set = function () { ba.style.setProperty('--pos', r.value + '%'); };
    r.addEventListener('input', set); set();
  });

  /* ---------- 写真の拡大表示（施工事例） ----------
     <a data-zoom href="大きい画像"> を押すと拡大。同じ [data-zoom-group] の写真は 前へ／次へ・左右キー・スワイプで切り替え。
     JS が動かない環境では、リンク先の画像がそのまま開く。 */
  var zoomLinks = root.querySelectorAll('a[data-zoom]');
  if (zoomLinks.length) {
    var ico = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var lb = document.createElement('div');
    lb.className = 'bt-lb'; lb.hidden = true;
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', '写真の拡大表示');
    lb.innerHTML = '<div class="bt-lb__stage"><img class="bt-lb__img" alt="" decoding="async">' +
      '<button type="button" class="bt-lb__btn bt-lb__prev" aria-label="前の写真">' + ico('M15 5l-7 7 7 7') + '</button>' +
      '<button type="button" class="bt-lb__btn bt-lb__next" aria-label="次の写真">' + ico('M9 5l7 7-7 7') + '</button></div>' +
      '<p class="bt-lb__bar"><span class="bt-lb__cap"></span><span class="bt-lb__count"></span></p>' +
      '<button type="button" class="bt-lb__btn bt-lb__close" aria-label="閉じる">' + ico('M6 6l12 12M18 6L6 18') + '</button>';
    parts[parts.length - 1].appendChild(lb);
    var lbImg = lb.querySelector('.bt-lb__img'), lbCap = lb.querySelector('.bt-lb__cap'), lbCount = lb.querySelector('.bt-lb__count');
    var lbPrev = lb.querySelector('.bt-lb__prev'), lbNext = lb.querySelector('.bt-lb__next'), lbClose = lb.querySelector('.bt-lb__close');
    var lbItems = [], lbIdx = 0, lbOpener = null, lbScrollY = 0;
    var lbShow = function (i, ph) {
      lbIdx = (i + lbItems.length) % lbItems.length;
      var a = lbItems[lbIdx], im = a.querySelector('img');
      lbImg.style.width = lbImg.style.height = '';
      if (ph) {
        // 広がる動きのあいだは、一覧の写真（読み込み済み）を拡大写真と同じ大きさで見せ、大きい画像が届いたら差し替える
        var W = +ph.getAttribute('width') || ph.naturalWidth, H = +ph.getAttribute('height') || ph.naturalHeight;
        var sp = innerWidth < 768, maxW = Math.min(innerWidth - (sp ? 0 : 32), 1447), maxH = innerHeight - (sp ? 150 : 120) - (sp ? 0 : 28);
        var k = Math.min(1, maxW / W, maxH / H);
        lbImg.style.width = Math.round(W * k) + 'px'; lbImg.style.height = Math.round(H * k) + 'px';
        lbImg.classList.remove('is-loading');
        lbImg.onload = null;
        lbImg.src = ph.currentSrc || ph.src;
        var full = new Image();
        full.onload = function () { if (lbItems[lbIdx] === a && !lb.hidden) { lbImg.src = a.href; } };
        full.src = a.href;
      } else {
        lbImg.classList.add('is-loading');
        lbImg.onload = function () { lbImg.classList.remove('is-loading'); };
        lbImg.src = a.href;
      }
      lbImg.alt = im ? im.alt : (a.getAttribute('data-alt') || '');
      lbCap.textContent = a.getAttribute('data-caption') || (im ? im.alt : '');
      var many = lbItems.length > 1;
      lbPrev.hidden = lbNext.hidden = !many;
      lbCount.textContent = many ? (lbIdx + 1) + ' / ' + lbItems.length : '';
      // 前後の写真を先に読み込んでおく
      if (many) [1, -1].forEach(function (d) { var n = new Image(); n.src = lbItems[(lbIdx + d + lbItems.length) % lbItems.length].href; });
    };
    /* 2026-12-14 押した写真の位置から広がり、閉じるとその写真へ戻る（Origin awareness）。
       一覧の写真（切り抜かれた形）から、拡大写真の形へ、切り抜きをほどきながら移る */
    var lbThumb = function (a) { var im = a.querySelector('img') || (a.closest('figure') || a.parentNode).querySelector('img'); return im && im.complete && im.naturalWidth ? im : null; };
    var lbVisible = function (el) { var r = el.getBoundingClientRect(); return r.width > 20 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    var LB_EASE = 'cubic-bezier(.22,.8,.24,1)', lbBusy = false;
    // 一覧の写真の位置・切り抜きを、拡大写真の座標で表す
    var lbFrom = function (t) {
      var f = lbImg.getBoundingClientRect(), s = t.getBoundingClientRect();
      var k = Math.max(s.width / f.width, s.height / f.height);
      var cx = s.left + s.width / 2, cy = s.top + s.height / 2;
      var ix = Math.max(0, (f.width - s.width / k) / 2), iy = Math.max(0, (f.height - s.height / k) / 2);
      var r = parseFloat(getComputedStyle(t).borderTopLeftRadius) || 0;
      return { tf: 'translate(' + (cx - (f.left + f.width / 2)) + 'px,' + (cy - (f.top + f.height / 2)) + 'px) scale(' + k + ')',
        clip: 'inset(' + iy + 'px ' + ix + 'px round ' + (r / k) + 'px)' };
    };
    var lbFly = function (t, back, done) {
      var o = lbFrom(t), st = lbImg.style;
      st.transition = 'none';
      if (!back) { st.transform = o.tf; st.clipPath = o.clip; lbImg.offsetWidth; }
      st.transition = 'transform ' + (back ? .42 : .56) + 's ' + LB_EASE + ', clip-path ' + (back ? .42 : .56) + 's ' + LB_EASE;
      st.transform = back ? o.tf : ''; st.clipPath = back ? o.clip : 'inset(0px 0px round 6px)';
      var fin = function () { lbImg.removeEventListener('transitionend', fin); clearTimeout(tm); st.transition = ''; if (!back) st.clipPath = ''; done && done(); };
      var tm = setTimeout(fin, 700);
      lbImg.addEventListener('transitionend', fin);
    };
    var lbOpen = function (a) {
      if (lbBusy) return;
      var g = a.closest('[data-zoom-group]');
      lbItems = g ? Array.prototype.slice.call(g.querySelectorAll('a[data-zoom]')) : [a];
      lbOpener = a;
      lbScrollY = window.scrollY;
      var t = reduceMotion ? null : lbThumb(a);
      document.documentElement.style.overflow = 'hidden';
      lb.hidden = false;
      lbShow(lbItems.indexOf(a), t);
      requestAnimationFrame(function () { lb.classList.add('is-open'); });
      if (t) { lb.classList.add('is-flying'); t.style.visibility = 'hidden'; lbFly(t, false, function () { t.style.visibility = ''; lb.classList.remove('is-flying'); }); }
      lbClose.focus({ preventScroll: true });
    };
    var lbEnd = function () {
      lb.classList.remove('is-open', 'is-flying', 'is-closing');
      lb.hidden = true;
      lbImg.removeAttribute('src'); lbImg.style.transform = lbImg.style.clipPath = lbImg.style.width = lbImg.style.height = '';
      lbBusy = false;
    };
    var lbHide = function () {
      if (lbBusy) return;
      var a = lbItems[lbIdx], t = (!reduceMotion && a && lbImg.naturalWidth) ? lbThumb(a) : null;
      document.documentElement.style.overflow = '';
      if (Math.abs(window.scrollY - lbScrollY) > 2) window.scrollTo(0, lbScrollY);
      if (lbOpener) lbOpener.focus({ preventScroll: true });
      if (t && lbVisible(t)) { lbBusy = true; lb.classList.add('is-closing'); lb.classList.remove('is-open'); t.style.visibility = 'hidden'; lbFly(t, true, function () { t.style.visibility = ''; lbEnd(); }); }
      else lbEnd();
    };
    zoomLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; // 新しいタブで開く操作はそのまま
        e.preventDefault(); lbOpen(a);
      });
    });
    window.addEventListener('resize', function () { if (!lb.hidden) lbImg.style.width = lbImg.style.height = ''; });
    lbPrev.addEventListener('click', function () { lbShow(lbIdx - 1); });
    lbNext.addEventListener('click', function () { lbShow(lbIdx + 1); });
    lbClose.addEventListener('click', lbHide);
    // 写真の外側（暗い部分）を押すと閉じる
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('bt-lb__stage') || e.target.classList.contains('bt-lb__bar')) lbHide(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); lbHide(); }
      else if (e.key === 'ArrowLeft' && lbItems.length > 1) { e.preventDefault(); lbShow(lbIdx - 1); }
      else if (e.key === 'ArrowRight' && lbItems.length > 1) { e.preventDefault(); lbShow(lbIdx + 1); }
      else if (e.key === 'Tab') {
        // フォーカスを拡大表示の中にとどめる
        var f = [lbPrev, lbNext, lbClose].filter(function (b) { return !b.hidden; });
        var at = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    // スワイプで前後の写真へ（ピンチ操作の妨げにならないよう、指1本の横移動だけ）
    var sx = null, sy = 0;
    lb.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } else sx = null; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null || lbItems.length < 2) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) lbShow(lbIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  /* ---------- 要確認マーク（ローカルプレビューのみ） ---------- */
  var tgl = root.querySelector('[data-review-toggle]');
  if (isLocal && tgl) {
    parts.forEach(function (p) { p.classList.add('is-review'); });
    tgl.hidden = false;
    tgl.addEventListener('click', function () {
      var on = !parts[0].classList.contains('is-review');
      parts.forEach(function (p) { p.classList.toggle('is-review', on); });
      tgl.textContent = '要確認箇所：' + (on ? '表示中' : '非表示');
    });
  }

  // お問い合わせフォームの処理は contact.js（専用お問い合わせフォーム contact/index.html）にある（2026-12-13）
})();

/* ---------- お客様別のご案内（トップページ #customers）の動き（2026-12-13） ----------
   ① 画面に入ると、細い線がカードの縁を一筆でなぞる（シーリング材を打つように。4枚が0.14秒ずつ順に）。
      なぞり終えた線は、ふだんの細い枠線に置き換わる。
   ② 名前の文字が、左右に広がった位置から、にじみを残して中央へ集まる（1文字ずつに分けるのは動かすときだけ。HTMLの文字はそのまま）。
   ③ PC（マウス）で重ねると、マウスが入ってきた辺から紺色が満ち、離れると出ていった辺へ引いていく。
   動きを抑える設定・IntersectionObserver 非対応・すでに通り過ぎた位置から開いたときは ①② をしない（最初から完成形）。
   タップの操作は妨げない（線と色の層は pointer-events: none）。 */
(function () {
  'use strict';
  var sec = document.querySelector('.bt-for');
  var list = sec && sec.querySelector('[data-for-cards]');
  if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.bt-for__card'));
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var NS = 'http://www.w3.org/2000/svg';

  /* ③ マウスを重ねたとき（2026-12-14 ユーザー指示：スマホでも、指が触れた辺から紺色が満ちる。少し見せてからページへ移動） */
  {
    cards.forEach(function (a) {
      var fill = document.createElement('span');
      fill.className = 'bt-for__fill';
      fill.setAttribute('aria-hidden', 'true');
      a.insertBefore(fill, a.firstChild);
      function edge(e) {
        var r = a.getBoundingClientRect();
        var d = [e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY];
        var m = d.indexOf(Math.min.apply(null, d));
        var s = a.style;
        s.setProperty('--ox', ['left', 'right', 'center', 'center'][m]);
        s.setProperty('--oy', ['center', 'center', 'top', 'bottom'][m]);
        s.setProperty('--sx', m < 2 ? '0' : '1');
        s.setProperty('--sy', m < 2 ? '1' : '0');
      }
      a.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        edge(e);
        fill.style.transition = 'none';
        void fill.offsetWidth;            // 入ってきた辺に縮めた状態を確定してから満たす
        fill.style.transition = '';
        a.classList.add('is-hot');
      });
      a.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        edge(e);
        a.classList.remove('is-hot');
      });
      // 指・ペン：触れた辺から満ちる。スクロールに変わったら引く。タップなら満ちてから移動
      var tdown = 0;
      a.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        tdown = performance.now();
        edge(e);
        fill.style.transition = 'none';
        void fill.offsetWidth;
        fill.style.transition = '';
        a.classList.add('is-hot');
      });
      a.addEventListener('pointercancel', function () { a.classList.remove('is-hot'); });
      a.addEventListener('click', function (e) {
        if (!tdown || reduced || e.metaKey || e.ctrlKey || e.shiftKey) return;
        var wait = 420 - (performance.now() - tdown); tdown = 0;
        if (wait <= 30) return;
        e.preventDefault();
        var href = a.href;
        setTimeout(function () { location.href = href; }, wait);
      });
    });
    // 戻るボタンで戻ってきたとき、色を元に戻す
    window.addEventListener('pageshow', function () { cards.forEach(function (a) { a.classList.remove('is-hot'); }); });
  }

  /* ①② 画面に入ったとき */
  if (reduced || !('IntersectionObserver' in window)) return;
  if (sec.getBoundingClientRect().bottom < 0) return;
  function sizeSeal(a, rect) {
    var w = a.offsetWidth, h = a.offsetHeight;
    var rad = parseFloat(getComputedStyle(a).borderTopLeftRadius) || 0;
    var x = 0.75, wi = w - 1.5, hi = h - 1.5, r = Math.max(0, rad - 0.75);
    rect.setAttribute('x', x); rect.setAttribute('y', x);
    rect.setAttribute('width', wi); rect.setAttribute('height', hi);
    rect.setAttribute('rx', r); rect.setAttribute('ry', r);
    a.style.setProperty('--len', (2 * (wi + hi) - (8 - 2 * Math.PI) * r).toFixed(1));
  }
  var rects = [];
  cards.forEach(function (a, i) {
    var d = i * 0.14;
    a.style.setProperty('--d', d + 's');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'bt-for__seal');
    svg.setAttribute('aria-hidden', 'true');
    var rect = document.createElementNS(NS, 'rect');
    svg.appendChild(rect);
    a.appendChild(svg);
    rects.push([a, rect]);
    sizeSeal(a, rect);
    // 名前を1文字ずつに分け、中央から離れた文字ほど外側から集まる
    var name = a.querySelector('[data-for-name]');
    var chars = [];
    [].slice.call(name.querySelectorAll('.bt-ph')).forEach(function (p) {
      var t = p.textContent; p.textContent = '';
      Array.prototype.forEach.call(t, function (c) {
        var s = document.createElement('span');
        s.className = 'bt-for__ch'; s.textContent = c;
        p.appendChild(s); chars.push(s);
      });
    });
    var mid = (chars.length - 1) / 2;
    chars.forEach(function (s, j) {
      var k = j - mid;
      s.style.setProperty('--dx', (k * 0.42).toFixed(2) + 'em');
      s.style.setProperty('--cd', (d + 0.32 + Math.abs(k) * 0.035).toFixed(3) + 's');
    });
  });
  sec.classList.add('is-armed');
  window.addEventListener('resize', function () { if (!sec.classList.contains('is-in')) rects.forEach(function (x) { sizeSeal(x[0], x[1]); }); });
  var io = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    rects.forEach(function (x) { sizeSeal(x[0], x[1]); });
    requestAnimationFrame(function () { sec.classList.add('is-in'); });
  }, { threshold: 0.3 });
  io.observe(list);
})();

/* =========================================================
   費用・工事の流れへの導線（トップページ・2026-12-13）
   画面に入ると、上の罫線が左から引かれ、しずくが線の上を矢印の位置まで流れて落ちる（1回だけ）。
   動きを抑える設定・JSなし・すでに通り過ぎている場合は、最初から完成した状態
   ========================================================= */
(function () {
  'use strict';
  var a = document.querySelector('[data-costlink]');
  if (!a || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (a.getBoundingClientRect().top < window.innerHeight * 0.9) return;
  var setRun = function () {
    var go = a.querySelector('.bt-costlink__go');
    var r = a.getBoundingClientRect(), g = go.getBoundingClientRect();
    a.style.setProperty('--run', Math.max(0, g.left + g.width / 2 - r.left - 3) + 'px');
  };
  setRun();
  a.classList.add('is-armed');
  var io = new IntersectionObserver(function (ents) {
    if (!ents[0].isIntersecting) return;
    setRun();
    a.classList.add('is-in');
    io.disconnect();
  }, { threshold: 0.6 });
  io.observe(a);
})();

/* ---------- よくあるご質問：分割シャッター（2026-12-13） ----------
   質問（<summary>）を押す／Enter・Space で開閉。回答はもとからHTMLにあり、JSなしでも <details> として開閉できる。
   開く：回答の高さを広げる → 回答を覆う縦長の紺のパネル（PC 7枚・スマホ 5枚）が左から順に上へ格納され、奥から回答が現れる。
   閉じる：パネルが右から順に下りて覆い、高さを畳む。
   質問の数が多いページほど少し速くする（--sh-d）。動きを抑える設定ではパネルを使わず、そのまま開閉する。 */
(function () {
  'use strict';
  var items = [].slice.call(document.querySelectorAll('.bt .bt-qa'));
  if (!items.length) return;
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var count = items.length;
  var dur = count > 6 ? 0.46 : count > 4 ? 0.52 : 0.56; // 1枚のパネルが上がる時間（秒）
  items.forEach(function (d) {
    var sum = d.querySelector('summary');
    var box = d.querySelector('.bt-qa__a');
    if (!sum || !box) return;
    var busy = false;
    function panels() {
      var n = window.innerWidth < 768 ? 5 : 7;
      var sh = box.querySelector('.bt-shutter');
      if (!sh || sh.children.length !== n) {
        if (sh) sh.remove();
        sh = document.createElement('span'); sh.className = 'bt-shutter'; sh.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < n; i++) { var p = document.createElement('i'); p.style.setProperty('--i', i); sh.appendChild(p); }
        box.appendChild(sh);
      }
      d.style.setProperty('--n', n); d.style.setProperty('--sh-d', dur + 's');
      return n;
    }
    function end(ms, fn) { setTimeout(fn, ms); }
    sum.addEventListener('click', function (e) {
      if (mq && mq.matches) return; // 動きを抑える設定：ふだんの <details> の開閉
      e.preventDefault();
      if (busy) return;
      busy = true;
      var n = panels();
      if (!d.open) {
        d.classList.remove('is-shut-close'); d.classList.add('is-shut');
        d.open = true;
        var h = box.scrollHeight;
        box.style.height = '0px';
        box.offsetHeight; // 高さ0を確定させてから広げる
        box.style.transition = 'height .42s cubic-bezier(.22,.61,.36,1)';
        box.style.height = h + 'px';
        requestAnimationFrame(function () { d.classList.add('is-shut-open'); });
        end(Math.round((0.1 + dur + (n - 1) * 0.055) * 1000) + 60, function () {
          box.style.height = ''; box.style.transition = '';
          d.classList.remove('is-shut', 'is-shut-open'); busy = false;
        });
      } else {
        var ps = [].slice.call(box.querySelectorAll('.bt-shutter i'));
        ps.forEach(function (p) { p.style.transform = 'scaleY(0)'; }); // 開いた状態（パネルは上に格納）から始める
        d.classList.add('is-shut'); d.classList.remove('is-shut-open');
        box.style.height = box.scrollHeight + 'px';
        box.offsetHeight;
        ps.forEach(function (p) { p.style.transform = ''; });
        d.classList.add('is-shut-close');
        var cover = Math.round((dur * 0.6 + (n - 1) * 0.055 * 0.6) * 1000);
        end(cover, function () {
          box.style.transition = 'height .34s cubic-bezier(.4,0,.2,1)';
          box.style.height = '0px';
          end(360, function () {
            d.open = false;
            box.style.height = ''; box.style.transition = '';
            d.classList.remove('is-shut', 'is-shut-close'); busy = false;
          });
        });
      }
    });
  });
})();

/* =========================================================
   防水テック 施工事例の詳細ページ（STUDIO CMS 版）works-cms.js（2026-12-15）
   STUDIO の動的ページ（/bosui-tech/works/:slug）で、CMS につないだ標準パーツと
   head の <meta name="bt-w-…">（CMS の文字項目）から、固定ページと同じ詳細ページを組み立てる。
     #bt-cms-title  … h1（タイトル）          → そのまま見出しとして使う
     #bt-cms-before / #bt-cms-after … 画像（施工前・施工後の写真）
     #bt-cms-body   … リッチテキスト「施工内容（説明文）」
     #bt-cms-note   … リッチテキスト「補足（写真の加工などの注意書き）」
     #bt-cms-proc   … リッチテキスト「施工の様子（写真と説明）」：写真1枚ごとに説明（キャプション）
   空の項目は行ごと出さない。works.js（比較スライダー・ギャラリー）と script.js（拡大表示）より先に読み込む。
   ========================================================= */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var title = $('bt-cms-title');
  var main = document.querySelector('[data-cms-main]');
  if (!title || !main) return;
  document.documentElement.classList.add('wd-js');

  var h = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var meta = function (k) {
    var m = document.querySelector('meta[name="bt-w-' + k + '"]');
    var v = m ? (m.getAttribute('content') || '').trim() : '';
    return /^\{\{[^}]*\}\}$|\[object Object\]|^(?:undefined|null)$/.test(v) ? '' : v;
  };
  var richEmpty = function (el) { return !el || (!el.textContent.trim() && !el.querySelector('img')); };
  // STUDIO の画像パーツは背景画像（style の --img-origin）。URL の s-幅x高さ から大きさを読む
  var pic = function (el, alt) {
    if (!el) return null;
    var m = (el.getAttribute('style') || '').match(/--img-origin:\s*url\(["']?([^"')]+)["']?\)/);
    if (!m) return null;
    var wh = m[1].match(/\/s-(\d+)x(\d+)_/);
    return { src: m[1], alt: alt || '', w: wh ? +wh[1] : 1200, h: wh ? +wh[2] : 900 };
  };
  var imgTag = function (p, o) {
    o = o || {};
    return '<img src="' + h(p.src) + '" alt="' + h(p.alt) + '" width="' + p.w + '" height="' + p.h + '"' +
      (o.lazy ? ' loading="lazy"' : ' fetchpriority="high"') + ' decoding="async">';
  };
  var name = title.textContent.trim();
  var slug = (location.pathname.replace(/\/+$/, '').split('/').pop() || '').replace(/[^a-z0-9-]/gi, '');
  var before = pic($('bt-cms-before'), meta('alt-before'));
  var after = pic($('bt-cms-after'), meta('alt-after'));
  if (!after && before) { after = before; before = null; }

  // ---------- 見出し（パンくず・分類・h1） ----------
  var chips = [meta('kind'), meta('building'), meta('place')].filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  var hero = document.createElement('section');
  hero.className = 'bt-wd-hero';
  hero.setAttribute('aria-labelledby', 'bt-cms-title');
  hero.innerHTML = '<div class="bt-wrap"><nav class="bt-crumb" aria-label="パンくずリスト"><ol><li><a href="/bosui-tech">防水テック</a></li>' +
    '<li><a href="/bosui-tech/works">施工事例</a></li><li aria-current="page">' + h(name) + '</li></ol></nav>' +
    (chips.length ? '<ul class="bt-wd-hero__cats">' + chips.map(function (c) { return '<li>' + h(c) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  title.className = 'bt-wd-hero__title';
  title.removeAttribute('style');
  hero.firstChild.appendChild(title);

  // ---------- 施工前・施工後 ----------
  var ba = '';
  if (after && before) {
    ba = '<section class="bt-wd-ba" aria-label="施工前・施工後の比較"><div class="bt-wd-ba__pin" data-wd-pin><div class="bt-wrap"><div class="bt-wd-ba__frame">' +
      '<div class="bt-ba" data-ba data-wd-ba>' +
      '<div class="bt-ba__img bt-ba__after">' + imgTag(after) + '<span class="bt-ba__tag">AFTER</span></div>' +
      '<div class="bt-ba__img bt-ba__before">' + imgTag(before) + '<span class="bt-ba__tag">BEFORE</span></div>' +
      '<input class="bt-ba__range" type="range" min="0" max="100" value="50" aria-label="施工前と施工後の比較位置（' + h(name) + '）">' +
      '<span class="bt-ba__handle" aria-hidden="true"></span></div></div>' +
      '<p class="bt-wd-ba__hint" data-wd-hint>中央の線を左右に動かして、施工前と施工後を比べられます。</p></div></div></section>';
  } else if (after) {
    ba = '<section class="bt-wd-ba bt-wd-ba--single" aria-label="施工後の写真"><div class="bt-wrap"><div class="bt-wd-ba__frame"><div class="bt-ba bt-ba--single">' +
      imgTag(after) + '</div></div></div></section>';
  }

  // ---------- 施工概要（空の行は出さない） ----------
  var ROWS = [['area', '施工エリア'], ['building', '建物種別'], ['place', '施工箇所'], ['work', '工事内容'],
    ['method', '施工工法'], ['size', '施工面積'], ['period', '工事期間'], ['cost', '施工費用']];
  var rows = ROWS.filter(function (r) { return meta(r[0]); });
  var ov = document.createElement('section');
  ov.className = 'bt-wd-sec bt-wd-ov';
  ov.setAttribute('aria-labelledby', 'ov-h');
  ov.innerHTML = '<div class="bt-wrap"><h2 id="ov-h" class="bt-wd-h2"><span class="bt-wd-h2__en">OUTLINE</span>施工概要</h2></div>';
  var ovWrap = ov.firstChild;
  var bodyEl = $('bt-cms-body');
  if (!richEmpty(bodyEl)) { bodyEl.className = 'bt-wd-lead'; bodyEl.removeAttribute('style'); ovWrap.appendChild(bodyEl); }
  if (rows.length) {
    var dl = document.createElement('dl');
    dl.className = 'bt-wd-ov__list';
    dl.innerHTML = rows.map(function (r) { return '<div><dt>' + r[1] + '</dt><dd>' + h(meta(r[0])) + '</dd></div>'; }).join('');
    ovWrap.appendChild(dl);
  }
  var noteEl = $('bt-cms-note');
  if (!richEmpty(noteEl)) { noteEl.className = 'bt-wd-note'; noteEl.removeAttribute('style'); ovWrap.appendChild(noteEl); }

  // ---------- 施工の様子（リッチテキストの写真と説明 → ギャラリー） ----------
  var procEl = $('bt-cms-proc');
  var proc = [], procText = [];
  if (procEl) {
    Array.prototype.forEach.call(procEl.children, function (n) {
      var im = n.querySelector && (n.tagName === 'IMG' ? n : n.querySelector('img'));
      if (im) {
        var src = im.getAttribute('data-sd-img-src') || im.getAttribute('src') || '';
        if (/^data:/.test(src)) { var ns = n.querySelector('noscript'); var mm = ns && ns.textContent.match(/src="([^"]+)"/); src = mm ? mm[1].replace(/_small(\.\w+)$/, '$1') : ''; }
        if (!src) return;
        var cap = n.querySelector('figcaption');
        var wh = src.match(/\/s-(\d+)x(\d+)_/);
        proc.push({ src: src, alt: im.getAttribute('alt') || '', name: cap ? cap.textContent.trim() : '', w: wh ? +wh[1] : 1200, h: wh ? +wh[2] : 900 });
      } else if (n.textContent.trim()) procText.push(n);
    });
  }
  var gal = null;
  if (proc.length || procText.length) {
    gal = document.createElement('section');
    gal.className = 'bt-wd-sec bt-wd-proc';
    gal.setAttribute('aria-labelledby', 'proc-h');
    var one = proc.length === 1;
    gal.innerHTML = '<div class="bt-wrap"><h2 id="proc-h" class="bt-wd-h2"><span class="bt-wd-h2__en">PROCESS</span>施工の様子</h2>' +
      (proc.length ? '<div class="bt-gal' + (one ? ' bt-gal--one' : '') + '" data-gal style="--k:' + Math.max(4, proc.length - 1) + '" data-zoom-group><div class="bt-gal__stage" data-gal-stage>' +
        proc.map(function (p, i) {
          var label = p.name || p.alt || ('写真' + (i + 1));
          return '<figure class="bt-gal__item' + (i === 0 ? ' is-main' : '') + '" data-gal-item>' + imgTag(p, { lazy: true }) +
            (p.name ? '<figcaption class="bt-gal__name">' + h(p.name) + '</figcaption>' : '') +
            (one ? '' : '<button type="button" class="bt-gal__hit" data-gal-hit aria-label="「' + h(label) + '」を大きく表示"></button>') +
            '<a class="bt-gal__zoom" href="' + h(p.src) + '" data-zoom data-caption="' + h(p.name) + '" data-alt="' + h(p.alt) + '" aria-label="「' + h(label) + '」を拡大して見る"></a></figure>';
        }).join('') + '</div></div>' : '') + '</div>';
    if (procText.length) {
      var t = document.createElement('div');
      t.className = 'bt-wd-lead';
      procText.forEach(function (n) { t.appendChild(n); });
      gal.firstChild.insertBefore(t, gal.firstChild.children[1] || null);
    }
  }

  // ---------- 一覧へ戻る・相談 ----------
  var tail = document.createElement('div');
  var key = 'works_' + slug;
  tail.innerHTML = '<div class="bt-wd-back"><div class="bt-wrap"><a class="bt-textlink bt-wd-back__a" href="/bosui-tech/works">施工事例一覧へ戻る</a></div></div>' +
    '<section class="bt-pagecta"><div class="bt-wrap"><div class="bt-inline-cta bt-inline-cta--band">' +
    '<p><strong>どの工事が必要か分からなくても大丈夫です。</strong>症状と建物の種類をお知らせください。写真があると状況をつかみやすくなります。</p>' +
    '<div class="bt-inline-cta__btns">' +
    '<a class="bt-btn bt-btn--line" href="/bosui-tech#contact" data-line="' + key + '"><svg aria-hidden="true"><use href="#i-line"/></svg><span>LINEで相談する</span></a>' +
    '<a class="bt-btn bt-btn--ghost" href="/bosui-tech/contact?work=' + encodeURIComponent(slug) + '" data-form-link="' + key + '" data-form-work="' + h(slug) + '"><span>フォームで問い合わせる</span></a>' +
    '</div></div></div></section>';

  // 組み立て（STUDIO の元の箱は空になるので隠れる）
  main.appendChild(hero);
  if (ba) main.insertAdjacentHTML('beforeend', ba);
  main.appendChild(ov);
  if (gal) main.appendChild(gal);
  while (tail.firstChild) main.appendChild(tail.firstChild);
  ['bt-cms-before', 'bt-cms-after', 'bt-cms-body', 'bt-cms-note', 'bt-cms-proc'].forEach(function (id) { var e = $(id); if (e && !main.contains(e)) e.remove(); });

  // ---------- 構造化データ（パンくず・記事） ----------
  var url = location.origin + '/bosui-tech/works/' + slug;
  var desc = (document.querySelector('meta[name="description"]') || {}).content || '';
  var ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '防水テック', item: location.origin + '/bosui-tech' },
      { '@type': 'ListItem', position: 2, name: '施工事例', item: location.origin + '/bosui-tech/works' },
      { '@type': 'ListItem', position: 3, name: name, item: url }] },
    { '@type': 'Article', '@id': url + '#webpage', name: document.title || name, url: url, description: desc,
      isPartOf: { '@id': location.origin + '/bosui-tech#webpage' }, publisher: { '@id': location.origin + '/#organization' },
      image: after ? after.src : undefined,
      about: meta('work') ? { '@type': 'Service', name: meta('work'), provider: { '@id': location.origin + '/#organization' } } : undefined },
    { '@type': 'Organization', '@id': location.origin + '/#organization', name: '大内技建株式会社', url: location.origin + '/',
      address: { '@type': 'PostalAddress', addressCountry: 'JP', addressRegion: '大阪府', postalCode: '581-0081', addressLocality: '八尾市', streetAddress: '南本町6-1-7' } }] };
  var s = document.createElement('script');
  s.type = 'application/ld+json';
  s.textContent = JSON.stringify(ld);
  document.head.appendChild(s);
})();

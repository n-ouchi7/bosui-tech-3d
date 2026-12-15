/* =========================================================
   防水テック 施工事例の一覧・トップカード（STUDIO CMS 版）works-list-cms.js（2026-12-16）
   STUDIO の CMS リスト（ID: bt-cms-list）を読み、固定ページと同じ見た目のカードに組み替える。
   リストの 1 件（<a> = 詳細ページへのリンク）の中身は次の順番で並べておく：
     テキスト：タイトル／建物種別／施工箇所／工事内容／工事種別
     画像　　：カバー画像（サムネイル）／施工前の写真／施工後の写真
   一覧（[data-wlist]）とトップ（[data-wcar]）の両方に対応。リストが無い・空なら何もしない（固定の中身のまま）。
   works.js（絞り込み・カルーセルの動き）より先に読み込む。
   ========================================================= */
(function () {
  'use strict';
  var src = document.getElementById('bt-cms-list');
  if (!src) return;
  var h = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var clean = function (s) { s = (s || '').trim(); return /^\(?No Data\)?$|\{\{|\[object Object\]|^(?:undefined|null)$/.test(s) ? '' : s; };
  var CAT = { '屋上防水': 'roof', 'ベランダ防水': 'balcony', 'ビル・施設防水': 'building' };

  // STUDIO の画像パーツは背景画像（style の --img-origin か background-image）
  var pic = function (el) {
    if (!el) return null;
    var nodes = [el].concat([].slice.call(el.querySelectorAll('*')));
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.tagName === 'IMG' && n.getAttribute('src')) return size(n.getAttribute('src'));
      var st = n.getAttribute('style') || '';
      var m = st.match(/--img-origin:\s*url\(["']?([^"')]+)["']?\)/) || st.match(/background-image:\s*url\(["']?([^"')]+)["']?\)/);
      if (m) return size(m[1]);
      var d = n.getAttribute('data-r-source');
      if (d) { m = d.match(/url\(["']?([^"')]+)["']?\)/); if (m) return size(m[1]); }
    }
    return null;
  };
  function size(u) { var wh = u.match(/\/s-(\d+)x(\d+)_/); return { src: u, w: wh ? +wh[1] : 1200, h: wh ? +wh[2] : 900 }; }

  var items = [].slice.call(src.children).map(function (a) {
    var link = a.tagName === 'A' ? a : a.querySelector('a');
    var ps = [].slice.call(a.querySelectorAll('p')).map(function (p) { return clean(p.textContent); });
    var ims = [].slice.call(a.children).filter(function (c) { return c.tagName !== 'P' && !c.querySelector('p'); });
    var href = link ? link.getAttribute('href') || '' : '';
    return {
      url: href, title: ps[0], building: ps[1], place: ps[2], work: ps[3], kind: ps[4],
      cover: pic(ims[0]), before: pic(ims[1]), after: pic(ims[2])
    };
  }).filter(function (w) { return w.title && w.url && (w.after || w.cover); });
  if (!items.length) return;
  // 元の CMS リストは画面に出さない（中身はカードに移す）
  src.style.display = 'none';
  src.setAttribute('aria-hidden', 'true');

  var img = function (p, alt, o) {
    o = o || {};
    return '<img' + (o.cls ? ' class="' + o.cls + '"' : '') + (o.data ? ' data-srcset="' + h(p.src) + '" data-src="' : ' src="') + h(p.src) + '" alt="' + h(alt) +
      '" width="' + p.w + '" height="' + p.h + '"' + (o.lazy ? ' loading="lazy"' : '') + ' decoding="async">';
  };
  var chips = function (w) { return [w.kind, w.building, w.place].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).slice(0, 3); };

  // ---------- 一覧 ----------
  var grid = document.querySelector('[data-wlist] [data-wgrid]');
  if (grid) {
    grid.innerHTML = items.map(function (w, i) {
      var main = w.cover || w.after;
      var hasBA = w.before && w.after;
      return '<li class="bt-wtile" data-cats="' + (CAT[w.kind] || '') + '" style="--n:' + i + '">' +
        '<a class="bt-wtile__a" href="' + h(w.url) + '"><span class="bt-wtile__ph">' +
        img(main, w.title + '（' + (hasBA ? '施工後' : '施工写真') + '）', { cls: 'bt-wtile__after', lazy: i > 2 }) +
        (hasBA ? img(w.before, '', { cls: 'bt-wtile__before', data: true }) +
          '<span class="bt-wtile__lab bt-wtile__lab--b" aria-hidden="true">BEFORE</span><span class="bt-wtile__lab bt-wtile__lab--a" aria-hidden="true">AFTER</span>' : '') +
        '</span><span class="bt-wtile__cat">' + h(w.kind || w.building || '') + '</span>' +
        '<span class="bt-wtile__title">' + h(w.title) + '</span></a></li>';
    }).join('');
  }

  // ---------- トップ（「トップに掲載」で絞り込んだリストを置く） ----------
  var track = document.querySelector('[data-wcar] [data-wcar-track]');
  if (track) {
    track.innerHTML = items.map(function (w) {
      var media = (w.before && w.after)
        ? '<div class="bt-ba" data-ba><div class="bt-ba__img bt-ba__after">' + img(w.after, w.title + '・施工後', { lazy: true }) + '<span class="bt-ba__tag">AFTER</span></div>' +
          '<div class="bt-ba__img bt-ba__before">' + img(w.before, w.title + '・施工前', { lazy: true }) + '<span class="bt-ba__tag">BEFORE</span></div>' +
          '<input class="bt-ba__range" type="range" min="0" max="100" value="50" aria-label="施工前と施工後の比較位置（' + h(w.title) + '）">' +
          '<span class="bt-ba__handle" aria-hidden="true"></span></div>'
        : '<div class="bt-ba bt-ba--single">' + img(w.after || w.cover, w.title, { lazy: true }) + '</div>';
      var meta = [['施工箇所', w.place], ['工事内容', w.work]].filter(function (r) { return r[1]; });
      return '<article class="bt-case bt-wcard" data-wcard>' + media + '<div class="bt-case__body">' +
        '<ul class="bt-case__tags">' + chips(w).map(function (t) { return '<li>' + h(t) + '</li>'; }).join('') + '</ul>' +
        '<h3><a class="bt-wcard__link" href="' + h(w.url) + '">' + h(w.title) + '</a></h3>' +
        (meta.length ? '<dl class="bt-case__meta">' + meta.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + h(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '') +
        '<a class="bt-textlink" href="' + h(w.url) + '" tabindex="-1" aria-hidden="true">この事例を詳しく見る</a></div></article>';
    }).join('');
  }
})();

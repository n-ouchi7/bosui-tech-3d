/* =========================================================
   防水テック  専用お問い合わせフォーム（2ステップ）の動き（2026-12-13）
   中身は tools/contact-page.mjs、見た目は contact.css。設定は BT_CONFIG（index.html）。
   ・STEP 01 ご相談内容 → STEP 02 お客様情報。ステップの移動はブラウザの「戻る」でもできる（入力内容は残る）。
   ・?type= お客様の種類、?topic= ご相談内容、?work= 見ていた施工事例、?from= 来たページ を受け取る（初期選択はお客様が変更できる）。
   ・入力の途中の内容は sessionStorage に保存（写真は除く）。エラー・送信失敗のときも入力内容は消さない。
   ・STUDIO 上では、同じページの STUDIO フォーム「防水テック-お問い合わせ」（通知先 info@ouchi-giken.com）に内容を入れて送る（2026-12-15）。
   ・STUDIO フォームも送信先（BT_CONFIG.formEndpoint）もない手元のプレビューでは送信せず、「送信はしていません」と表示する。
   ・GA4 に送るのは、区分・件数・場所の名前だけ。氏名・メール・電話・住所・相談内容は送らない。
   ========================================================= */
(function () {
  'use strict';
  var shell = document.querySelector('[data-cf]');
  var form = shell && shell.querySelector('[data-cf-form]');
  if (!form) return;
  var CFG = window.BT_CONFIG || {};
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KEY = 'bt_cf_draft', SRC = 'bt_cf_source';
  var steps = [].slice.call(form.querySelectorAll('[data-cf-step]'));
  var nav = [].slice.call(shell.querySelectorAll('[data-cf-stepnav]'));
  var bar = shell.querySelector('[data-cf-bar]');
  var errBox = form.querySelector('[data-cf-errors]');
  var submitBtn = form.querySelector('[data-cf-submit]');
  var submitT = form.querySelector('[data-cf-submit-t]');
  var cur = 1, started = false, sending = false, loadedAt = Date.now();

  /* ---------- 計測（個人情報は送らない） ---------- */
  var gaId = /^G-[A-Z0-9]+$/.test(CFG.ga4Id || '') ? CFG.ga4Id : '';
  function track(name, p) {
    p = p || {}; p.brand = 'bosuitech'; p.form_name = 'bosuitech_contact';
    if (gaId) p.send_to = gaId;
    if (typeof window.gtag === 'function') window.gtag('event', name, p);
    else { window.dataLayer = window.dataLayer || []; window.dataLayer.push(Object.assign({ event: name }, p)); }
    if (/^(localhost|127\.0\.0\.1)/.test(location.hostname)) console.info('[GA4]', name, p);
  }
  function ctype() { var r = form.querySelector('input[name="customer_type"]:checked'); return r ? r.value : ''; }
  function isCorp() { var r = form.querySelector('input[name="customer_type"]:checked'); return !!(r && r.getAttribute('data-corp') === '1'); }

  /* ---------- 来たページ・流入元（最初に開いたときだけ記録） ---------- */
  var qs = new URLSearchParams(location.search);
  try {
    if (!sessionStorage.getItem(SRC)) {
      var utm = qs.get('utm_source');
      var ref = document.referrer ? new URL(document.referrer).hostname : '';
      sessionStorage.setItem(SRC, utm ? 'utm:' + utm + (qs.get('utm_medium') ? '/' + qs.get('utm_medium') : '') : ref && ref !== location.hostname ? 'ref:' + ref : ref ? 'internal' : 'direct');
    }
  } catch (e) {}

  /* ---------- 入力途中の保存と復元（写真・連携用の欄は除く） ---------- */
  function save() {
    var d = {};
    [].forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'file' || el.type === 'hidden' || el.name === 'website') return;
      if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; }
      else if (el.type === 'checkbox') { d[el.name] = d[el.name] || []; if (el.checked) d[el.name].push(el.value); }
      else d[el.name] = el.value;
    });
    try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }
  function restore() {
    var d; try { d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!d) return false;
    Object.keys(d).forEach(function (n) {
      var v = d[n];
      form.querySelectorAll('[name="' + n + '"]').forEach(function (el) {
        if (el.type === 'radio') el.checked = el.value === v;
        else if (el.type === 'checkbox') el.checked = Array.isArray(v) && v.indexOf(el.value) >= 0;
        else el.value = v;
      });
    });
    return true;
  }
  var had = restore();
  // URLの指定（初期選択）：保存した入力がないときだけ。お客様が選び直せる
  if (!had) {
    var t = qs.get('type'); if (t) { var r = form.querySelector('input[name="customer_type"][value="' + t.replace(/[^a-z]/g, '') + '"]'); if (r) r.checked = true; }
    var tp = qs.get('topic'); if (tp) { var c = form.querySelector('input[name="topic"][value="' + tp.replace(/[^a-z]/g, '') + '"]'); if (c) c.checked = true; }
  }

  /* ---------- 区分・連絡方法に応じた表示 ---------- */
  var corpBox = form.querySelector('[data-cf-corp]');
  var compBadge = form.querySelector('[data-cf-company-badge]');
  var nameLabel = form.querySelector('[data-cf-namelabel]');
  function badge(req) { return req ? '<span class="cf-req">必須</span>' : '<span class="cf-opt">任意</span>'; }
  function sync() {
    var corp = isCorp();
    corpBox.hidden = !corp;
    if (!corp) corpBox.querySelectorAll('input').forEach(function (i) { i.checked = false; });
    compBadge.innerHTML = badge(corp);
    form.elements.company.required = corp;
    nameLabel.textContent = corp ? 'ご担当者名' : 'お名前';
    var m = (form.querySelector('input[name="contact_method"]:checked') || {}).value;
    ['email', 'tel'].forEach(function (k) {
      form.querySelector('[data-cf-badge="' + k + '"]').innerHTML = badge(m === k);
      form.elements[k].required = m === k;
    });
  }
  sync();

  /* ---------- エラー表示 ---------- */
  function fieldOf(name) { return form.querySelector('[data-cf-field="' + name + '"]'); }
  function setErr(name, msg) {
    var f = fieldOf(name); if (!f) return;
    f.classList.toggle('is-invalid', !!msg);
    var p = f.querySelector('[data-cf-error]'); if (p) p.textContent = msg || '';
    f.querySelectorAll('input, textarea').forEach(function (i) { if (i.type !== 'hidden') { if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); } });
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var TEL = /^[0-9０-９+\-－‐ ()（）]{10,20}$/;
  var LABEL = { customer_type: 'お客様の種類', topic: 'ご相談内容', photos: '写真', name: 'お名前', company: '会社名', contact_method: 'ご希望の連絡方法', email: 'メールアドレス', tel: '電話番号', privacy: '個人情報の取り扱いへの同意' };
  function check(name) {
    var v, msg = '';
    switch (name) {
      case 'customer_type': if (!ctype()) msg = 'お客様の種類を選んでください。'; break;
      case 'topic': if (!form.querySelector('input[name="topic"]:checked')) msg = 'ご相談内容を1つ以上選んでください（分からない場合は「その他・まだ分からない」）。'; break;
      case 'photos':
        form.querySelectorAll('[data-cf-photo]').forEach(function (i) {
          var f = i.files && i.files[0]; if (!f) return;
          if (f.size > 20 * 1024 * 1024) msg = '写真は1枚20MBまでです。';
          else if (!/^image\/(jpeg|png)$/.test(f.type) && !/\.(jpe?g|png)$/i.test(f.name)) msg = 'JPEG・PNG形式の写真を選んでください。';
        }); break;
      case 'name': if (!form.elements.name.value.trim()) msg = (isCorp() ? 'ご担当者名' : 'お名前') + 'を入力してください。'; break;
      case 'company': if (isCorp() && !form.elements.company.value.trim()) msg = '会社名を入力してください。'; break;
      case 'contact_method': if (!form.querySelector('input[name="contact_method"]:checked')) msg = 'ご希望の連絡方法を選んでください。'; break;
      case 'email':
        v = form.elements.email.value.trim();
        if (form.elements.email.required && !v) msg = 'メールアドレスを入力してください。';
        else if (v && !EMAIL.test(v)) msg = 'メールアドレスの形式をご確認ください（例：name@example.com）。'; break;
      case 'tel':
        v = form.elements.tel.value.trim();
        if (form.elements.tel.required && !v) msg = '電話番号を入力してください。';
        else if (v && !TEL.test(v)) msg = '電話番号は数字とハイフンで入力してください。'; break;
      case 'privacy': if (!form.elements.privacy.checked) msg = '個人情報の取り扱いへの同意が必要です。'; break;
    }
    setErr(name, msg);
    return msg;
  }
  var STEP_FIELDS = { 1: ['customer_type', 'topic', 'photos'], 2: ['name', 'company', 'contact_method', 'email', 'tel', 'privacy'] };
  function validate(step) {
    var bad = STEP_FIELDS[step].filter(function (n) { return check(n); });
    if (!bad.length) { errBox.hidden = true; errBox.innerHTML = ''; return true; }
    errBox.hidden = false;
    errBox.innerHTML = '<strong>入力内容をご確認ください（' + bad.length + '件）</strong><ul>' + bad.map(function (n) {
      var f = fieldOf(n), target = f && f.querySelector('input:not([type="hidden"]), textarea');
      return '<li><a href="#' + (target && target.id ? target.id : 'cf-form') + '" data-cf-jump="' + n + '">' + (n === 'name' && isCorp() ? 'ご担当者名' : LABEL[n]) + '</a></li>';
    }).join('') + '</ul>';
    errBox.focus();
    track('bosuitech_form_error', { form_step: step, error_count: bad.length });
    return false;
  }
  errBox.addEventListener('click', function (e) {
    var a = e.target.closest('[data-cf-jump]'); if (!a) return;
    e.preventDefault();
    var i = fieldOf(a.getAttribute('data-cf-jump')).querySelector('input:not([type="hidden"]), textarea');
    if (i) { i.focus(); i.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
  });

  /* ---------- 入力のたびに（動きは付けない） ---------- */
  form.addEventListener('input', function (e) {
    if (!started) { started = true; track('bosuitech_form_start', { from_page: qs.get('from') || '' }); }
    if (e.target.closest('.is-invalid')) check(e.target.closest('[data-cf-field]').getAttribute('data-cf-field'));
    save();
  });
  form.addEventListener('change', function (e) {
    var n = e.target.name;
    if (n === 'customer_type' || n === 'contact_method') sync();
    if (e.target.matches('[data-cf-photo]')) {
      var lab = e.target.closest('.cf-file'), f = e.target.files && e.target.files[0];
      lab.classList.toggle('is-set', !!f);
      lab.querySelector('[data-cf-fname]').textContent = f ? f.name : '選択する';
    }
    var fld = e.target.closest('[data-cf-field]');
    if (fld && fld.classList.contains('is-invalid')) check(fld.getAttribute('data-cf-field'));
    save();
  });
  form.addEventListener('blur', function (e) {
    if (e.target.matches('#cf-email, #cf-tel') && e.target.value) check(e.target.name);
  }, true);

  /* ---------- ステップの切り替え ---------- */
  function show(n, focus) {
    cur = n;
    steps.forEach(function (s) {
      var on = +s.getAttribute('data-cf-step') === n;
      s.hidden = !on;
      s.classList.toggle('is-enter', on && !reduce);
    });
    nav.forEach(function (li) {
      var k = +li.getAttribute('data-cf-stepnav');
      li.classList.toggle('is-current', k === n);
      li.classList.toggle('is-done', k < n);
      if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    bar.style.setProperty('--cf-p', n === 1 ? .5 : 1);
    errBox.hidden = true;
    if (focus) {
      var lg = steps[n - 1].querySelector('legend');
      lg.setAttribute('tabindex', '-1'); lg.focus({ preventScroll: true });
      shell.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  form.querySelector('[data-cf-next]').addEventListener('click', function () {
    if (!validate(1)) return;
    var corp = isCorp();
    track('bosuitech_form_step1_complete', { customer_type: ctype(), customer_class: corp ? 'corporate' : 'individual', topic_count: form.querySelectorAll('input[name="topic"]:checked').length });
    try { history.pushState({ cfStep: 2 }, '', '#step2'); } catch (e) {}
    show(2, true);
  });
  form.querySelector('[data-cf-back]').addEventListener('click', function () {
    if (location.hash === '#step2') history.back(); else show(1, true);
  });
  window.addEventListener('popstate', function () { show(location.hash === '#step2' && validateQuiet(1) ? 2 : 1, true); });
  function validateQuiet(step) { return STEP_FIELDS[step].every(function (n) { return !check(n); }); }
  // 再読み込みで #step2 のまま開いたとき：STEP 01 が埋まっていれば STEP 02 から
  show(location.hash === '#step2' && had && validateQuiet(1) ? 2 : 1, false);
  STEP_FIELDS[1].forEach(function (n) { setErr(n, ''); });

  /* ---------- 送信 ---------- */
  function meta() {
    var d = new Date(), p = function (x) { return String(x).padStart(2, '0'); };
    var id = 'BT-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var set = function (k, v) { var el = form.querySelector('[data-cf-meta="' + k + '"]'); if (el) el.value = v; };
    set('inquiry_id', id);
    set('submitted_at', d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '+09:00');
    var src = ''; try { src = sessionStorage.getItem(SRC) || ''; } catch (e) {}
    set('source', src);
    set('from_page', (qs.get('from') || '').slice(0, 120));
    set('related_work', (qs.get('work') || '').replace(/[^a-z0-9-]/g, ''));
    return id;
  }
  function busy(on) {
    sending = on;
    submitBtn.disabled = on;
    if (on) submitBtn.setAttribute('aria-busy', 'true'); else submitBtn.removeAttribute('aria-busy');
    submitT.textContent = on ? '送信しています…' : 'この内容で送信する';
  }
  /* 2026-12-14 送信できたときの最後の場面（Peak-end rule）：
     円の中に紺色の水が満ちて、白いチェックが描かれ、文字が順に浮かぶ。送信していないプレビューの画面には出さない */
  function seal(box) {
    if (box.querySelector('.cf-seal')) return;
    var w = 'M0 30 C 22 22 44 22 66 30 S 110 38 132 30 S 176 22 198 30 S 242 38 264 30 V 120 H 0 Z';
    var d = document.createElement('div');
    d.className = 'cf-seal'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<svg viewBox="0 0 88 88"><defs><clipPath id="cf-seal-clip"><circle cx="44" cy="44" r="38"/></clipPath></defs>' +
      '<circle class="cf-seal__base" cx="44" cy="44" r="38"/>' +
      '<g clip-path="url(#cf-seal-clip)"><g class="cf-seal__rise"><path class="cf-seal__wave cf-seal__wave--b" d="' + w + '"/><path class="cf-seal__wave" d="' + w + '"/></g></g>' +
      '<circle class="cf-seal__ring" cx="44" cy="44" r="41.5"/>' +
      '<path class="cf-seal__check" d="M29 45.5l10 10 20-22"/></svg><span class="cf-seal__ripple"></span>';
    box.insertBefore(d, box.firstChild);
    box.classList.add('cf-result--seal');
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('is-in'); }); });
  }
  function finish(box) {
    form.hidden = true;
    shell.querySelector('.cf-steps').hidden = true;
    box.hidden = false;
    if (box.hasAttribute('data-cf-done')) seal(box);
    box.focus();
    box.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return; // 二重送信の防止
    if (cur === 1) { form.querySelector('[data-cf-next]').click(); return; }
    if (!validate(2)) return;
    // 迷惑送信対策：見えない欄への入力・開いてすぐの送信は送らない（結果は表示しない）
    if (form.elements.website.value || Date.now() - loadedAt < 4000) { busy(true); return; }
    var id = meta();
    busy(true);
    var corp = isCorp();
    function ok() {
      // 工事の種類（選択肢の値だけ。地域・名前・連絡先・自由記述は GA4 に送らない）
      var topics = [].map.call(form.querySelectorAll('input[name="topic"]:checked'), function (i) { return i.value; }).join(',');
      track('bosuitech_form_submit', { customer_type: ctype(), customer_class: corp ? 'corporate' : 'individual', topic: topics || 'none', from_page: qs.get('from') || '' });
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      var box = shell.querySelector('[data-cf-done]');
      var idp = box.querySelector('[data-cf-done-id]'); idp.textContent = '受付番号：' + id; idp.hidden = false;
      finish(box);
    }
    function fail() {
      busy(false);
      errBox.hidden = false;
      errBox.innerHTML = '<strong>送信できませんでした。</strong>入力内容はそのまま残っています。通信状況をご確認のうえ、もう一度お試しください。' + (document.documentElement.classList.contains('bt-line-on') ? '解決しない場合は、公式LINEからご連絡ください。' : '');
      errBox.focus();
      track('bosuitech_form_send_error', {});
    }
    // 2026-12-15 STUDIO のフォーム（防水テック-お問い合わせ。通知先 info@ouchi-giken.com）があれば、そこへ入れて送る
    var sf = studioForm();
    if (sf && typeof window.sendAndDialog === 'function') {
      try { fillStudio(sf, id); } catch (e) { fail(); return; }
      var origAlert = window.alert;
      window.alert = function () {}; // STUDIO の失敗時の alert は出さず、こちらの表示にする
      Promise.resolve(window.sendAndDialog({ preventDefault: function () {}, currentTarget: sf, submitter: null }))
        .then(function () { window.alert = origAlert; ok(); }, function () { window.alert = origAlert; fail(); });
      return;
    }
    if (!CFG.formEndpoint) {
      // 送信先が未設定（プレビュー）：送信しない。受け付けたとは表示しない
      setTimeout(function () { busy(false); finish(shell.querySelector('[data-cf-preview]')); }, 500);
      return;
    }
    fetch(CFG.formEndpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); ok(); })
      .catch(fail);
  });
  /* ---------- STUDIO のフォームへの受け渡し ---------- */
  function studioForm() {
    return document.querySelector('form[data-form-uuid][name="防水テック-お問い合わせ"]');
  }
  (function hideStudio() {
    var sf = studioForm(); if (!sf) return;
    sf.setAttribute('aria-hidden', 'true'); sf.hidden = true; sf.style.display = 'none';
    [].forEach.call(sf.querySelectorAll('input,textarea,button'), function (el) { el.tabIndex = -1; });
    var p = sf.parentElement; if (p && p.children.length === 1 && p !== document.body) p.style.display = 'none';
  })();
  function txt(el) { var l = el.closest('label'); return l ? l.textContent.replace(/\s+/g, ' ').trim() : el.value; }
  function picked(n) { return [].map.call(form.querySelectorAll('input[name="' + n + '"]:checked'), txt).join('、'); }
  function val(n) { var el = form.elements[n]; return el && el.value ? String(el.value).trim() : ''; }
  function fillStudio(sf, id) {
    var corp = isCorp();
    var rows = [
      ['受付番号', id], ['送信日時', val('submitted_at')],
      ['お客様の種類', picked('customer_type')], ['ご相談内容', picked('topic')], ['法人のご相談', picked('corp_topic')],
      ['施工場所の地域', val('area')], ['ご相談の詳細', val('message')],
      [corp ? 'ご担当者名' : 'お名前', val('name')], ['会社名', val('company')],
      ['ご希望の連絡方法', picked('contact_method')], ['メールアドレス', val('email')], ['電話番号', val('tel')],
      ['写真', [].filter.call(form.querySelectorAll('input[type=file]'), function (i) { return i.files && i.files[0]; }).length + '枚'],
      ['流入元', val('source')], ['見ていたページ', val('from_page')], ['関連する施工事例', val('related_work')]
    ];
    var body = rows.filter(function (r) { return r[1]; }).map(function (r) { return '■' + r[0] + '\n' + r[1]; }).join('\n\n');
    var set = function (name, v) { var el = sf.querySelector('[name="' + name + '"]'); if (!el) throw new Error('no ' + name); el.value = v; };
    set('お名前', (corp && val('company') ? val('company') + ' ' : '') + val('name'));
    set('メールアドレス', val('email'));
    set('お問い合わせ内容', body);
    var agree = sf.querySelector('[name="個人情報の取り扱いへの同意"]'); if (agree) agree.checked = true;
    var files = [].slice.call(form.querySelectorAll('input[type=file]'));
    ['写真1', '写真2', '写真3'].forEach(function (n, i) {
      var dst = sf.querySelector('input[type=file][name="' + n + '"]'); if (!dst) return;
      var f = files[i] && files[i].files && files[i].files[0];
      var dt = new DataTransfer(); if (f) dt.items.add(f);
      dst.files = dt.files;
    });
  }
  // 確認用（手元のプレビューだけ）：?demo=done で送信完了の画面を表示する
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && qs.get('demo') === 'done') {
    var dbox = shell.querySelector('[data-cf-done]');
    var did = dbox.querySelector('[data-cf-done-id]'); did.textContent = '受付番号：BT-20261214-1200-DEMO'; did.hidden = false;
    setTimeout(function () { finish(dbox); }, 300);
  }
  var reopen = shell.querySelector('[data-cf-reopen]');
  if (reopen) reopen.addEventListener('click', function () {
    shell.querySelector('[data-cf-preview]').hidden = true;
    form.hidden = false; shell.querySelector('.cf-steps').hidden = false;
    show(2, true);
  });
})();

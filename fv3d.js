/* =========================================================
   防水テック ファーストビュー 3D：読み込みと操作（プロトタイプ）
   ・文字とボタンは最初からHTMLで表示（このファイルや3Dが動かなくても読める・検索エンジンも読める）
   ・3Dはページの読み込み完了後、ブラウザが空いたら読み込む（最初の表示＝LCPを邪魔しない）
   ・解像度は「画面の大きさ×端末性能」から決め、再生中も自動で上げ下げする（PCの大画面でも重くならない）
   ・テクスチャは軽い版で始め、PCでは再生が安定してから高画質版に差し替える
   ・次の場合は3Dを使わず、静止画（軽量表示）にする
       「視差効果を減らす」設定／データセーバー／低速回線（2G・3G相当）／メモリが少ない端末／WebGL非対応／
       ソフトウェア描画（GPUなし）／「軽量表示」ボタン／最低解像度でも再生が重すぎる端末／WebGLの停止
   ・再生方式：オープニングの後、待たずに最初の施工工程から自動再生し、完成後は建物がその場で左右に少しだけゆっくり揺れ続ける（約5度・毎秒30回）。ページのスクロールは止めない
       描画が重い端末では、解像度→フレームレート（毎秒30回）→さらに解像度、の順に自動で下げる
   ・画面外・タブ非表示・一時停止中は描画しない
   ・毎回、最初の施工工程から再生する（完成の場面から始めない。2026-12-11）
   URLの指定（確認用）：?mode=full（必ず3D）／?mode=lite（必ず軽量）／?method=tsuki（通気緩衝工法）／?t=秒&hold=1（その場面で停止）
   ========================================================= */
(function (cur) {
  'use strict';
  // async で読み込む（CSSの読み込みを待たずに、3Dの準備を始めるため）。FVの部分がまだ組み立て前なら、組み立て後に始める
  // 2026-12-14 読み込みを早く：3Dを使う見込みの端末では、このファイルが届いた時点で、3Dのプログラムと第1工程のテクスチャ（512px版）を先に取りに行く
  //  （以前は、ページの組み立て・読み込み完了を待ってから取りに行っていた）。ワーカー版は、ワーカーの起動時に自分で取りに行く
  (function prefetch() {
    try {
      var q0 = new URLSearchParams(location.search), f0 = q0.get('mode');
      if (f0 === 'lite') return;
      if (f0 !== 'full') {
        try { if (localStorage.getItem('bt_fv_lite') === '1') return; } catch (e) {}
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData || (navigator.deviceMemory && navigator.deviceMemory < 3)) return;
      }
      if (!window.WebGL2RenderingContext) return;
      var B0 = (cur && cur.src) ? new URL('.', cur.src).href : './';
      var V0 = (cur && cur.src && cur.src.indexOf('?') > 0) ? cur.src.slice(cur.src.indexOf('?')) : ''; // 版番号（?v=…）を3Dのプログラムにも付け、更新がすぐ届くように
      var saf = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
      var wk = q0.get('worker') !== '0' && !saf && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
      var l = document.createElement('link');
      if (wk) { l.rel = 'prefetch'; l.href = B0 + 'dist/fv3d-worker.js' + V0; }
      else { l.rel = 'modulepreload'; l.href = B0 + 'dist/fv3d-scene.js' + V0; l.crossOrigin = 'anonymous'; }
      document.head.appendChild(l);
      if (!wk && window.fetch) {
        window.__pre = window.__pre || {};
        ['concrete-albedo', 'concrete-normal', 'concrete-rough', 'concrete-cut'].forEach(function (n) {
          var u = B0 + 'tex/' + n + '-512.webp';
          window.__pre[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); });
          window.__pre[u].catch(function () {});
        });
      }
    } catch (e) {}
  })();
  // FVの部分がまだ組み立て前なら、組み立てられしだい始める（ページ全体の組み立て完了＝DOMContentLoaded まで待たない）
  //  FVの中身が途中までしか読み込まれていない間は始めない（FVの後ろに次の要素が来たら、FVは閉じている）
  var fvDone = function () { var e = document.getElementById('fv'); return !!e && (!!e.nextSibling || document.readyState !== 'loading'); };
  if (!fvDone()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', main, { once: true });
      (function poll() { if (fvDone()) main(); else if (document.readyState === 'loading') setTimeout(poll, 50); })();
    }
    return;
  }
  main();
  function main() {
  var fv = document.getElementById('fv'); if (!fv || fv.dataset.fvInit) return; fv.dataset.fvInit = '1';
  var canvas = fv.querySelector('.fv-canvas'), labelsEl = fv.querySelector('.fv-labels');
  var capStep = fv.querySelector('.fv-step'), capBox = fv.querySelector('.fv-cap'), capT = fv.querySelector('.fv-cap-t'), capS = fv.querySelector('.fv-cap-s'), bar = fv.querySelector('.fv-bar i');
  var btnSkip = fv.querySelector('[data-act="skip"]'), btnPause = fv.querySelector('[data-act="pause"]'), btnLite = fv.querySelector('[data-act="lite"]');
  var q = new URLSearchParams(location.search);
  var isNarrow = function () { return matchMedia('(max-width: 767px)').matches; };
  var touch = matchMedia('(pointer: coarse)').matches;
  // ファイルの場所（このスクリプトと同じフォルダ。STUDIOでは公開用のURLに置き換える）
  var BASE = (cur && cur.src) ? new URL('.', cur.src).href : './';
  var VER = (cur && cur.src && cur.src.indexOf('?') > 0) ? cur.src.slice(cur.src.indexOf('?')) : '';
  var SCENE_URL = BASE + 'dist/fv3d-scene.js' + VER, TEX = BASE + 'tex/';
  // ローディング（tools/build-loader.mjs）との連絡：<html> の印（bt-ld-on／bt-ld-out）と、イベント（bt:fv-ready／bt:ld-out）で行う
  var root = document.documentElement;
  var ldActive = function () { return root.classList.contains('bt-ld-on') && !root.classList.contains('bt-ld-out'); };
  var ldReady = function () { window.__fvReady = 1; document.dispatchEvent(new Event('bt:fv-ready')); };
  var ldOnOut = function (f) { if (!ldActive()) f(); else document.addEventListener('bt:ld-out', function () { f(); }, { once: true }); };
  window.__fvLog = []; var mark = function (k) { window.__fvLog.push(k + ' ' + Math.round(performance.now())); }; window.__fvT = mark;

  // 場面の説明（時刻・番号・見出し・説明）
  var CAPS = [
    [0, '01', 'コンクリート下地', '状態を確かめ、平らに整える'],
    [0.95, '02', 'プライマー', '下地と防水層を密着させる'],
    [2.0, '03', 'ウレタン防水材', '液状の樹脂が広がり、継ぎ目のない層に'],
    [5.0, '04', 'トップコート', '紫外線・摩耗から防水層を守る'],
    [6.4, '05', '断面構造', '層を重ねて、雨水を通さない'],
    [9.6, '06', '雨水を通さない', '水は防水層の上にとどまる'],
    [11.7, '07', '施工完了', '建物を、雨から守り続ける'],
  ];

  var api = null;
  function lite(reason) {
    if (api) { var a = api; api = null; a.stop(); fv.dataset.mode = 'lite'; a.dispose(); } // 3Dをやめるときは、GPUのメモリも解放
    fv.classList.remove('is-3d'); fv.classList.add('is-lite'); fv.dataset.mode = 'lite'; fv.dataset.reason = reason || '';
    fv.style.setProperty('--poster', 'url("' + BASE + (isNarrow() ? 'poster-sp.webp' : 'poster-pc.webp') + '")');
    btnSkip.hidden = true; btnPause.hidden = true; btnLite.setAttribute('aria-pressed', 'true'); btnLite.textContent = '3Dで見る';
    mark('lite:' + reason);
    ldReady(); // ローディングは待たせずに退場（静止画を表示）
  }
  // 端末の性能の目安（high：高性能PC／mid：一般的なPC・内蔵GPU／mobile：スマホ・タブレット）
  var gpu = '';
  function decide() {
    var force = q.get('mode');
    if (force === 'lite') return 'manual';
    try { if (force !== 'full' && localStorage.getItem('bt_fv_lite') === '1') return 'manual'; } catch (e) {}
    var c = navigator.connection || {};
    if (force !== 'full') {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduced-motion';
      if (c.saveData) return 'save-data';
      // 回線速度の推定値（effectiveType）は、PCでも一時的に「3g」「slow-2g」と出ることがあり（検証中に localhost で slow-2g・往復2.1秒を確認）、
      // これで3Dを止めると「PCで3Dが出ない」原因になる。推定値では止めず、実際の読み込みに15秒以上かかったら静止画のままにする
      if (navigator.deviceMemory && navigator.deviceMemory < 3) return 'low-memory';
    }
    // 判定用にWebGLをもう1つ作ると、低性能な端末では1〜2秒かかる（修正前の長い処理の1つ）。ここでは対応の有無だけを見て、
    // GPUの種類は3D本体のWebGLから読む（boot 内）
    if (!window.WebGL2RenderingContext) return 'no-webgl';
    return '';
  }
  function tierOf() {
    if (touch || isNarrow()) return 'mobile';
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    if (cores <= 4 || mem <= 4) return 'mid';
    return 'high';
  }

  btnLite.addEventListener('click', function () {
    var on = fv.dataset.mode !== 'lite';
    try { localStorage.setItem('bt_fv_lite', on ? '1' : '0'); } catch (e) {}
    if (on) lite('manual'); else location.search = '';
  });

  var reason = decide();
  if (reason) { ldReady(); if (document.readyState === 'complete') lite(reason); else addEventListener('load', function () { lite(reason); }, { once: true }); return; }

  var tier = tierOf();
  // 1フレームで描く画素数の上限（高精細ディスプレイの大画面PCでも重くならないように）
  var BUDGET = { high: 2.8e6, mid: 1.7e6, mobile: 1.25e6 }[tier];
  var PR_MAX = Math.min(window.devicePixelRatio || 1, tier === 'mobile' ? 2 : 2), PR_MIN = 0.6;
  // 3Dの表示枠の大きさ：ResizeObserver で、ブラウザがレイアウトを終えた後に受け取る
  // （getBoundingClientRect で読むと、読み込み中の長いページ全体のレイアウトをその場で強制し、スマホで1秒以上止まることがあった）
  var box = null, boxWait = [];
  var onBox = null;
  if ('ResizeObserver' in window) new ResizeObserver(function (es) { var c = es[0].contentRect, first = !box; box = { width: c.width, height: c.height }; boxWait.splice(0).forEach(function (f) { f(); }); if (onBox) onBox(first); }).observe(canvas);
  // 最初のレイアウトの前（CSSの読み込み中）は、FVの大きさをCSSと同じ式で見積もる（読み込み中にレイアウトを強制しない）。実寸が分かりしだい合わせ直す
  // 画面の大きさは、メディアクエリで求める（root.clientWidth・innerWidth は、読み込み途中のページ全体のレイアウトをその場で強制し、
  // PCで約0.5〜0.8秒止まった。メディアクエリの判定はレイアウトを待たない）。1回だけ求めて使い回す。誤差はレイアウト後の大きさの通知で直る
  var est = null;
  function mq(k) { var lo = 0, hi = 8192; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (matchMedia('(min-' + k + ': ' + m + 'px)').matches) lo = m; else hi = m; } return lo; }
  function estimate() { if (est) return est; var w = mq('width') || 1280, vh = mq('height') || 800, nar = w < 768; return (est = { width: w, height: Math.min(1040, Math.max(620, vh - (nar ? 62 : 67))) }); }
  function size() { return box || (ldActive() && document.readyState !== 'complete' ? estimate() : canvas.getBoundingClientRect()); }
  function whenSized(f) { if (box || !('ResizeObserver' in window)) f(); else boxWait.push(f); }
  // k：描く画素数の上限の倍率（完成後の建物の回転は軽い場面のため、1.6倍まで細かく描いて輪郭をくっきりさせる）
  function prFor(k) { var r = size(); var px = Math.max(1, r.width * r.height); return Math.max(PR_MIN, Math.min(PR_MAX, Math.sqrt(BUDGET * (k || 1) / px))); }
  var ROT_K = 1.6;

  var started = false, timedOut = false, startFps30 = false;
  // 描画の場所：Chrome・Edge・Firefox は Web Worker（メインスレッドの外）で描画し、スクロールやタップへの反応を止めない。
  // Safari は画像の上下反転の扱いが版によって違うため、ページ内で描画（?worker=0 でも、ページ内での描画にできる）
  var isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  var useWorker = q.get('worker') !== '0' && !isSafari && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
  function sceneOpt() { return { weak: !touch && !isNarrow() && (navigator.hardwareConcurrency || 8) <= 4 && isSafari, mobile: tier === 'mobile', tier: tier, pixelRatio: prFor(), method: q.get('method') || 'mitchaku', texBase: TEX, debug: q.has('debug'), seg: +q.get('seg') || 0, antialias: q.get('aa') !== '0' }; }
  // ワーカー版：ページ側からは、ページ内版と同じ使い方ができる「代理」を返す
  function workerScene() {
    return new Promise(function (resolve, reject) {
      var opt = sceneOpt();
      // 別のドメインに置いても動くよう、小さな起動用スクリプトから本体を読み込む
      // 第1工程のテクスチャ（軽い512px版・約95KB）は、3Dのプログラム（約150KB）の読み込みと同時に取りに行く（待ち時間を重ねる）
      var pre = ['concrete-albedo', 'concrete-normal', 'concrete-rough', 'concrete-cut'].map(function (n) { return TEX + n + '-512.webp'; });
      var boot = URL.createObjectURL(new Blob(['self.__pre={};' + JSON.stringify(pre) + '.forEach(function(u){self.__pre[u]=fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.blob();});});importScripts(' + JSON.stringify(BASE + 'dist/fv3d-worker.js' + VER) + ');'], { type: 'text/javascript' }));
      var w = new Worker(boot), pr = opt.pixelRatio, labels = [], busy = false, pending = null, sentAt = 0, lastMs = 0, readyRes, readyRej, upRes = null, prepRes = null;
      var proxy = {
        worker: true, method: { name: '' }, gpu: '', onDrawn: null,
        ready: new Promise(function (a, b) { readyRes = a; readyRej = b; }),
        render: function (t) { if (busy) { pending = t; return; } busy = true; sentAt = performance.now(); w.postMessage({ type: 'render', t: t }); },
        labels: function () { return labels; },
        frameMs: function () { return lastMs; },
        setPixelRatio: function (x) { pr = x; w.postMessage({ type: 'pr', r: x }); },
        getPixelRatio: function () { return pr; },
        resize: function () { var b = size(); w.postMessage({ type: 'resize', w: b.width, h: b.height }); },
        prepareTextures: function (size) { return new Promise(function (a, b) { prepRes = [a, b]; w.postMessage({ type: 'prepare', size: size }); }); },
        applyTextures: function () { return new Promise(function (a) { upRes = a; w.postMessage({ type: 'apply' }); }); },
        dispose: function () { try { w.postMessage({ type: 'dispose' }); } catch (e) {} setTimeout(function () { w.terminate(); }, 1000); },
      };
      w.onmessage = function (e) {
        var m = e.data;
        if (m.type === 'drawn') { busy = false; lastMs = performance.now() - sentAt; labels = m.labels; if (proxy.onDrawn) proxy.onDrawn(); if (pending != null) { var p = pending; pending = null; proxy.render(p); } }
        else if (m.type === 'mark') mark(m.k);
        else if (m.type === 'created') { proxy.gpu = m.gpu; proxy.weakGPU = m.weakGPU; proxy.method.name = m.method; proxy.DURATION = m.DURATION; proxy.END = m.END; resolve(proxy); }
        else if (m.type === 'ready') readyRes();
        else if (m.type === 'prepared') { if (prepRes) prepRes[m.ok ? 0 : 1](); }
        else if (m.type === 'applied') { if (upRes) upRes(); }
        else if (m.type === 'lost') { if (fv.dataset.mode !== 'lite') lite('context-lost'); }
        else if (m.type === 'error') { console.warn('[fv3d worker]', m.message); reject(new Error(m.message)); readyRej(new Error(m.message)); }
      };
      w.onerror = function (e) { reject(e); readyRej(e); };
      // 描画面（canvas）の受け渡しは、ブラウザの最初のレイアウトの後に行う（transferControlToOffscreen は、その場でページ全体のレイアウトを強制し、
      // 読み込み途中のPCで約0.7〜1.6秒止まった）。その間もワーカーは、3Dのプログラムとテクスチャの読み込みを進める
      var sent = false;
      function init() { if (sent) return; sent = true; var r = size(), off = canvas.transferControlToOffscreen(); opt.width = r.width; opt.height = r.height; w.postMessage({ type: 'init', canvas: off, opt: opt }, [off]); }
      if (document.readyState === 'loading' || ldActive()) { requestAnimationFrame(function () { setTimeout(init, 0); }); setTimeout(init, 3000); } else init();
    });
  }
  function boot() {
    mark('boot' + (useWorker ? ' (worker)' : ''));
    // ?mode=full（確認・静止画づくり用に3Dを必ず使う）のときは、準備が遅くても待つ
    if (q.get('mode') !== 'full') setTimeout(function () { if (!started) { timedOut = true; lite('timeout'); } }, 15000);
    var make = useWorker
      ? workerScene().then(function (sc) { return { sc: sc, DUR: sc.DURATION, END: sc.END }; })
      : import(SCENE_URL).then(function (mod) { mark('module'); var o = sceneOpt(), b = size(); o.width = b.width; o.height = b.height; o.onLost = function () { if (fv.dataset.mode !== 'lite') lite('context-lost'); }; return mod.createScene(canvas, o).then(function (sc) { return { sc: sc, DUR: mod.DURATION, END: mod.END }; }); });
    make.then(function (made) {
      var sc = made.sc;
      return Promise.resolve(sc)
        .then(function (sc) {
          mark('created');
          gpu = sc.gpu || '';
          if (q.get('mode') !== 'full' && /SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu)) { sc.dispose(); lite('software-gl'); return; }
          // 内蔵GPU（Intel等）のPC（2018〜2020年ごろのMacBook Airなど）：描く画素数を約75万に抑え、最初から毎秒30回の一定のペースで描く
          // （60回を目指して間に合わず、間隔がばらつくより、30回で一定のほうがなめらかに見える）
          // Safari はGPUの名前を隠す（「Apple GPU」とだけ返す）ため、その場合はCPUのコア数（4以下＝Intel製のMacBook Airなど）で判断する
          var masked = !gpu || /^Apple GPU$/i.test(gpu);
          if (tier !== 'mobile' && (sc.weakGPU || /Intel|UHD|Iris|HD Graphics/i.test(gpu) || (masked && (navigator.hardwareConcurrency || 8) <= 4))) { tier = 'mid'; BUDGET = 0.75e6; startFps30 = true; sc.setPixelRatio(prFor()); mark('weak-gpu'); }
          fv.querySelector('.fv-method').textContent = sc.method.name;
          return sc.ready.then(function () { run(sc, made.DUR, made.END == null ? Infinity : made.END); });
        });
    }).catch(function (e) { console.warn('[fv3d]', e); lite('error'); });
  }

  // ---------- 再生：オープニングの後、施工工程を順に自動再生し、完成後は約55度旋回して止まる ----------
  // ページのスクロールは通常どおり（このFVはスクロールを止めない）
  function run(sc, DUR, END) {
    if (timedOut || fv.dataset.mode === 'lite') { sc.dispose(); return; }
    started = true;
    var hold = q.get('hold') === '1';
    // ローディング中に準備ができた場合：最初の場面を描いて待ち、ローディングが退場を始めた瞬間に再生を始める
    var gated = ldActive();
    // 再生は毎回、最初の施工工程（コンクリート下地）から。完成の場面から始めることはしない（2026-12-11）
    var t = q.has('t') ? parseFloat(q.get('t')) : 0;
    var finished = false; // 完成後の旋回まで終わったら true（描画を止める）
    var paused = false, visible = true, last = 0, raf = 0, lastDraw = 0, doneMarked = false;
    var capIdx = -1, labs = [];
    // 描画の自動調整：まず解像度を下げ（ただし画面の実寸＝×1 より下げるのは最後）、それでも重ければ毎秒30回に、最後に軽量表示
    var rotMode = false, warm = startFps30 ? 15 : 40, win = [], slowWins = 0, cooldown = 0, fps30 = startFps30;
    var PR_SOFT = Math.max(PR_MIN, Math.min(1, PR_MAX));

    // 説明の入れ替わり（fv3d.css の capIn と同じ動き）。CSSのクラスを付け直す方法は、レイアウトの強制（offsetWidth）が要り、
    // 読み込み中の長いページではその場でページ全体のレイアウトが走る（スマホで1秒以上）ため、ブラウザのアニメーションで行う
    function swapIn() {
      if (capBox.animate) capBox.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease', fill: 'backwards' });
    }
    function setCaption(tt) {
      var i = 0; while (i < CAPS.length - 1 && tt >= CAPS[i + 1][0]) i++;
      if (i !== capIdx) { capIdx = i; capStep.textContent = CAPS[i][1]; capT.textContent = CAPS[i][2]; capS.textContent = CAPS[i][3]; swapIn(); fv.dataset.step = CAPS[i][1].replace(/^0/, ''); onStep(i); syncBar(); }
    }
    // 進み具合のバー：ブラウザのアニメーション（合成処理だけで動く）に任せ、毎フレームの書き換えをしない
    // （毎フレーム書き換えると、ページ全体の描画更新が毎フレーム起き、内蔵GPUのPCで再生が重くなる）。
    // 工程の切り替わり・一時停止・再開・スキップのときだけ、実際の再生位置に合わせ直す
    var barAnim = null;
    function syncBar() {
      var sx = Math.min(1, t / DUR), running = !paused && !gated && visible && !document.hidden && !hold && sx < 1;
      if (barAnim) { barAnim.cancel(); barAnim = null; }
      bar.style.transform = 'scaleX(' + sx.toFixed(4) + ')';
      if (running && bar.animate) barAnim = bar.animate([{ transform: 'scaleX(' + sx.toFixed(4) + ')' }, { transform: 'scaleX(1)' }], { duration: (DUR - t) * 1000, easing: 'linear', fill: 'forwards' });
    }
    // 断面のラベル：位置は transform だけで動かす。高さは文字が変わったときだけ測る
    // （毎フレーム高さを読むと、ページ全体の再レイアウトが毎フレーム起き、長いページほど重くなる）
    var hasLabels = false;
    // 2026-12-14 ユーザー指示：スマホでは、見出し（八尾市・大阪府の〜／大切な建物を、）に重なるラベルを消す（配置はそのまま）
    // 見出しの上端は、ラベルの文字が変わったときと画面の大きさが変わったときだけ測る
    var labLimit = Infinity, spMq = window.matchMedia ? matchMedia('(max-width: 767px)') : null;
    function measureLabLimit() {
      var kw = fv.querySelector('.fv-kw') || fv.querySelector('h1');
      labLimit = (spMq && spMq.matches && kw) ? kw.getBoundingClientRect().top - fv.getBoundingClientRect().top - 8 : Infinity;
    }
    window.addEventListener('resize', measureLabLimit);
    function drawLabels() {
      var L = sc.labels();
      if (hasLabels !== L.length > 0) { hasLabels = L.length > 0; fv.classList.toggle('is-labels', hasLabels); }
      while (labs.length < L.length) { var el = document.createElement('div'); el.className = 'fv-lab'; el.innerHTML = '<i></i><span><b></b><small></small></span>'; labelsEl.appendChild(el); labs.push(el); }
      var changed = false;
      labs.forEach(function (el, i) { var o = L[i]; if (o && el.dataset.k !== o.label) { el.dataset.k = o.label; el.querySelector('b').textContent = o.label; el.querySelector('small').textContent = o.sub; changed = true; } });
      if (changed) { labs.forEach(function (el) { el._h = el.offsetHeight; }); measureLabLimit(); } // まとめて1回だけ測る
      labs.forEach(function (el, i) {
        var o = L[i];
        if (!o) { if (el._a !== 0) { el._a = 0; el.style.opacity = 0; } return; }
        var cut = Math.min(1, Math.max(0, (labLimit - (o.y + (el._h || 0) / 2)) / 20)); // 見出しに近づくと薄く、重なると消える
        var a = +(o.a * cut).toFixed(3); if (el._a !== a) { el._a = a; el.style.opacity = a; }
        el.style.transform = 'translate3d(' + (o.x - 3).toFixed(1) + 'px,' + (o.y - (el._h || 0) / 2).toFixed(1) + 'px,0)';
      });
    }
    function draw() { sc.render(t); setCaption(Math.min(t, DUR)); if (!sc.worker) drawLabels(); }
    if (sc.worker) sc.onDrawn = drawLabels; // ワーカー版：描き終わった絵に合わせてラベルを置く
    function adapt(dtMs) {
      if (dtMs <= 0) return;
      if (sc.frameMs) dtMs = Math.max(dtMs, sc.frameMs()); // ワーカー版：実際に1枚描くのにかかった時間で判定
      if (warm > 0) { warm--; return; }
      if (dtMs > 250) return;
      win.push(dtMs); if (win.length < (fps30 ? 24 : 45)) return;
      win.sort(function (a, b) { return a - b; }); var med = win[win.length >> 1]; win = [];
      var pr = sc.getPixelRatio(), budget = fps30 || rotMode ? 40 : 26;
      if (cooldown > 0) cooldown--;
      if (med > budget) {
        if (pr > PR_SOFT + 0.01) { sc.setPixelRatio(Math.max(PR_SOFT, pr * 0.82)); cooldown = 2; warm = 10; mark('pr-down ' + sc.getPixelRatio().toFixed(2)); }
        else if (!fps30 && !rotMode) { fps30 = true; warm = 10; mark('fps30'); }
        else if (pr > PR_MIN + 0.01) { sc.setPixelRatio(Math.max(PR_MIN, pr * 0.85)); cooldown = 2; warm = 10; mark('pr-down ' + sc.getPixelRatio().toFixed(2)); }
      } else if (med < (fps30 ? 20 : 15) && cooldown === 0) {
        if (fps30 && !startFps30 && !rotMode && med < 14) { fps30 = false; warm = 10; mark('fps60'); }
        else if (pr < Math.min(PR_MAX, prFor(rotMode ? ROT_K : 1)) - 0.01) { sc.setPixelRatio(Math.min(PR_MAX, prFor(rotMode ? ROT_K : 1), pr * 1.1)); warm = 10; mark('pr-up ' + sc.getPixelRatio().toFixed(2)); }
      }
      if (med > 70 && fps30 && pr <= PR_MIN + 0.01) { if (++slowWins >= 3) lite('slow-device'); } else slowWins = 0;
    }
    // PC向けの高画質テクスチャ：裏で読み込み・展開しておき、工程の切り替わり（説明が入れ替わる瞬間）に1枚ずつGPUへ送る
    // スマホ・内蔵GPUのPC（描く解像度が低く、差が見えない）では読まない
    var upState = (tier === 'mobile' || startFps30 || q.get('tex') === '512') ? 'skip' : 'idle';
    function prefetchHigh() {
      if (upState !== 'idle') return; upState = 'loading';
      sc.prepareTextures(1024).then(function () { upState = 'ready'; mark('tex-1024 ready'); }, function () { upState = 'skip'; });
    }
    function onStep(i) {
      if (upState === 'ready' && t > 0.3) { upState = 'applying'; sc.applyTextures().then(function () { upState = 'done'; mark('tex-1024 applied'); }); }
    }
    function done() { return t >= DUR; }
    function frame(now) {
      raf = 0;
      var dtMs = last ? now - last : 0; last = now;
      var dt = Math.min(0.1, dtMs / 1000);
      if (paused) return;
      if (!hold) t += dt;
      if (done()) {
        if (!doneMarked) {
          doneMarked = true; btnSkip.textContent = 'もう一度見る'; mark('done'); if (upState === 'ready') onStep(6);
          doneText(true);
          // 完成後の建物の場面は軽いため、工程の再生中に下げた解像度を元に戻す（重ければ、また自動で下がる）
          var back = Math.min(PR_MAX, prFor(ROT_K)); if (sc.getPixelRatio() < back - 0.01) { sc.setPixelRatio(back); mark('pr-reset ' + back.toFixed(2)); }
          rotMode = true; warm = 10; win = [];
        }
        // 旋回（約55度）が終わったら、最後の場面を1回描いて止める（以後は描画しない＝GPU・電池を使わない）
        if (t >= END && !hold) { t = END; draw(); finished = true; mark('finished'); btnPause.hidden = true; return; }
        if (now - lastDraw > 31) { var since2 = now - lastDraw; draw(); lastDraw = now; adapt(since2); } // 完成後の旋回は毎秒30回で十分
      } else if (!fps30 || now - lastDraw > 30) { var since = now - lastDraw; draw(); lastDraw = now; adapt(since); } // 重い端末では毎秒30回に
      if (!hold) schedule();
    }
    function schedule() { if (!raf && !finished && !gated && visible && !document.hidden && !paused && fv.dataset.mode === '3d') raf = requestAnimationFrame(frame); }
    function kick() { if (!raf) last = 0; schedule(); syncBar(); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (barAnim) syncBar(); }
    api = { stop: stop, dispose: function () { sc.dispose(); } };
    // FVの実寸が分かったとき（見積もりの大きさで準備を始めた場合）・変わったときに合わせ直す
    onBox = function () { sc.resize(); if (!raf) draw(); };
    sc.resize();

    // スキップ：完成の場面へ。完成後は「もう一度見る」で最初から
    // 2026-12-16 ユーザー指示（スマホ確認）：3Dの再生が終わったら、見出しの文字に動きを付ける（波のように1字ずつ跳ね、「確かな防水技術」に下線が伸びる。fv3d.css）
    function doneText(on) {
      var c = document.querySelector('#fv .fv-catch');
      if (!c || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      if (!c.dataset.split) {
        c.dataset.split = '1';
        var n = 0, walk = function (node) {
          Array.prototype.slice.call(node.childNodes).forEach(function (x) {
            if (x.nodeType === 3) {
              var f = document.createDocumentFragment();
              Array.prototype.forEach.call(x.nodeValue, function (ch) { if (!ch.trim()) { f.appendChild(document.createTextNode(ch)); return; } var sp = document.createElement('span'); sp.className = 'fv-ch'; sp.style.setProperty('--c', n++); sp.textContent = ch; f.appendChild(sp); });
              node.replaceChild(f, x);
            } else if (x.nodeType === 1) walk(x);
          });
        };
        Array.prototype.forEach.call(c.querySelectorAll('.fv-l > span'), walk);
      }
      fv.classList.remove('is-done');
      if (on) { void fv.offsetWidth; fv.classList.add('is-done'); document.dispatchEvent(new Event('bt:fv-done')); }
    }
    btnSkip.addEventListener('click', function () {
      if (done()) doneText(false);
      if (done()) { t = 0; doneMarked = false; finished = false; btnPause.hidden = false; rotMode = false; btnSkip.textContent = 'スキップ'; if (sc.getPixelRatio() > prFor() + 0.01) sc.setPixelRatio(prFor()); } else { t = DUR; }
      hold = false; if (paused) { draw(); syncBar(); } else kick();
    });
    btnPause.addEventListener('click', function () { paused = !paused; btnPause.setAttribute('aria-pressed', String(paused)); btnPause.textContent = paused ? '再生' : '一時停止'; if (paused) stop(); else kick(); });
    // 画面外・タブ非表示では描画しない
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); else stop(); }).observe(fv);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else kick(); });
    var rz = 0;
    addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { sc.setPixelRatio(Math.min(sc.getPixelRatio(), prFor())); warm = 20; if (!raf) draw(); }, 120); }, { passive: true });

    if (done()) { btnSkip.textContent = 'もう一度見る'; doneMarked = true; rotMode = true; sc.setPixelRatio(Math.min(PR_MAX, prFor(ROT_K))); }
    draw();
    if (gated) fv.classList.add('is-instant'); // ローディングの下で切り替えるため、静止画からの重ね合わせ（1.4秒）は不要
    fv.classList.add('is-3d'); fv.dataset.mode = '3d';
    mark('started');
    if (gated) {
      // 最初の場面が実際に描けたら、ローディングに退場の合図を送る
      var sig = ldReady;
      if (sc.worker) { var prevD = sc.onDrawn; sc.onDrawn = function () { sc.onDrawn = prevD; if (prevD) prevD(); sig(); }; } else requestAnimationFrame(sig);
      // ローディングの窓が開き始める瞬間（退場の合図から約0.3秒後）に再生を始める＝ファーストビューが見えた時点で第1工程が動き出す
      ldOnOut(function () { setTimeout(function () { gated = false; mark('play'); kick(); }, 300); });
    }
    kick();
    // 高画質テクスチャは、再生が始まってから裏で読み込む（最初の表示を遅らせない）
    if (upState === 'idle') setTimeout(prefetchHigh, 300);
    // 検証用
    window.__fv = { seek: function (x) { t = x; hold = true; draw(); syncBar(); return t; }, snap: function (x) { sc.render(x); return canvas.toDataURL('image/webp', 0.86); }, DUR: DUR, sc: sc, pr: function () { return sc.getPixelRatio(); }, tier: tier, gpu: gpu,
      state: function () { return { t: +t.toFixed(3), step: +(fv.dataset.step || 0), done: done(), paused: paused, raf: !!raf, fps30: fps30, scrollY: window.scrollY, tex: upState }; } };
  }

  // 3Dの読み込みを始めるタイミング
  //  ワーカー版（Chrome・Edge・Firefox）：ページの読み込み完了か、文字・ボタン・静止画が出てから1秒後の早いほう。読み込み・組み立ては
  //    メインスレッドの外で行うため、ページの表示や操作を邪魔しない（日本語Webフォントの読み込みが長引いても待ち続けない）
  //  ページ内版（Safari）：組み立てがメインスレッドで行われるため、ページの読み込み完了（最大2.5秒）を待ってから
  var booted = false;
  var later = function (why, now) { if (booted) return; booted = true; mark(why); if (now) { boot(); return; } whenSized(function () { (window.requestIdleCallback || function (f) { setTimeout(f, 50); })(boot, { timeout: useWorker ? 200 : 300 }); }); };
  if (ldActive()) {
    // ローディングの表示中：その間に3D（第1工程の素材を優先）を準備し、終わったらすぐ再生できるようにする
    //  ワーカー版：すぐに始める（CSS・Webフォントの読み込みと並行。組み立てはメインスレッドの外）
    //  ページ内版（Safari）：組み立てがメインスレッドで行われるため、最初の表示（ローディング）が出てから
    // （ローディングの動きは合成処理だけで動くため、準備の処理と重なってもカクつかない）
    if (useWorker) later('loader', true);
    else later('loader', true); // 2026-12-14：Safariは読み込み中のタイマー・描画待ちを後回しにし、2〜4秒遅れたため、すぐ始める
  } else if (useWorker) {
    // 文字・ボタンの表示（LCP）と、ページ自身の最初の処理を優先し、読み込み完了か、最初の表示から1秒後の早いほうで始める
    var afterPaint = function () { requestAnimationFrame(function () { setTimeout(function () { later('painted+0.3s'); }, 300); }); };
    addEventListener('load', function () { later('load'); }, { once: true });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', afterPaint, { once: true }); else afterPaint();
  } else if (document.readyState === 'complete') later('load');
  else {
    // 2026-12-14 読み込みを早く：ページの読み込み完了（最大2.5秒）は待たず、最初の表示の直後に始める
    addEventListener('load', function () { later('load'); }, { once: true });
    requestAnimationFrame(function () { setTimeout(function () { later('painted'); }, 100); });
  }
  }
})(document.currentScript);

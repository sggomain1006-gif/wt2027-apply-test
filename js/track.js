/* 経路の記録と GA4。LP のすべてのページ（全体・各プログラム・フォーム・完了）で読み込む。
   - first touch: 最初に観測した有効な UTM を localStorage に30日（要件定義 §11）
   - last touch : この訪問（タブを閉じるまで）で最後に観測した有効な UTM。無ければ direct/none
   - 学校の印 ?s= : この訪問で最後に見た値、無ければ first touch のときの値
   個人情報（氏名・メール・自由記述・学校名）は GA4 にも URL にも入れない。 */
var WT27Track = (function () {
  'use strict';
  var FT_KEY = 'wt27_ft';
  var LT_KEY = 'wt27_lt';
  var S_KEY = 'wt27_s';
  var FT_DAYS = 30;
  var UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'];

  /* 保存の場所に触れるだけで例外になるブラウザ（Cookie を拒否した Safari 等）があるので、参照も try の中で行う */
  function read(storeName, key) {
    try { var raw = window[storeName].getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function write(storeName, key, value) {
    try { window[storeName].setItem(key, JSON.stringify(value)); } catch (e) { /* 保存できなくても申込は続ける */ }
  }
  function utmFrom(params) {
    var t = {};
    var found = false;
    UTM_KEYS.forEach(function (k) {
      var v = (params.get('utm_' + k) || '').slice(0, 150);
      t[k] = v;
      if (v) { found = true; }
    });
    return found ? t : null;
  }
  function cleanS(v) { var s = (v || '').toLowerCase(); return /^[a-z0-9-]{1,20}$/.test(s) ? s : ''; }

  function observe() {
    var params = new URLSearchParams(location.search);
    var now = new Date().toISOString();
    var utm = utmFrom(params);
    var s = cleanS(params.get('s'));
    var ft = read('localStorage', FT_KEY);
    var expired = !ft || (Date.now() - Date.parse(ft.at)) > FT_DAYS * 864e5;
    if (expired) {
      ft = { touch: utm ? Object.assign({ at: now }, utm) : null, at: now, landing: location.pathname, s: s };
      write('localStorage', FT_KEY, ft);
    } else if (!ft.touch && utm) {
      ft = Object.assign({}, ft, { touch: Object.assign({ at: now }, utm) });
      write('localStorage', FT_KEY, ft);
    }
    if (utm) { write('sessionStorage', LT_KEY, Object.assign({ at: now }, utm)); }
    if (s) { write('sessionStorage', S_KEY, s); }
  }

  /** フォームの見えない項目に入れる値 */
  function snapshot() {
    var ft = read('localStorage', FT_KEY) || {};
    var lt = read('sessionStorage', LT_KEY);
    var direct = { source: 'direct', medium: 'none', campaign: '', content: '', term: '', at: '' };
    return {
      firstTouch: ft.touch || direct,
      lastTouch: lt || direct,
      s: read('sessionStorage', S_KEY) || ft.s || '',
      landing: ft.landing || ''
    };
  }

  /* ---- GA4（edfuture.jp のときだけ読み込む） ---- */
  function setupAnalytics() {
    var cfg = window.WT27Config || {};
    if (!cfg.gaId || (cfg.gaHosts || []).indexOf(location.hostname) < 0) { return; }
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', cfg.gaId);
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.gaId);
    document.head.appendChild(tag);
  }
  /** GA4 のイベント。値は決まった英数字だけを渡す（個人情報を渡さない） */
  function event(name, params) {
    if (typeof window.gtag === 'function') { window.gtag('event', name, params || {}); }
  }

  observe();
  setupAnalytics();
  return { snapshot: snapshot, event: event };
})();

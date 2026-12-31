/* 申込完了ページ（thanks/）。依存: config.js・sessions.js・rules.js・track.js
   URL の r（希望日 id）・from・dup を読んで表示を変える。個人情報は URL に載せない。 */
(function () {
  'use strict';
  var R = window.WT27Rules;
  var C = window.WT27Config;
  var T = window.WT27Track;
  var params = new URLSearchParams(location.search);
  var from = R.cleanFrom(params.get('from'));
  var sessionId = params.get('r') || '';

  function sessionText(id) {
    if (id === window.WT27_ARCHIVE.id) { return 'アーカイブ動画'; }
    var s = window.WT27_SESSIONS.filter(function (x) { return x.id === id; })[0];
    return s ? R.sessionLabel(s) : '—';
  }

  /* 友だちに送るリンク: LP の全体ページに「シェアから来た」印を付ける */
  function shareUrl() {
    var u = new URL(C.lpUrl);
    u.searchParams.set('utm_source', 'share');
    u.searchParams.set('utm_medium', 'referral');
    u.searchParams.set('utm_campaign', 'wt2027_thanks');
    return u.toString();
  }

  document.getElementById('session-label').textContent = sessionText(sessionId);
  document.getElementById('dup-note').hidden = params.get('dup') !== '1';
  /* 同じメールアドレスからの申込が上限を超えたときは、確認メールを担当者が確かめてから送る（Apps Script の保留） */
  var held = params.get('held') === '1';
  document.getElementById('held-note').hidden = !held;
  document.getElementById('mail-note').hidden = held;

  var lineBtn = document.getElementById('line-btn');
  if (C.lineUrl) {
    lineBtn.href = C.lineUrl;
  } else {
    /* LINE の URL が未決のあいだは押せない形で出す（公開前に config.js の lineUrl を埋める） */
    lineBtn.removeAttribute('href');
    lineBtn.setAttribute('aria-disabled', 'true');
    lineBtn.classList.add('is-disabled');
    document.getElementById('line-note').textContent = '準備中です';
  }
  lineBtn.addEventListener('click', function () { T.event('thanks_line_click', { from: from }); });

  var message = 'EdFuture夏プログラムの説明会（オンライン）があります。 ' + shareUrl();
  var shareLine = document.getElementById('share-line');
  shareLine.href = 'https://line.me/R/share?text=' + encodeURIComponent(message);
  shareLine.addEventListener('click', function () { T.event('thanks_share_click', { method: 'line', from: from }); });

  var status = document.getElementById('share-status');
  document.getElementById('share-copy').addEventListener('click', function () {
    T.event('thanks_share_click', { method: 'copy', from: from });
    var url = shareUrl();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { status.textContent = 'リンクをコピーしました'; },
        function () { status.textContent = url; });
    } else {
      status.textContent = url;
    }
  });
})();

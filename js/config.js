/* ブラウザ側の設定（公開されてよい値だけ）。Zoom とアーカイブの URL はここに書かない（gas/Settings.gs）。
   ★TODO の値は本番の前に必ず埋める（要件定義 §14）。 */
var WT27Config = {
  /* Apps Script のウェブアプリの URL（…/exec）。EdFuture の Workspace のアカウントで公開したもの。gas/SETUP.md 参照 */
  /* ★いまは翔胡のアカウントのテスト用（2026-12-10）。本番は EdFuture の Workspace で作り直して差し替える */
  endpoint: 'https://script.google.com/macros/s/AKfycbyiGMsp6k-L8hB0ss_cfWqgiuj3vJC7c4xxGTfmXuGzKIPAL4osnfGZSAgZCZd4Kyz1jA/exec',
  /* LINE 公式アカウントの友だち追加 URL（未決・空なら完了ページのボタンは「準備中」） */
  lineUrl: 'https://lin.ee/e29aXVo',
  /* LP の全体ページ（友だちに送るリンク・フォーム冒頭のウェブサイト欄に使う。未決） */
  lpUrl: 'https://edfuture.jp/world-terakoya-2027/',
  privacyUrl: 'https://edfuture.jp/privacy/',
  contactEmail: 'info@edfuture2022.org',
  timeoutMs: 15000,
  /* Cloudflare Turnstile のサイトキー（公開してよい値）。空ならチェックの欄を出さない。
     秘密鍵は Apps Script の「プロジェクトの設定 > スクリプト プロパティ」に TURNSTILE_SECRET として入れる（gas/SETUP.md §7） */
  turnstileSiteKey: '',
  /* GA4 は edfuture.jp で共用のプロパティ（ds-edfuture の決まり）。ほかのホスト（手元の確認）では読み込まない */
  gaId: 'G-K4YZWQ5XL9',
  gaHosts: ['edfuture.jp', 'www.edfuture.jp']
};

/* 説明会の回（設定データの正本）。ブラウザ（apply/）と Apps Script（gas/Shared.gs に写す）の両方が使う。
   時刻はすべて日本時間（+09:00 を必ず書く）。deadline を過ぎた回はフォームに出さず、Apps Script も受けない。
   曜日は日付から計算して表示する（手で書かない）。
   日程は 2026-12-23 本人確定（③だけ 2 時間）。直したら python3 tools/sync_gas.py を流す。
   Zoom とアーカイブ動画の URL は公開してはいけないので、ここではなく gas/Settings.gs に書く。 */
var WT27_SESSIONS = [
  { id: 's1', start: '2027-02-01T19:00:00+09:00', end: '2027-02-01T20:00:00+09:00', deadline: '2027-02-01T19:00:00+09:00' },
  { id: 's2', start: '2027-02-13T19:00:00+09:00', end: '2027-02-13T20:00:00+09:00', deadline: '2027-02-13T19:00:00+09:00' },
  { id: 's3', start: '2027-02-28T19:00:00+09:00', end: '2027-02-28T21:00:00+09:00', deadline: '2027-02-28T19:00:00+09:00' }
];
/* アーカイブ動画の選択肢（いつでも選べる。2026年度のフォームと同じ文言） */
var WT27_ARCHIVE = { id: 'archive', label: 'すべての日程に参加できない為、アーカイブ動画を希望する。' };

if (typeof module !== 'undefined') {
  module.exports = { WT27_SESSIONS: WT27_SESSIONS, WT27_ARCHIVE: WT27_ARCHIVE };
}

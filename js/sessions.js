/* 説明会の回（設定データの正本）。ブラウザ（apply/）と Apps Script（gas/Shared.gs に写す）の両方が使う。
   時刻はすべて日本時間（+09:00 を必ず書く）。deadline を過ぎた回はフォームに出さず、Apps Script も受けない。
   曜日は日付から計算して表示する（手で書かない）。
   ★日程はフライヤー案の値で、まだ確定していない（要件定義 §5・§14）。直したら python3 tools/sync_gas.py を流す。
   Zoom とアーカイブ動画の URL は公開してはいけないので、ここではなく gas/Settings.gs に書く。 */
var WT27_SESSIONS = [
  { id: 's1', start: '2027-01-24T20:00:00+09:00', end: '2027-01-24T21:00:00+09:00', deadline: '2027-01-24T20:00:00+09:00' },
  { id: 's2', start: '2027-02-07T20:00:00+09:00', end: '2027-02-07T21:00:00+09:00', deadline: '2027-02-07T20:00:00+09:00' },
  { id: 's3', start: '2027-02-26T20:00:00+09:00', end: '2027-02-26T21:00:00+09:00', deadline: '2027-02-26T20:00:00+09:00' }
];
/* アーカイブ動画の選択肢（いつでも選べる。2026年度のフォームと同じ文言） */
var WT27_ARCHIVE = { id: 'archive', label: 'すべての日程に参加できない為、アーカイブ動画を希望する。' };

if (typeof module !== 'undefined') {
  module.exports = { WT27_SESSIONS: WT27_SESSIONS, WT27_ARCHIVE: WT27_ARCHIVE };
}

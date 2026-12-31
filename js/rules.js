/* 説明会申込フォームの設問・選択肢・検査規則（正本）。
   ブラウザ（apply/）・Apps Script（gas/Shared.gs に写す）・テスト（node）の3か所で同じものを使う。
   設問と選択肢の文言は 2026年度の Google フォーム（要件定義 §6）を一字一句写したもの。勝手に言い換えない。
   依存: sessions.js（WT27_SESSIONS・WT27_ARCHIVE）。ES5 の書き方にしてある（Apps Script でもそのまま動く）。 */
var WT27Rules = (function () {
  'use strict';

  var ROLE_STUDENT_HS = '高校生 (保護者の方と一緒に参加も可能です)';
  var ROLE_STUDENT_UNIV = '大学生/専門大生/大学院生 (保護者の方と一緒に参加も可能です)';
  var OTHER = 'その他';

  var PREF_NAMES = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県',
    '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県',
    '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
    '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県',
    '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県', '海外の学校に通っている'];

  var OPTIONS = {
    role: [ROLE_STUDENT_HS, ROLE_STUDENT_UNIV, '保護者', '社会人', OTHER],
    pref: PREF_NAMES.map(function (name, i) { return (i + 1) + '. ' + name; }),
    schoolType: ['公立校（国立、県立、市立、などを含む）', '私立校', OTHER],
    grade: ['1年', '2年', '3年', '4年', OTHER],
    programs: ['シンガポール（村上財団）', 'サンフランシスコ（米日カウンシル）', 'アイルランド', '全てのプログラムに興味がある'],
    triggers: ['高校・大学の先生からの紹介', '過去の参加者からの紹介', '知人・友人からの紹介', '保護者からの紹介',
      'Instagram', 'X', 'EdFutureからのメール', 'EdFutureのホームページ', 'EdFutureスタッフからの紹介',
      'グローバルプロジェクトに参加した', 'フライヤー・チラシ', 'メディア（新聞、ネットニュース、Qulii等）', OTHER]
  };

  /* LP のどのページから来たか（?from=）。4つ以外は direct。値は興味のあるプログラムの初期チェックにも使う */
  var FROM_TO_PROGRAM = { top: null, singapore: 0, 'san-francisco': 1, ireland: 2 };

  var LIMITS = { email: 254, name: 50, kana: 50, school: 80, other: 60, long: 2000, requestId: 64, utm: 150, s: 20, landing: 300 };
  var REQUIRED_MSG = 'この質問は必須です';
  var URL_MSG = 'URL は入力できません';

  var WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
  var JST_OFFSET_MS = 9 * 60 * 60 * 1000;

  function jstParts(iso) {
    var d = new Date(Date.parse(iso) + JST_OFFSET_MS);
    return { month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: WEEKDAYS[d.getUTCDay()],
      hh: pad2(d.getUTCHours()), mm: pad2(d.getUTCMinutes()) };
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** 2026年度のフォームの書き方「9月 26日 (土) 19:00 ~ 20:00 (日本時間)」に合わせた表示 */
  function sessionLabel(session) {
    var s = jstParts(session.start);
    var e = jstParts(session.end);
    return s.month + '月' + s.day + '日 (' + s.weekday + ') ' + s.hh + ':' + s.mm + ' ~ ' + e.hh + ':' + e.mm + ' (日本時間)';
  }

  /** 締切前の回と、アーカイブ動画（いつでも選べる）を並べる */
  function sessionChoices(sessions, archive, nowMs) {
    var open = sessions.filter(function (s) { return Date.parse(s.deadline) > nowMs; })
      .map(function (s) { return { id: s.id, label: sessionLabel(s) }; });
    return open.concat([{ id: archive.id, label: archive.label }]);
  }

  function isStudent(role) { return role === ROLE_STUDENT_HS || role === ROLE_STUDENT_UNIV; }

  /* 文字の向きを変える記号・ゼロ幅の文字（表示をごまかすのに使われる。12-31 攻撃検証 L3） */
  /* 見えない文字: ソフトハイフン・アラビア文字の向きの記号・ハングルの埋め字・モンゴル文字の区切り・ゼロ幅・向きの記号・異体字の選択子・タグ文字（12-31 攻撃検証2回目 M-A で追加） */
  var INVISIBLE = /[\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFB]|\uDB40[\uDC00-\uDDEF]/g;
  /* 改行として表示されうる文字（行区切り・段落区切り・次行） */
  var LINE_LIKE = /[\u0085\u2028\u2029]/g;
  /** 複数行の欄（質問・その他）用: 前後の空白と、改行・タブ以外の制御文字と見えない文字を除く */
  function multiline(v) {
    if (typeof v !== 'string') { return ''; }
    return v.replace(LINE_LIKE, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '').replace(INVISIBLE, '').trim();
  }
  /** 1行の欄用: さらに改行・タブを空白1つにまとめる（確認メールの本文に行を差し込ませない。12-31 攻撃検証 M1） */
  function text(v) {
    return multiline(v).replace(/[\t\r\n]+/g, ' ');
  }
  function list(v) {
    if (!Array.isArray(v)) { return []; }
    var seen = {};
    return v.map(text).filter(function (x) { if (!x || seen[x]) { return false; } seen[x] = true; return true; });
  }
  function normalizeEmail(email) { return text(email).toLowerCase(); }
  /* 同じ受信箱に届く別表記を1つにまとめる（+ 以降を除く・Gmail はドットを無視）。回数の上限と重複の判定だけに使う（12-31 攻撃検証 M2） */
  /* 同じ受信箱に届く別のドメイン（12-31 攻撃検証2回目 M-B） */
  var DOMAIN_ALIAS = { 'googlemail.com': 'gmail.com', 'me.com': 'icloud.com', 'mac.com': 'icloud.com',
    'protonmail.com': 'proton.me', 'protonmail.ch': 'proton.me', 'pm.me': 'proton.me' };
  function inboxKey(email) {
    var e = normalizeEmail(email);
    var at = e.lastIndexOf('@');
    if (at < 1) { return e; }
    var local = e.slice(0, at).split('+')[0];
    var domain = e.slice(at + 1);
    if (Object.prototype.hasOwnProperty.call(DOMAIN_ALIAS, domain)) { domain = DOMAIN_ALIAS[domain]; }
    if (domain === 'gmail.com') { local = local.replace(/\./g, ''); }
    return local + '@' + domain;
  }
  /* 宛先に使うので厳しめにする: カンマ・セミコロン・山かっこ・引用符・空白は通さない（1つの欄から複数の宛先へ送らせない） */
  function isEmail(email) { return /^[A-Za-z0-9.!#$%&*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email); }
  /* お名前は確認メールの本文に入るので、URL を書けないようにする（他人宛ての迷惑メールに使わせない） */
  /* 全角英数字は半角に直してから見る。スラッシュの無い裸のドメイン（lin.ee）と「。」区切りも URL とみなす（Gmail は裸のドメインを自動でリンクにする。12-31 攻撃検証2回目 M-A）。
     「J. Smith」のように点のあとに空白がある名前は通す */
  function hasUrl(value) {
    var v = typeof value.normalize === 'function' ? value.normalize('NFKC') : value;
    return /(https?:|:\/\/|[A-Za-z0-9-]+[.\u3002][A-Za-z]{2,})/i.test(v);
  }

  function cleanFrom(v) {
    var f = text(v);
    return Object.prototype.hasOwnProperty.call(FROM_TO_PROGRAM, f) ? f : 'direct';
  }
  function cleanS(v) {
    var s = text(v).toLowerCase();
    return /^[a-z0-9-]{1,20}$/.test(s) ? s : '';
  }
  function cleanTouch(t) {
    var src = t && typeof t === 'object' ? t : {};
    var out = {};
    ['source', 'medium', 'campaign', 'content', 'term', 'at'].forEach(function (k) {
      out[k] = text(src[k]).slice(0, LIMITS.utm);
    });
    return out;
  }

  /** 単一選択＋「その他: 記入」。その他を選んだら記入が必須（Google フォームと同じ） */
  function checkChoice(errors, key, value, otherValue, options, required) {
    if (!value) { if (required) { errors[key] = REQUIRED_MSG; } return; }
    if (options.indexOf(value) < 0) { errors[key] = '選択肢から選んでください'; return; }
    if (value === OTHER && !otherValue) { errors[key] = '「その他」の内容を入力してください'; }
  }
  function checkLength(errors, key, value, max) {
    if (value.length > max) { errors[key] = max + '文字以内で入力してください'; }
  }

  /**
   * 送られてきた値を検査し、保存する形に整える。ブラウザと Apps Script で同じ判定をする。
   * @param {Object} input フォームの値（信用しない）
   * @param {number} nowMs 現在時刻（締切の判定に使う）
   * @param {Array} sessions WT27_SESSIONS
   * @param {Object} archive WT27_ARCHIVE
   * @returns {{ok: boolean, errors: Object, value: Object}}
   */
  function validate(input, nowMs, sessions, archive) {
    var d = input && typeof input === 'object' ? input : {};
    var errors = {};
    var v = {
      email: text(d.email), emailConfirm: text(d.emailConfirm), name: text(d.name), kana: text(d.kana),
      role: text(d.role), roleOther: text(d.roleOther),
      pref: text(d.pref), school: text(d.school),
      schoolType: text(d.schoolType), schoolTypeOther: text(d.schoolTypeOther),
      grade: text(d.grade), gradeOther: text(d.gradeOther),
      session: text(d.session), programs: list(d.programs),
      triggers: list(d.triggers), triggerOther: text(d.triggerOther),
      question: multiline(d.question), note: multiline(d.note), agree: d.agree === true,
      from: cleanFrom(d.from), s: cleanS(d.s), landing: text(d.landing).slice(0, LIMITS.landing),
      firstTouch: cleanTouch(d.firstTouch), lastTouch: cleanTouch(d.lastTouch),
      requestId: text(d.requestId)
    };

    if (!v.email) { errors.email = REQUIRED_MSG; }
    else if (v.email.length > LIMITS.email || !isEmail(v.email)) { errors.email = 'メールアドレスの形式で入力してください'; }
    if (!v.emailConfirm) { errors.emailConfirm = REQUIRED_MSG; }
    else if (normalizeEmail(v.emailConfirm) !== normalizeEmail(v.email)) { errors.emailConfirm = 'メールアドレスが一致しません'; }
    if (!v.name) { errors.name = REQUIRED_MSG; } else { checkLength(errors, 'name', v.name, LIMITS.name); }
    if (!v.kana) { errors.kana = REQUIRED_MSG; } else { checkLength(errors, 'kana', v.kana, LIMITS.kana); }
    if (v.name && hasUrl(v.name)) { errors.name = URL_MSG; }
    if (v.kana && hasUrl(v.kana)) { errors.kana = URL_MSG; }
    checkChoice(errors, 'role', v.role, v.roleOther, OPTIONS.role, true);
    checkLength(errors, 'roleOther', v.roleOther, LIMITS.other);

    if (isStudent(v.role)) {
      checkChoice(errors, 'pref', v.pref, 'x', OPTIONS.pref, true);
      if (!v.school) { errors.school = REQUIRED_MSG; } else { checkLength(errors, 'school', v.school, LIMITS.school); }
      checkChoice(errors, 'schoolType', v.schoolType, v.schoolTypeOther, OPTIONS.schoolType, true);
      checkLength(errors, 'schoolTypeOther', v.schoolTypeOther, LIMITS.other);
      checkChoice(errors, 'grade', v.grade, v.gradeOther, OPTIONS.grade, true);
      checkLength(errors, 'gradeOther', v.gradeOther, LIMITS.other);
    } else {
      /* 学生でなければ【学生の方】の答えは保存しない（画面で一度入れてから所属を変えた場合） */
      v.pref = ''; v.school = ''; v.schoolType = ''; v.schoolTypeOther = ''; v.grade = ''; v.gradeOther = '';
    }
    if (v.role !== OTHER) { v.roleOther = ''; }
    if (v.schoolType !== OTHER) { v.schoolTypeOther = ''; }
    if (v.grade !== OTHER) { v.gradeOther = ''; }

    var choices = sessionChoices(sessions, archive, nowMs).map(function (c) { return c.id; });
    if (!v.session) { errors.session = REQUIRED_MSG; }
    else if (choices.indexOf(v.session) < 0) { errors.session = 'この日程は受付を終了しました。ほかの日程を選んでください'; }

    if (!v.programs.length) { errors.programs = REQUIRED_MSG; }
    else if (v.programs.some(function (p) { return OPTIONS.programs.indexOf(p) < 0; })) { errors.programs = '選択肢から選んでください'; }

    if (!v.triggers.length) { errors.triggers = REQUIRED_MSG; }
    else if (v.triggers.some(function (t) { return OPTIONS.triggers.indexOf(t) < 0; })) { errors.triggers = '選択肢から選んでください'; }
    else if (v.triggers.indexOf(OTHER) >= 0 && !v.triggerOther) { errors.triggers = '「その他」の内容を入力してください'; }
    if (v.triggers.indexOf(OTHER) < 0) { v.triggerOther = ''; }
    checkLength(errors, 'triggerOther', v.triggerOther, LIMITS.other);

    checkLength(errors, 'question', v.question, LIMITS.long);
    checkLength(errors, 'note', v.note, LIMITS.long);
    if (!v.agree) { errors.agree = REQUIRED_MSG; }
    if (!/^[A-Za-z0-9-]{8,64}$/.test(v.requestId)) { errors.requestId = 'invalid'; }

    return { ok: Object.keys(errors).length === 0, errors: errors, value: v };
  }

  /** スプレッドシートに書く表示用の値（Google フォームと同じく「その他」は記入した文字にする） */
  function displayChoice(value, other) { return value === OTHER ? other : value; }
  function displayTriggers(v) {
    return v.triggers.map(function (t) { return t === OTHER ? v.triggerOther : t; }).join(', ');
  }

  return {
    OPTIONS: OPTIONS, OTHER: OTHER, FROM_TO_PROGRAM: FROM_TO_PROGRAM, LIMITS: LIMITS,
    sessionLabel: sessionLabel, sessionChoices: sessionChoices, isStudent: isStudent,
    validate: validate, normalizeEmail: normalizeEmail, inboxKey: inboxKey, cleanFrom: cleanFrom,
    displayChoice: displayChoice, displayTriggers: displayTriggers
  };
})();

if (typeof module !== 'undefined') { module.exports = WT27Rules; }

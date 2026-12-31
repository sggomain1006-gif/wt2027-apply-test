/* 説明会申込フォーム（apply/）。依存: config.js・sessions.js・rules.js・track.js
   流れ: 選択肢を rules.js から描く → 送信で検査 → Apps Script に text/plain で送る → 成功を確かめてから完了ページへ */
(function () {
  'use strict';
  var R = window.WT27Rules;
  var C = window.WT27Config;
  var T = window.WT27Track;
  var form = document.getElementById('apply-form');
  var submitBtn = document.getElementById('submit-btn');
  var submitLabel = document.getElementById('submit-label');
  var statusEl = document.getElementById('form-status');
  var studentSection = document.getElementById('student-section');
  var RETRY_DELAY_MS = 1500;
  var params = new URLSearchParams(location.search);
  var from = R.cleanFrom(params.get('from'));
  var requestId = newRequestId();
  var started = false;
  var shownAt = Date.now();   /* 入力にかかった時間を送る（3 秒未満は機械とみなして受け付けない・Code.gs） */
  var sending = false;

  function newRequestId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') { return window.crypto.randomUUID(); }
    var b = new Uint8Array(16);
    window.crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
  }

  /* ---------- 選択肢を描く（文言の正本は rules.js） ---------- */
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text) { e.textContent = text; }
    return e;
  }
  function choice(type, name, value, label, otherName) {
    var wrap = el('label', { 'class': 'fchoice' });
    var input = el('input', { type: type, name: name, value: value });
    wrap.appendChild(input);
    if (value === R.OTHER && otherName) {
      wrap.classList.add('fchoice--other');
      wrap.appendChild(el('span', {}, 'その他:'));
      var other = el('input', { 'class': 'finput finput--other', type: 'text', name: otherName, maxlength: '60', 'aria-label': 'その他の内容' });
      wrap.appendChild(other);
      other.addEventListener('input', function () { if (other.value) { input.checked = true; } });
    } else {
      wrap.appendChild(el('span', {}, label));
    }
    return wrap;
  }
  function renderChoices() {
    document.querySelectorAll('.fchoices[data-options]').forEach(function (box) {
      R.OPTIONS[box.dataset.options].forEach(function (opt) {
        box.appendChild(choice(box.dataset.type, box.dataset.name, opt, opt, box.dataset.other));
      });
    });
    var select = document.getElementById('f-pref');
    R.OPTIONS.pref.forEach(function (p) { select.appendChild(el('option', { value: p }, p)); });

    var now = Date.now();
    var sessionBox = document.getElementById('session-choices');
    R.sessionChoices(window.WT27_SESSIONS, window.WT27_ARCHIVE, now).forEach(function (c) {
      sessionBox.appendChild(choice('radio', 'session', c.id, c.label));
    });
    var list = document.getElementById('session-list');
    window.WT27_SESSIONS.forEach(function (s) { list.appendChild(el('li', {}, R.sessionLabel(s))); });

    var lpLink = document.getElementById('lp-link');
    lpLink.href = C.lpUrl;
    lpLink.textContent = C.lpUrl;

    /* LP のプログラムのページから来たら、その行き先に最初からチェック（要件定義 §6・12/10 決定） */
    var idx = R.FROM_TO_PROGRAM[from];
    if (typeof idx === 'number') {
      var box = form.querySelector('[name="programs"][value="' + R.OPTIONS.programs[idx] + '"]');
      if (box) { box.checked = true; }
    }
  }

  /* ---------- 値を集める ---------- */
  function val(name) {
    var field = form.elements[name];
    if (!field) { return ''; }
    if (typeof field.value === 'string' && !(field instanceof RadioNodeList)) { return field.value; }
    var checked = form.querySelector('[name="' + name + '"]:checked');
    return checked ? checked.value : '';
  }
  function checkedList(name) {
    return Array.prototype.map.call(form.querySelectorAll('[name="' + name + '"]:checked'), function (i) { return i.value; });
  }
  function collect() {
    var t = T.snapshot();
    return {
      email: val('email'), emailConfirm: val('emailConfirm'), name: val('name'), kana: val('kana'),
      role: val('role'), roleOther: val('roleOther'),
      pref: val('pref'), school: val('school'),
      schoolType: val('schoolType'), schoolTypeOther: val('schoolTypeOther'),
      grade: val('grade'), gradeOther: val('gradeOther'),
      session: val('session'), programs: checkedList('programs'),
      triggers: checkedList('triggers'), triggerOther: val('triggerOther'),
      question: val('question'), note: val('note'),
      agree: form.querySelector('[name="agree"]').checked,
      website: val('website'),
      elapsedMs: Date.now() - shownAt,
      turnstileToken: turnstileToken(),
      from: from, s: t.s, landing: t.landing, firstTouch: t.firstTouch, lastTouch: t.lastTouch,
      requestId: requestId
    };
  }

  /* ---------- 表示 ---------- */
  function showErrors(errors) {
    var first = null;
    form.querySelectorAll('.fq').forEach(function (q) {
      var key = q.dataset.field;
      var msg = errors[key] || errors[key + 'Other'] || '';
      var out = q.querySelector('.fq__error');
      q.classList.toggle('is-error', !!msg);
      if (out) { out.textContent = msg; }
      var inputs = q.querySelectorAll('input, select, textarea');
      inputs.forEach(function (i) { if (msg) { i.setAttribute('aria-invalid', 'true'); } else { i.removeAttribute('aria-invalid'); } });
      if (msg && !first && !q.closest('[hidden]')) { first = q; }
    });
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var target = first.querySelector('input:not([type="hidden"]), select, textarea');
      if (target) { target.focus({ preventScroll: true }); }
    }
    return first;
  }
  function syncStudentSection() {
    var show = R.isStudent(val('role'));
    studentSection.hidden = !show;
    ['f-pref', 'f-school'].forEach(function (id) { document.getElementById(id).required = show; });
  }
  function syncEmailEcho() {
    var v = val('email').trim();
    document.getElementById('email-echo').hidden = !v;
    document.getElementById('email-echo-value').textContent = v;
  }
  function setSending(on) {
    sending = on;
    submitBtn.disabled = on;
    submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    submitLabel.textContent = on ? '送信中…' : '申し込む';
  }
  function failMessage() {
    return '送れませんでした。通信のよい場所で、もう一度「申し込む」を押してください。続く場合は ' + C.contactEmail + ' へご連絡ください。';
  }

  /* ---------- 送信 ---------- */
  function post(payload) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, C.timeoutMs);
    /* text/plain にすると事前確認（preflight）が起きず、Apps Script がそのまま受けられる */
    return fetch(C.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) { throw new Error('http_' + res.status); }
      return res.json();
    }).finally(function () { clearTimeout(timer); });
  }
  function postWithRetry(payload) {
    return post(payload).then(function (body) {
      if (body && body.ok === false && body.error === 'busy') { throw new Error('busy'); }
      return body;
    }).catch(function (err) {
      /* 通信の失敗・時間切れ・混雑のときだけ、同じ送信 ID で1回だけ送り直す（受け取り側が重複を弾く） */
      return new Promise(function (resolve) { setTimeout(resolve, RETRY_DELAY_MS); })
        .then(function () { return post(payload); })
        .catch(function () { throw err; });
    });
  }
  function goThanks(body, payload) {
    var q = new URLSearchParams({ from: payload.from, r: payload.session });
    if (body.duplicate === 'same_entry') { q.set('dup', '1'); }
    if (body.held === true) { q.set('held', '1'); }
    location.assign('../thanks/?' + q.toString());
  }

  function onSubmit(e) {
    e.preventDefault();
    if (sending) { return; }
    var payload = collect();
    var result = R.validate(payload, Date.now(), window.WT27_SESSIONS, window.WT27_ARCHIVE);
    if (!result.ok) {
      showErrors(result.errors);
      statusEl.textContent = '入力内容をご確認ください。';
      T.event('apply_error', { fields: Object.keys(result.errors).join(',').slice(0, 100) });
      return;
    }
    showErrors({});
    statusEl.textContent = '';
    setSending(true);
    postWithRetry(payload).then(function (body) {
      if (body && body.ok) {
        T.event('apply_submit', { from: payload.from, session: payload.session });
        goThanks(body, payload);
        return;
      }
      setSending(false);
      if (body && body.errors) { showErrors(body.errors); statusEl.textContent = '入力内容をご確認ください。'; return; }
      if (body && body.error === 'rate_limited') { statusEl.textContent = '同じメールアドレスからのお申し込みが続いています。しばらく時間をおいてから、もう一度お試しください。'; return; }
      if (body && body.error === 'closed') { statusEl.textContent = 'ただいまお申し込みの受け付けを一時停止しています。時間をおいてお試しいただくか、info@edfuture2022.org へご連絡ください。'; return; }
      if (body && body.error === 'bot_check') { statusEl.textContent = '確認のチェックが完了していません。チェックを済ませてから、もう一度「申し込む」を押してください。'; resetTurnstile(); return; }
      statusEl.textContent = failMessage();
    }).catch(function () {
      setSending(false);
      statusEl.textContent = failMessage();
    });
  }

  /* ---------- Cloudflare Turnstile（config.js に turnstileSiteKey を入れたときだけ表示する） ---------- */
  var turnstileWidget = null;
  function initTurnstile() {
    var box = document.getElementById('turnstile-box');
    if (!C.turnstileSiteKey || !box) { return; }
    box.hidden = false;
    window.wt27TurnstileReady = function () {
      turnstileWidget = window.turnstile.render(box, { sitekey: C.turnstileSiteKey, action: 'apply', language: 'ja' });
    };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=wt27TurnstileReady&render=explicit';
    s.async = true; s.defer = true;
    document.head.appendChild(s);
  }
  function turnstileToken() {
    if (!window.turnstile || turnstileWidget === null) { return ''; }
    return window.turnstile.getResponse(turnstileWidget) || '';
  }
  function resetTurnstile() { if (window.turnstile && turnstileWidget !== null) { window.turnstile.reset(turnstileWidget); } }

  initTurnstile();
  renderChoices();
  syncStudentSection();
  form.addEventListener('change', function (e) { if (e.target.name === 'role') { syncStudentSection(); } });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'email') { syncEmailEcho(); }
    if (!started) { started = true; T.event('apply_start', { from: from }); }
  });
  form.addEventListener('submit', onSubmit);
  T.event('apply_view', { from: from });
})();

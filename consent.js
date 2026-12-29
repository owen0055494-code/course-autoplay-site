// Cookie 同意橫幅（獨立檔、無行內程式、無外部資源、無追蹤）。
// 選擇存在 localStorage 鍵 linowen.consent：{v:1, choice:"all"|"necessary", at:ISO 時間}，保留 180 天，不含任何個資。
// 本站目前沒有任何非必要腳本；日後要載入（例如廣告）時，只能在 LinConsent.allowsNonEssential() 為 true 之後，
// 或收到 document 的 "linowen:consent" 事件且 detail.choice === "all" 之後才載入。
(function (root) {
  'use strict';
  var KEY = 'linowen.consent';
  var DAYS = 180;
  var DAY_MS = 86400000;

  function safeStorage() { try { return root.localStorage || null; } catch (e) { return null; } }

  // 回傳 'all'｜'necessary'｜null（未選擇、已過期、資料損壞、儲存空間不可用都回 null）
  function readConsent(storage, now) {
    try {
      var raw = storage && storage.getItem(KEY);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      if (!rec || typeof rec !== 'object' || rec.v !== 1 || typeof rec.at !== 'string') return null;
      if (rec.choice !== 'all' && rec.choice !== 'necessary') return null;
      var at = new Date(rec.at).getTime();
      var t = (now || new Date()).getTime();
      if (isNaN(at) || at > t + DAY_MS) return null;
      return t < at + DAYS * DAY_MS ? rec.choice : null;
    } catch (e) { return null; }
  }

  function writeConsent(storage, choice, now) {
    if (choice !== 'all' && choice !== 'necessary') return false;
    try {
      storage.setItem(KEY, JSON.stringify({ v: 1, choice: choice, at: (now || new Date()).toISOString() }));
      return true;
    } catch (e) { return false; }
  }

  function allowsNonEssential(storage, now) { return readConsent(storage, now) === 'all'; }

  // 建立橫幅並綁定事件。doc 與 storage 由參數傳入，方便用假 DOM 測試。
  function init(doc, storage, nowFn) {
    nowFn = nowFn || function () { return new Date(); };
    function el(tag, cls, text) {
      var e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    }
    var link = el('a', '', '隱私權政策');
    link.setAttribute('href', '/privacy.html');
    var text = el('p', 'consent-text');
    text.append('本站目前只使用運作必要的瀏覽器儲存（記住你在這裡的 Cookie 選擇），沒有廣告或追蹤。詳情請見', link, '。');
    var all = el('button', 'consent-btn', '接受全部');
    all.setAttribute('type', 'button');
    var need = el('button', 'consent-btn', '只用必要');
    need.setAttribute('type', 'button');
    var btns = el('div', 'consent-btns');
    btns.append(all, need);
    var inner = el('div', 'consent-in');
    inner.append(text, btns);
    var bar = el('section', 'consent-bar');
    bar.setAttribute('aria-label', 'Cookie 同意');
    bar.setAttribute('tabindex', '-1');
    bar.hidden = true;
    bar.append(inner);
    doc.body.append(bar);

    function show(focus) { bar.hidden = false; if (focus && bar.focus) bar.focus(); }
    function choose(choice) {
      writeConsent(storage, choice, nowFn());
      bar.hidden = true;
      try { doc.dispatchEvent(new CustomEvent('linowen:consent', { detail: { choice: choice } })); } catch (e) { /* 忽略 */ }
    }
    all.addEventListener('click', function () { choose('all'); });
    need.addEventListener('click', function () { choose('necessary'); });
    var openers = doc.querySelectorAll('[data-consent-open]');
    for (var i = 0; i < openers.length; i++) openers[i].addEventListener('click', function () { show(true); });
    if (readConsent(storage, nowFn()) === null) show(false);
    return { bar: bar, all: all, need: need, show: show };
  }

  // 頂端章節選單的窄螢幕開關（放在本檔是因為本站只載入這一支腳本）。外觀與斷點在 style.css。
  function initMenu(doc) {
    var header = doc.querySelector('.site-header');
    var btn = doc.querySelector('.menu-btn');
    var nav = doc.querySelector('#site-nav');
    if (!header || !btn || !nav) return;
    function set(open) {
      header.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
    }
    btn.addEventListener('click', function () { set(!header.classList.contains('menu-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) { set(false); btn.focus(); }
    });
    header.classList.add('menu-ready');
    btn.hidden = false;
  }

  var api = { initMenu: initMenu, KEY: KEY, DAYS: DAYS, readConsent: readConsent, writeConsent: writeConsent, allowsNonEssential: allowsNonEssential, init: init };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    root.LinConsent = api;
    var start = function () { initMenu(document); init(document, safeStorage()); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

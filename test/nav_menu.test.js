// 窄螢幕漢堡選單。不需安裝任何套件：node test/nav_menu.test.js
// 有頂端章節選單的頁面才需要按鈕；目前只有 index.html 有，privacy.html 與 404.html 沒有選單。
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + String(e.message).split('\n')[0]); }
}

check('index.html 有頂端選單', () => assert(/<nav class="nav"/.test(read('index.html'))));
for (const f of ['index.html', 'privacy.html', '404.html']) {
  const h = read(f);
  if (!/<nav class="nav"/.test(h)) { console.log('略過 ' + f + '：沒有頂端選單'); continue; }
  const btn = (h.match(/<button[^>]*class="menu-btn"[^>]*>[\s\S]*?<\/button>/) || [''])[0];
  check(f + ' 有漢堡 <button type="button">', () => assert(/type="button"/.test(btn)));
  check(f + ' 按鈕有可見文字「選單」', () => assert(btn.replace(/<[^>]+>/g, '').trim() === '選單'));
  check(f + ' aria-expanded 預設 false', () => assert(/aria-expanded="false"/.test(btn)));
  check(f + ' aria-controls 指向選單 id', () => { const id = (btn.match(/aria-controls="([^"]+)"/) || [])[1]; assert(id && new RegExp('<nav class="nav" id="' + id + '"').test(h)); });
  check(f + ' 按鈕預設 hidden（沒有 JavaScript 時不出現死按鈕）', () => assert(/\shidden[\s>]/.test(btn)));
}

const css = read('style.css');
const narrow = (css.match(/@media \(max-width: 539px\) \{([\s\S]*?)\n\}/) || [])[1] || '';
check('CSS 有 539px 斷點', () => assert(narrow));
check('沒有 JavaScript 時窄螢幕選單換行展開、不左右捲', () => assert(/\.nav ul \{[^}]*flex-wrap: wrap;[^}]*overflow: visible;/.test(narrow)));
check('只有腳本就緒且未展開時才收起選單', () => assert(/\.site-header\.menu-ready:not\(\.menu-open\) \.nav \{ display: none; \}/.test(narrow)));
check('斷點外沒有隱藏選單的規則', () => assert(!/\.nav[^{}]*\{[^}]*display: none/.test(css.replace(narrow, ''))));
check('按鈕點擊範圍至少 44×44', () => assert(/\.menu-btn:not\(\[hidden\]\) \{[^}]*min-width: var\(--target\);[^}]*min-height: var\(--target\);/.test(narrow) && /--target: 44px/.test(css)));
check('寬螢幕不顯示按鈕', () => assert(/\n\.menu-btn \{ display: none; \}/.test(css)));

// 行為（最小假 DOM）
const { initMenu } = require(path.join(ROOT, 'consent.js'));
function fake() {
  const mk = () => ({ listeners: {}, attrs: {}, hidden: true, addEventListener(t, f) { this.listeners[t] = f; }, setAttribute(a, v) { this.attrs[a] = v; }, focus() { this.focused = true; } });
  const set = new Set();
  const header = { classList: { add: c => set.add(c), contains: c => set.has(c), toggle: (c, on) => (on ? set.add(c) : set.delete(c)) } };
  const btn = mk(), nav = mk(), doc = mk();
  doc.querySelector = s => ({ '.site-header': header, '.menu-btn': btn, '#site-nav': nav }[s] || null);
  return { doc, btn, nav, set };
}
const link = { closest: s => (s === 'a' ? {} : null) };
check('consent.js 匯出 initMenu', () => assert.strictEqual(typeof initMenu, 'function'));
if (initMenu) {
  check('啟用後顯示按鈕、選單收起', () => { const d = fake(); initMenu(d.doc); assert.strictEqual(d.btn.hidden, false); assert(d.set.has('menu-ready') && !d.set.has('menu-open')); });
  check('按按鈕切換展開與 aria-expanded', () => { const d = fake(); initMenu(d.doc); d.btn.listeners.click(); assert(d.set.has('menu-open')); assert.strictEqual(d.btn.attrs['aria-expanded'], 'true'); d.btn.listeners.click(); assert(!d.set.has('menu-open')); assert.strictEqual(d.btn.attrs['aria-expanded'], 'false'); });
  check('Esc 關閉並把焦點還給按鈕', () => { const d = fake(); initMenu(d.doc); d.btn.listeners.click(); d.doc.listeners.keydown({ key: 'Escape' }); assert(!d.set.has('menu-open') && d.btn.focused); assert.strictEqual(d.btn.attrs['aria-expanded'], 'false'); });
  check('選單收起時按 Esc 不搶焦點', () => { const d = fake(); initMenu(d.doc); d.doc.listeners.keydown({ key: 'Escape' }); assert(!d.btn.focused); });
  check('點選項後關閉', () => { const d = fake(); initMenu(d.doc); d.btn.listeners.click(); d.nav.listeners.click({ target: link }); assert(!d.set.has('menu-open')); assert.strictEqual(d.btn.attrs['aria-expanded'], 'false'); });
  check('沒有選單的頁面不丟錯', () => initMenu({ querySelector: () => null }));
}

console.log(fails ? '\n失敗 ' + fails + ' 項' : '\n全部通過');
process.exit(fails ? 1 : 0);

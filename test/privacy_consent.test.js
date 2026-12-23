// 隱私權頁與 Cookie 同意檢查。不需安裝任何套件：node test/privacy_consent.test.js
// 檢查：隱私權頁與必要段落、每個 html 引用同意腳本與兩個連結、同意邏輯（用最小假 DOM）、CSP 與無行內 script。
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, '.');
const PRIVACY = 'privacy.html';

let fails = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ' -> ' + String(e.message).split('\n')[0]); }
}
const read = f => fs.readFileSync(path.join(WEB, f), 'utf8');
const exists = f => fs.existsSync(path.join(WEB, f));
const htmlFiles = fs.readdirSync(WEB, { recursive: true }).map(String).filter(f => f.endsWith('.html')).map(f => f.replace(/\\/g, '/'));

// ── 1. 隱私權頁 ──
check('隱私權頁存在 ' + PRIVACY, () => assert(exists(PRIVACY), '缺檔'));
const REQUIRED = ['蒐集者', '目的', '資料類別', '期間', '地區', '對象', '方式', '當事人權利', '不提供', 'localStorage', 'Cookie', '聯絡', '擴充功能', 'course-autoplay-license.owen0055494.workers.dev/privacy', 'GitHub'];
for (const k of REQUIRED) check('隱私權頁含「' + k + '」', () => assert(exists(PRIVACY) && read(PRIVACY).includes(k)));
check('隱私權頁 8 段各有標題 id（pi-collector…pi-refusal）', () => {
  const h = exists(PRIVACY) ? read(PRIVACY) : '';
  for (const id of ['pi-collector', 'pi-purpose', 'pi-category', 'pi-period', 'pi-region', 'pi-recipient', 'pi-method', 'pi-rights', 'pi-refusal']) assert(h.includes('id="' + id + '"'), id);
});
check('隱私權頁有聯絡信箱連結且已無佔位文字', () => { const h = exists(PRIVACY) ? read(PRIVACY) : ''; assert(h.includes('mailto:contact@linowen.com') && h.includes('contact@linowen.com</a>')); assert(!h.includes('聯絡信箱待補')); });

// ── 2. 每個 html ──
check('至少找到 2 個 html', () => assert(htmlFiles.length >= 2, String(htmlFiles)));
for (const f of htmlFiles) {
  const h = read(f);
  check(f + ' 引用 consent.js 與 consent.css', () => { assert(/<script[^>]+src="\/consent\.js"/.test(h)); assert(/<link[^>]+href="\/consent\.css"/.test(h)); });
  check(f + ' 頁尾有「隱私權政策」連結指向本站', () => assert(/<footer[\s\S]*<a [^>]*href="\/privacy(\.html)?"[^>]*>隱私權政策<\/a>[\s\S]*<\/footer>/.test(h)));
  check(f + ' 頁尾有「Cookie 設定」按鈕', () => assert(/<footer[\s\S]*data-consent-open[^>]*>Cookie 設定<[\s\S]*<\/footer>/.test(h)));
  check(f + ' 無行內 script / 事件屬性 / style 屬性', () => {
    assert(!/<script(?![^>]*\ssrc=)[^>]*>/.test(h), '行內 script');
    assert(!/\son[a-z]+\s*=/.test(h), '行內事件');
    assert(!/\sstyle\s*=/.test(h), 'style 屬性');
  });
  check(f + ' 沒有外部 script', () => assert(!/<script[^>]+src="(https?:)?\/\//.test(h)));
}

check('每頁 CSP meta 為 script-src self 且無 unsafe-inline', () => { for (const f of htmlFiles) { const h = read(f); assert(/script-src 'self'/.test(h), f); assert(!/unsafe-inline|unsafe-eval/.test(h), f); } });

// ── 3. 同意邏輯 ──
const consent = exists('consent.js') ? require(path.join(WEB, 'consent.js')) : null;
const T0 = new Date('2026-12-23T00:00:00Z');
const days = n => new Date(T0.getTime() + n * 86400000);
const mem = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

function fakeDom() {
  const mk = tag => ({ tag, children: [], attrs: {}, listeners: {}, hidden: false, className: '', textContent: '',
    append(...k) { this.children.push(...k); }, setAttribute(a, v) { this.attrs[a] = v; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, click() { (this.listeners.click || []).forEach(f => f()); }, focus() { this.focused = true; } });
  const opener = mk('button');
  const events = [];
  return { createElement: mk, body: mk('body'), querySelectorAll: s => (s === '[data-consent-open]' ? [opener] : []), dispatchEvent: e => events.push(e.detail.choice), opener, events };
}
check('consent.js 存在且可載入', () => assert(consent && typeof consent.init === 'function'));
if (consent) {
  check('保留天數為 180', () => assert.strictEqual(consent.DAYS, 180));
  check('沒有選擇時 readConsent 回 null', () => assert.strictEqual(consent.readConsent(mem(), T0), null));
  check('儲存空間不可用時回 null 且不丟錯', () => { assert.strictEqual(consent.readConsent(null, T0), null); assert.strictEqual(consent.writeConsent({ setItem() { throw new Error('x'); } }, 'all', T0), false); });
  check('寫入 all 後讀回 all，鍵名 linowen.consent', () => { const s = mem(); assert(consent.writeConsent(s, 'all', T0)); assert.strictEqual(consent.readConsent(s, days(1)), 'all'); assert('linowen.consent' in s.m); });
  check('寫入 necessary 後讀回 necessary，allowsNonEssential 為 false', () => { const s = mem(); consent.writeConsent(s, 'necessary', T0); assert.strictEqual(consent.readConsent(s, T0), 'necessary'); assert.strictEqual(consent.allowsNonEssential(s, T0), false); });
  check('只有 all 才允許非必要', () => { const s = mem(); consent.writeConsent(s, 'all', T0); assert.strictEqual(consent.allowsNonEssential(s, T0), true); });
  check('第 179 天仍有效、第 180 天過期', () => { const s = mem(); consent.writeConsent(s, 'all', T0); assert.strictEqual(consent.readConsent(s, days(179)), 'all'); assert.strictEqual(consent.readConsent(s, days(180)), null); });
  check('壞資料、錯誤版本、未來時間都視為未選擇', () => {
    for (const raw of ['{', '"x"', '{"v":2,"choice":"all","at":"2026-12-23T00:00:00Z"}', '{"v":1,"choice":"yes","at":"2026-12-23T00:00:00Z"}', '{"v":1,"choice":"all","at":"2030-01-01T00:00:00Z"}', '{"v":1,"choice":"all","at":"abc"}']) {
      const s = mem(); s.m['linowen.consent'] = raw; assert.strictEqual(consent.readConsent(s, T0), null, raw);
    }
  });
  check('無效選項不寫入', () => { const s = mem(); assert.strictEqual(consent.writeConsent(s, 'granted', T0), false); assert.deepStrictEqual(s.m, {}); });
  check('UI：沒有選擇時橫幅顯示', () => { const d = fakeDom(); const u = consent.init(d, mem(), () => T0); assert.strictEqual(u.bar.hidden, false); });
  check('UI：兩顆按鈕同 class、同層級、文字為「接受全部」「只用必要」', () => { const d = fakeDom(); const u = consent.init(d, mem(), () => T0); assert.strictEqual(u.all.className, u.need.className); assert.strictEqual(u.all.textContent, '接受全部'); assert.strictEqual(u.need.textContent, '只用必要'); });
  check('UI：橫幅附隱私權頁連結', () => { const d = fakeDom(); const u = consent.init(d, mem(), () => T0); const p = u.bar.children[0].children[0]; assert(p.children.some(c => c && c.attrs && /^\/privacy(\.html)?$/.test(c.attrs.href))); });
  check('UI：按「接受全部」→ 隱藏、寫入 all、送出事件', () => { const d = fakeDom(), s = mem(); const u = consent.init(d, s, () => T0); u.all.click(); assert.strictEqual(u.bar.hidden, true); assert.strictEqual(consent.readConsent(s, T0), 'all'); assert.deepStrictEqual(d.events, ['all']); });
  check('UI：按「只用必要」→ 隱藏、寫入 necessary', () => { const d = fakeDom(), s = mem(); const u = consent.init(d, s, () => T0); u.need.click(); assert.strictEqual(u.bar.hidden, true); assert.strictEqual(consent.readConsent(s, T0), 'necessary'); });
  check('UI：已選擇且未過期 → 一開始隱藏', () => { const s = mem(); consent.writeConsent(s, 'necessary', T0); const u = consent.init(fakeDom(), s, () => days(10)); assert.strictEqual(u.bar.hidden, true); });
  check('UI：過期後重新顯示', () => { const s = mem(); consent.writeConsent(s, 'necessary', T0); const u = consent.init(fakeDom(), s, () => days(181)); assert.strictEqual(u.bar.hidden, false); });
  check('UI：「Cookie 設定」可重新打開橫幅', () => { const d = fakeDom(), s = mem(); consent.writeConsent(s, 'all', T0); const u = consent.init(d, s, () => T0); assert.strictEqual(u.bar.hidden, true); d.opener.click(); assert.strictEqual(u.bar.hidden, false); });
  check('UI：橫幅不是對話框（無 role=dialog / aria-modal）', () => { const u = consent.init(fakeDom(), mem(), () => T0); assert(!('role' in u.bar.attrs) && !('aria-modal' in u.bar.attrs)); });
  check('consent.js 不含網路請求、eval、cookie 寫入、外部網址', () => {
    const src = read('consent.js');
    for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /\beval\s*\(/, /document\.cookie/, /new Function/, /https?:\/\//, /createElement\(\s*['"]script/]) assert(!bad.test(src), String(bad));
  });
}
check('consent.css 存在、橫幅固定在底部、兩按鈕共用 .consent-btn', () => { const c = exists('consent.css') ? read('consent.css') : ''; assert(/\.consent-bar\{[^}]*position:fixed[^}]*bottom:0/.test(c)); assert(!/\.consent-btn[^{]*:nth/.test(c)); });

console.log(fails ? '\n失敗 ' + fails + ' 項' : '\n全部通過');
process.exit(fails ? 1 : 0);

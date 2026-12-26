// 公開頁面不顯示內部狀態；免責聲明在購買流程的退款說明旁。執行：node test/no_status_text.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name); }
}
for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))) {
  for (const k of ['目前狀態', '審核中', '（另一個網站）']) check(f + ' 不含「' + k + '」', () => assert(!read(f).includes(k)));
}
const index = read('index.html');
const section = id => (index.match(new RegExp('<section id="' + id + '"[\\s\\S]*?</section>')) || [''])[0];
const DISCLAIMER = '本工具為個人開發，與任何課程網站及其營運公司無關';
check('免責文字在購買流程區塊內', () => assert(section('buy').includes(DISCLAIMER)));
check('支援網站區塊不再放免責文字', () => assert(!section('sites').includes(DISCLAIMER)));
check('退款說明與免責並排：退款在前、免責在後', () => {
  const b = section('buy');
  assert(/class="refund-grid"/.test(b) && b.indexOf('refund-grid') < b.indexOf('退款說明：') && b.indexOf('退款說明：') < b.indexOf(DISCLAIMER));
});
check('樣式：窄螢幕單欄、寬螢幕兩欄', () => {
  const c = read('style.css');
  assert(/\.refund-grid \{[^}]*grid-template-columns: 1fr;/.test(c));
  assert(/@media \(min-width: 768px\) \{ \.refund-grid \{ grid-template-columns: 2fr 1fr;/.test(c));
});
console.log(fails ? '\n失敗 ' + fails + ' 項' : '\n全部通過');
process.exit(fails ? 1 : 0);

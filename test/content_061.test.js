// 介紹頁內容與擴充功能 0.6.1 一致。不需安裝任何套件：node test/content_061.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const text = html.replace(/<[^>]+>/g, '');
const section = id => { const m = html.match(new RegExp('<section id="' + id + '"[\\s\\S]*?</section>')); return m ? m[0].replace(/<[^>]+>/g, '') : ''; };

let fails = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); } catch (e) { fails++; console.log('FAIL ' + name); }
}
const has = (where, k) => check('含「' + k + '」', () => assert(where.includes(k)));

check('版本為 0.6.1', () => assert(text.includes('0.6.1')));
check('沒有舊版本號 0.5.7', () => assert(!text.includes('0.5.7')));
for (const k of ['1 小時', '免費試用', '每個 Google 帳號', '伺服器時間', '工具列', '我已啟用過（換電腦）', '在這個網站啟用自動下一頁', '只有加入的網站才會啟用']) has(text, k);
check('沒有舊說法「在頁面面板按輸入序號」', () => assert(!/面板按「輸入序號」/.test(text) && !text.includes('右上角的面板')));
check('說明網頁面板不放輸入框', () => assert(text.includes('面板不放序號輸入框')));
check('啟用步驟為 7 步', () => {
  const m = html.match(/<ol class="steps" id="activate">([\s\S]*?)\n        <\/ol>/);
  assert(m && (m[1].match(/class="step-title"/g) || []).length === 7);
});
for (const k of ['沒看到權限視窗', 'chrome://extensions', '網站存取權', '試用結束', '換電腦', '30 天']) has(section('faq'), k);
check('加入的網站不判斷測驗有寫在能做什麼與常見問題', () => assert(section('can').includes('不判斷測驗') && section('faq').includes('不判斷測驗')));
check('沒有寫未上架的 0.6.2 功能', () => assert(!/0\.6\.2|無文字按鈕|新分頁加入/.test(text)));

console.log(fails ? '\n失敗 ' + fails + ' 項' : '\n全部通過');
process.exit(fails ? 1 : 0);

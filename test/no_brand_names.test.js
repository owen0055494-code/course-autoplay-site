// 公開頁面不得點名任何課程平台公司或網域。執行：node test/no_brand_names.test.js
// 字樣用跳脫寫法，讓本檔（同樣會被靜態主機發布）不含原字。
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BANNED = new RegExp('\u5bcc\u90a6|' + 'fu' + 'bon', 'i');
const PUBLIC = /\.(html|js|css|svg|json|xml|txt|py)$|^CNAME$/i;

const files = fs.readdirSync(ROOT, { recursive: true }).map(String).map(f => f.replace(/\\/g, '/'))
  .filter(f => !/^(\.git|tmp_shots)(\/|$)/.test(f) && PUBLIC.test(f));
let fails = 0;
for (const f of files) {
  const lines = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
  const hits = lines.map((l, i) => [i + 1, l]).filter(x => BANNED.test(x[1])).map(x => x[0]);
  if (hits.length) fails++;
  console.log((hits.length ? 'FAIL ' : 'PASS ') + f + (hits.length ? ' 第 ' + hits.join(', ') + ' 行' : ''));
}
console.log(fails ? '\n失敗 ' + fails + ' 個檔案' : '\n全部通過');
process.exit(fails ? 1 : 0);

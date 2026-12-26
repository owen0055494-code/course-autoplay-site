// 換電腦說明：強調授權綁帳號不綁電腦；按鈕只是沒自動恢復時的備用
const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let fail = 0;
const must = ['不綁電腦', '換電腦不需要新序號', '若沒有自動恢復'];
for (const m of must) if (!html.includes(m)) { console.log('缺少：' + m); fail++; }
if (html.includes('登入 Chrome，在彈出視窗按「我已啟用過（換電腦）」')) { console.log('仍是舊說法（把按鈕寫成必要步驟）'); fail++; }
if (fail) { console.log('失敗 ' + fail + ' 項'); process.exit(1); } else console.log('全部通過');

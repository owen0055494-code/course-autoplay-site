# course-autoplay-site

「課程自動下一頁」Chrome 擴充功能的介紹與購買說明頁（純靜態，GitHub Pages）。網址：https://autoplay.linowen.com/

- 只有 HTML、CSS、一個 SVG 圖示；沒有 JavaScript、沒有追蹤、沒有外部資源。CSP 寫在 `<meta>`（GitHub Pages 不能設回應標頭）。
- 擴充功能本身的原始碼在另一個私人 repo，這裡只放公開頁面。
- 內容取自擴充功能 README 的事實；改功能說明時兩邊一起改。

## 本機腳本啟動瀏覽器

一律走 `tools/browser_profile.py`，不直接呼叫 Playwright 的 `launch`。Windows 上 Chromium 每次用全新設定檔啟動會記一筆登入失敗（事件 4625），10 分鐘內 10 筆會鎖住帳號。

- 設定檔固定在 `~/.claude/ceo/chromium-profile/course-autoplay-site-<腳本名>`。
- 啟動前查最近 10 分鐘的 4625 筆數，超過 3 筆就不啟動；讀不到安全性記錄時印警告後照常啟動。
- 守門測試：`node test/browser_profile.test.js`。

## 更新歷史

### 2026-12-27 瀏覽器固定設定檔（merge 07311a7、task 600bf16）

- 做了什麼：新增 `tools/browser_profile.py`，`tools/check_site.py` 改走固定設定檔；新增守門測試 `test/browser_profile.test.js`（先紅後綠）。
- 尚未做：未實際開瀏覽器跑 `tools/check_site.py`。

### 2026-12-27 換電腦說明（併回：c70b832）

- 換電腦卡片與常見問題改寫：授權綁定 Google 帳號、不綁電腦，換電腦不需要新序號；按鈕改寫成沒自動恢復時才按。新增 test/switch_pc.test.js（先紅後綠）。尚未做：擴充功能 0.6.2 的自動恢復上架後，可再精簡這段。

### 2026-12-27 更新到 0.6.1（併回：3143c8f，任務 `261227-site-061`）
- 做了什麼：版本改 0.6.1；啟用改 7 步（序號只在工具列彈出視窗輸入）；加免費試用 1 小時、加入課程網站與教一次下一頁、不判斷測驗的說明；常見問題加權限視窗、試用結束、連網；公開頁面移除課程平台公司名稱與網域（Lin 指示）。測試 `node test/content_061.test.js`、`node test/no_brand_names.test.js` 先紅後綠。
- 同批追加（Lin）：免責聲明移到購買流程的退款說明旁；移除對外的狀態文字；拿掉「（另一個網站）」。
- 尚未做：綠界是否開通由 Lin 確認；未跑 `tools/check_site.py`（需開瀏覽器）。

### 2026-12-23 — 隱私權頁聯絡信箱（併回 `82cb436`，任務 `a71d524`）
- 聯絡方式由「（聯絡信箱待補）」改為 `contact@linowen.com` 連結（Lin 定），測試先紅後綠。
- 尚未做：無。

### 2026-12-23 隱私權頁與 Cookie 同意（併回 main：`52fef9d`，任務 `7788569`）
- 做了什麼：同網域 `privacy.html`（個資法第 8 條九段，保留擴充功能政策連結並說明兩者差別）；底部同意橫幅與頁尾 Cookie 設定；check_site 只允許同源 `/consent.js` 一支腳本。測試 28 項先紅後綠、check_site 全部通過，獨立驗收通過。
- 尚未做：聯絡信箱待補。

### 2026-12-23 B 版型（併回 main：`25c3dd1`）
- 做了什麼：介紹頁改 B 柔和 bento 版型（淺深色、圓角卡片、膠囊按鈕、首屏純 CSS 示意動畫、信任區、單一價格卡）；文案逐字不變，check_site 82 項全過。
- 尚未做：「三項承諾」是否要獨立標題（需新增文案，等 Lin 給字）。
- 2026-12-19：初版（用途、能做什麼、支援網站、操作步驟、購買流程、隱私與權限、限制、免責聲明、常見問題）。
- 2026-12-21：購買與常見問題區改寫退款說明（數位內容、付款前勾選同意排除 7 天解除權、問題個案處理），賣家資訊改為 Owen Lin、contact@linowen.com、個人賣家、不開立統一發票（Lin 決定 D56）。對應的結帳頁同意框在授權伺服器 repo。
- 2026-12-22：美編改版（首屏產品示意圖、卡片與圖示、步驟時間軸、價格卡、FAQ 用 details、亮暗主題）；首屏改為 Chrome 商店安裝按鈕（商店已通過審核，目前商店版本 0.5.7）；頁尾加開發者 LinkedIn。檢查：`C:/Users/User/.venvs/webapp-testing/Scripts/python.exe -I tools/check_site.py`（截圖到 `tmp_shots/`）。
- 2026-12-23：第二次美編（合併 `5ccc752`）：純 CSS 捲動進場、內容拆卡、商店版本改為 0.5.7、拿掉審核中徽章；購買說明改為「綠界收款服務審核中，開通前暫時無法付款」。尚未做：購買頁的退款同意勾選框還沒部署（甘特圖卡片 8）；綠界開通後要把付款說明改回。

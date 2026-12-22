# course-autoplay-site

「課程自動下一頁」Chrome 擴充功能的介紹與購買說明頁（純靜態，GitHub Pages）。網址：https://autoplay.linowen.com/

- 只有 HTML、CSS、一個 SVG 圖示；沒有 JavaScript、沒有追蹤、沒有外部資源。CSP 寫在 `<meta>`（GitHub Pages 不能設回應標頭）。
- 擴充功能本身的原始碼在另一個私人 repo，這裡只放公開頁面。
- 內容取自擴充功能 README 的事實；改功能說明時兩邊一起改。

## 更新歷史
- 2026-12-19：初版（用途、能做什麼、支援網站、操作步驟、購買流程、隱私與權限、限制、免責聲明、常見問題）。
- 2026-12-21：購買與常見問題區改寫退款說明（數位內容、付款前勾選同意排除 7 天解除權、問題個案處理），賣家資訊改為 Owen Lin、contact@linowen.com、個人賣家、不開立統一發票（Lin 決定 D56）。對應的結帳頁同意框在授權伺服器 repo。
- 2026-12-22：美編改版（首屏產品示意圖、卡片與圖示、步驟時間軸、價格卡、FAQ 用 details、亮暗主題）；首屏改為 Chrome 商店安裝按鈕（商店已通過審核，目前商店版本 0.5.7）；頁尾加開發者 LinkedIn。檢查：`C:/Users/User/.venvs/webapp-testing/Scripts/python.exe -I tools/check_site.py`（截圖到 `tmp_shots/`）。
- 2026-12-23：第二次美編（合併 `5ccc752`）：純 CSS 捲動進場、內容拆卡、商店版本改為 0.5.7、拿掉審核中徽章；購買說明改為「綠界收款服務審核中，開通前暫時無法付款」。尚未做：購買頁的退款同意勾選框還沒部署（甘特圖卡片 8）；綠界開通後要把付款說明改回。

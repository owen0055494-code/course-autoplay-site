"""本專案啟動瀏覽器的唯一入口：固定設定檔資料夾＋啟動前檢查 Windows 登入失敗次數。
Windows 上 Chromium 每次用全新設定檔啟動就記一筆登入失敗（事件 4625），短時間累積 10 筆會鎖住帳號；
同一個設定檔資料夾第 2 次起不再記。每支腳本用自己的資料夾，平行執行時不搶設定檔的鎖。"""
import pathlib, subprocess, sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)

PROFILE_ROOT = pathlib.Path.home() / ".claude" / "ceo" / "chromium-profile"
LIMIT = 3  # 最近 10 分鐘超過這個筆數就不啟動

# 印出筆數；讀不到安全性記錄就印 NA（沒有權限時查詢會回「找不到事件」，所以先單獨試讀一筆）
_QUERY = """$ErrorActionPreference = 'Stop'
try { $null = Get-WinEvent -LogName Security -MaxEvents 1 } catch { 'NA'; exit }
try { @(Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625; StartTime=(Get-Date).AddMinutes(-10)}).Count }
catch { if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { 0 } else { 'NA' } }"""


def recent_logon_failures():
    """最近 10 分鐘的 4625 筆數；讀不到回傳 None。"""
    try:
        out = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", _QUERY],
                             capture_output=True, text=True, errors="replace", timeout=30).stdout.strip()
        return int(out)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def launch_fixed_context(playwright, name, **kw):
    """回傳固定設定檔的 BrowserContext；name 是腳本名，決定設定檔資料夾。"""
    profile = PROFILE_ROOT / f"course-autoplay-site-{name}"
    count = recent_logon_failures()
    if count is None:
        # 全新設定檔啟動會記一筆 4625；看不到次數時只放行用過的設定檔
        if not (profile.is_dir() and any(profile.iterdir())):
            raise RuntimeError(f"不啟動瀏覽器：讀不到 Windows 登入失敗紀錄（事件 4625），而且這是第一次使用設定檔 {profile}。"
                               "全新設定檔啟動會在 Windows 記一筆登入失敗，可能鎖住帳號。"
                               "請用系統管理員視窗先跑一次，或等能讀到紀錄再跑。")
        print("WARN 讀不到 Windows 安全性記錄，略過 4625 次數檢查")
    elif count > LIMIT:
        raise RuntimeError(f"不啟動瀏覽器：最近 10 分鐘有 {count} 筆 Windows 登入失敗（事件 4625，上限 {LIMIT} 筆），"
                           "再增加可能鎖住帳號。請等 10 分鐘後再跑。")
    profile.mkdir(parents=True, exist_ok=True)
    return playwright.chromium.launch_persistent_context(str(profile), **kw)


class _FixedBrowser:
    """用起來和 Browser 一樣：new_context()／new_page() 每次都是乾淨的記憶體內環境（cookies、storage 不落地、不互通），
    但全部跑在同一個固定設定檔的瀏覽器程序裡。close() 關掉整個瀏覽器。"""
    def __init__(self, context):
        self._persistent = context

    def __getattr__(self, name):
        return getattr(self._persistent.browser, name)

    def close(self):
        self._persistent.close()


def launch_fixed(playwright, name, **kw):
    """取代 Playwright 的 chromium.launch，回傳像 Browser 的物件。"""
    return _FixedBrowser(launch_fixed_context(playwright, name, **kw))

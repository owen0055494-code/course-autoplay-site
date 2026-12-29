"""讀不到 Windows 登入失敗紀錄（事件 4625）時：第一次使用的設定檔要擋下，用過的照舊放行。
全部用假物件：不啟動任何瀏覽器、不讀安全性紀錄。"""
import pathlib
import sys
from unittest.mock import MagicMock

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "tools"))
import browser_profile as bp  # noqa: E402

PREFIX = "course-autoplay-site-"


def prepare(tmp_path, monkeypatch, count, used=None):
    """used：None＝資料夾不存在；False＝存在但空；True＝用過（非空）。回傳設定檔路徑與假的 playwright。"""
    monkeypatch.setattr(bp, "PROFILE_ROOT", tmp_path)
    monkeypatch.setattr(bp, "recent_logon_failures", lambda: count)
    profile = tmp_path / (PREFIX + "x")
    if used is not None:
        profile.mkdir()
        if used:
            (profile / "Local State").write_text("{}", encoding="utf-8")
    return profile, MagicMock()


@pytest.mark.parametrize("used", [None, False])
def test_unreadable_and_new_profile_is_refused(tmp_path, monkeypatch, used):
    profile, p = prepare(tmp_path, monkeypatch, None, used)
    with pytest.raises(RuntimeError, match="讀不到"):
        bp.launch_fixed(p, "x")
    assert p.chromium.mock_calls == []
    assert profile.exists() == (used is not None)  # 被擋時不留下新資料夾


def test_unreadable_and_used_profile_is_allowed_with_warning(tmp_path, monkeypatch, capsys, caplog):
    profile, p = prepare(tmp_path, monkeypatch, None, used=True)
    bp.launch_fixed(p, "x")
    assert len(p.chromium.mock_calls) == 1
    assert "讀不到" in capsys.readouterr().out + caplog.text


@pytest.mark.parametrize("used", [None, True])
def test_readable_over_limit_is_refused(tmp_path, monkeypatch, used):
    _, p = prepare(tmp_path, monkeypatch, bp.LIMIT + 1, used)
    with pytest.raises(RuntimeError, match="上限"):
        bp.launch_fixed(p, "x")
    assert p.chromium.mock_calls == []


@pytest.mark.parametrize("used", [None, True])
def test_readable_within_limit_is_allowed(tmp_path, monkeypatch, used):
    profile, p = prepare(tmp_path, monkeypatch, bp.LIMIT, used)
    bp.launch_fixed(p, "x")
    assert len(p.chromium.mock_calls) == 1 and profile.is_dir()

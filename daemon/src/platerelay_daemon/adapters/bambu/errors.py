"""拓竹报错：按 Bambu Studio 的写法出错误代码，配上拓竹官方的中文原文和帮助链接。

两条通道：
- print_error：卡住当前任务、会在屏幕上弹窗的那一条，一个 32 位整数。
  Studio 显示成 8 位大写十六进制，中间加下划线，如 0300_4002。
- hms：一组持续存在的健康告警，每项有 attr 和 code 两个 32 位整数。
  Studio 显示成 4 段 4 位大写十六进制，如 0300_0100_0001_0007。code 的高 16 位是严重程度。

中文原文和帮助链接来自随 pybambu 带进来的拓竹官方 HMS 表，离线查，不联网。
"""

from __future__ import annotations

import functools
import gzip
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from platerelay_daemon.adapter_api import DeviceError, ErrorAction

TABLES = Path(__file__).parent / "_vendor" / "pybambu" / "hms_error_text"
LANGUAGE = "zh-Hans"
FALLBACK_LANGUAGE = "en"
WIKI = "https://wiki.bambulab.com"

# HMS code 高 16 位：1 致命、2 严重、3 一般、4 提示（Studio 的 HMS 等级）
HMS_SEVERITY = {1: "fatal", 2: "error", 3: "warning", 4: "info"}
# 报错码第一个字节是出错的部件；这里只标能确定的
MODULES = {0x07: "ams", 0x12: "ams", 0x18: "ams", 0x08: "toolhead"}
# 断料：AMS 和外挂料盘的「耗材用尽」都以 8011 结尾，另有两条老机型的写法
RUNOUT_SUFFIX = 0x8011
RUNOUT_CODES = frozenset({0x03008004, 0x03008015})
# print_error 卡住任务时屏幕上的两个按钮（以后接控制时再按机型细化）
PRINT_ERROR_ACTIONS = (
    ErrorAction("RESUME_PROBLEM_SOLVED", "已处理，继续打印", requires_on_site=True, destructive=False),
    ErrorAction("STOP", "停止打印", requires_on_site=False, destructive=True),
)


def print_error_code(value: int) -> str:
    text = f"{value & 0xFFFFFFFF:08X}"
    return f"{text[:4]}_{text[4:]}"


def hms_code(attr: int, code: int) -> str:
    text = f"{attr & 0xFFFFFFFF:08X}{code & 0xFFFFFFFF:08X}"
    return "_".join(text[index:index + 4] for index in range(0, 16, 4))


def describe(kind: str, code: str, model: str | None) -> str | None:
    """报错码对应的官方原文。kind 是 device_error（print_error）或 device_hms。

    先找本机型专用的写法，没有就用通用的；中文表里没有才退回英文，都没有返回 None。
    """
    key = code.replace("_", "").upper()
    for language in (LANGUAGE, FALLBACK_LANGUAGE):
        entry = _table(language).get(kind, {}).get(key)
        text = _pick(entry, model)
        if text:
            return text
    return None


def help_url(code: str, model: str | None) -> str | None:
    """拓竹 Wiki 上这条报错的页面。官方表只收了部分 HMS 码，查不到返回 None。"""
    entry = _wiki().get(code.replace("_", "").upper())
    path = _pick(entry, model)
    return f"{WIKI}{path}" if path else None


class ErrorTracker:
    """把每次报文里的报错换成标准报错；同一条报错一直挂着时，保留第一次看到的时间。"""

    def __init__(self) -> None:
        self._first_seen: dict[str, datetime] = {}

    def errors(self, raw: dict[str, Any], model: str | None, now: datetime | None = None) -> tuple[DeviceError, ...]:
        now = now or datetime.now(UTC)
        found: list[DeviceError] = []
        print_error = _int(raw.get("print_error"))
        if print_error:
            found.append(self._print_error(print_error, model, now))
        for item in raw.get("hms") or ():
            if isinstance(item, dict):
                attr, code = _int(item.get("attr")), _int(item.get("code"))
                if attr is not None and code is not None:
                    found.append(self._hms(attr, code, model, now))
        current = {error.error_id for error in found}
        for error_id in self._first_seen.keys() - current:
            del self._first_seen[error_id]
        return tuple(found)

    def _seen(self, error_id: str, now: datetime) -> datetime:
        return self._first_seen.setdefault(error_id, now)

    def _print_error(self, value: int, model: str | None, now: datetime) -> DeviceError:
        code = print_error_code(value)
        error_id = f"print_error:{code}"
        return DeviceError(
            error_id=error_id,
            vendor_code=code,
            channel="print_error",
            severity="error",
            blocks_job=True,
            raised_at=self._seen(error_id, now),
            message=describe("device_error", code, model),
            module=MODULES.get(value >> 24),
            actions=PRINT_ERROR_ACTIONS,
            runout=value in RUNOUT_CODES or (value & 0xFFFF) == RUNOUT_SUFFIX,
            help_url=help_url(code, model),
        )

    def _hms(self, attr: int, value: int, model: str | None, now: datetime) -> DeviceError:
        code = hms_code(attr, value)
        error_id = f"hms:{code}"
        severity = HMS_SEVERITY.get(value >> 16 & 0xFFFF, "warning")
        return DeviceError(
            error_id=error_id,
            vendor_code=code,
            channel="hms",
            severity=severity,
            # 健康告警本身不卡任务；卡住任务的那条会同时出现在 print_error 里
            blocks_job=False,
            raised_at=self._seen(error_id, now),
            message=describe("device_hms", code, model),
            module=MODULES.get(attr >> 24 & 0xFF),
            actions=(ErrorAction("ACKNOWLEDGE", "知道了", requires_on_site=False, destructive=False),),
            help_url=help_url(code, model),
        )


def _pick(entry: dict[str, list[str]] | None, model: str | None) -> str | None:
    if not entry:
        return None
    general = None
    for value, models in entry.items():
        if model and model in models:
            return value
        if not models and general is None:
            general = value
    return general


def _int(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        try:
            return int(value, 0)
        except ValueError:
            return None
    return None


@functools.cache
def _table(language: str) -> dict[str, dict[str, dict[str, list[str]]]]:
    return _load(f"hms_{language}.json.gz")


@functools.cache
def _wiki() -> dict[str, dict[str, list[str]]]:
    return _load("wiki_links.json.gz")


def _load(name: str) -> dict[str, Any]:
    path = TABLES / name
    if not path.exists():
        return {}
    with gzip.open(path, "rt", encoding="utf-8") as handle:
        return json.load(handle)

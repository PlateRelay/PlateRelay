"""本机配置文件 config.toml：这台 daemon 所在的机器和网络决定的参数。

启动时读一次，改了要重启。没写的项用默认值；写错项名、类型或范围就不启动，并指出是哪一项。
面板设置里有的参数由面板下发，不放这里；令牌、访问码、私钥也不放这里。
"""

from __future__ import annotations

import json
import tomllib
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

CONFIG_FILE = "config.toml"
LOG_LEVELS = ("debug", "info", "warn", "error")


class ConfigError(ValueError):
    pass


@dataclass(frozen=True)
class DaemonSettings:
    # 面板地址
    endpoint: str | None = None
    # 同时从面板下载几个文件：多半走公网，受面板的上行带宽限制
    max_concurrent_panel_downloads: int = 3
    # 同时往几台打印机上传：走局域网；一台打印机同时只传一个文件
    max_concurrent_printer_uploads: int = 8
    # 第一次失败之后每次重试前等几秒，有几个数就重试几次；下载和上传各算各的
    retry_delays: tuple[float, ...] = (5, 15, 45)
    log_level: str = "info"


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _text(value: Any) -> str:
    if not isinstance(value, str) or not value:
        raise ConfigError("要写成非空的字符串")
    return value


def _count(value: Any) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or not 1 <= value <= 100:
        raise ConfigError("要写成 1 到 100 的整数")
    return value


def _delays(value: Any) -> tuple[float, ...]:
    if not isinstance(value, list) or len(value) > 10 or not all(_is_number(item) and 0 <= item <= 3600 for item in value):
        raise ConfigError("要写成最多 10 个秒数的列表，每个在 0 到 3600 之间")
    return tuple(value)


def _level(value: Any) -> str:
    if value not in LOG_LEVELS:
        raise ConfigError(f"只能是 {'、'.join(LOG_LEVELS)}")
    return value


_CHECKS: dict[str, Callable[[Any], Any]] = {
    "endpoint": _text,
    "max_concurrent_panel_downloads": _count,
    "max_concurrent_printer_uploads": _count,
    "retry_delays": _delays,
    "log_level": _level,
}


def load_settings(path: Path) -> DaemonSettings:
    try:
        raw = tomllib.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        return DaemonSettings()
    except (OSError, ValueError) as error:
        raise ConfigError(f"配置文件 {path} 读不了：{error}") from error
    values: dict[str, Any] = {}
    for key, value in raw.items():
        check = _CHECKS.get(key)
        if check is None:
            raise ConfigError(f"配置文件 {path} 里不认识 {key}")
        try:
            values[key] = check(value)
        except ConfigError as error:
            raise ConfigError(f"配置文件 {path} 的 {key} 不对：{error}") from None
    return DaemonSettings(**values)


def create_config(path: Path, endpoint: str) -> bool:
    """写一份带默认值的配置文件；已经有了就不动它，返回 False。"""
    defaults = DaemonSettings()
    content = f"""\
# PlateRelay 守护进程的本机配置，改完重启守护进程生效。

# 面板地址
endpoint = {json.dumps(endpoint)}

# 同时从面板下载的文件数
max_concurrent_panel_downloads = {defaults.max_concurrent_panel_downloads}

# 同时向打印机上传的文件数；每台打印机同时只传一个
max_concurrent_printer_uploads = {defaults.max_concurrent_printer_uploads}

# 下载或上传失败后，每次重试前等待的秒数；有几个数就重试几次
retry_delays = {list(defaults.retry_delays)}

# 日志级别：{'、'.join(LOG_LEVELS)}
log_level = "{defaults.log_level}"
"""
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with path.open("x", encoding="utf-8") as handle:
            handle.write(content)
    except FileExistsError:
        return False
    return True

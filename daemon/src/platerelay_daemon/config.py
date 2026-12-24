"""The local config file config.toml: settings that depend on the computer and network the daemon runs on.

It is read once at start; restart after a change. Missing keys use their defaults. An unknown key or a wrong
type or range stops the daemon and names the key. Settings that the panel owns are sent by the panel and are
not in this file; neither are tokens, access codes or the private key.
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
    """A mistake in the config file. `details` are the name and value pairs shown to the person who has to fix it."""

    def __init__(self, path: Path, **details: str) -> None:
        self.details = {"File": str(path), **details}
        super().__init__("; ".join(f"{name}: {value}" for name, value in self.details.items()))


@dataclass(frozen=True)
class DaemonSettings:
    # Address of the panel
    endpoint: str | None = None
    # Files downloaded from the panel at the same time: usually over the internet, limited by the panel's upload bandwidth
    max_concurrent_panel_downloads: int = 3
    # Printers uploaded to at the same time, over the local network; one file at a time per printer
    max_concurrent_printer_uploads: int = 8
    # Seconds to wait before each retry, one entry per retry; downloads and uploads count separately
    retry_delays: tuple[float, ...] = (5, 15, 45)
    log_level: str = "info"


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _is_count(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 100


def _is_delays(value: Any) -> bool:
    return isinstance(value, list) and len(value) <= 10 and all(_is_number(item) and 0 <= item <= 3600 for item in value)


# key: (check, what a correct value looks like)
_CHECKS: dict[str, tuple[Callable[[Any], bool], str]] = {
    "endpoint": (lambda value: isinstance(value, str) and bool(value), "address of the panel in quotes"),
    "max_concurrent_panel_downloads": (_is_count, "integer from 1 to 100"),
    "max_concurrent_printer_uploads": (_is_count, "integer from 1 to 100"),
    "retry_delays": (_is_delays, "list of up to 10 numbers from 0 to 3600"),
    "log_level": (lambda value: value in LOG_LEVELS, f"one of {', '.join(LOG_LEVELS)}"),
}


def load_settings(path: Path) -> DaemonSettings:
    try:
        raw = tomllib.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        return DaemonSettings()
    except (OSError, ValueError) as error:
        raise ConfigError(path, Error=str(error)) from error
    values: dict[str, Any] = {}
    for key, value in raw.items():
        if key not in _CHECKS:
            raise ConfigError(path, Key=key, Expected=f"one of {', '.join(_CHECKS)}")
        check, expected = _CHECKS[key]
        if not check(value):
            raise ConfigError(path, Key=key, Value=json.dumps(value, ensure_ascii=False, default=str), Expected=expected)
        values[key] = tuple(value) if key == "retry_delays" else value
    return DaemonSettings(**values)


def create_config(path: Path, endpoint: str) -> bool:
    """Write a config file with the defaults. An existing file is left alone and False is returned."""
    defaults = DaemonSettings()
    content = f"""\
# Local settings of the PlateRelay daemon. Restart the daemon after a change.

# Address of the panel
endpoint = {json.dumps(endpoint)}

# Files to download from the panel at the same time
max_concurrent_panel_downloads = {defaults.max_concurrent_panel_downloads}

# Files to upload to printers at the same time (one per printer)
max_concurrent_printer_uploads = {defaults.max_concurrent_printer_uploads}

# Seconds to wait before each retry of a failed download or upload, one entry per retry
retry_delays = {list(defaults.retry_delays)}

# One of: {', '.join(LOG_LEVELS)}
log_level = "{defaults.log_level}"
"""
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with path.open("x", encoding="utf-8") as handle:
            handle.write(content)
    except FileExistsError:
        return False
    return True

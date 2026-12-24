"""Logging: one line per event, readable in a terminal and JSON everywhere else.

In a terminal:  2026-12-24 21:37:12 INFO  [bambu X2D 3DP-094-913] connected ip=192.168.1.104
As JSON:        {"time": "...", "level": "INFO", "msg": "connected", "service": "daemon", ...}

Every line has a source: a printer, "panel" or "daemon". Fields a person needs are shown in both forms;
identifiers that only help to match records (UUIDs, serial numbers) go to the JSON form only.
"""

from __future__ import annotations

import json
import logging
import logging.handlers
import sys
import traceback
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, TextIO

from platerelay_daemon import __version__

ROOT = "platerelay_daemon"
LEVEL_NAMES = {logging.DEBUG: "DEBUG", logging.INFO: "INFO", logging.WARNING: "WARN", logging.ERROR: "ERROR", logging.CRITICAL: "ERROR"}
SECRET_FIELDS = frozenset({"password", "accesscode", "token", "httptoken", "secret", "signature", "otp", "authorization", "cookie"})
LOG_FILE_BYTES = 10 * 1024 * 1024
LOG_FILE_COUNT = 5

GREEN, YELLOW, RED, DIM, BOLD, RESET = "\x1b[32m", "\x1b[33m", "\x1b[31m", "\x1b[90m", "\x1b[1m", "\x1b[0m"


@dataclass(frozen=True)
class Source:
    """Who a line is about. `label` is shown in the terminal, `ids` only in JSON."""

    label: str
    ids: dict[str, Any] = field(default_factory=dict)


DAEMON = Source("daemon")
PANEL = Source("panel")


class Log:
    """Writes lines for one source. A printer's label changes once its name is known, so the source may be a function."""

    def __init__(self, source: Source | Callable[[], Source]) -> None:
        self._source = source
        self._logger = logging.getLogger(ROOT)

    def debug(self, message: str, **fields: Any) -> None:
        self._write(logging.DEBUG, message, fields)

    def info(self, message: str, **fields: Any) -> None:
        self._write(logging.INFO, message, fields)

    def warn(self, message: str, **fields: Any) -> None:
        self._write(logging.WARNING, message, fields)

    def error(self, message: str, **fields: Any) -> None:
        self._write(logging.ERROR, message, fields)

    def _write(self, level: int, message: str, fields: dict[str, Any]) -> None:
        """`exc` adds a stack trace and `ids` adds identifiers, in JSON only. `hint` is text for the person, shown below the line."""
        if not self._logger.isEnabledFor(level):
            return
        exc: BaseException | None = fields.pop("exc", None)
        hint: str | None = fields.pop("hint", None)
        ids: dict[str, Any] = fields.pop("ids", None) or {}
        source = self._source() if callable(self._source) else self._source
        shown = {key: _redact(key, value) for key, value in fields.items() if value is not None}
        hidden = {key: _redact(key, value) for key, value in {**source.ids, **ids}.items() if value is not None}
        exc_info = (type(exc), exc, exc.__traceback__) if exc is not None else None
        self._logger.log(level, "%s", message, exc_info=exc_info, extra={"source": source.label, "shown": shown, "hidden": hidden, "hint": hint})


def _redact(key: str, value: Any) -> Any:
    if key.replace("_", "").lower() in SECRET_FIELDS:
        return "***"
    if isinstance(value, dict):
        return {inner: _redact(str(inner), item) for inner, item in value.items()}
    return value


def _entry(record: logging.LogRecord) -> dict[str, Any]:
    """The JSON form. The terminal form is made from this one, so both always say the same."""
    entry: dict[str, Any] = {
        "time": datetime.fromtimestamp(record.created).astimezone().isoformat(timespec="milliseconds"),
        "level": LEVEL_NAMES.get(record.levelno, record.levelname),
        "msg": record.getMessage(),
        "service": "daemon",
        "version": __version__,
        "source": getattr(record, "source", DAEMON.label),
    }
    shown = getattr(record, "shown", None)
    if shown:
        entry["fields"] = shown
    entry.update(getattr(record, "hidden", {}))
    if getattr(record, "hint", None):
        entry["hint"] = record.hint  # type: ignore[attr-defined]
    if record.name != ROOT:
        entry["logger"] = record.name
    if record.exc_info and record.exc_info[1] is not None:
        kind, error, trace = record.exc_info
        entry["err"] = {"type": kind.__name__, "message": str(error), "stack": "".join(traceback.format_exception(kind, error, trace))}
    return entry


def render(entry: dict[str, Any], *, color: bool) -> str:
    """One JSON entry as the line shown to a person."""
    time = str(entry.get("time", ""))[:19].replace("T", " ")
    level = str(entry.get("level", "INFO"))
    padded = f"{level:<5}"
    if color:
        time = f"{DIM}{time}{RESET}"
        tint = {"WARN": YELLOW, "ERROR": RED}.get(level)
        padded = f"{tint}{padded}{RESET}" if tint else padded
    pairs = dict(entry.get("fields") or {})
    failure = entry.get("err")
    if failure and "error" not in pairs:
        pairs["error"] = f"{failure['type']}: {failure['message']}" if failure["message"] else failure["type"]
    hint = f"\n\n{entry['hint']}\n" if entry.get("hint") else ""
    text = "".join(f" {key}={_value(value)}" for key, value in pairs.items())
    return f"{time} {padded} [{_one_line(str(entry.get('source', 'daemon')))}] {_one_line(str(entry.get('msg', '')))}{text}{hint}"


def _one_line(text: str) -> str:
    """Text from outside (printer names, error messages) must not start new lines or control the terminal."""
    return "".join(char if char.isprintable() else " " for char in text)


def _value(value: Any) -> str:
    text = _one_line(str(value))
    if text and not any(char in text for char in ' "='):
        return text
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"') + '"'


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return json.dumps(_entry(record), ensure_ascii=False, default=str)


class TerminalFormatter(logging.Formatter):
    def __init__(self, color: bool) -> None:
        super().__init__()
        self._color = color

    def format(self, record: logging.LogRecord) -> str:
        return render(_entry(record), color=self._color)


def setup(level: str, *, terminal: bool, color: bool, log_file: Path | None = None, stream: TextIO | None = None) -> None:
    """A person at a terminal gets readable lines; systemd, Docker and pipes get JSON. The file is always JSON."""
    output = logging.StreamHandler(stream or sys.stdout)
    output.setFormatter(TerminalFormatter(color) if terminal else JsonFormatter())
    handlers: list[logging.Handler] = [output]
    if log_file is not None:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        rolling = logging.handlers.RotatingFileHandler(log_file, maxBytes=LOG_FILE_BYTES, backupCount=LOG_FILE_COUNT - 1, encoding="utf-8")
        rolling.setFormatter(JsonFormatter())
        handlers.append(rolling)
    root = logging.getLogger()
    root.handlers = handlers
    root.setLevel(logging.WARNING)  # libraries only speak up when something is wrong
    logging.getLogger(ROOT).setLevel({"warn": "WARNING"}.get(level, level.upper()))


def duration(seconds: float) -> str:
    """45s, 3m12s, 2h5m, 3d4h: the two largest units."""
    left = max(0, round(seconds))
    units = []
    for name, size in (("d", 86400), ("h", 3600), ("m", 60), ("s", 1)):
        count, left = divmod(left, size)
        if count or (name == "s" and not units):
            units.append(f"{count}{name}")
        elif units:
            break
    return "".join(units[:2])


def size(count: int) -> str:
    return f"{count / 1_000_000:.1f}MB" if count >= 100_000 else f"{count / 1000:.1f}KB"

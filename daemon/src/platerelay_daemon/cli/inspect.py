"""`platerelay status` and `platerelay doctor`: look, change nothing, and send nothing to a printer."""

from __future__ import annotations

import argparse
import asyncio
import shutil
import subprocess
import sys
import time
from collections.abc import Awaitable
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from pathlib import Path

import aiohttp

from platerelay_daemon import __version__
from platerelay_daemon.config import load_settings
from platerelay_daemon.instance import is_running
from platerelay_daemon.link import DaemonKeys, describe_failure
from platerelay_daemon.log import duration
from platerelay_daemon.paths import Paths
from platerelay_daemon.registry import ADAPTERS
from platerelay_daemon.store import KnownPrinter, Store

from .terminal import CommandError, Terminal, fingerprint_block

SYSTEMD_UNIT = "platerelay-daemon.service"
CHECK_SECONDS = 10
PORT_SECONDS = 5
CLOCK_LIMIT_SECONDS = 30
LOW_DISK_BYTES, NO_DISK_BYTES = 1_000_000_000, 100_000_000


def systemd_unit_exists() -> bool:
    return sys.platform == "linux" and Path("/etc/systemd/system", SYSTEMD_UNIT).exists()


def _open_store(paths: Paths) -> Store:
    try:
        paths.database.stat()  # unlike exists(), this reports a directory we may not look into
    except FileNotFoundError:
        raise CommandError("this daemon is not enrolled", "Run the install command shown in the panel.") from None
    return Store.read_only(paths.database)


def status(options: argparse.Namespace, terminal: Terminal) -> int:
    paths = Paths.find(options.home)
    store = _open_store(paths)
    try:
        if not is_running(paths.lock):
            if sys.platform == "win32":
                start = str(paths.home / "start.bat")
            else:
                start = f"sudo systemctl start {SYSTEMD_UNIT.removesuffix('.service')}" if systemd_unit_exists() else "platerelay run"
            terminal.print(f"{'Status':<13}{terminal.bad('not running')}\n{'Start with':<13}{start}")
            return 1
        started = store.get_setting("started_at")
        up = f", up {duration((datetime.now(UTC) - datetime.fromisoformat(started)).total_seconds())}" if started else ""
        connected = store.get_setting("panel_connection") == "connected"
        panel = terminal.good("connected") if connected else terminal.warning("connecting")
        unsent = store.outbox_count()
        terminal.print(f"{'Status':<13}{terminal.good('running')}{up}")
        terminal.print(f"{'Panel':<13}{panel}, {load_settings(paths.config).endpoint or '-'}")
        terminal.print(f"{'Version':<13}{__version__}")
        terminal.print(f"{'Unsent':<13}{unsent} message{'' if unsent == 1 else 's'}")
        if paths.key.exists():
            terminal.print(fingerprint_block(DaemonKeys.load_or_create(paths.key).fingerprint()))
        _print_printers(store.printers(), terminal)
    finally:
        store.close()
    return 0


def _print_printers(printers: list[KnownPrinter], terminal: Terminal) -> None:
    terminal.print("\n" + terminal.bold(f"Printers ({len(printers)})"))
    if not printers:
        terminal.print("\nNone. Add printers in the panel.")
        return
    rows = [("MODEL", "NAME", "ADDRESS", "SERIAL"), *((item.model or "-", item.name or "-", item.host, item.serial) for item in printers)]
    widths = [max(len(row[column]) for row in rows) + 2 for column in range(4)]
    lines = ["".join(f"{cell:<{width}}" for cell, width in zip(row, widths, strict=True)) for row in rows]
    terminal.print("\n" + lines[0] + "CONNECTION")
    for line, printer in zip(lines[1:], printers, strict=True):
        paint = {"connected": terminal.good, "connecting": terminal.warning, "offline": terminal.warning}.get(printer.connection, terminal.bad)
        terminal.print(line + paint(printer.connection))


def facts(options: argparse.Namespace, terminal: Terminal) -> int:
    """For the install scripts: what they must know before they replace or remove anything."""
    paths = Paths.find(options.home)
    known = {"running": int(is_running(paths.lock)), "name": "", "printers": 0, "transfers": 0}
    if paths.database.exists():
        store = Store.read_only(paths.database)
        try:
            known["name"] = store.get_setting("name") or ""
            known["printers"] = len(store.printers())
            # After the start command was sent the file is on the printer, and stopping the daemon does no harm
            known["transfers"] = sum(start.start_issued_at is None for start in store.starts_for())
        finally:
            store.close()
    for name, value in known.items():
        terminal.print(f"{name}={value}")
    return 0


# doctor


class _Report:
    def __init__(self, terminal: Terminal) -> None:
        self._terminal = terminal
        self.errors = 0
        self.warnings = 0
        self.width = 16

    def section(self, name: str) -> None:
        self._terminal.print(self._terminal.bold(name))

    def ok(self, what: str, detail: str) -> None:
        self._line(self._terminal.good("OK") + " " * 5, what, detail)

    def warn(self, what: str, detail: str, hint: str) -> None:
        self.warnings += 1
        self._line(self._terminal.warning("WARN") + " " * 3, what, detail, hint)

    def error(self, what: str, detail: str, hint: str) -> None:
        self.errors += 1
        self._line(self._terminal.bad("ERROR") + " " * 2, what, detail, hint)

    def _line(self, label: str, what: str, detail: str, hint: str | None = None) -> None:
        self._terminal.print(f"{label}{what:<{self.width}} {detail}")
        if hint is not None:
            self._terminal.print(" " * (8 + self.width) + hint)

    def summary(self) -> str:
        counts = [f"{count} {word}{'' if count == 1 else 's'}" for count, word in ((self.errors, "error"), (self.warnings, "warning")) if count]
        return ", ".join(counts) or "No problems found."


def doctor(options: argparse.Namespace, terminal: Terminal) -> int:
    return asyncio.run(_doctor(Paths.find(options.home), terminal))


async def _doctor(paths: Paths, terminal: Terminal) -> int:
    settings = load_settings(paths.config)
    store = _open_store(paths)
    try:
        printers = store.printers()
    finally:
        store.close()
    report = _Report(terminal)
    names = [" ".join(part for part in (item.model, item.name) if part) or item.brand for item in printers]
    report.width = max(report.width, *(len(name) for name in names)) if names else report.width

    report.section("Panel")
    if settings.endpoint is None:
        report.error("Connection", "no address", f"Write the panel address as endpoint in {paths.config}.")
    else:
        await _check_panel(settings.endpoint, report)

    terminal.print()
    report.section("This computer")
    _check_computer(paths, report)

    if printers:
        terminal.print()
        report.section("Printers")
        for name, printer, failed in zip(names, printers, await asyncio.gather(*map(_unreachable_ports, printers)), strict=True):
            if failed is None:
                report.warn(name, f"no driver for {printer.brand}", "Upgrade the daemon.")
            elif failed:
                word = "port" if len(failed) == 1 else "ports"
                report.error(name, f"{printer.host}, {word} {' and '.join(map(str, failed))} not reachable", "Check that it is on and on the same network.")
            elif printer.connection not in ("connected", "connecting", "offline"):
                report.error(name, f"{printer.host}, {printer.connection}", "Correct it in the panel.")
            else:
                report.ok(name, printer.host)
    terminal.print("\n" + report.summary())
    return 1 if report.errors else 0


async def _check_panel(endpoint: str, report: _Report) -> None:
    before = time.monotonic()
    try:
        async with (
            aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=CHECK_SECONDS)) as http,
            http.get(f"{endpoint.rstrip('/')}/healthz", allow_redirects=False) as response,
        ):
            code, date = response.status, response.headers.get("Date")
    except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as error:
        message, detail = (f"no answer after {CHECK_SECONDS}s", None) if isinstance(error, TimeoutError) else describe_failure(error)
        report.error("Connection", f"{endpoint}, {detail or message}", "Check the network and endpoint in the config file.")
        return
    took = time.monotonic() - before
    if code >= 400:
        report.error("Connection", f"{endpoint}, HTTP {code}", "Check that the panel is running at this address.")
        return
    report.ok("Connection", f"{endpoint}, {took * 1000:.0f} ms")
    if date is None:
        return
    ahead = (datetime.now(UTC) - parsedate_to_datetime(date)).total_seconds() - took / 2
    if abs(ahead) > CLOCK_LIMIT_SECONDS:
        report.warn("Clock", f"{duration(abs(ahead))} {'ahead of' if ahead > 0 else 'behind'} the panel", "Sync the clock of this computer.")
    else:
        report.ok("Clock", "same as the panel")


def _check_computer(paths: Paths, report: _Report) -> None:
    try:
        if not paths.key.exists():
            raise FileNotFoundError("missing")
        DaemonKeys.load_or_create(paths.key)
    except (OSError, ValueError, TypeError) as error:
        report.error("Key", str(error), "Replace the key of this daemon in the panel.")
    else:
        report.ok("Key", "readable")
    free = shutil.disk_usage(paths.data).free
    text = f"{free / 1e9:.1f} GB free"
    if free < LOW_DISK_BYTES:
        (report.error if free < NO_DISK_BYTES else report.warn)("Disk", text, "Free up space: files to print are stored here for a short time.")
    else:
        report.ok("Disk", text)
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        report.warn("Video", "ffmpeg not found", "Live video will not work. Printing is not affected.")
        return
    version = _output(ffmpeg, "-version").split(" ")[2:3]
    if "srt" in _output(ffmpeg, "-hide_banner", "-protocols").split():
        report.ok("Video", f"ffmpeg {version[0] if version else '?'} with SRT")
    else:
        report.warn("Video", "ffmpeg without SRT", "Live video will not work. Printing is not affected.")


def _output(*command: str) -> str:
    try:
        return subprocess.run(command, capture_output=True, text=True, timeout=CHECK_SECONDS, check=False).stdout
    except (OSError, subprocess.SubprocessError):
        return ""


async def _unreachable_ports(printer: KnownPrinter) -> list[int] | None:
    """Only opens and closes TCP connections. None if there is no driver for the brand."""
    adapter = ADAPTERS.get(printer.brand)
    if adapter is None:
        return None
    endpoints = adapter.endpoints(printer.host)
    reachable = await asyncio.gather(*(_reachable(asyncio.open_connection(host, port)) for host, port in endpoints))
    return [port for (_, port), answered in zip(endpoints, reachable, strict=True) if not answered]


async def _reachable(connecting: Awaitable[tuple[asyncio.StreamReader, asyncio.StreamWriter]]) -> bool:
    try:
        _, writer = await asyncio.wait_for(connecting, PORT_SECONDS)
    except (OSError, TimeoutError):
        return False
    writer.close()
    return True

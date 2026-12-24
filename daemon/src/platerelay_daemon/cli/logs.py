"""`platerelay logs`: the log as readable lines, wherever this system keeps it."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import time
from collections import deque
from collections.abc import Iterable, Iterator
from pathlib import Path

from platerelay_daemon.log import render
from platerelay_daemon.paths import Paths

from .inspect import SYSTEMD_UNIT, systemd_unit_exists
from .terminal import CommandError, Terminal

POLL_SECONDS = 0.5


def logs(options: argparse.Namespace, terminal: Terminal) -> int:
    paths = Paths.find(options.home)
    if paths.log_file.exists():
        lines = _file_lines(paths.log_file, options.lines, options.follow)
    elif systemd_unit_exists() and shutil.which("journalctl"):
        lines = _journal_lines(options.lines, options.follow)
    else:
        raise CommandError("no log found", "In Docker, use  docker logs", "A daemon started with  platerelay run  shows its log in that terminal.")
    for line in lines:
        terminal.print(_readable(line, color=terminal.stdout_color))
    return 0


def _readable(line: str, *, color: bool) -> str:
    """Lines that are not ours, such as what systemd says about the service, are shown as they are."""
    try:
        entry = json.loads(line)
    except ValueError:
        return line
    return render(entry, color=color) if isinstance(entry, dict) and "msg" in entry else line


def _file_lines(path: Path, count: int, follow: bool) -> Iterator[str]:
    # Opened anew for every read: on Windows an open file would keep the daemon from starting the next one
    with path.open(encoding="utf-8", errors="replace") as handle:
        recent = _complete_lines(handle)
        last = deque(recent, maxlen=count)
        position = handle.tell()
    yield from last
    while follow:
        time.sleep(POLL_SECONDS)
        try:
            size = path.stat().st_size
            if size == position:
                continue
            with path.open(encoding="utf-8", errors="replace") as handle:
                handle.seek(position if size > position else 0)  # smaller: a new file was started
                fresh = _complete_lines(handle)
                position = handle.tell()
        except FileNotFoundError:
            continue  # between two files
        yield from fresh


def _complete_lines(handle) -> list[str]:
    """Reads to the end, but leaves a line that is still being written for the next read."""
    lines: list[str] = []
    while True:
        position = handle.tell()
        line = handle.readline()
        if not line.endswith("\n"):
            handle.seek(position)
            return lines
        lines.append(line.rstrip("\n"))


def _journal_lines(count: int, follow: bool) -> Iterable[str]:
    command = ["journalctl", "--unit", SYSTEMD_UNIT, "--output", "cat", "--lines", str(count), *(["--follow"] if follow else ["--no-pager"])]
    with subprocess.Popen(command, stdout=subprocess.PIPE, text=True, encoding="utf-8", errors="replace") as process:
        assert process.stdout is not None
        try:
            for line in process.stdout:
                yield line.rstrip("\n")
        finally:
            process.terminate()

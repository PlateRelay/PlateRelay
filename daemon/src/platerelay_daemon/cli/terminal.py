"""What the commands print, and where: results to stdout, errors to stderr, color only for a person."""

from __future__ import annotations

import os
import sys
from typing import TextIO

from platerelay_daemon.log import BOLD, DIM, GREEN, RED, RESET, YELLOW

WORDMARK = r"""
    ____  __      __       ____       __
   / __ \/ /___ _/ /____  / __ \___  / /___ ___  __
  / /_/ / / __ `/ __/ _ \/ /_/ / _ \/ / __ `/ / / /
 / ____/ / /_/ / /_/  __/ _, _/  __/ / /_/ / /_/ /
/_/   /_/\__,_/\__/\___/_/ |_|\___/_/\__,_/\__, /
                                          /____/
"""


class CommandError(Exception):
    """A command could not do what it was asked. Exit code 2 means that trying again will not help."""

    def __init__(self, message: str, *hints: str, code: int = 1) -> None:
        super().__init__(message)
        self.hints = hints
        self.code = code


class Terminal:
    def __init__(self, *, color: bool = True) -> None:
        self.interactive = sys.stdout.isatty()
        self.color = color and "NO_COLOR" not in os.environ and os.environ.get("TERM") != "dumb"
        for stream in (sys.stdout, sys.stderr):
            # Names and messages can hold any character; a console that cannot show one must not crash the daemon
            if hasattr(stream, "reconfigure"):
                stream.reconfigure(encoding="utf-8" if sys.platform == "win32" else None, errors="replace")
        if sys.platform == "win32" and self.interactive:
            _prepare_windows_console()

    @property
    def stdout_color(self) -> bool:
        return self.color and self.interactive

    def print(self, text: str = "") -> None:
        print(text, flush=True)

    def paint(self, code: str, text: str) -> str:
        return f"{code}{text}{RESET}" if self.stdout_color else text

    def bold(self, text: str) -> str:
        return self.paint(BOLD, text)

    def dim(self, text: str) -> str:
        return self.paint(DIM, text)

    def good(self, text: str) -> str:
        return self.paint(GREEN, text)

    def warning(self, text: str) -> str:
        return self.paint(YELLOW, text)

    def bad(self, text: str) -> str:
        return self.paint(RED, text)

    def title(self, state: str) -> None:
        """The window title shows the state in the taskbar while the window is minimized."""
        if self.interactive and sys.platform == "win32":
            sys.stdout.write(f"\x1b]0;PlateRelay Daemon - {state}\x07")
            sys.stdout.flush()

    def error(self, message: str, *hints: str) -> None:
        label = "error:"
        if self.color and _is_terminal(sys.stderr):
            label = f"{RED}{label}{RESET}"
        print("\n".join([f"{label} {message}", *hints]), file=sys.stderr, flush=True)


def _is_terminal(stream: TextIO) -> bool:
    return stream.isatty()


def fingerprint_rows(fingerprint: str) -> list[str]:
    """Four rows of four groups, laid out as in the panel so they can be compared row by row."""
    groups = [fingerprint[index:index + 4] for index in range(0, len(fingerprint), 4)]
    return [" ".join(groups[index:index + 4]) for index in range(0, len(groups), 4)]


def fingerprint_block(fingerprint: str) -> str:
    return "\n".join(f"{'Fingerprint' if index == 0 else '':<13}{row}" for index, row in enumerate(fingerprint_rows(fingerprint)))


def _prepare_windows_console() -> None:
    """Turn on color, and turn off QuickEdit: with it on, one click into the window pauses the daemon."""
    import ctypes
    from ctypes import wintypes

    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)  # type: ignore[attr-defined]
    kernel32.GetStdHandle.restype = wintypes.HANDLE
    virtual_terminal, extended_flags, quick_edit = 0x4, 0x80, 0x40
    for number, enable, disable in ((-11, virtual_terminal, 0), (-10, extended_flags, quick_edit)):
        handle = wintypes.HANDLE(kernel32.GetStdHandle(number))
        mode = wintypes.DWORD()
        if kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
            kernel32.SetConsoleMode(handle, (mode.value | enable) & ~disable)

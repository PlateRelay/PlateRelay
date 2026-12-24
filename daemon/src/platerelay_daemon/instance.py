"""Only one daemon may run per home directory: two would keep replacing each other's connection to the panel.

The lock belongs to the process, so the system releases it even after a crash.
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path
from typing import IO

if sys.platform == "win32":
    import msvcrt
else:
    import fcntl

# `status` takes the lock for a moment to see whether it is free; a daemon starting right then must not give up
ACQUIRE_SECONDS = 1.0


class AlreadyRunning(Exception):
    pass


class InstanceLock:
    def __init__(self, path: Path) -> None:
        self._path = path
        self._handle: IO[bytes] | None = None

    def acquire(self, wait: float = ACQUIRE_SECONDS) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        handle = self._path.open("ab")
        deadline = time.monotonic() + wait
        while True:
            try:
                _lock(handle)
            except OSError:
                if time.monotonic() >= deadline:
                    handle.close()
                    raise AlreadyRunning from None
                time.sleep(0.05)
            else:
                self._handle = handle
                return

    def release(self) -> None:
        if self._handle is not None:
            self._handle.close()
            self._handle = None


def is_running(path: Path) -> bool:
    if not path.exists():
        return False
    probe = InstanceLock(path)
    try:
        probe.acquire(wait=0)
    except AlreadyRunning:
        return True
    probe.release()
    return False


def _lock(handle: IO[bytes]) -> None:
    if sys.platform == "win32":
        handle.seek(0, os.SEEK_SET)
        msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
    else:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)

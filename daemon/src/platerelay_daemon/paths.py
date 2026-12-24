"""Where the daemon keeps its files. Everything is under one home directory."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from platerelay_daemon.config import CONFIG_FILE

HOME_ENV = "PLATERELAY_HOME"


@dataclass(frozen=True)
class Paths:
    home: Path

    @classmethod
    def find(cls, given: Path | None = None) -> Paths:
        """--home, then the environment. An installed daemon always gets its home from the launcher; the last choice is for development."""
        return cls(Path(given or os.environ.get(HOME_ENV) or Path.home() / ".platerelay-daemon").absolute())

    @property
    def config_dir(self) -> Path:
        return self.home / "config"

    @property
    def config(self) -> Path:
        return self.config_dir / CONFIG_FILE

    @property
    def data(self) -> Path:
        return self.home / "data"

    @property
    def database(self) -> Path:
        return self.data / "daemon.db"

    @property
    def key(self) -> Path:
        return self.data / "keys" / "daemon.key"

    @property
    def new_key(self) -> Path:
        """The key being registered; it replaces the current one only after the panel accepted it."""
        return self.data / "keys" / "daemon.key.new"

    @property
    def access_codes(self) -> Path:
        return self.data / "secrets" / "access-codes.json"

    @property
    def spool(self) -> Path:
        return self.data / "spool"

    @property
    def lock(self) -> Path:
        return self.data / "daemon.lock"

    @property
    def log_file(self) -> Path:
        return self.home / "logs" / "daemon.log"

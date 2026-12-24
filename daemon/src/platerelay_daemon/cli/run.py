"""`platerelay run`: register if needed, then run until stopped."""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import hashlib
import os
import platform
import signal
import socket
import sys

from platerelay_daemon import __version__, log
from platerelay_daemon.app import Daemon
from platerelay_daemon.config import ConfigError, create_config, load_settings
from platerelay_daemon.instance import AlreadyRunning, InstanceLock
from platerelay_daemon.link import (
    DaemonKeys,
    DaemonTooOld,
    EnrollFailed,
    KeyRejected,
    check_panel_url,
    enroll,
)
from platerelay_daemon.log import DAEMON, PANEL, Log
from platerelay_daemon.paths import Paths
from platerelay_daemon.store import Store

from .terminal import WORDMARK, CommandError, Terminal, fingerprint_block

ENROLL_TOKEN_ENV = "PLATERELAY_ENROLL_TOKEN"
PANEL_URL_ENV = "PLATERELAY_PANEL_URL"
DEV_INSECURE_ENV = "PLATERELAY_DEV_INSECURE"
# Set by start.bat when it starts the daemon again after a crash
RESTARTED_ENV = "PLATERELAY_RESTARTED"

OK, FAILED, NEEDS_PERSON = 0, 1, 2
WINDOWS = sys.platform == "win32"
LOG = Log(DAEMON)


def run(options: argparse.Namespace, terminal: Terminal) -> int:
    paths = Paths.find(options.home)
    # systemd and Docker keep what is written to stdout; on Windows nothing does, so the daemon writes a file
    log_file = paths.log_file if WINDOWS else None

    def set_up_log(level: str) -> None:
        log.setup(level, terminal=terminal.interactive, color=terminal.stdout_color, log_file=log_file)

    terminal.title("Starting")
    lock = InstanceLock(paths.lock)
    try:
        try:
            lock.acquire()
        except AlreadyRunning:
            # The log file belongs to the daemon that is running
            log.setup("info", terminal=terminal.interactive, color=terminal.stdout_color)
            LOG.error("already running", hint="Check it with  platerelay status")
            return NEEDS_PERSON
        set_up_log("info")
        try:
            settings = load_settings(paths.config)
        except ConfigError as error:
            again = "run start.bat again" if WINDOWS else "start the daemon again"
            LOG.error("not started, invalid config", hint=_table(error.details) + f"\n\nFix the file, then {again}.")
            return NEEDS_PERSON
        set_up_log(settings.log_level)
        panel_url, daemon_id = asyncio.run(prepare(paths, options, terminal))
        if terminal.interactive:
            _print_header(paths, terminal, log_file is not None)
        daemon = Daemon(
            paths=paths, panel_url=panel_url, daemon_id=daemon_id, settings=load_settings(paths.config),
            allow_insecure_localhost=_insecure_allowed(),
            on_panel_connection=lambda connected: terminal.title("Connected" if connected else "Connecting"),
        )
        return _run_until_stopped(daemon)
    except (CommandError, PermissionError):
        raise
    except Exception as error:
        LOG.error("crashed", exc=error)
        return FAILED
    finally:
        terminal.title("Stopped")
        lock.release()


def enroll_only(options: argparse.Namespace, terminal: Terminal) -> int:
    """For the install scripts: register, or replace the key, and print what the person has to compare with the panel."""
    paths = Paths.find(options.home)
    lock = InstanceLock(paths.lock)
    try:
        lock.acquire()
    except AlreadyRunning:
        raise CommandError("the daemon is running", "Stop it, then run the command again.", code=NEEDS_PERSON) from None
    try:
        asyncio.run(prepare(paths, options, terminal))
        store = Store.read_only(paths.database)
        try:
            name = store.get_setting("name") or ""
        finally:
            store.close()
    finally:
        lock.release()
    terminal.print(f"{'Name':<13}{name}\n{fingerprint_block(DaemonKeys.load_or_create(paths.key).fingerprint())}")
    return OK


def _run_until_stopped(daemon: Daemon) -> int:
    try:
        asyncio.run(_with_signals(daemon))
    except KeyRejected:
        Log(PANEL).error("key rejected, daemon stopped", hint=(
            "The key was replaced, or this daemon was deleted in the panel.\n\n"
            "Key replaced    Run the install command shown in the panel on this computer.\n"
            "Daemon deleted  Remove local data, then add the daemon again in the panel."
        ))
        return NEEDS_PERSON
    except DaemonTooOld as error:
        steps = {"Version": __version__, "Upgrade": error.upgrade_command or "Run the upgrade command shown in the panel on this computer."}
        Log(PANEL).error("daemon is too old for this panel", hint=_table(steps))
        return NEEDS_PERSON
    except (KeyboardInterrupt, asyncio.CancelledError):
        LOG.info("stopped")
        return OK
    LOG.info("stopped")
    return OK


async def _with_signals(daemon: Daemon) -> None:
    task = asyncio.current_task()
    assert task is not None
    # systemd and Docker stop with SIGTERM: close connections properly. Windows has no such signal.
    with contextlib.suppress(NotImplementedError):
        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, task.cancel)
    await daemon.run()


def _print_header(paths: Paths, terminal: Terminal, has_log_file: bool) -> None:
    if os.environ.get(RESTARTED_ENV) != "1":
        terminal.print(WORDMARK)
    terminal.print(terminal.bold("PlateRelay Daemon") + "\n")
    terminal.print(f"Config    {paths.config}")
    if has_log_file:
        terminal.print(f"Log file  {paths.log_file}")
    terminal.print("\n" + ("Close this window to stop the daemon." if WINDOWS else "Press Ctrl+C to stop the daemon.") + "\n")


def _table(rows: dict[str, str]) -> str:
    width = max(map(len, rows)) + 2
    return "\n".join(f"{name:<{width}}{value}" for name, value in rows.items())


# Registration


def _insecure_allowed() -> bool:
    return os.environ.get(DEV_INSECURE_ENV) == "1"


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def prepare(paths: Paths, options: argparse.Namespace, terminal: Terminal) -> tuple[str, str]:
    """Works out which panel to connect to and registers there if needed. Returns the panel address and the daemon ID."""
    settings = load_settings(paths.config)
    given_url = options.panel or os.environ.get(PANEL_URL_ENV)
    # The one-time token comes from the environment or an option, is used once, and is not written to config or log
    token = options.token or os.environ.get(ENROLL_TOKEN_ENV)
    store = Store(paths.database)
    try:
        daemon_id = store.get_setting("daemon_id")
        # A used token may stay in the environment (a compose file, for example); later starts ignore it
        fresh_token = bool(token) and _digest(token) != store.get_setting("used_token_digest")
        if given_url and settings.endpoint and given_url.rstrip("/") != settings.endpoint.rstrip("/"):
            if daemon_id is None:
                raise CommandError(f"the panel address differs from endpoint in {paths.config}", "Make both the same, then try again.", code=NEEDS_PERSON)
            if options.panel or fresh_token:
                raise CommandError(
                    f"already enrolled to {settings.endpoint}",
                    "Nothing was changed.",
                    f"If the panel moved to a new address, change endpoint in {paths.config}.",
                    "To switch to another panel, remove local data first.",
                    code=NEEDS_PERSON,
                )
        # The file decides: after changing endpoint and restarting, identity, key and data stay the same
        panel_url = settings.endpoint or given_url
        if not panel_url:
            raise CommandError("no panel address", f"Give it with --panel, or as endpoint in {paths.config}.", code=NEEDS_PERSON)
        try:
            check_panel_url(panel_url, _insecure_allowed())
        except ValueError as error:
            raise CommandError(str(error), code=NEEDS_PERSON) from None
        if daemon_id is None and not token:
            raise CommandError("this daemon is not enrolled", "Run the install command shown in the panel.", code=NEEDS_PERSON)
        if daemon_id is None or fresh_token:
            assert token is not None
            daemon_id = await _enroll(store, paths, panel_url, token, options.name, terminal)
    finally:
        store.close()
    if settings.endpoint is None:
        try:
            created = create_config(paths.config, panel_url)
        except OSError as error:
            LOG.warn("config file cannot be written", file=paths.config, error=error)
        else:
            if not created:
                LOG.warn("endpoint is missing in the config file, so every start needs the panel address", file=paths.config)
    return panel_url, daemon_id


async def _enroll(store: Store, paths: Paths, panel_url: str, token: str, name: str | None, terminal: Terminal) -> str:
    """Registers with a one-time token. If this computer is registered already, the token must be for replacing its key:
    the new key is used only after the panel confirmed that it belongs to the same daemon. Other local data is kept."""
    known_id = store.get_setting("daemon_id")
    if known_id is not None:
        paths.new_key.unlink(missing_ok=True)
    keys = DaemonKeys.load_or_create(paths.key if known_id is None else paths.new_key)
    name = name or socket.gethostname()
    try:
        daemon_id = await enroll(panel_url, token, keys, name=name, platform=platform.system().lower(), daemon_version=__version__)
    except EnrollFailed as error:
        raise CommandError(str(error), *error.hints, code=FAILED if error.retry else NEEDS_PERSON) from None
    if known_id is not None and daemon_id != known_id:
        paths.new_key.unlink(missing_ok=True)
        store.set_setting("used_token_digest", _digest(token))
        known_name = store.get_setting("name") or known_id
        raise CommandError(
            f'this computer is already enrolled as "{known_name}"',
            "Nothing was changed. In the panel, delete the daemon just added,",
            f'then replace the key of "{known_name}".',
            code=NEEDS_PERSON,
        )
    if known_id is not None:
        os.replace(paths.new_key, paths.key)
    with store.transaction():
        store.set_setting("daemon_id", daemon_id)
        store.set_setting("used_token_digest", _digest(token))
        if known_id is None:
            store.set_setting("name", name)
    Log(PANEL).info("enrolled" if known_id is None else "key replaced", url=panel_url, ids={"daemonId": daemon_id, "fingerprint": keys.fingerprint()})
    if terminal.interactive:
        terminal.print(f"\n{'Name':<13}{store.get_setting('name') or name}\n{fingerprint_block(keys.fingerprint())}\n")
        terminal.print("Check that the panel shows the same fingerprint before adding printers.")
    return daemon_id

"""Reads the command line and runs one command.

Exit codes: 0 done, 1 failed, 2 a person has to change something first (the service must not restart on its own).
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from platerelay_daemon import __version__
from platerelay_daemon.config import ConfigError
from platerelay_daemon.paths import HOME_ENV, Paths

from .inspect import doctor, facts, status
from .logs import logs
from .run import ENROLL_TOKEN_ENV, NEEDS_PERSON, enroll_only, run
from .terminal import CommandError, Terminal

PROGRAM = "platerelay"
COMMANDS = {
    "status": (status, "Show daemon and printer status"),
    "logs": (logs, "Show logs (-f to follow)"),
    "doctor": (doctor, "Check panel, printers and this computer"),
    "upgrade": (None, "Upgrade the daemon"),
    "uninstall": (None, "Uninstall the daemon"),
    "run": (run, "Run in this terminal"),
}
# Used by the install scripts, so not in the help
INTERNAL = {"enroll": enroll_only, "facts": facts}


class _TopParser(argparse.ArgumentParser):
    def format_help(self) -> str:
        commands = "\n".join(f"  {name:<12}{text}" for name, (_, text) in COMMANDS.items())
        return (
            f"PlateRelay Daemon {__version__}\n\nUsage: {PROGRAM} <command> [options]\n\nCommands:\n{commands}\n\n"
            "Options:\n"
            "  -h, --help  Show help, also after any command\n"
            "  --version   Show version\n"
            "  --no-color  Disable colors\n"
            f"  --home DIR  Use another daemon directory (or set {HOME_ENV})\n"
        )


def _parser() -> argparse.ArgumentParser:
    # Options that work before and after the command. Without SUPPRESS the second parser would reset what the first one read.
    common = argparse.ArgumentParser(add_help=False, argument_default=argparse.SUPPRESS)
    common.add_argument("--no-color", action="store_true", help="disable colors")
    common.add_argument("--home", type=Path, metavar="DIR", help=f"use another daemon directory (or set {HOME_ENV})")
    parser = _TopParser(prog=PROGRAM, parents=[common])
    parser.add_argument("--version", action="version", version=f"PlateRelay Daemon {__version__}")
    commands = parser.add_subparsers(dest="command", parser_class=argparse.ArgumentParser)
    parsers = {name: commands.add_parser(name, parents=[common], description=text) for name, (_, text) in COMMANDS.items()}
    parsers.update({name: commands.add_parser(name, parents=[common]) for name in INTERNAL})
    for name in ("run", "enroll"):
        parsers[name].add_argument("--panel", metavar="URL", help="panel address, needed the first time")
        parsers[name].add_argument("--token", help=f"one-time token from the panel; {ENROLL_TOKEN_ENV} keeps it off the command line")
        parsers[name].add_argument("--name", help="name shown in the panel, the host name by default")
    parsers["logs"].add_argument("-f", "--follow", action="store_true", help="keep showing new lines")
    parsers["logs"].add_argument("-n", "--lines", type=_line_count, default=100, metavar="N", help="number of recent lines (default 100)")
    return parser


def _line_count(text: str) -> int:
    if not text.isdigit():
        raise argparse.ArgumentTypeError("must be a whole number")
    return int(text)


def _act_as_owner(paths: Paths) -> None:
    """Under sudo, work as the user the service runs as: files created by root would lock the daemon out of its own data."""
    if sys.platform == "win32" or os.geteuid() != 0 or not paths.data.exists():
        return
    owner = paths.data.stat()
    if owner.st_uid != 0:
        os.setegid(owner.st_gid)
        os.seteuid(owner.st_uid)


def execute(arguments: list[str]) -> int:
    parser = _parser()
    options = parser.parse_args(arguments)
    options.home = getattr(options, "home", None)
    terminal = Terminal(color=not getattr(options, "no_color", False))
    if options.command is None:
        parser.print_help()
        return 0
    try:
        if options.command != "logs":  # reading the system journal needs root
            _act_as_owner(Paths.find(options.home))
        action = INTERNAL.get(options.command) or COMMANDS[options.command][0]
        if action is None:
            # The launcher of an installed daemon hands these to the install script, which works even if the program does not
            raise CommandError(f"{options.command} is only available for an installed daemon")
        return action(options, terminal)
    except CommandError as error:
        terminal.error(str(error), *error.hints)
        return error.code
    except ConfigError as error:
        terminal.error("invalid config", *(f"{name}: {value}" for name, value in error.details.items()))
        return NEEDS_PERSON
    except PermissionError as error:
        hint = "Run it as administrator." if sys.platform == "win32" else "Run it with sudo."
        terminal.error(f"no permission to open {error.filename}", hint)
        return NEEDS_PERSON
    except (KeyboardInterrupt, BrokenPipeError):
        return 0


def main() -> None:
    sys.exit(execute(sys.argv[1:]))

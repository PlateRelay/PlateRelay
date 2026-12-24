"""Serves a built release over HTTP the way a download source does, for the tests that install a complete package."""

from __future__ import annotations

import os
import shutil
import tomllib
from pathlib import Path

from aiohttp import web

NEXT = "99.0.0"


def current_version() -> str:
    project = Path(__file__).resolve().parents[1] / "pyproject.toml"
    return str(tomllib.loads(project.read_text(encoding="utf-8"))["project"]["version"])


def prepare(folder: Path) -> None:
    """Lays out the built files as v<version>, and the same package once more under a higher version to upgrade to."""
    built = Path(os.environ["PLATERELAY_TEST_DIST"])
    version = current_version()
    shutil.copytree(built, folder / f"v{version}")
    target = folder / f"v{NEXT}"
    target.mkdir()
    for file in built.iterdir():
        if file.suffix in (".sh", ".ps1"):
            text = file.read_text(encoding="utf-8").replace(f"'{version}'", f"'{NEXT}'")
            assert NEXT in text
            (target / file.name).write_text(text, encoding="utf-8", newline="\n")
        else:
            shutil.copy(file, target / file.name.replace(version, NEXT))


async def serve(folder: Path) -> tuple[web.AppRunner, str]:
    app = web.Application()
    app.add_routes([web.static("/", folder)])
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    return runner, f"http://127.0.0.1:{site._server.sockets[0].getsockname()[1]}"

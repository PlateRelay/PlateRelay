"""Installs a complete package on this computer, with the real systemd. Only for a throwaway machine, as root."""

from __future__ import annotations

import asyncio
import os
import shutil
import sys
from pathlib import Path

import pytest
import release_server
from fake_panel import ENROLL_TOKEN

pytestmark = pytest.mark.skipif("PLATERELAY_TEST_DIST" not in os.environ or sys.platform != "linux", reason="needs a built release")

pty = pytest.importorskip("pty", reason="uses a Unix terminal", exc_type=ImportError)

HOME = Path("/opt/platerelay/daemon")
COMMAND = "/usr/local/bin/platerelay"


async def shell(command: str, code: int = 0) -> str:
    process = await asyncio.create_subprocess_shell(command, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    out, _ = await asyncio.wait_for(process.communicate(), 90)
    assert process.returncode == code, out.decode()
    print(out.decode())
    return out.decode()


def answer_yes(*command: str) -> str:
    pid, terminal = pty.fork()
    if pid == 0:
        os.execvp(command[0], command)
    out = b""
    while True:
        try:
            chunk = os.read(terminal, 65536)
        except OSError:
            break
        if not chunk:
            break
        if b"[y/N]" in chunk:
            os.write(terminal, b"y\n")
        out += chunk
    _, status = os.waitpid(pid, 0)
    assert os.waitstatus_to_exitcode(status) == 0, out.decode()
    return out.decode()


async def test_install_upgrade_and_uninstall(panel, tmp_path, monkeypatch):
    assert not HOME.exists(), "a daemon is already installed here"
    monkeypatch.setenv("PLATERELAY_DEV_INSECURE", "1")  # the panel and the download source of this test have no certificate
    release_server.prepare(tmp_path / "release")
    runner, source = await release_server.serve(tmp_path / "release")
    version = release_server.current_version()
    await shell("systemctl set-environment PLATERELAY_DEV_INSECURE=1")
    try:
        out = await shell(
            f"curl -fsSL {source}/v{version}/install.sh | sh -s -- --source {source} --panel {panel.url} --token {ENROLL_TOKEN} --name 'Work shop'"
        )
        assert "The daemon is running and will start at boot." in out and "Name         Work shop" in out
        async with asyncio.timeout(20):
            while not panel.connections:
                await asyncio.sleep(0.1)
        await shell("systemctl is-active platerelay-daemon")
        await shell("systemctl is-enabled platerelay-daemon")
        assert (HOME / "data").owner() == "platerelay" and (HOME / "data").stat().st_mode & 0o777 == 0o700
        assert (HOME / "app").owner() == "root"
        assert f"connected, {panel.url}" in await shell(f"{COMMAND} status")
        assert "connected" in await shell(f"{COMMAND} logs")

        before = panel.connections
        out = await shell(f"{COMMAND} upgrade --version {release_server.NEXT}")
        assert f"Upgrading PlateRelay Daemon {version} to {release_server.NEXT}" in out and "Upgraded." in out
        async with asyncio.timeout(20):
            while panel.connections == before:
                await asyncio.sleep(0.1)

        out = await asyncio.to_thread(answer_yes, COMMAND, "uninstall", "--purge")
        assert "Local data deleted." in out
        assert not HOME.parent.exists() and not Path(COMMAND).exists() and shutil.which("platerelay") is None
        await shell("id platerelay", code=1)
        await shell("systemctl cat platerelay-daemon", code=1)
    finally:
        await runner.cleanup()

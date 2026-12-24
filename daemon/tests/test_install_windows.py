"""Installs a complete package on this computer, with the PowerShell that comes with Windows. Only for a throwaway machine."""

from __future__ import annotations

import asyncio
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import pytest
import release_server
from fake_panel import ENROLL_TOKEN

pytestmark = pytest.mark.skipif("PLATERELAY_TEST_DIST" not in os.environ or sys.platform != "win32", reason="needs a built release")


def powershell(command: str) -> tuple[int, str]:
    result = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command], stdin=subprocess.DEVNULL, capture_output=True, timeout=120)
    out = (result.stdout + result.stderr).decode("utf-8", "replace").replace("\r\n", "\n")
    print(out)
    return result.returncode, out


def in_console(command: str, answer: str) -> str:
    """Runs a command in a console of its own, types the answer and returns everything that was shown."""
    from winpty import PtyProcess

    process = PtyProcess.spawn(command, dimensions=(40, 120))
    out, answered = "", False
    while True:
        try:
            out += process.read()
        except EOFError:
            break
        if not answered and "[y/N]" in out:
            answered = True
            process.write(answer + "\r\n")
    print(out)
    return re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", out)


def daemons(home: Path) -> list[int]:
    found = powershell(f"Get-CimInstance Win32_Process | Where-Object {{ $_.ExecutablePath -like '{home}\\app*' }} | ForEach-Object {{ $_.ProcessId }}")[1]
    return [int(line) for line in found.split()]


def end(*pids: int) -> None:
    for pid in pids:
        subprocess.run(["taskkill", "/F", "/PID", str(pid)], check=True, capture_output=True)


def close_window(home: Path) -> None:
    """Ends the start.bat window and everything in it."""
    windows = powershell("Get-CimInstance Win32_Process -Filter \"Name='cmd.exe'\" | Where-Object { $_.CommandLine -like '*start.bat*' } | ForEach-Object { $_.ProcessId }")[1]
    for pid in windows.split():
        subprocess.run(["taskkill", "/F", "/T", "/PID", pid], capture_output=True)
    deadline = time.monotonic() + 10
    while daemons(home) and time.monotonic() < deadline:
        time.sleep(0.2)


async def reconnected(panel, before: int) -> None:
    async with asyncio.timeout(40):
        while panel.connections == before:
            await asyncio.sleep(0.1)


async def test_install_crash_upgrade_and_uninstall(panel, tmp_path, monkeypatch):
    home = Path(os.environ["LOCALAPPDATA"]) / "PlateRelay" / "daemon"
    assert not home.exists(), "a daemon is already installed here"
    monkeypatch.setenv("PLATERELAY_DEV_INSECURE", "1")  # the panel and the download source of this test have no certificate
    await asyncio.to_thread(release_server.prepare, tmp_path / "release")
    runner, source = await release_server.serve(tmp_path / "release")
    version = release_server.current_version()
    command = f'"{home}\\bin\\platerelay.cmd"'
    install = (
        f"& ([scriptblock]::Create((irm {source}/v{version}/install.ps1))) -Source {source} -Panel {panel.url} -Name 'Work shop' -Token {ENROLL_TOKEN} -AutoStart"
        "; exit $LASTEXITCODE"
    )
    shortcut = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs/Startup/PlateRelay Daemon.lnk"
    try:
        path_before = powershell("[Environment]::GetEnvironmentVariable('Path', 'User')")[1].strip()
        code, out = await asyncio.to_thread(powershell, install)
        assert code == 0 and "Name         Work shop\nFingerprint  " in out, out
        await reconnected(panel, 0)
        assert shortcut.exists() and (home / "start.bat").exists()
        assert str(home / "bin") in powershell("[Environment]::GetEnvironmentVariable('Path', 'User')")[1]
        assert f"connected, {panel.url}" in (await asyncio.to_thread(powershell, f"& {command} status"))[1]

        code, out = await asyncio.to_thread(powershell, install)
        assert code == 2 and "the daemon is running, not installed" in out

        before = panel.connections
        end(*daemons(home))
        await reconnected(panel, before)  # start.bat starts it again after a crash

        code, out = await asyncio.to_thread(powershell, f"& {command} upgrade --version {release_server.NEXT}; exit $LASTEXITCODE")
        assert code == 2 and "Close its window, then run the command again." in out
        await asyncio.to_thread(close_window, home)
        before = panel.connections
        code, out = await asyncio.to_thread(powershell, f"& {command} upgrade --version {release_server.NEXT}; exit $LASTEXITCODE")
        assert code == 0 and "Upgraded." in out, out
        await reconnected(panel, before)

        await asyncio.to_thread(close_window, home)
        out = await asyncio.to_thread(in_console, f"cmd /c {home}\\bin\\platerelay.cmd uninstall --purge", "y")
        assert "Local data deleted." in out and "cannot find" not in out
        assert not home.parent.exists() and not shortcut.exists()
        assert powershell("[Environment]::GetEnvironmentVariable('Path', 'User')")[1].strip().rstrip(";") == path_before.rstrip(";")
    finally:
        await asyncio.to_thread(close_window, home)
        await runner.cleanup()

"""The `platerelay` command, run as a separate process like a person or the service runs it."""

from __future__ import annotations

import asyncio
import json
import os
import signal
import sys
from pathlib import Path

import pytest
from fake_panel import ENROLL_TOKEN
from platerelay_daemon.link import DaemonKeys, KeyRejected

SRC = Path(__file__).resolve().parents[1] / "src"


class Command:
    def __init__(self, home: Path) -> None:
        self.home = home
        self.environment = {
            **{key: value for key, value in os.environ.items() if not key.startswith("PLATERELAY_")},
            "PYTHONPATH": str(SRC), "PLATERELAY_HOME": str(home), "PLATERELAY_DEV_INSECURE": "1",
        }

    async def start(self, *arguments: str) -> asyncio.subprocess.Process:
        return await asyncio.create_subprocess_exec(
            sys.executable, "-m", "platerelay_daemon", *arguments, env=self.environment,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE, stdin=asyncio.subprocess.DEVNULL,
        )

    async def __call__(self, *arguments: str) -> tuple[int, str, str]:
        process = await self.start(*arguments)
        out, err = await asyncio.wait_for(process.communicate(), 30)
        assert process.returncode is not None
        return process.returncode, out.decode().replace("\r\n", "\n"), err.decode().replace("\r\n", "\n")


@pytest.fixture
def command(tmp_path):
    return Command(tmp_path / "home")


@pytest.fixture
async def running(panel, sim, command):
    """A registered daemon with one connected printer."""
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    process = await command.start("run", "--panel", panel.url, "--token", ENROLL_TOKEN, "--name", "Workshop")
    await panel.wait_snapshot(printer_id, lambda item: item["connected"], timeout=20)
    yield process
    if process.returncode is None:
        process.kill()
        await process.wait()


async def test_help_and_version(command):
    code, out, err = await command()
    assert code == 0 and "Usage: platerelay <command> [options]" in out and not err
    assert (await command("--help"))[1] == out == (await command("-h"))[1]
    assert await command("--version") == (0, "PlateRelay Daemon 0.1.0\n", "")
    assert (await command("nonsense"))[0] == 2


async def test_status_without_a_daemon(command):
    code, out, err = await command("status")
    assert (code, out) == (1, "")
    assert err == "error: this daemon is not enrolled\nRun the install command shown in the panel.\n"
    assert not command.home.exists()  # looking leaves nothing behind


async def test_running_daemon_seen_from_outside(panel, sim, command, running):
    code, out, _ = await command("status")
    assert code == 0
    lines = out.splitlines()
    assert lines[0].startswith("Status       running, up ")
    assert lines[1] == f"Panel        connected, {panel.url}"
    assert lines[2:4] == ["Version      0.1.0", "Unsent       0 messages"]
    fingerprint = DaemonKeys.load_or_create(command.home / "data" / "keys" / "daemon.key").fingerprint()
    assert "".join("".join(line[13:].split()) for line in lines[4:8]) == fingerprint
    assert lines[-1].split() == ["X2D", "(simulated)", "SIM-0001", sim.address, "SIM-0001", "connected"]

    code, out, _ = await command("doctor")
    assert code == 0
    assert f"OK     X2D (simulated) SIM-0001 {sim.address}" in out
    assert "ERROR" not in out

    code, out, err = await command("run")
    assert code == 2 and not err
    entry = json.loads(out)
    assert (entry["level"], entry["msg"]) == ("ERROR", "already running")

    running.send_signal(signal.SIGTERM)
    out, err = await asyncio.wait_for(running.communicate(), 20)
    windows = sys.platform == "win32"  # there, this signal ends the process at once
    assert running.returncode == (1 if windows else 0) and not err
    entries = [json.loads(line) for line in out.decode().splitlines()]
    assert [entry["msg"] for entry in entries] == ["enrolled", "started", "connected", "connected"] + ([] if windows else ["stopped"])
    assert ENROLL_TOKEN not in out.decode()

    code, out, _ = await command("status")
    assert code == 1 and out.startswith("Status       not running\nStart with   ")


async def test_doctor_names_the_printer_that_cannot_be_reached(sim, command, running):
    port = sim.port
    await sim.stop()
    code, out, _ = await command("doctor")
    assert code == 1
    assert f"ERROR  X2D (simulated) SIM-0001 127.0.0.1:{port}, port {port} not reachable" in out
    assert "1 error" in out.splitlines()[-1]


async def test_a_mistake_in_the_config_file_stops_the_daemon(command):
    path = command.home / "config" / "config.toml"
    path.parent.mkdir(parents=True)
    path.write_text('max_concurrent_panel_downloads = "3"\n', encoding="utf-8")
    code, out, _ = await command("run")
    assert code == 2
    entry = json.loads(out)
    assert entry["msg"] == "not started, invalid config"
    assert entry["hint"].splitlines()[:4] == [
        f"File      {path}", "Key       max_concurrent_panel_downloads", 'Value     "3"', "Expected  integer from 1 to 100",
    ]


async def test_first_start_needs_an_address_and_a_token(command):
    assert (await command("run"))[::2] == (2, f"error: no panel address\nGive it with --panel, or as endpoint in {command.home / 'config' / 'config.toml'}.\n")
    code, _, err = await command("run", "--panel", "https://panel.example")
    assert code == 2 and err.startswith("error: this daemon is not enrolled\n")
    assert (await command("run", "--panel", "http://panel.example"))[2] == "error: the panel address must start with https://\n"


async def test_logs_reads_and_follows_the_file(command):
    path = command.home / "logs" / "daemon.log"
    path.parent.mkdir(parents=True)

    def line(message: str) -> str:
        return json.dumps({"time": "2026-12-24T21:37:12.345+09:00", "level": "INFO", "source": "panel", "msg": message}) + "\n"

    path.write_text(line("one") + line("two"), encoding="utf-8")
    assert await command("logs", "-n", "1") == (0, "2026-12-24 21:37:12 INFO  [panel] two\n", "")
    process = await command.start("logs", "--follow")
    assert process.stdout is not None
    try:
        assert (await process.stdout.readline()).rstrip().endswith(b"one")
        assert (await process.stdout.readline()).rstrip().endswith(b"two")
        with path.open("a", encoding="utf-8") as handle:
            handle.write(line("three"))
        assert (await asyncio.wait_for(process.stdout.readline(), 10)).rstrip().endswith(b"three")
        path.rename(path.with_name("daemon.log.1"))
        path.write_text(line("four"), encoding="utf-8")
        assert (await asyncio.wait_for(process.stdout.readline(), 10)).rstrip().endswith(b"four")
    finally:
        process.kill()
        await process.wait()


async def test_a_deleted_daemon_stops_for_good(panel, harness, monkeypatch):
    await harness.start()
    assert panel._socket is not None and harness._task is not None
    await panel._socket.close(code=4403)
    with pytest.raises(KeyRejected):
        await asyncio.wait_for(harness._task, 10)

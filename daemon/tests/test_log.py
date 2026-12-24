"""What the log looks like in a terminal and as JSON."""

from __future__ import annotations

import asyncio
import io
import json
import logging

import pytest
from platerelay_daemon import log
from platerelay_daemon.link import client
from platerelay_daemon.log import DAEMON, Log, Source


@pytest.fixture
def written():
    """Uses the real setup and puts the test runner's own handlers back afterwards."""
    root, ours = logging.getLogger(), logging.getLogger(log.ROOT)
    before = (root.handlers, root.level, ours.level)
    stream = io.StringIO()

    def start(level: str = "info", **options) -> io.StringIO:
        log.setup(level, stream=stream, **{"terminal": True, "color": False, **options})
        return stream

    yield start
    root.handlers = before[0]
    root.setLevel(before[1])
    ours.setLevel(before[2])


PRINTER = Source("bambu X2D 3DP-094-913", {"brand": "bambu", "serial": "31B0", "printerId": "0192"})


def test_a_line_in_the_terminal(written):
    stream = written()
    Log(PRINTER).info("printer reported a fault", reason="filament ran out", code=None)
    Log(PRINTER).warn("connection lost, retrying in 1s", ip="192.168.1.104", ids={"jobRef": "0193"})
    assert [line[20:] for line in stream.getvalue().splitlines()] == [
        'INFO  [bambu X2D 3DP-094-913] printer reported a fault reason="filament ran out"',
        "WARN  [bambu X2D 3DP-094-913] connection lost, retrying in 1s ip=192.168.1.104",
    ]


def test_the_same_line_as_json_has_the_identifiers(written):
    stream = written(terminal=False)
    Log(PRINTER).info("connected", ip="192.168.1.104", ids={"jobRef": "0193"})
    entry = json.loads(stream.getvalue())
    time = entry.pop("time")
    assert time[10] == "T" and time[-6] in "+-"
    assert entry == {
        "level": "INFO", "msg": "connected", "service": "daemon", "version": log.__version__, "source": "bambu X2D 3DP-094-913",
        "fields": {"ip": "192.168.1.104"}, "brand": "bambu", "serial": "31B0", "printerId": "0192", "jobRef": "0193",
    }


def test_secrets_are_masked_by_field_name(written):
    stream = written()
    Log(DAEMON).info("request", token="abc", access_code="def", ids={"accessCode": "ghi"})
    assert "token=*** access_code=***" in stream.getvalue()


def test_a_crash_is_one_line_in_the_terminal_and_keeps_its_stack_in_json(written, tmp_path):
    stream = written(log_file=tmp_path / "logs" / "daemon.log")
    try:
        raise OSError("disk full")
    except OSError as error:
        Log(DAEMON).error("crashed", exc=error)
    assert stream.getvalue()[20:] == 'ERROR [daemon] crashed error="OSError: disk full"\n'
    stored = json.loads((tmp_path / "logs" / "daemon.log").read_text(encoding="utf-8"))
    assert "test_log.py" in stored["err"]["stack"]


def test_names_from_outside_cannot_fake_a_line_or_send_terminal_codes(written):
    stream = written()
    Log(Source("bambu X2D bad\nname\x1b[2J")).info("connected", ip='a"b c')
    assert stream.getvalue()[20:] == 'INFO  [bambu X2D bad name [2J] connected ip="a\\"b c"\n'


def test_levels_follow_the_config(written):
    stream = written("warn")
    Log(DAEMON).info("hidden")
    Log(DAEMON).warn("shown")
    assert "hidden" not in stream.getvalue() and "shown" in stream.getvalue()


@pytest.mark.parametrize(("seconds", "text"), [(0, "0s"), (45.4, "45s"), (192, "3m12s"), (3600, "1h"), (273600, "3d4h"), (86460, "1d")])
def test_durations(seconds, text):
    assert log.duration(seconds) == text


async def test_a_job_from_start_to_end(panel, sim, harness, log_lines):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    await harness.start()
    snapshot = await panel.wait_snapshot(printer_id, lambda item: item["connected"])
    await panel.start_job(printer_id, panel.add_file(b"x" * 200_000), expected_run_seq=snapshot["runSeq"])
    await panel.wait_event("job.finished", timeout=15)
    source = "[sim X2D (simulated) SIM-0001]"
    assert log_lines.shown == [
        "INFO  [daemon] started version=0.1.0 drivers=sim",
        f"INFO  [panel] connected url={panel.url}",
        f"INFO  {source} connected ip={sim.address}",
        f"INFO  {source} job received",
        f"INFO  {source} file downloaded from panel size=0.2MB",
        f"INFO  {source} file uploaded to printer",
        f"INFO  {source} print started",
        f"INFO  {source} print finished",
    ]
    assert all(entry["printerId"] == printer_id for entry in log_lines.stored[2:])


async def test_the_name_is_known_before_the_printer_is_reached_again(panel, sim, harness, log_lines):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    await harness.start()
    await panel.wait_snapshot(printer_id, lambda item: item["connected"])
    await harness.kill()
    await sim.stop()
    before = len(log_lines.shown)
    await harness.start()
    await panel.wait_event("connection.down")
    lines = [line for line in log_lines.shown[before:] if "SIM-0001" in line]
    assert len(lines) == 1 and lines[0].startswith("WARN  [sim X2D (simulated) SIM-0001] connection failed, retrying in 1s ip=")


async def test_retries_for_the_same_reason_are_logged_once(panel, harness, log_lines, monkeypatch):
    monkeypatch.setattr(client.random, "uniform", lambda low, high: 0.05)
    await harness.start()
    panel.refusing = True
    await panel.drop_connection()
    await asyncio.sleep(1)
    panel.refusing = False
    async with asyncio.timeout(10):
        while not any("reconnected" in line for line in log_lines.shown):
            await asyncio.sleep(0.05)
    lines = [line for line in log_lines.shown if "[panel]" in line][1:]
    assert lines[0] == "WARN  [panel] connection lost, retrying in 1s"
    assert lines[1].startswith("WARN  [panel] connection closed by the panel, retrying in")
    assert lines[2].startswith("INFO  [panel] reconnected downtime=")
    assert len(lines) == 3

"""打印机访问码：面板交给 daemon，daemon 存在本机凭据文件里，面板不保存。"""

from __future__ import annotations

import json
import logging
import stat
import sys

import pytest

from platerelay_daemon.credentials import AccessCodes
from platerelay_daemon.registry import ADAPTERS
from platerelay_sim import SimConfig, SimPrinter, SimPrinterServer

CODE = "48151623"


def test_store_survives_restart_and_forgets(tmp_path):
    path = tmp_path / "access-codes.json"
    codes = AccessCodes(path)
    codes.put("p1", CODE)
    codes.put("p2", "other")
    assert AccessCodes(path).get("p1") == CODE

    codes.forget("p1")
    reloaded = AccessCodes(path)
    assert reloaded.get("p1") is None
    assert reloaded.get("p2") == "other"
    assert not path.with_name(path.name + ".tmp").exists()


@pytest.mark.skipif(sys.platform == "win32", reason="Windows 用系统数据保护接口，不看文件权限")
def test_store_file_is_private(tmp_path):
    path = tmp_path / "access-codes.json"
    AccessCodes(path).put("p1", CODE)
    assert stat.S_IMODE(path.stat().st_mode) == 0o600

    path.chmod(0o644)
    AccessCodes(path)
    assert stat.S_IMODE(path.stat().st_mode) == 0o600


def test_failed_write_keeps_the_old_code(tmp_path):
    path = tmp_path / "access-codes.json"
    codes = AccessCodes(path)
    codes.put("p1", CODE)
    path.with_name(path.name + ".tmp").mkdir()  # 临时文件的位置被占住，写不进去
    with pytest.raises(OSError):
        codes.put("p1", "new-code")
    assert codes.get("p1") == CODE
    assert AccessCodes(path).get("p1") == CODE


def test_store_from_another_platform_is_ignored(tmp_path):
    path = tmp_path / "access-codes.json"
    path.write_text(json.dumps({"version": 1, "protection": "elsewhere", "codes": {"p1": "eA=="}}), encoding="utf-8")
    assert AccessCodes(path).get("p1") is None


@pytest.fixture
async def locked_sim():
    """一台要访问码的模拟打印机。"""
    server = SimPrinterServer(SimPrinter(SimConfig(prepare_seconds=1.5, print_seconds=1.5, access_code=CODE)))
    await server.start()
    yield server
    await server.stop()


async def test_access_code_is_saved_before_ack_and_reconnects(panel, locked_sim, harness, caplog):
    caplog.set_level(logging.DEBUG)
    printer_id = panel.add_printer(locked_sim.address, locked_sim.printer.config.serial)
    daemon = await harness.start()
    assert panel.last_snapshot(printer_id) is None or not panel.last_snapshot(printer_id)["connected"]

    ack = await panel.send_access_code(printer_id, CODE)
    assert "rejected" not in ack
    assert daemon.access_codes.get(printer_id) == CODE
    await panel.wait_snapshot(printer_id, lambda item: item["connected"])

    # 访问码不进 SQLite、不进日志
    assert CODE.encode() not in (harness.data_dir / "daemon.sqlite").read_bytes()
    assert CODE not in caplog.text

    # 重启后用存下的访问码直接连上，不用重填
    await harness.kill()
    panel.received.clear()
    await harness.start()
    await panel.wait_snapshot(printer_id, lambda item: item["connected"])


async def test_save_failure_is_rejected_not_acked(panel, sim, harness):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    daemon = await harness.start()
    path = daemon.access_codes.path
    path.with_name(path.name + ".tmp").mkdir()

    ack = await panel.send_access_code(printer_id, CODE)
    assert ack["rejected"]["reason"] == "store_failed"
    # 管理员能看出是哪个文件、什么错误，但看不到访问码
    assert "IsADirectoryError" in ack["rejected"]["detail"] or "FileExistsError" in ack["rejected"]["detail"]
    assert "access-codes.json.tmp" in ack["rejected"]["detail"]
    assert CODE not in ack["rejected"]["detail"]
    assert daemon.access_codes.get(printer_id) is None


async def test_invalid_access_code_message_is_rejected(panel, sim, harness, caplog):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    await harness.start()
    caplog.set_level(logging.DEBUG)
    too_long = "S3CRET" * 20
    message_id = await panel.send("printer.access_code", {"printerId": printer_id, "accessCode": too_long})
    ack = await panel.wait_for(lambda: next((item for item in panel.acks if item["id"] == message_id), None))
    assert ack["rejected"]["reason"] == "invalid"
    assert ack["rejected"]["detail"].startswith("accessCode: ")
    assert "64" in ack["rejected"]["detail"]
    assert "S3CRET" not in ack["rejected"]["detail"]
    assert "S3CRET" not in caplog.text


async def test_unassigned_printer_forgets_its_access_code(panel, sim, harness):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    daemon = await harness.start()
    assert "rejected" not in await panel.send_access_code(printer_id, CODE)

    panel.printers.clear()
    await panel.send("printers.assign", {"printers": []})
    await panel.wait_for(lambda: daemon.access_codes.get(printer_id) is None)


async def test_missing_access_code_is_reported_until_provided(panel, locked_sim, harness, monkeypatch):
    # 真实品牌没有访问码就不连；借模拟打印机的适配器换个品牌名来测
    monkeypatch.setitem(ADAPTERS, "locked", ADAPTERS["sim"])
    printer_id = panel.add_printer(locked_sim.address, locked_sim.printer.config.serial, brand="locked")
    await harness.start()
    await panel.wait_event("connection.down", printerId=printer_id, data={"reason": "access_code_missing"})

    assert "rejected" not in await panel.send_access_code(printer_id, CODE)
    await panel.wait_snapshot(printer_id, lambda item: item["connected"])

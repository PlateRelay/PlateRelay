"""带热端挂架的打印机（模拟的 H2C）：快照里的热端、挂架、校准项，查热端方案，开打时带上热端和校准项。"""

from __future__ import annotations

import pytest_asyncio

from platerelay_daemon.adapters.sim.state_map import map_snapshot
from platerelay_sim import SimConfig, SimPrinter, SimPrinterServer

CONTENT = b"fake 3mf content " * 1024

GROUPS = [
    {"group": 0, "extruder": 2, "diameterMm": 0.4, "flow": "STANDARD"},
    {"group": 1, "extruder": 2, "diameterMm": 0.4, "flow": "HIGH"},
    {"group": 2, "extruder": 1, "diameterMm": 0.4, "flow": "STANDARD"},
]
FILAMENTS = [
    {"sliceSlot": 1, "groups": [0], "unit": 1, "slot": 0},
    {"sliceSlot": 2, "groups": [1], "unit": 1, "slot": 1},
    {"sliceSlot": 3, "groups": [2], "unit": 0, "slot": 0},
]


@pytest_asyncio.fixture
async def h2c():
    server = SimPrinterServer(SimPrinter(SimConfig(model_id="O1C2", prepare_seconds=1.5, print_seconds=1.5, speed=4)))
    await server.start()
    yield server
    await server.stop()


async def connect(panel, sim, harness):
    printer_id = panel.add_printer(sim.address, sim.printer.config.serial)
    await harness.start()
    snapshot = await panel.wait_snapshot(printer_id, lambda item: item["connected"])
    return printer_id, snapshot


def test_flow_and_material_use_the_protocol_values() -> None:
    printer = SimPrinter()
    snapshot = map_snapshot(printer.status(), printer.info())
    assert {(nozzle.extruder, nozzle.flow, nozzle.material) for nozzle in snapshot.nozzles} == {(1, "STANDARD", "HARDENED"), (2, "STANDARD", "HARDENED")}
    assert snapshot.hotend_rack is None


async def test_snapshot_reports_rack_switch_and_print_options(panel, h2c, harness):
    printer_id, snapshot = await connect(panel, h2c, harness)
    assert snapshot["modelId"] == "O1C2"
    # 读挂架上的热端。开机那次读取可能在连上之前就读完了，所以这里让它重新读一遍
    h2c.printer.operator_rack_reads()
    reading = await panel.wait_snapshot(printer_id, lambda item: item.get("hotendRack", {}).get("status") == "READING")
    assert reading["hotendRack"]["reading"]["total"] == 6
    idle = await panel.wait_snapshot(printer_id, lambda item: item.get("hotendRack", {}).get("status") == "IDLE")
    rack = idle["hotendRack"]
    assert rack["calibrated"] is True and "reading" not in rack
    assert [hotend["label"] for hotend in rack["hotends"]] == ["L", "R", "1", "2", "3", "4", "5", "6"]
    assert rack["hotends"][3] == {"label": "2", "place": "RACK", "extruder": 2, "empty": False, "diameterMm": 0.4, "flow": "HIGH", "material": "HARDENED", "wear": 0.0, "reliable": True}
    assert rack["hotends"][6] == {"label": "5", "place": "RACK", "extruder": 2, "empty": True}
    assert rack["hotends"][1]["residuePresetId"] == "GFA00" and rack["hotends"][1]["residueColour"] == "#FFFFFF"
    assert idle["filamentSwitch"] == {"installed": False, "ready": False}
    assert idle["printOptions"] == {"bedLeveling": ["AUTO", "ON", "OFF"], "flowCalibration": ["AUTO", "ON", "OFF"], "nozzleOffsetCalibration": ["AUTO", "ON", "OFF"]}
    assert [(unit["unit"], unit["kind"], unit["extruders"]) for unit in idle["amsUnits"]] == [(0, "AMS 2 Pro", [1]), (1, "AMS 2 Pro", [2])]
    tray = next(item for item in idle["trays"] if (item["unit"], item["slot"]) == (0, 0))
    assert (tray["presetId"], tray["settingId"]) == ("GFA00", "GFSA00_02")


async def test_hotend_plan_returns_the_printers_answer(panel, h2c, harness):
    printer_id, _ = await connect(panel, h2c, harness)
    await panel.wait_snapshot(printer_id, lambda item: item.get("hotendRack", {}).get("status") == "IDLE")
    command_id = await panel.command(printer_id, "hotend.plan", {"groups": GROUPS, "filaments": FILAMENTS, "sequence": [1, 2, 3], "flowCalibration": "AUTO"})
    result = await panel.wait_result(command_id, "DONE")
    assert result["data"] == {"version": 1, "mapping": {"0": "R", "1": "2", "2": "L"}}


async def test_hotend_plan_refusal_carries_the_printers_reason(panel, h2c, harness):
    printer_id, _ = await connect(panel, h2c, harness)
    # 挂架还在读热端：打印机不回方案。开机那次读取可能在连上之前就读完了，所以这里让它重新读一遍
    h2c.printer.operator_rack_reads()
    command_id = await panel.command(printer_id, "hotend.plan", {"groups": GROUPS, "filaments": FILAMENTS, "sequence": [1, 2, 3]})
    result = await panel.wait_result(command_id, "FAILED")
    assert (result["code"], result["message"]) == ("DEVICE_REJECTED", "The hotend rack is busy.")


async def test_printer_without_a_rack_is_not_asked(panel, sim, harness):
    printer_id, _ = await connect(panel, sim, harness)
    command_id = await panel.command(printer_id, "hotend.plan", {"groups": GROUPS, "filaments": FILAMENTS, "sequence": [1, 2, 3]})
    result = await panel.wait_result(command_id, "REJECTED")
    assert result["code"] == "UNSUPPORTED_COMMAND"


async def test_start_sends_hotends_and_print_options(panel, h2c, harness):
    printer_id, _ = await connect(panel, h2c, harness)
    snapshot = await panel.wait_snapshot(printer_id, lambda item: item.get("hotendRack", {}).get("status") == "IDLE")
    await panel.start_job(
        printer_id, panel.add_file(CONTENT), expected_run_seq=snapshot["runSeq"],
        mapping=[
            {"sliceSlot": 1, "extruder": 2, "unit": 1, "slot": 0, "hotend": "R"},
            {"sliceSlot": 2, "extruder": 2, "unit": 1, "slot": 1, "hotend": "2"},
            {"sliceSlot": 3, "extruder": 1, "unit": 0, "slot": 0, "hotend": "L"},
        ],
        print_options={"bedLeveling": "AUTO", "flowCalibration": "OFF"},
    )
    run = await panel.wait_for(lambda: h2c.printer._run)
    assert run.task.startswith("pr-")
    assert [(item["filament"], item.get("hotend")) for item in run.slots] == [(1, "head_right"), (2, "dock2"), (3, "head_left")]
    assert run.calibrations == {"bed_level": "auto", "flow": "off"}

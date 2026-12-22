"""哪些机型算支持：适配器自带的数据，加上本机覆盖文件。"""

from __future__ import annotations

import asyncio
import json

import pytest

from platerelay_daemon.models import OVERRIDES_FILE, ModelCatalog
from platerelay_daemon.registry import ADAPTERS
from platerelay_sim import SimConfig, SimPrinter, SimPrinterServer


def write_overrides(config_dir, content) -> None:
    config_dir.mkdir(parents=True, exist_ok=True)
    (config_dir / OVERRIDES_FILE).write_text(content if isinstance(content, str) else json.dumps(content), encoding="utf-8")


def test_override_changes_one_field_and_adds_a_model(tmp_path):
    write_overrides(tmp_path, {"sim": {"N6": {"skipParts": False}, "X9": {"modelName": "X9 (new)"}}})
    catalog = ModelCatalog(ADAPTERS, tmp_path / OVERRIDES_FILE)
    n6 = catalog.find("sim", "N6")
    assert n6 is not None and not n6.skip_parts and n6.model_name == "X2D (simulated)" and n6.controls
    added = catalog.find("sim", "X9")
    # 新机型没写控制命令，就一条都不放行
    assert added is not None and added.controls == ()
    assert {model.model_id for model in catalog.models("sim")} == {"N6", "O1C2", "X9"}
    assert catalog.find("sim", "nope") is None
    assert catalog.find("other", "N6") is None


@pytest.mark.parametrize("content", [
    "{not json",
    [],
    {"other": {}},
    {"sim": {"X9": {}, "N6": {"skipPart": True}}},
    {"sim": {"X9": {}, "N6": {"controls": [{"action": "light.set"}]}}},
])
def test_broken_override_is_ignored_as_a_whole(tmp_path, content):
    write_overrides(tmp_path, content)
    catalog = ModelCatalog(ADAPTERS, tmp_path / OVERRIDES_FILE)
    assert catalog.find("sim", "X9") is None
    n6 = catalog.find("sim", "N6")
    assert n6 is not None and n6.skip_parts


@pytest.fixture
async def unknown_model_sim():
    server = SimPrinterServer(SimPrinter(SimConfig(model_id="X9")))
    await server.start()
    yield server
    await server.stop()


async def test_unsupported_model_goes_offline_and_stays_there(panel, unknown_model_sim, harness):
    printer_id = panel.add_printer(unknown_model_sim.address, unknown_model_sim.printer.config.serial)
    daemon = await harness.start()
    event = await panel.wait_event("connection.down", printerId=printer_id)
    assert event["data"] == {"reason": "UNSUPPORTED_MODEL"}
    assert daemon.workers[printer_id].session is None
    await asyncio.sleep(1.5)  # 平常断线半秒后就会重连
    assert len(panel.events("connection.down")) == 1
    assert not panel.events("connection.up")
    assert not panel.last_snapshot(printer_id)["connected"]


async def test_model_added_by_override_connects(panel, unknown_model_sim, harness):
    write_overrides(harness.data_dir / "config", {"sim": {"X9": {"modelName": "X9 (new)"}}})
    printer_id = panel.add_printer(unknown_model_sim.address, unknown_model_sim.printer.config.serial)
    await harness.start()
    await panel.wait_snapshot(printer_id, lambda item: item["connected"])
    assert not panel.events("connection.down")

"""带热端挂架的拓竹打印机：查热端方案的请求和回答，以及开打时带的热端和校准项。"""

from __future__ import annotations

import pytest

from platerelay_daemon.adapter_api import (
    HotendPlanRequest,
    MachineFaultError,
    NozzleGroup,
    PlanFilament,
    SlotMapping,
)
from platerelay_daemon.adapters.bambu import hotend_plan as plan
from platerelay_daemon.adapters.bambu.read_only import is_read_only_request, merge_into


def request() -> HotendPlanRequest:
    return HotendPlanRequest(
        groups=(NozzleGroup(0, 2, 0.4, "STANDARD"), NozzleGroup(1, 2, 0.4, "TPU_HIGH"), NozzleGroup(2, 1, 0.4, "HIGH")),
        filaments=(PlanFilament(1, (0,), 0, 0), PlanFilament(2, (1,), 0, 1), PlanFilament(3, (2,), 1, 0)),
        sequence=(1, 2, 3),
    )


def test_request_asks_by_nozzle_group() -> None:
    body = plan.build_request(request(), "123")
    assert body == {"print": {
        "command": "get_auto_nozzle_mapping",
        "sequence_id": "123",
        "version": 1,
        "group_info": [
            {"id": 0, "ext": 2, "dia": 0.4, "vol": "Standard"},
            {"id": 1, "ext": 2, "dia": 0.4, "vol": "TPU Flow"},
            {"id": 2, "ext": 1, "dia": 0.4, "vol": "High Flow"},
        ],
    }}
    # 只是一次查询，只读保护放行
    assert is_read_only_request(body)


def test_reply_by_group_becomes_hotend_labels() -> None:
    result = plan.parse_reply({"command": "get_auto_nozzle_mapping", "result": "success", "version": 1, "mapping": [0x12, 0, 1]})
    assert (result.version, result.mapping) == (1, {0: "3", 1: "R", 2: "L"})


def test_reply_by_filament_counts_slots_from_one() -> None:
    result = plan.parse_reply({"result": "success", "mapping": [0x10, 255]})
    assert (result.version, result.mapping) == (0, {1: "1"})


def test_target_of_a_hotend_swap_counts_as_the_right_toolhead() -> None:
    result = plan.parse_reply({"result": "success", "version": 1, "mapping": [0x11]}, replacing=0x11)
    assert result.mapping == {0: "R"}


def test_printer_refusal_is_passed_on() -> None:
    with pytest.raises(MachineFaultError, match="rack is moving"):
        plan.parse_reply({"result": "failed", "reason": "rack is moving"})
    with pytest.raises(MachineFaultError, match="errno 7"):
        plan.parse_reply({"result": "fail", "errno": 7})
    with pytest.raises(MachineFaultError):
        plan.parse_reply({"result": "success", "mapping": []})


def test_print_command_carries_the_hotends_in_the_printers_order() -> None:
    slots = (SlotMapping(1, 2, 0, 0, "3"), SlotMapping(2, 2, 0, 1, "R"), SlotMapping(3, 1, 1, 0, "L"))
    groups = {item.slice_slot: item.groups for item in request().filaments}
    assert plan.nozzle_mapping(slots, groups) == [0x12, 0, 1]
    # 不知道分组时按切片耗材排
    assert plan.nozzle_mapping(slots, None) == [0x12, 0, 1]
    assert plan.nozzle_mapping((SlotMapping(2, 2, 0, 1, "1"),), None) == [-1, 0x10]
    assert plan.nozzle_mapping((SlotMapping(1, 1, 0, 0),), None) is None


def test_print_options_become_print_command_fields() -> None:
    assert plan.print_option_fields({"bedLeveling": "auto", "flowCalibration": "on", "nozzleOffsetCalibration": "off"}) == {
        "auto_bed_leveling": 2,
        "auto_flow_cali": 1,
        "auto_offset_cali": 0,
        "bed_leveling": False,
        "flow_cali": True,
    }


def test_incremental_reports_merge_into_the_full_one() -> None:
    full = {"device": {"nozzle": {"state": 0, "info": [1]}, "holder": {"stat": 0}}, "aux": "0"}
    merge_into(full, {"device": {"holder": {"stat": 12}}})
    assert full == {"device": {"nozzle": {"state": 0, "info": [1]}, "holder": {"stat": 12}}, "aux": "0"}

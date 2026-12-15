"""带 AB 热端挂架的拓竹打印机（H2C）的热端方案，照 Bambu Studio 的 DevMappingNozzle。

- 查方案：发 print.get_auto_nozzle_mapping（只读，打印机只回答，不动作）。按逻辑喷嘴分组问（version 1）：
  每组给编号、挤出机、口径和流量，打印机回 mapping，下标是分组编号，值是热端位置。
- 热端位置：0 是主挤出机（右）工具头上的热端，1 是副挤出机（左）工具头，0x10 起是挂架 1–6 位。
  打印机正在换热端时，报文里的 tar_id 是要换上的那个位置，Studio 把它当作右工具头。
- 开打：project_file 里带 nozzle_mapping（打印机给的方案，可以改），以及各校准项。
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from platerelay_daemon.adapter_api import (
    HotendPlan,
    HotendPlanRequest,
    MachineFaultError,
    SlotMapping,
)

from .device_parse import DEPUTY_EXTRUDER, MAIN_EXTRUDER, RACK_POSITION_BASE, RACK_SIZE

COMMAND = "get_auto_nozzle_mapping"
VERSION_BY_GROUP = 1
VERSION_BY_FILAMENT = 0

# 分组流量 → 请求里的写法（Studio 对 TPU 高流量写的是 "TPU Flow"）
FLOW_NAMES = {"STANDARD": "Standard", "HIGH": "High Flow", "TPU_HIGH": "TPU Flow", "E3D_HIGH": "E3D High Flow"}

# 校准项取值 → 打印指令里的整数（Studio 的 PrintOption::getValueInt）
OPTION_CODES = {"OFF": 0, "ON": 1, "AUTO": 2}


def build_request(request: HotendPlanRequest, sequence_id: str) -> dict[str, Any]:
    groups = []
    seen: set[int] = set()
    for group in request.groups:
        if group.group in seen:
            continue
        seen.add(group.group)
        if group.flow not in FLOW_NAMES:
            raise ValueError(f"unknown nozzle flow: {group.flow}")
        groups.append({"id": group.group, "ext": group.extruder, "dia": group.diameter_mm, "vol": FLOW_NAMES[group.flow]})
    return {
        "print": {
            "command": COMMAND,
            "sequence_id": sequence_id,
            "version": VERSION_BY_GROUP,
            "group_info": groups,
        }
    }


def position_label(position: int, replacing: int | None = None, dual: bool = True) -> str | None:
    """热端位置 → 热端写法（L、R 或挂架位号）。不认识的位置返回 None。"""
    if replacing is not None and position == replacing:
        return "R"
    if position == MAIN_EXTRUDER:
        return "R"
    if position == DEPUTY_EXTRUDER and dual:
        return "L"
    index = position - RACK_POSITION_BASE
    if 0 <= index < RACK_SIZE:
        return str(index + 1)
    return None


def label_position(label: str, replacing: int | None = None) -> int:
    """热端写法 → 热端位置，开打时用。"""
    if label == "R":
        return replacing if replacing is not None else MAIN_EXTRUDER
    if label == "L":
        return DEPUTY_EXTRUDER
    index = int(label) - 1
    if not 0 <= index < RACK_SIZE:
        raise ValueError(f"unknown hotend: {label}")
    return RACK_POSITION_BASE + index


def parse_reply(reply: Mapping[str, Any], replacing: int | None = None, dual: bool = True) -> HotendPlan:
    """打印机的回答 → 方案。打印机说算不出来时抛 MachineFaultError，带它给的原因。"""
    result = str(reply.get("result", ""))
    if result in ("fail", "failed"):
        reason = reply.get("reason") or reply.get("detail")
        if not reason:
            reason = f"errno {reply.get('errno')}" if reply.get("errno") is not None else result
        raise MachineFaultError(str(reason))
    version = reply.get("version", VERSION_BY_FILAMENT)
    try:
        version = int(version)
    except (TypeError, ValueError):
        version = VERSION_BY_FILAMENT
    raw = reply.get("mapping")
    if not isinstance(raw, list) or not raw:
        raise MachineFaultError(str(reply.get("reason") or "empty table"))
    mapping: dict[int, str] = {}
    for index, position in enumerate(raw):
        if not isinstance(position, int):
            continue
        label = position_label(position, replacing, dual)
        if label is None:
            continue
        # version 1 按分组编号；version 0 按切片耗材（从 0 数），协议的耗材槽从 1 数
        mapping[index if version == VERSION_BY_GROUP else index + 1] = label
    if not mapping:
        raise MachineFaultError(str(reply.get("reason") or "empty table"))
    return HotendPlan(version=version, mapping=mapping)


def nozzle_mapping(
    slots: tuple[SlotMapping, ...],
    groups_of_slot: Mapping[int, tuple[int, ...]] | None,
    replacing: int | None = None,
) -> list[int] | None:
    """开打时的 nozzle_mapping：照打印机回方案时的写法，按分组编号排；不知道分组时按切片耗材排。

    groups_of_slot 是查方案时各耗材槽所在的分组。没有一个耗材带热端时返回 None（不带这个字段）。
    """
    chosen = [item for item in slots if item.hotend is not None]
    if not chosen:
        return None
    by_index: dict[int, int] = {}
    for item in chosen:
        assert item.hotend is not None
        position = label_position(item.hotend, replacing)
        groups = groups_of_slot.get(item.slice_slot) if groups_of_slot is not None else None
        if groups:
            for group in groups:
                by_index[group] = position
        else:
            by_index[item.slice_slot - 1] = position
    size = max(by_index) + 1
    return [by_index.get(index, -1) for index in range(size)]


def print_option_fields(options: Mapping[str, str]) -> dict[str, Any]:
    """开打前校准项 → project_file 里的字段。

    auto_* 是 Studio 发打印时带的三项整数；bed_leveling / flow_cali 是老固件认的开关。
    打印插件把这些参数写成报文的那一步没有开源，字段名照 Studio 的打印参数和社区整理的报文，接真机前要再核对。
    """
    fields: dict[str, Any] = {}
    names = {"bedLeveling": "auto_bed_leveling", "flowCalibration": "auto_flow_cali", "nozzleOffsetCalibration": "auto_offset_cali"}
    for option, field in names.items():
        if option in options:
            fields[field] = OPTION_CODES[options[option]]
    if "bedLeveling" in options:
        fields["bed_leveling"] = options["bedLeveling"] == "ON"
    if "flowCalibration" in options:
        fields["flow_cali"] = options["flowCalibration"] == "ON"
    return fields

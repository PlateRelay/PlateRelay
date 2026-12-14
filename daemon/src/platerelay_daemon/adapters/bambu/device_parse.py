"""拓竹打印机报文里的硬件信息：喷嘴、热端挂架、耗材变轨器、AMS 单元接法、开打前校准项。

解析规则照 Bambu Studio（src/slic3r/GUI/DeviceCore 下的 DevNozzleSystem、DevNozzleRack、DevFilaSwitch、
DevFilaSystem、DevConfig，以及 SelectMachine 里校准项的取舍）。输入是合并后的 MQTT `print` 报文。

打印机自己给挤出机编号：0 是主挤出机（双挤出机时在右边），1 是副挤出机（左边）。协议里的挤出机按切片的
写法从 1 数起，双挤出机时左边是 1、右边是 2，这里统一换算。
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from platerelay_daemon.adapter_api import (
    AmsUnit,
    FilamentSwitch,
    Hotend,
    HotendRack,
    Nozzle,
)

MAIN_EXTRUDER = 0
DEPUTY_EXTRUDER = 1
RACK_POSITION_BASE = 0x10
RACK_SIZE = 6  # AB 热端挂架固定 6 位

# 热端类型码形如 "HS01-0.4"：第 1 位 H 表示热端，第 2 位是流量，第 3–4 位是喷嘴材质，"-" 后是口径。
# TPU285（T）协议里没有对应值，读到就不报流量。
FLOW_CODES = {"S": "STANDARD", "A": "STANDARD", "X": "STANDARD", "H": "HIGH", "E": "HIGH", "U": "TPU_HIGH", "B": "E3D_HIGH"}
MATERIAL_CODES = {"00": "STAINLESS", "01": "HARDENED", "05": "TUNGSTEN_CARBIDE"}
# 老固件直接报材质名
MATERIAL_NAMES = {"stainless_steel": "STAINLESS", "hardened_steel": "HARDENED", "tungsten_carbide": "TUNGSTEN_CARBIDE"}

# 挂架状态码：0 空闲，12 在读热端信息，1–11 在搬运或换热端；其余说不清，当出错
RACK_IDLE = 0
RACK_READING = 12
RACK_STATUS_END = 13

# AMS 单元类型（info 第 0–3 位）
AMS_KINDS = {1: "AMS", 2: "AMS_LITE", 3: "AMS_2_PRO", 4: "AMS_HT"}


def flag_bits(value: Any, start: int, count: int = 1) -> int | None:
    """取一个数的第 start 位起的 count 位。字符串按十六进制读，和 Studio 一样。读不了返回 None。"""
    try:
        number = int(value, 16) if isinstance(value, str) else int(value)
    except (TypeError, ValueError):
        return None
    return (number >> start) & ((1 << count) - 1)


def parse_type_code(code: str | None) -> dict[str, Any]:
    """热端类型码 → 是不是热端、流量、材质、口径。读不到的项不出现。"""
    if not code or code == "N/A":
        return {"hotend": code == "N/A"}
    if code in MATERIAL_NAMES:
        return {"hotend": True, "material": MATERIAL_NAMES[code]}
    if len(code) < 4 or code[0] != "H":
        # C 切刀、L 激光、F 风扇等不是热端
        return {"hotend": False}
    result: dict[str, Any] = {"hotend": True}
    if code[1] in FLOW_CODES:
        result["flow"] = FLOW_CODES[code[1]]
    if code[2:4] in MATERIAL_CODES:
        result["material"] = MATERIAL_CODES[code[2:4]]
    if "-" in code:
        try:
            diameter = round(float(code.split("-", 1)[1]) * 10) / 10
        except ValueError:
            diameter = 0.0
        if diameter > 0:
            result["diameter"] = diameter
    return result


def to_extruder(device_extruder: int, dual: bool) -> int:
    """打印机的挤出机编号 → 协议的编号。"""
    if not dual:
        return 1
    return 1 if device_extruder == DEPUTY_EXTRUDER else 2


def _colour(raw: Any) -> str | None:
    if not isinstance(raw, str) or len(raw) < 6:
        return None
    return f"#{raw[:6].upper()}"


def _diameter(raw: Mapping[str, Any], parsed: dict[str, Any]) -> float | None:
    value = raw.get("diameter")
    try:
        diameter = float(value) if value is not None else 0.0
    except (TypeError, ValueError):
        diameter = 0.0
    if diameter > 0:
        return round(diameter * 100) / 100
    return parsed.get("diameter")


class _Entry:
    """device.nozzle.info 里的一项。"""

    def __init__(self, raw: Mapping[str, Any], exist_bits: int | None) -> None:
        raw_id = int(raw.get("id", 0))
        self.raw = raw
        self.id = raw_id & 0xF
        self.on_rack = ((raw_id >> 4) & 0xF) == 1
        self.position = int(raw["addr_id"]) + RACK_POSITION_BASE if "addr_id" in raw else (raw_id if self.on_rack else self.id)
        self.exists = True if exist_bits is None else bool((exist_bits >> raw_id) & 1)
        self.parsed = parse_type_code(raw.get("type"))
        self.stat = raw.get("stat")

    @property
    def rack_index(self) -> int:
        return self.position - RACK_POSITION_BASE

    def details(self) -> dict[str, Any]:
        """喷嘴和热端共有的信息。"""
        parsed = self.parsed
        details: dict[str, Any] = {
            "diameter_mm": _diameter(self.raw, parsed),
            "flow": parsed.get("flow"),
            "material": parsed.get("material"),
        }
        wear = self.raw.get("wear")
        if isinstance(wear, (int, float)):
            details["wear"] = float(wear)
        if isinstance(self.stat, int):
            # stat 第 0 位为 0 表示打印机认为这份信息可靠
            details["reliable"] = self.exists and (self.stat & 1) == 0
        fila_id = self.raw.get("fila_id")
        if isinstance(fila_id, str) and fila_id:
            details["residue_preset_id"] = fila_id
        colour = _colour(self.raw.get("color_m"))
        if colour is not None:
            details["residue_colour"] = colour
        return details


def _entries(print_msg: Mapping[str, Any]) -> list[_Entry] | None:
    nozzle = (print_msg.get("device") or {}).get("nozzle")
    if not isinstance(nozzle, Mapping) or not isinstance(nozzle.get("info"), list):
        return None
    exist_bits = nozzle.get("exist") if isinstance(nozzle.get("exist"), int) else None
    return [_Entry(item, exist_bits) for item in nozzle["info"] if isinstance(item, Mapping) and "id" in item]


def _has_ab_rack(print_msg: Mapping[str, Any]) -> bool:
    holder = (print_msg.get("device") or {}).get("holder")
    if not isinstance(holder, Mapping):
        return False
    if "info2" in holder:
        # info2 第 1–4 位是挂架类型，0 是 AB 挂架；其他是直连挂架，暂不上报
        return flag_bits(holder["info2"], 1, 4) == 0
    return "info" in holder


def is_dual(print_msg: Mapping[str, Any]) -> bool:
    entries = _entries(print_msg)
    if entries is not None:
        return any(not entry.on_rack and entry.id == DEPUTY_EXTRUDER for entry in entries)
    extruders = ((print_msg.get("device") or {}).get("extruder") or {}).get("info")
    return isinstance(extruders, list) and len(extruders) >= 2


def parse_nozzles(print_msg: Mapping[str, Any]) -> tuple[Nozzle, ...]:
    """装在挤出机上的喷嘴。新协议看 device.nozzle，老固件看顶层的 nozzle_type / nozzle_diameter。"""
    entries = _entries(print_msg)
    dual = is_dual(print_msg)
    nozzles = []
    if entries is not None:
        for entry in sorted((item for item in entries if not item.on_rack), key=lambda item: to_extruder(item.id, dual)):
            if not entry.exists or not entry.parsed.get("hotend"):
                continue
            details = entry.details()
            diameter = details.pop("diameter_mm")
            if diameter is None:
                continue
            nozzles.append(Nozzle(extruder=to_extruder(entry.id, dual), diameter_mm=diameter, **{key: value for key, value in details.items() if value is not None}))
        return tuple(nozzles)

    diameter_raw = print_msg.get("nozzle_diameter")
    try:
        diameter = round(float(diameter_raw) * 10) / 10 if diameter_raw is not None else 0.0
    except (TypeError, ValueError):
        diameter = 0.0
    if diameter <= 0:
        return ()
    parsed = parse_type_code(print_msg.get("nozzle_type"))
    flow = parsed.get("flow", "STANDARD")
    e3d = print_msg.get("flag3")
    if isinstance(e3d, int):
        # 只有 P 系列报：第 0 位为 1 表示装的是 E3D 高流量喷嘴
        flow = "HIGH" if e3d & 1 else "STANDARD"
    return (Nozzle(extruder=1, diameter_mm=diameter, flow=flow, material=parsed.get("material")),)


def parse_rack(print_msg: Mapping[str, Any]) -> HotendRack | None:
    """AB 热端挂架（H2C）：状态、读取进度、是否完成初始化，以及挂架各位和工具头上的热端。没有挂架返回 None。"""
    if not _has_ab_rack(print_msg):
        return None
    device = print_msg.get("device") or {}
    holder = device.get("holder") or {}
    nozzle = device.get("nozzle") or {}
    entries = _entries(print_msg) or []
    dual = is_dual(print_msg)

    state_bits = nozzle.get("state")
    refreshing = flag_bits(state_bits, 0, 4) == 1 if isinstance(state_bits, int) else False
    reading_count = flag_bits(state_bits, 4, 4) if isinstance(state_bits, int) else 0
    reading_index = flag_bits(state_bits, 8, 4) if isinstance(state_bits, int) else 0

    raw_status = holder.get("stat")
    if not isinstance(raw_status, int) or raw_status < 0 or raw_status >= RACK_STATUS_END:
        status = "ERROR"
    elif raw_status == RACK_READING or refreshing:
        status = "READING"
    elif raw_status == RACK_IDLE:
        status = "IDLE"
    else:
        status = "MOVING"

    reading = None
    if status == "READING" and reading_count:
        # 打印机报的序号从 0 数（Studio 原样显示）；协议从 1 数
        reading = (min(reading_count, (reading_index or 0) + 1), reading_count)

    if "info2" in holder:
        calibrated = flag_bits(holder["info2"], 0, 1) == 1
    else:
        calibrated = holder.get("info") == 1

    hotends: list[Hotend] = []
    for entry in sorted((item for item in entries if not item.on_rack), key=lambda item: to_extruder(item.id, dual)):
        extruder = to_extruder(entry.id, dual)
        label = "L" if dual and entry.id == DEPUTY_EXTRUDER else "R"
        hotends.append(_hotend(entry, label, "TOOLHEAD", extruder))
    rack_entries = {entry.rack_index: entry for entry in entries if entry.on_rack}
    main = to_extruder(MAIN_EXTRUDER, dual)
    for index in range(RACK_SIZE):
        entry = rack_entries.get(index)
        if entry is None:
            hotends.append(Hotend(label=str(index + 1), place="RACK", extruder=main, empty=True))
        else:
            hotends.append(_hotend(entry, str(index + 1), "RACK", main))

    return HotendRack(status=status, calibrated=calibrated, hotends=tuple(hotends), reading=reading)  # type: ignore[arg-type]


def _hotend(entry: _Entry, label: str, place: str, extruder: int) -> Hotend:
    if not entry.exists or not entry.parsed.get("hotend"):
        return Hotend(label=label, place=place, extruder=extruder, empty=True)  # type: ignore[arg-type]
    details = {key: value for key, value in entry.details().items() if value is not None}
    return Hotend(label=label, place=place, extruder=extruder, empty=False, **details)  # type: ignore[arg-type]


def parse_filament_switch(print_msg: Mapping[str, Any]) -> FilamentSwitch | None:
    """耗材变轨器。aux 第 29 位是装没装；装了且每个 AMS 单元都读到了接法才算就绪。报文里没有 aux 就不报。"""
    if "aux" not in print_msg:
        return None
    installed = flag_bits(print_msg["aux"], 29) == 1
    if not installed:
        return FilamentSwitch(installed=False, ready=False)
    units = _ams_list(print_msg)
    ready = bool(units) and all(_switch_input(unit) is not None for unit in units)
    return FilamentSwitch(installed=True, ready=ready)


def _ams_list(print_msg: Mapping[str, Any]) -> list[Mapping[str, Any]]:
    ams = (print_msg.get("ams") or {}).get("ams")
    return [unit for unit in ams if isinstance(unit, Mapping)] if isinstance(ams, list) else []


def _switch_input(unit: Mapping[str, Any]) -> int | None:
    info = unit.get("info")
    if info is None or flag_bits(info, 8, 4) != 0xE:
        return None
    entry = flag_bits(info, 24, 4)
    return entry if entry in (0, 1) else None


def parse_ams_units(print_msg: Mapping[str, Any]) -> tuple[AmsUnit, ...]:
    """接着的 AMS 单元，和它能送到的挤出机。

    info 第 8–11 位是所接挤出机；为 0xE 时，装了变轨器且接在变轨器入口上就两个挤出机都能送，
    否则读不到绑定（不报 extruders，面板当作够不着）。没有 info 的老机型只有一个挤出机。
    """
    dual = is_dual(print_msg)
    switch = parse_filament_switch(print_msg)
    units = []
    for raw in _ams_list(print_msg):
        try:
            unit_id = int(raw.get("id"))
        except (TypeError, ValueError):
            continue
        info = raw.get("info")
        kind = "AMS"
        extruders: tuple[int, ...] = ()
        if info is None:
            extruders = (1,)
        else:
            kind = AMS_KINDS.get(flag_bits(info, 0, 4) or 0, str(flag_bits(info, 0, 4)))
            bound = flag_bits(info, 8, 4)
            if bound == 0xE:
                if switch is not None and switch.installed and _switch_input(raw) is not None:
                    extruders = (1, 2) if dual else (1,)
            elif bound is not None:
                extruders = (to_extruder(bound, dual),)
        humidity = raw.get("humidity_raw")
        temperature = raw.get("temp")
        units.append(AmsUnit(
            unit=unit_id,
            kind=kind,
            extruders=extruders,
            humidity_percent=_int(humidity),
            temperature_c=_float(temperature),
        ))
    return tuple(units)


def parse_tray_ids(print_msg: Mapping[str, Any]) -> dict[tuple[int, int], tuple[str | None, str | None]]:
    """各料位的耗材预设 ID（tray_info_idx）和具体设置 ID（setting_id）。外挂料的 unit 是 -1。"""
    result: dict[tuple[int, int], tuple[str | None, str | None]] = {}

    def remember(unit: int, slot: int, tray: Mapping[str, Any]) -> None:
        preset = tray.get("tray_info_idx") or None
        setting = tray.get("setting_id") or None
        if preset or setting:
            result[(unit, slot)] = (preset, setting)

    for raw in _ams_list(print_msg):
        unit = _int(raw.get("id"))
        for tray in raw.get("tray") or []:
            slot = _int(tray.get("id")) if isinstance(tray, Mapping) else None
            if unit is not None and slot is not None:
                remember(unit, slot, tray)
    external = print_msg.get("vt_tray")
    if isinstance(external, Mapping):
        remember(-1, 0, external)
    return result


def parse_print_options(print_msg: Mapping[str, Any]) -> dict[str, tuple[str, ...]]:
    """打印机支持的开打前校准项和可选值，照 Studio 发送打印对话框的取舍：

    - 热床调平：support_bed_leveling 为 2 时 auto / on / off，为 1 时只有 on / off；
    - 动态流量校准：support_flow_calibration（没有就看 fun 第 7 位）；support_auto_flow_calibration 时多一个 auto；
    - 喷嘴偏移校准：support_nozzle_offset_calibration 时 auto / on / off。
    """
    options: dict[str, tuple[str, ...]] = {}
    bed = print_msg.get("support_bed_leveling")
    if bed == 2:
        options["bedLeveling"] = ("auto", "on", "off")
    elif bed == 1:
        options["bedLeveling"] = ("on", "off")

    flow = print_msg.get("support_flow_calibration")
    if not isinstance(flow, bool) and "fun" in print_msg:
        flow = flag_bits(print_msg["fun"], 7) == 1
    if flow is True:
        auto = print_msg.get("support_auto_flow_calibration") is True
        options["flowCalibration"] = ("auto", "on", "off") if auto else ("on", "off")

    if print_msg.get("support_nozzle_offset_calibration") is True:
        options["nozzleOffsetCalibration"] = ("auto", "on", "off")
    return options


def _int(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _float(value: Any) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None

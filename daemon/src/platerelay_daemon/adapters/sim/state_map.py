"""模拟打印机的原始状态 → 标准状态。

这台机器的状态词汇是它自己的（见它的接口说明），这里逐项对到标准状态；
不认识的值一律落到 UNKNOWN / other，不猜。
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from platerelay_daemon.adapter_api import (
    AmsUnit,
    DeviceError,
    DeviceJob,
    DeviceSnapshot,
    ErrorAction,
    FilamentSwitch,
    Hotend,
    HotendRack,
    Nozzle,
    StorageStatus,
    Temperature,
    Tray,
)
from platerelay_daemon.adapter_api import (
    NormalizedState as S,
)
from platerelay_daemon.adapter_api import (
    Substage as Sub,
)

STATES: dict[str, S] = {
    "idle": S.IDLE,
    "busy": S.BUSY,
    "preparing": S.PREPARING,
    "printing": S.PRINTING,
    "done": S.FINISHED,
    "failed": S.FAILED,
    "stopped": S.CANCELLED,
    "fault": S.FAULT,
}

PHASES: dict[str, Sub] = {
    "bed_heat": Sub.HEATING_BED,
    "nozzle_heat": Sub.HEATING_NOZZLE,
    "home": Sub.HOMING,
    "level": Sub.LEVELING,
    "purge": Sub.CLEANING_NOZZLE,
}

SEVERITY = {"fatal": "FATAL", "pause": "ERROR", "warn": "WARNING", "info": "INFO"}

# 机器报错上的按钮 → 标准动作
CHOICES: dict[str, tuple[str, str, bool, bool]] = {
    # 原始按钮: (标准动作, 显示名, 要人先到场处理, 会终止任务)
    "resume": ("RESUME_PROBLEM_SOLVED", "已处理，继续打印", True, False),
    "stop": ("STOP", "停止打印", False, True),
    "dismiss": ("ACKNOWLEDGE", "知道了", False, False),
}

# 断料：AMS 的「耗材用尽」报错码以 8011 结尾
RUNOUT_CODE_SUFFIX = "_8011"

# 热端：机器的叫法 → 标准值
FLOWS = {"standard": "STANDARD", "high_flow": "HIGH", "tpu_high_flow": "TPU_HIGH", "e3d_high_flow": "E3D_HIGH"}
TIPS = {"stainless": "STAINLESS", "hardened": "HARDENED", "tungsten_carbide": "TUNGSTEN_CARBIDE"}
RACK_STATES = {"idle": "IDLE", "reading": "READING", "swapping": "MOVING", "fault": "ERROR"}
# 开打前校准项：机器的叫法 → 标准名
CALIBRATIONS = {"bed_level": "bedLeveling", "flow": "flowCalibration", "nozzle_offset": "nozzleOffsetCalibration"}

# 工具头在哪个挤出机上：左边是 1，右边是 2；挂架上的热端只能装到右挤出机
HEADS = {"head_left": ("L", 1), "head_right": ("R", 2)}
RACK_EXTRUDER = 2


def hotend_label(place: str) -> str | None:
    """机器上的位置名 → 热端写法：工具头 L、R，挂架位号 1–6。"""
    if place in HEADS:
        return HEADS[place][0]
    if place.startswith("dock") and place[4:].isdigit():
        return place[4:]
    return None


def hotend_place(label: str) -> str | None:
    for place, (head_label, _) in HEADS.items():
        if head_label == label:
            return place
    return f"dock{label}" if label.isdigit() else None


def _residue(raw: dict[str, Any]) -> tuple[str | None, str | None]:
    residue = raw.get("residue") or {}
    return residue.get("preset"), _colour(residue.get("color"))


def map_nozzles(hotends: dict[str, Any]) -> tuple[Nozzle, ...]:
    nozzles = []
    for place, (_, extruder) in HEADS.items():
        raw = hotends.get(place)
        if not raw:
            continue
        preset, colour = _residue(raw)
        nozzles.append(Nozzle(
            extruder=extruder,
            diameter_mm=raw["diameter"],
            flow=FLOWS.get(raw.get("flow", "")),
            material=TIPS.get(raw.get("tip", "")),
            wear=raw.get("wear"),
            reliable=raw.get("ok"),
            residue_preset_id=preset,
            residue_colour=colour,
        ))
    return tuple(nozzles)


def map_rack(rack: dict[str, Any] | None, hotends: dict[str, Any]) -> HotendRack | None:
    if rack is None:
        return None
    items = []
    places = [*HEADS, *sorted((place for place in hotends if place.startswith("dock")), key=lambda place: int(place[4:]))]
    for place in places:
        label = hotend_label(place)
        if label is None or place not in hotends:
            continue
        on_head = place in HEADS
        where = "TOOLHEAD" if on_head else "RACK"
        extruder = HEADS[place][1] if on_head else RACK_EXTRUDER
        raw = hotends[place]
        if not raw:
            items.append(Hotend(label=label, place=where, extruder=extruder, empty=True))
            continue
        preset, colour = _residue(raw)
        items.append(Hotend(
            label=label,
            place=where,
            extruder=extruder,
            empty=False,
            diameter_mm=raw.get("diameter"),
            flow=FLOWS.get(raw.get("flow", "")),
            material=TIPS.get(raw.get("tip", "")),
            wear=raw.get("wear"),
            reliable=raw.get("ok"),
            residue_preset_id=preset,
            residue_colour=colour,
        ))
    reading = rack.get("reading")
    return HotendRack(
        # 不认识的状态当出错：挂架在干什么说不清，就不能派单
        status=RACK_STATES.get(rack.get("state", ""), "ERROR"),  # type: ignore[arg-type]
        calibrated=bool(rack.get("homed")),
        hotends=tuple(items),
        reading=(int(reading[0]), int(reading[1])) if reading else None,
    )


def map_print_options(calibrations: dict[str, Any]) -> dict[str, tuple[str, ...]]:
    return {CALIBRATIONS[name]: tuple(value.upper() for value in values) for name, values in calibrations.items() if name in CALIBRATIONS and values}


def map_ams_units(ams: list[dict[str, Any]]) -> tuple[AmsUnit, ...]:
    return tuple(
        AmsUnit(
            unit=unit["unit"],
            kind=unit.get("model", "AMS"),
            extruders=tuple(unit.get("feeds", [])),
            humidity_percent=unit.get("humidity"),
            temperature_c=unit.get("temp"),
        )
        for unit in ams
    )


def map_state(state: str | None, pause_cause: str | None) -> S:
    if state == "paused":
        return S.PAUSED if pause_cause == "user" else S.ERROR_PAUSED
    return STATES.get(state or "", S.UNKNOWN)


def map_substage(state: S, phase: str | None) -> Sub | None:
    if state is not S.PREPARING or phase is None:
        return None
    return PHASES.get(phase, Sub.OTHER)


def map_error(alert: dict[str, Any]) -> DeviceError:
    code = str(alert.get("code", ""))
    level = alert.get("level")
    actions = []
    for choice in alert.get("choices", []):
        if choice in CHOICES:
            action, label, on_site, destructive = CHOICES[choice]
            actions.append(ErrorAction(action=action, label=label, vendor_action_id=choice, requires_on_site=on_site, destructive=destructive))
    return DeviceError(
        error_id=f"alert-{alert.get('id')}",
        vendor_code=code,
        channel="alerts",
        severity=SEVERITY.get(level, "WARNING"),
        blocks_job=level == "pause",
        raised_at=datetime.fromtimestamp(alert.get("at", 0), UTC),
        message=alert.get("text"),
        module="ams" if code.startswith("07") else None,
        actions=tuple(actions),
        runout=code.endswith(RUNOUT_CODE_SUFFIX),
    )


def _colour(raw: str | None) -> str | None:
    # 机器给 RRGGBBAA，标准是 #RRGGBB
    if not raw or len(raw) < 6:
        return None
    return f"#{raw[:6].upper()}"


def map_trays(ams: list[dict[str, Any]]) -> tuple[Tray, ...]:
    trays = []
    for unit in ams:
        for slot in unit.get("slots", []):
            extruders = tuple(slot.get("feeds", []))
            label = f"AMS {unit['unit'] + 1} · {slot['slot'] + 1}"
            if slot.get("empty"):
                trays.append(Tray(unit=unit["unit"], slot=slot["slot"], label=label, extruders=extruders))
                continue
            trays.append(Tray(
                unit=unit["unit"],
                slot=slot["slot"],
                label=label,
                material=slot.get("material"),
                sub_type=slot.get("sub"),
                colour=_colour(slot.get("color")),
                rfid_uid=slot.get("tag"),
                remaining_percent=slot.get("remain"),
                extruders=extruders,
                preset_id=slot.get("preset"),
                setting_id=slot.get("setting"),
            ))
    return tuple(trays)


def map_snapshot(status: dict[str, Any], info: dict[str, Any]) -> DeviceSnapshot:
    state = map_state(status.get("state"), status.get("pause_cause"))
    raw_print = status.get("print")
    job = None
    if raw_print:
        remain = raw_print.get("remain_min")
        job = DeviceJob(
            name=raw_print.get("task") or raw_print.get("file"),
            run_key=raw_print.get("run"),
            percent=raw_print.get("progress"),
            remaining_seconds=remain * 60 if remain is not None else None,
            layer=raw_print.get("layer"),
            total_layers=raw_print.get("layers"),
            skipped_parts=tuple(raw_print.get("skipped", [])),
        )
    temps: dict[str, Temperature] = {}
    raw_temps = status.get("temps", {})
    for index, nozzle in enumerate(raw_temps.get("nozzle", []), start=1):
        temps[f"nozzle{index}"] = Temperature(nozzle["cur"], nozzle.get("set"))
    if "bed" in raw_temps:
        temps["bed"] = Temperature(raw_temps["bed"]["cur"], raw_temps["bed"].get("set"))
    if "chamber" in raw_temps:
        temps["chamber"] = Temperature(raw_temps["chamber"]["cur"])
    storage = tuple(
        StorageStatus(medium=medium.upper(), present=True, writable=True, free_bytes=item.get("free"), total_bytes=item.get("total"), job_target=True)
        for medium, item in status.get("storage", {}).items()
    )
    lights = status.get("lights", {})
    features = info.get("features", {})
    return DeviceSnapshot(
        connected=True,
        device_name=info.get("name"),
        state=state,
        substage=map_substage(state, status.get("phase")),
        job=job,
        temps=temps,
        nozzles=map_nozzles(status.get("hotends", {})),
        trays=map_trays(status.get("ams", [])),
        ams_units=map_ams_units(status.get("ams", [])),
        hotend_rack=map_rack(status.get("rack"), status.get("hotends", {})),
        filament_switch=FilamentSwitch(installed=False, ready=False) if features.get("filament_switch") is False else None,
        print_options=map_print_options(info.get("calibrations", {})),
        storage=storage,
        errors=tuple(map_error(alert) for alert in status.get("alerts", [])),
        controls={"light": bool(lights["chamber"])} if "chamber" in lights else {},
        camera_stream=bool(features.get("camera")),
        camera_snapshot=bool(features.get("camera")),
        device_boot=str(status["boot_time"]) if "boot_time" in status else None,
        model_id=info.get("model_id"),
        model_name=info.get("model_name"),
    )

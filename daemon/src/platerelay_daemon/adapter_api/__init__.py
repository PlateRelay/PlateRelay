"""适配器接口：一个品牌的驱动要实现什么，以及它对外只能用的类型。

适配器只回答"这台打印机现在是什么样"并执行动作。它不认识面板的任务标识，只认识文件名和任务名；
哪个任务是系统派的、任务什么时候算开始和结束，都由 daemon 核心比较前后两份状态来判断。

这个包不 import daemon 的其他部分，适配器也只能 import 这个包。
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass, field, replace
from datetime import datetime
from enum import StrEnum
from pathlib import Path
from typing import Any, ClassVar, Literal, Protocol


class NormalizedState(StrEnum):
    OFFLINE = "OFFLINE"
    NOT_READY = "NOT_READY"
    IDLE = "IDLE"
    BUSY = "BUSY"
    PREPARING = "PREPARING"
    PRINTING = "PRINTING"
    PAUSED = "PAUSED"
    ERROR_PAUSED = "ERROR_PAUSED"
    FINISHED = "FINISHED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"
    FAULT = "FAULT"
    UNKNOWN = "UNKNOWN"


# 打印机正在跑一个任务
RUNNING_STATES = frozenset({
    NormalizedState.PREPARING,
    NormalizedState.PRINTING,
    NormalizedState.PAUSED,
    NormalizedState.ERROR_PAUSED,
})
# 上一个任务的结局；机器会一直停在这里，直到下一个任务
ENDED_STATES = frozenset({NormalizedState.FINISHED, NormalizedState.FAILED, NormalizedState.CANCELLED})


class Substage(StrEnum):
    HEATING_BED = "HEATING_BED"
    HEATING_NOZZLE = "HEATING_NOZZLE"
    HEATING_CHAMBER = "HEATING_CHAMBER"
    COOLING = "COOLING"
    HOMING = "HOMING"
    LEVELING = "LEVELING"
    CALIBRATING = "CALIBRATING"
    CLEANING_NOZZLE = "CLEANING_NOZZLE"
    INSPECTING_FIRST_LAYER = "INSPECTING_FIRST_LAYER"
    IDENTIFYING_PLATE = "IDENTIFYING_PLATE"
    CHANGING_FILAMENT = "CHANGING_FILAMENT"
    LOADING_FILAMENT = "LOADING_FILAMENT"
    UNLOADING_FILAMENT = "UNLOADING_FILAMENT"
    OTHER = "OTHER"


@dataclass(frozen=True)
class ErrorAction:
    action: str  # 标准动作名，如 RESUME、STOP、ACKNOWLEDGE
    label: str
    vendor_action_id: str | int | None = None
    requires_on_site: bool = False
    destructive: bool = False


@dataclass(frozen=True)
class DeviceError:
    error_id: str
    vendor_code: str
    channel: str
    severity: Literal["FATAL", "ERROR", "WARNING", "INFO"]
    blocks_job: bool
    raised_at: datetime
    message: str | None = None
    module: str | None = None
    actions: tuple[ErrorAction, ...] = ()
    # 这条报错是不是断料；核心据此区分暂停原因
    runout: bool = False
    # 厂商对这条报错的帮助页
    help_url: str | None = None


@dataclass(frozen=True)
class DeviceJob:
    """打印机上正在跑或刚结束的任务，按打印机自己的说法。"""

    name: str | None
    percent: int | None = None
    # 打印机自己给这次运行的标识（如果它给）；daemon 据此认出"还是同一次运行"，不能只靠文件名
    run_key: str | None = None
    remaining_seconds: int | None = None
    layer: int | None = None
    total_layers: int | None = None
    skipped_parts: tuple[int, ...] = ()


@dataclass(frozen=True)
class Temperature:
    current: float
    target: float | None = None


# 喷嘴流量和材质，取值同协议
NOZZLE_FLOWS = ("STANDARD", "HIGH", "TPU_HIGH", "E3D_HIGH")
NOZZLE_MATERIALS = ("STAINLESS", "HARDENED", "TUNGSTEN_CARBIDE")


@dataclass(frozen=True)
class Nozzle:
    """装在挤出机上的喷嘴。读不到的项留空。"""

    extruder: int
    diameter_mm: float
    flow: str | None = None
    material: str | None = None
    wear: float | None = None
    reliable: bool | None = None
    residue_preset_id: str | None = None
    residue_colour: str | None = None


@dataclass(frozen=True)
class Hotend:
    """热端挂架上一个位置或工具头上的热端；空位 empty 为真，其余项留空。

    label 是挂架位号 1–6，或工具头 L、R；extruder 是它能装到的挤出机。
    """

    label: str
    place: Literal["RACK", "TOOLHEAD"]
    extruder: int
    empty: bool
    diameter_mm: float | None = None
    flow: str | None = None
    material: str | None = None
    wear: float | None = None
    reliable: bool | None = None
    residue_preset_id: str | None = None
    residue_colour: str | None = None


@dataclass(frozen=True)
class HotendRack:
    """可以自动换热端的挂架。读取、换热端或出错时不能派单。"""

    status: Literal["IDLE", "READING", "MOVING", "ERROR"]
    calibrated: bool
    hotends: tuple[Hotend, ...] = ()
    # 读取热端信息的进度 (正在读第几个, 共几个)，只在 READING 时有
    reading: tuple[int, int] | None = None


@dataclass(frozen=True)
class FilamentSwitch:
    """耗材变轨器：装没装，以及每个 AMS 单元的接法是不是都读到了。"""

    installed: bool
    ready: bool


@dataclass(frozen=True)
class AmsUnit:
    unit: int
    kind: str
    # 这个单元能送到的挤出机；读不到绑定时为空
    extruders: tuple[int, ...] = ()
    humidity_percent: int | None = None
    temperature_c: float | None = None


# 开打前校准项，取值同协议：AUTO 由打印机自己判断要不要做
PRINT_OPTIONS = ("bedLeveling", "flowCalibration", "nozzleOffsetCalibration")
PRINT_OPTION_VALUES = ("AUTO", "ON", "OFF")


@dataclass(frozen=True)
class Tray:
    unit: int
    slot: int
    label: str | None = None
    material: str | None = None
    sub_type: str | None = None
    colour: str | None = None
    rfid_uid: str | None = None
    remaining_percent: int | None = None
    extruders: tuple[int, ...] = ()
    preset_id: str | None = None
    setting_id: str | None = None


@dataclass(frozen=True)
class StorageStatus:
    medium: str
    present: bool
    writable: bool | None = None
    free_bytes: int | None = None
    total_bytes: int | None = None
    # 下发的打印文件写到这个介质；不知道时留空
    job_target: bool | None = None


@dataclass(frozen=True)
class DeviceSnapshot:
    """合并后的完整状态。拿不到的字段留空，不填假值。"""

    connected: bool
    state: NormalizedState
    # NOT_READY / BUSY 的具体原因（如 FIRMWARE_UPGRADING），只用于显示
    state_reason: str | None = None
    substage: Substage | None = None
    job: DeviceJob | None = None
    temps: dict[str, Temperature] = field(default_factory=dict)
    nozzles: tuple[Nozzle, ...] = ()
    trays: tuple[Tray, ...] = ()
    bed_type: str | None = None
    storage: tuple[StorageStatus, ...] = ()
    errors: tuple[DeviceError, ...] = ()
    controls: dict[str, Any] = field(default_factory=dict)
    camera_stream: bool = False
    camera_snapshot: bool = False
    device_boot: str | None = None
    model_id: str | None = None
    model_name: str | None = None
    # The name set on the printer itself
    device_name: str | None = None
    hotend_rack: HotendRack | None = None
    filament_switch: FilamentSwitch | None = None
    ams_units: tuple[AmsUnit, ...] = ()
    # 打印机支持的开打前校准项 → 可选值；不支持的项不列
    print_options: dict[str, tuple[str, ...]] = field(default_factory=dict)


OFFLINE_SNAPSHOT = DeviceSnapshot(connected=False, state=NormalizedState.OFFLINE)


@dataclass(frozen=True)
class DeviceEvent:
    """设备层面的变化。changed 之后核心自己去拿新快照。"""

    kind: Literal["connected", "disconnected", "changed"]
    reason: str | None = None
    # For the log, only with "disconnected": seconds until the next try, and how long was waited if it timed out
    retry_in: float | None = None
    waited: float | None = None


@dataclass(frozen=True)
class RemoteFile:
    name: str
    size_bytes: int | None = None
    modified_at: datetime | None = None
    medium: str = "INTERNAL"


@dataclass(frozen=True)
class SlotMapping:
    slice_slot: int
    extruder: int
    unit: int
    slot: int
    # 带热端挂架的机型：这个耗材用的热端（挂架位号或 L、R）
    hotend: str | None = None


@dataclass(frozen=True)
class StartJob:
    remote_file: str
    task_name: str
    plate_index: int
    bed_type: str
    mapping: tuple[SlotMapping, ...]
    timelapse: bool
    # 开打前校准项 → auto / on / off，只带打印机支持的项
    print_options: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class NozzleGroup:
    """切片里的一个逻辑喷嘴分组。flow 取值同 Nozzle.flow。"""

    group: int
    extruder: int
    diameter_mm: float
    flow: str


@dataclass(frozen=True)
class PlanFilament:
    slice_slot: int
    groups: tuple[int, ...]
    unit: int
    slot: int
    preset_id: str | None = None
    colour: str | None = None


@dataclass(frozen=True)
class HotendPlanRequest:
    groups: tuple[NozzleGroup, ...]
    filaments: tuple[PlanFilament, ...]
    sequence: tuple[int, ...]
    flow_calibration: str | None = None


@dataclass(frozen=True)
class HotendPlan:
    """打印机给的热端方案。

    version 1：mapping 是逻辑喷嘴分组 → 热端；version 0：切片耗材槽 → 热端。热端写法同 Hotend.label。
    """

    version: int
    mapping: dict[int, str]


@dataclass(frozen=True)
class ControlSpec:
    action: str
    category: Literal["light", "temperature", "fan", "speed", "pause", "resume", "dry"]
    args: dict[str, Any]
    destructive: bool = False


@dataclass(frozen=True)
class ModelDescription:
    model_id: str
    model_name: str
    controls: tuple[ControlSpec, ...]
    skip_parts: bool = False
    refresh: bool = True
    # 这个机型能装的板型，取切片里的板型名
    bed_types: tuple[str, ...] = ()


class AdapterError(Exception):
    """适配器调用失败。error_class 决定核心怎么处理：

    transient 可以重试；needs_human 要人去机器旁处理；fatal_config 配置不对（如访问码错）；
    unsupported 这台机器做不了；machine_fault 机器或固件拒绝，message 是它的原话。
    """

    error_class: ClassVar[str] = "transient"


class TransientError(AdapterError):
    error_class = "transient"


class NeedsHumanError(AdapterError):
    error_class = "needs_human"


class FatalConfigError(AdapterError):
    error_class = "fatal_config"


class UnsupportedError(AdapterError):
    error_class = "unsupported"


class MachineFaultError(AdapterError):
    error_class = "machine_fault"


class ControlNotAllowedError(AdapterError):
    """适配器处于只读模式时，拒绝一切会改变打印机状态的操作。"""

    error_class = "unsupported"


# 旧名字，只读拓竹驱动还在用
DriverError = AdapterError


class PrinterSession(Protocol):
    """和一台打印机的一次会话。动作失败抛 AdapterError，成功就是打印机收下了。"""

    async def connect(self) -> None: ...
    async def close(self) -> None: ...

    def events(self) -> AsyncIterator[DeviceEvent]: ...
    def snapshot(self) -> DeviceSnapshot: ...
    async def refresh(self) -> None: ...

    async def ran_during_gap(self, since: datetime) -> bool | None:
        """since 之后（daemon 看不到打印机的那段时间）它跑没跑过任务。None = 证明不了。"""

    async def upload(self, local_file: Path, remote_name: str, on_data: Callable[[], None]) -> RemoteFile:
        """每送出一块数据就在事件循环线程里调一次 on_data。多久没有数据算超时由核心管，适配器不限总时长。"""

    async def start(self, job: StartJob) -> None: ...
    async def stop(self) -> None: ...
    async def skip_parts(self, part_ids: list[int]) -> None: ...
    async def resolve_error(self, error_id: str, action: str) -> None: ...
    async def control(self, action: str, args: dict[str, Any]) -> None: ...

    async def hotend_plan(self, request: HotendPlanRequest) -> HotendPlan:
        """向打印机查它会给各分组用哪个热端，只读。没有热端挂架的机型抛 UnsupportedError；
        打印机算不出来抛 MachineFaultError，message 是它给的原因。"""

    async def storage_status(self) -> list[StorageStatus]: ...
    async def list_files(self) -> list[RemoteFile]: ...
    async def delete(self, remote_name: str) -> None: ...


@dataclass(frozen=True)
class PrinterTarget:
    host: str
    serial: str
    # 访问码只在内存里，用到时才取，不落盘、不进日志
    access_code: Callable[[], str]


class Adapter(Protocol):
    brand: ClassVar[str]
    version: ClassVar[str]

    @classmethod
    def models(cls) -> tuple[ModelDescription, ...]:
        """这个适配器自带数据的机型。本机覆盖文件还能改数据、加机型，由 daemon 核心叠加。"""

    @classmethod
    def endpoints(cls, host: str) -> tuple[tuple[str, int], ...]:
        """The addresses and ports this brand is reached at, for checking the network. Nothing is sent to them."""

    @classmethod
    def open(cls, target: PrinterTarget) -> PrinterSession: ...


# 机型数据文件的格式，适配器自带的数据和本机覆盖文件用同一种写法：
# {机型代码: {"modelName": …, "bedTypes": […], "skipParts": …, "refresh": …, "controls": […]}}
_MODEL_FIELDS = {"modelName", "bedTypes", "skipParts", "refresh", "controls"}
_CONTROL_CATEGORIES = {"light", "temperature", "fan", "speed", "pause", "resume", "dry"}


def parse_model(model_id: str, raw: Any, base: ModelDescription | None = None) -> ModelDescription:
    """把一个机型的数据叠在 base 上，没写的项沿用 base；没有 base 的新机型，没写就是没有。写错了抛 ValueError。"""
    if not isinstance(raw, dict):
        raise ValueError(f"{model_id}: must be an object")
    unknown = raw.keys() - _MODEL_FIELDS
    if unknown:
        raise ValueError(f"{model_id}: unknown field {', '.join(sorted(unknown))}")
    changes: dict[str, Any] = {}
    if "modelName" in raw:
        if not isinstance(raw["modelName"], str) or not raw["modelName"]:
            raise ValueError(f"{model_id}.modelName: must be a non-empty string")
        changes["model_name"] = raw["modelName"]
    if "bedTypes" in raw:
        beds = raw["bedTypes"]
        if not isinstance(beds, list) or not all(isinstance(bed, str) for bed in beds):
            raise ValueError(f"{model_id}.bedTypes: must be a list of strings")
        changes["bed_types"] = tuple(beds)
    for key, field in (("skipParts", "skip_parts"), ("refresh", "refresh")):
        if key in raw:
            if not isinstance(raw[key], bool):
                raise ValueError(f"{model_id}.{key}: must be true or false")
            changes[field] = raw[key]
    if "controls" in raw:
        if not isinstance(raw["controls"], list):
            raise ValueError(f"{model_id}.controls: must be a list")
        changes["controls"] = tuple(_control(model_id, item) for item in raw["controls"])
    return replace(base or ModelDescription(model_id=model_id, model_name=model_id, controls=()), **changes)


def _control(model_id: str, raw: Any) -> ControlSpec:
    if (
        not isinstance(raw, dict)
        or not {"action", "category", "args"} <= raw.keys() <= {"action", "category", "args", "destructive"}
        or not isinstance(raw["action"], str)
        or raw["category"] not in _CONTROL_CATEGORIES
        or not isinstance(raw["args"], dict)
        or not isinstance(raw.get("destructive", False), bool)
    ):
        raise ValueError(f"{model_id}.controls: invalid control")
    return ControlSpec(raw["action"], raw["category"], raw["args"], raw.get("destructive", False))


def load_models(path: Path) -> dict[str, ModelDescription]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    return {model_id: parse_model(model_id, item) for model_id, item in raw.items()}

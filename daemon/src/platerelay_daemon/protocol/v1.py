# 自动生成，不要手改。来源在 packages/shared/schema/daemon/v1/，用 daemon/scripts/generate_protocol.sh 重新生成。

from __future__ import annotations

from typing import Annotated, Any, Literal
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, RootModel
from uuid import UUID
from enum import Enum, StrEnum


class DaemonProtocol(RootModel[Any]):
    root: Annotated[
        Any,
        Field(
            description="daemon 协议的全部消息，由 schema/daemon/v1/ 下的文件合成。",
            title="DaemonProtocol",
        ),
    ]


class Uuid(RootModel[UUID]):
    root: Annotated[UUID, Field(description="UUIDv7")]


class Timestamp(RootModel[AwareDatetime]):
    root: Annotated[AwareDatetime, Field(description="RFC 3339 UTC 时间")]


class JobSource(StrEnum):
    """
    任务来源。PANEL：面板受理的打印请求；EXTERNAL：设备屏幕或其他软件发起、经 daemon 观察到的运行。两者生命周期相同。
    """

    PANEL = "PANEL"
    EXTERNAL = "EXTERNAL"


class RunIdentity(RootModel[str]):
    root: Annotated[
        str,
        Field(
            description="设备运行的稳定标识。daemon 首次观察到该运行时生成并持久化，与 jobRef 绑定；固件提供运行标识时以其为依据；不得仅凭文件名判定同一运行。重连后沿用。面板视为不透明字符串，仅做相等比较。与 runSeq 无关。",
            min_length=1,
        ),
    ]


class RecoveryGeneration(RootModel[UUID]):
    root: Annotated[
        UUID,
        Field(
            description="面板命令的恢复代次。正常重连不变；面板每次从备份恢复后生成新值。daemon 仅受理与当前会话代次一致的命令；代次变化时，先持久化作废旧代次未发送的命令与未开打的传输流水线并清理其自有临时文件。已可能发送的开打不重放，不自动停止运行。"
        ),
    ]


class NormalizedState(StrEnum):
    """
    适配器上报的标准设备状态，不是面板的打印机状态；换算只在面板做。
    """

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


class Substage(StrEnum):
    """
    标准子阶段，只用于展示。
    """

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


class StandardErrorAction(StrEnum):
    """
    报错可选的标准动作。
    """

    RESUME = "RESUME"
    RESUME_ACCEPT_DEFECTS = "RESUME_ACCEPT_DEFECTS"
    RESUME_PROBLEM_SOLVED = "RESUME_PROBLEM_SOLVED"
    RETRY = "RETRY"
    CONFIRM_DONE = "CONFIRM_DONE"
    IGNORE = "IGNORE"
    IGNORE_PERMANENTLY = "IGNORE_PERMANENTLY"
    ACKNOWLEDGE = "ACKNOWLEDGE"
    STOP = "STOP"
    ABORT_OPERATION = "ABORT_OPERATION"
    SILENCE_ALARM = "SILENCE_ALARM"
    RECHECK = "RECHECK"
    FIRMWARE_RESTART = "FIRMWARE_RESTART"
    EMERGENCY_STOP = "EMERGENCY_STOP"


class ErrorActionOption(BaseModel):
    action: StandardErrorAction
    vendorActionId: Annotated[
        str | int | None, Field(description="厂商原始按钮 ID，排查用")
    ] = None
    label: str
    requiresOnSite: Annotated[bool, Field(description="必须有人在机器旁处理过才能点")]
    destructive: Annotated[bool, Field(description="会终止任务")]


class ErrorSeverity(StrEnum):
    FATAL = "FATAL"
    ERROR = "ERROR"
    WARNING = "WARNING"
    INFO = "INFO"


class ActiveError(BaseModel):
    """
    打印机上一条还没消失的报错。
    """

    errorId: Annotated[str, Field(description="本次报错的唯一 ID，适配器生成")]
    vendorCode: Annotated[str, Field(description="厂商原始码")]
    channel: Annotated[str, Field(description="报错来源通道，如 print_error、hms")]
    severity: Annotated[ErrorSeverity, Field(title="ErrorSeverity")]
    module: Annotated[str | None, Field(description="如 ams、toolhead")] = None
    message: str | None = None
    helpUrl: str | None = None
    blocksJob: Annotated[bool, Field(description="是否卡住了当前任务")]
    actions: list[ErrorActionOption]
    raisedAt: Timestamp


class AssignedPrinter(BaseModel):
    """
    分配给这个 daemon 的一台打印机。是不是系统任务以面板下发的为准。不带访问码：访问码由 printer.access_code 单独交给 daemon 保存。维护中的打印机仍在列表中，照常连接与上报。
    """

    printerId: Uuid
    brand: Annotated[str, Field(description="适配器品牌，如 bambu")]
    serial: str
    host: Annotated[str, Field(description="打印机在局域网里的地址")]
    currentJobRef: Uuid | None
    cleanupJobRefs: Annotated[
        list[Uuid],
        Field(
            description="已结束且打印机上可能留有本系统文件待清理的任务。不构成删除授权；删除以 daemon 自有传输清单为依据"
        ),
    ]
    knownRunSeq: Annotated[
        int | None,
        Field(
            description="面板已知的这台打印机的最大运行序号；daemon 丢了本地状态时从比它大的数重新开始"
        ),
    ] = None


class SnapshotConfig(BaseModel):
    watchedSeconds: Annotated[int, Field(description="有人在看时的抓拍间隔")]
    unwatchedSeconds: Annotated[int, Field(description="没人看时的抓拍间隔")]
    staggerSeconds: Annotated[int, Field(description="多台打印机之间错开的秒数")]
    uploadKbps: Annotated[int, Field(description="抓拍上传的总速率上限")]


class DaemonConfig(BaseModel):
    """
    面板下发给 daemon 的参数。
    """

    snapshot: Annotated[SnapshotConfig, Field(title="SnapshotConfig")]
    transferTimeoutSeconds: Annotated[
        int, Field(description="下载或上传文件每次尝试的超时，从真正开始传起算")
    ]
    downloadConcurrency: Annotated[int, Field(description="同时下载的文件数")]
    discoveryEnabled: Annotated[
        bool, Field(description="是否被动监听局域网里的打印机广播")
    ]


class Reason(StrEnum):
    """
    INVALID：消息不合契约；STORE_FAILED：daemon 没能把访问码写进本机凭据存储
    """

    INVALID = "INVALID"
    STORE_FAILED = "STORE_FAILED"


class Rejected(BaseModel):
    """
    只用于 printer.access_code：没有处理成功。面板收到后不记访问码已更新，把 detail 原样显示给控制台里的管理员，提示重填或排查守护进程所在的电脑。
    """

    reason: Annotated[
        Reason,
        Field(
            description="INVALID：消息不合契约；STORE_FAILED：daemon 没能把访问码写进本机凭据存储"
        ),
    ]
    detail: Annotated[
        str,
        Field(
            description="给管理员看的完整诊断，如出错的字段和规则、系统错误码、文件路径。绝不包含访问码本身。",
            max_length=2000,
        ),
    ]


class Ack(BaseModel):
    """
    接收方处理完一条需要确认的消息后回。重复收到的消息也直接回 ack，不再处理。带 REJECTED 的 ack 表示没有处理成功，目前只用于 printer.access_code。
    """

    id: Annotated[Uuid, Field(description="被确认的那条消息的 id")]
    rejected: Annotated[
        Rejected | None,
        Field(
            description="只用于 printer.access_code：没有处理成功。面板收到后不记访问码已更新，把 detail 原样显示给控制台里的管理员，提示重填或排查守护进程所在的电脑。"
        ),
    ] = None


class Auth(BaseModel):
    """
    daemon 用私钥对挑战签名。
    """

    signature: Annotated[
        str,
        Field(
            description='RSA-PSS（SHA-256，盐长 32）签名的 base64。签的是 UTF-8 字符串 "platerelay-daemon-auth/v1\\n" + daemonId + "\\n" + nonce + "\\n" + 面板的 origin'
        ),
    ]


class Challenge(BaseModel):
    """
    面板对 hello 的回应。
    """

    nonce: Annotated[
        str, Field(description="32 字节随机数的 base64，只能用一次，30 秒内有效")
    ]
    serverTime: Timestamp


class CommandStatus(StrEnum):
    """
    ACCEPTED：job.start 的传输流水线已受理，未开打。SENT：设备动作已调用一次发送且本地发送成功；不保证固件接受或执行，不推进任务阶段。DONE：只读查询或 daemon 技术工作已完成（如列目录）；不表示设备动作完成。REJECTED：未发送（不在白名单、状态不允许、目标运行已变、参数无效）。EXPIRED：受理时已过期，未发送，且此后不再发送。FAILED：发送调用或传输流水线失败；不等于打印失败。同一命令可先回 ACCEPTED 再回 SENT 或 FAILED，以最后一次为准。任务开始与结束仅依据固件事件。
    """

    ACCEPTED = "ACCEPTED"
    SENT = "SENT"
    DONE = "DONE"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"
    FAILED = "FAILED"


class CommandResultCode(Enum):
    """
    机器可读的原因。REJECTED：UNSUPPORTED_COMMAND 不认识或不在白名单；NOT_ALLOWED_IN_STATE 打印机当前状态或模式不允许（message 写具体哪种，如 PRINTER_BUSY、PRINTER_USED）；RUN_MISMATCH 目标运行已变化；INVALID_PARAMS 参数不对、超设备限值或这台打印机不归这个 daemon；STALE_GENERATION 命令的 recoveryGeneration 不是 daemon 当前记录的恢复代次。EXPIRED：EXPIRED。FAILED：DEVICE_REJECTED 固件拒绝，message 照传原文；SEND_FAILED 发送调用失败；TRANSFER_FAILED 传文件重试耗尽或 daemon 在发起打印前重启；STREAM_UNAVAILABLE 拉不到实况；INTERNAL daemon 自身出错。DONE：NOT_RUNNING 停止的目标没在打印机上跑，只记下不再开打，什么都没发给打印机。其余情况为 null。
    """

    UNSUPPORTED_COMMAND = "UNSUPPORTED_COMMAND"
    NOT_ALLOWED_IN_STATE = "NOT_ALLOWED_IN_STATE"
    RUN_MISMATCH = "RUN_MISMATCH"
    INVALID_PARAMS = "INVALID_PARAMS"
    EXPIRED = "EXPIRED"
    DEVICE_REJECTED = "DEVICE_REJECTED"
    SEND_FAILED = "SEND_FAILED"
    TRANSFER_FAILED = "TRANSFER_FAILED"
    STREAM_UNAVAILABLE = "STREAM_UNAVAILABLE"
    INTERNAL = "INTERNAL"
    NOT_RUNNING = "NOT_RUNNING"
    STALE_GENERATION = "STALE_GENERATION"
    NoneType_None = None


class CommandResult(BaseModel):
    """
    daemon 对一条命令的回复。
    """

    commandId: Uuid
    status: Annotated[
        CommandStatus,
        Field(
            description="ACCEPTED：job.start 的传输流水线已受理，未开打。SENT：设备动作已调用一次发送且本地发送成功；不保证固件接受或执行，不推进任务阶段。DONE：只读查询或 daemon 技术工作已完成（如列目录）；不表示设备动作完成。REJECTED：未发送（不在白名单、状态不允许、目标运行已变、参数无效）。EXPIRED：受理时已过期，未发送，且此后不再发送。FAILED：发送调用或传输流水线失败；不等于打印失败。同一命令可先回 ACCEPTED 再回 SENT 或 FAILED，以最后一次为准。任务开始与结束仅依据固件事件。",
            title="CommandStatus",
        ),
    ]
    code: Annotated[
        CommandResultCode | None,
        Field(
            description="机器可读的原因。REJECTED：UNSUPPORTED_COMMAND 不认识或不在白名单；NOT_ALLOWED_IN_STATE 打印机当前状态或模式不允许（message 写具体哪种，如 PRINTER_BUSY、PRINTER_USED）；RUN_MISMATCH 目标运行已变化；INVALID_PARAMS 参数不对、超设备限值或这台打印机不归这个 daemon；STALE_GENERATION 命令的 recoveryGeneration 不是 daemon 当前记录的恢复代次。EXPIRED：EXPIRED。FAILED：DEVICE_REJECTED 固件拒绝，message 照传原文；SEND_FAILED 发送调用失败；TRANSFER_FAILED 传文件重试耗尽或 daemon 在发起打印前重启；STREAM_UNAVAILABLE 拉不到实况；INTERNAL daemon 自身出错。DONE：NOT_RUNNING 停止的目标没在打印机上跑，只记下不再开打，什么都没发给打印机。其余情况为 null。",
            title="CommandResultCode",
        ),
    ] = None
    message: Annotated[str | None, Field(description="固件或打印机原样返回的内容")] = (
        None
    )
    data: Annotated[
        dict[str, Any] | None,
        Field(
            description="按命令类型：job.start 的 step（queued / download / upload）和 attempts，storage.list 的 media 和 files，hotend.plan 的 version 和 mapping 等"
        ),
    ] = None


class JobFile(BaseModel):
    fileId: Uuid
    sha256: str
    sizeBytes: int


class FilamentMapping(BaseModel):
    sliceSlot: Annotated[int, Field(description="切片文件里的耗材槽")]
    extruder: int
    unit: int
    slot: int
    hotend: Annotated[
        str | None,
        Field(
            description="带 AB 热端挂架的机型：这个耗材用的热端（挂架位号 1–6 或工具头 L、R）；其他机型省略。daemon 照 Bambu Studio 的打印指令格式下发"
        ),
    ] = None


class PrintOption(StrEnum):
    AUTO = "AUTO"
    ON = "ON"
    OFF = "OFF"


class PrintOptions(BaseModel):
    """
    开打前的校准选项，面板已按打印机能力和系统设置补齐；只带打印机支持的项。AUTO 由打印机判断是否需要
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    bedLeveling: Annotated[PrintOption | None, Field(title="PrintOption")] = None
    flowCalibration: Annotated[PrintOption | None, Field(title="PrintOption")] = None
    nozzleOffsetCalibration: Annotated[
        PrintOption | None, Field(title="PrintOption")
    ] = None


class JobStartParams(BaseModel):
    jobRef: Uuid
    expectedRunSeq: Annotated[
        int,
        Field(
            description="面板派单时见到的运行序号；发开打指令前对不上就拒绝，什么都不发"
        ),
    ]
    file: Annotated[JobFile, Field(title="JobFile")]
    plateIndex: int
    bedType: str
    mapping: list[FilamentMapping]
    timelapse: bool
    printOptions: Annotated[
        PrintOptions | None,
        Field(
            description="开打前的校准选项，面板已按打印机能力和系统设置补齐；只带打印机支持的项。AUTO 由打印机判断是否需要",
            title="PrintOptions",
        ),
    ] = None


class JobStartCommand(BaseModel):
    """
    下载文件、上传至打印机并开打，均属同一任务；不要求关联订单。仅接受 .gcode.3mf。进入下载队列即回 ACCEPTED。下载与上传各自最多尝试 3 次；开打指令至多发送一次，发送后不再重试任何步骤。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["job.start"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[JobStartParams, Field(title="JobStartParams")]


class JobStopParams(BaseModel):
    jobRef: Uuid
    expectedRunIdentity: Annotated[
        RunIdentity | None,
        Field(
            description="目标运行。已观察到运行的任务必填（任一 source）；传输中、未开打的任务省略"
        ),
    ] = None


class JobStopCommand(BaseModel):
    """
    停止任务；适用于传输、准备、打印、暂停。未发送开打：中止传输，持久化不再开打，报 job.cancelled（beforeStart = true）。已在运行：发送前核对 jobRef 与 expectedRunIdentity，不一致或无法确认时回 REJECTED（RUN_MISMATCH），不发送无目标停止。固件仅支持无条件停止时，核对与执行之间不保证原子。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["job.stop"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[JobStopParams, Field(title="JobStopParams")]


class JobSkipPartsParams(BaseModel):
    jobRef: Uuid
    expectedRunIdentity: Annotated[
        RunIdentity,
        Field(description="目标运行；与当前运行不一致时回 REJECTED（RUN_MISMATCH）"),
    ]
    partIds: list[int]


class JobSkipPartsCommand(BaseModel):
    """
    跳过零件。发送不表示已跳过；以固件确认（job.parts_skipped）为准。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["job.skip_parts"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[JobSkipPartsParams, Field(title="JobSkipPartsParams")]


class ErrorResolveParams(BaseModel):
    errorId: str
    action: StandardErrorAction
    jobRef: Annotated[
        Uuid | None, Field(description="终止任务的动作（如 STOP、ABORT_OPERATION）必填")
    ] = None
    expectedRunIdentity: Annotated[
        RunIdentity | None,
        Field(description="终止任务的动作且已观察到运行时必填；核对规则同 job.stop"),
    ] = None


class ErrorResolveCommand(BaseModel):
    """
    对报错执行一个标准动作。终止任务的动作须带目标运行，核对规则同 job.stop。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["error.resolve"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[ErrorResolveParams, Field(title="ErrorResolveParams")]


class ControlParams(BaseModel):
    action: Annotated[
        str,
        Field(description="须在该机型静态命令清单中。停止不经此命令，使用 job.stop"),
    ]
    args: Annotated[
        dict[str, Any], Field(description="设定值一律是目标值，不用切换或加减")
    ]


class ControlCommand(BaseModel):
    """
    设备控制：灯、温度、风扇、速度、暂停、继续、烘干等。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["control"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[ControlParams, Field(title="ControlParams")]


class FilamentSpec(BaseModel):
    """
    与品牌无关的耗材描述；驱动换成本品牌的耗材编号，对不上时用该材料的通用预设
    """

    brand: Annotated[str | None, Field(description="如 Bambu；null = 通用")]
    material: Annotated[str, Field(description="如 PLA、PETG")]
    subType: Annotated[str | None, Field(description="如 Basic、HF、Matte")]
    colour: Annotated[str, Field(pattern="^#[0-9A-F]{6}$")]
    nozzleTempMin: int | None
    nozzleTempMax: int | None


class TraySetParams(BaseModel):
    unit: Annotated[int, Field(description="AMS 编号；外挂料 = -1")]
    slot: int
    filament: Annotated[
        FilamentSpec,
        Field(
            description="与品牌无关的耗材描述；驱动换成本品牌的耗材编号，对不上时用该材料的通用预设",
            title="FilamentSpec",
        ),
    ]


class TraySetCommand(BaseModel):
    """
    设置料位耗材（设定值命令）。RFID 料位或打印中正在使用的料位回 REJECTED（NOT_ALLOWED_IN_STATE）。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["tray.set"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[TraySetParams, Field(title="TraySetParams")]


class RefreshCommand(BaseModel):
    """
    让打印机重新上报一次完整状态（只读）。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["refresh"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: dict[str, Any]


class Flow(StrEnum):
    STANDARD = "STANDARD"
    HIGH = "HIGH"
    TPU_HIGH = "TPU_HIGH"
    E3D_HIGH = "E3D_HIGH"


class NozzleGroup(BaseModel):
    group: int
    extruder: Annotated[int, Field(ge=1)]
    diameterMm: float
    flow: Flow


class PlanFilament(BaseModel):
    sliceSlot: int
    groups: list[int]
    unit: int
    slot: int
    presetId: str | None = None
    colour: Annotated[str | None, Field(description="#RRGGBB")] = None


class FlowCalibration(StrEnum):
    """
    这次打印选的动态流量校准；打印机按它分配热端，和开打时发的一致
    """

    AUTO = "AUTO"
    ON = "ON"
    OFF = "OFF"


class HotendPlanParams(BaseModel):
    groups: Annotated[list[NozzleGroup], Field(description="切片的逻辑喷嘴分组")]
    filaments: Annotated[
        list[PlanFilament],
        Field(
            description="各耗材所在分组和映射到的料位，供打印机不支持分组时按耗材回答"
        ),
    ]
    sequence: Annotated[list[int], Field(description="切片的换料顺序（耗材槽）")]
    flowCalibration: Annotated[
        FlowCalibration | None,
        Field(
            description="这次打印选的动态流量校准；打印机按它分配热端，和开打时发的一致"
        ),
    ] = None


class HotendPlanCommand(BaseModel):
    """
    向打印机查自动热端方案（拓竹 get_auto_nozzle_mapping，只读）。带 AB 热端挂架的机型才用。结果在 CommandResult.data：status 为 DONE 时 data.mapping 为「分组（version 1）或耗材槽（version 0）→ 热端」，失败时 code 为 DEVICE_REJECTED，message 为打印机给的原因。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["hotend.plan"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[HotendPlanParams, Field(title="HotendPlanParams")]


class StorageListCommand(BaseModel):
    """
    列出打印机存储里的文件（只读，不删不下载）。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["storage.list"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: dict[str, Any]


class VideoStreamParams(BaseModel):
    srtUrl: str
    rtspsUrl: str
    publishToken: str
    latencyMs: int
    expiresAt: Timestamp


class JpegFramesParams(BaseModel):
    framesUrl: str


class CameraOpenCommand(BaseModel):
    """
    开始往媒体服务推实况。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["camera.open"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: VideoStreamParams | JpegFramesParams


class CameraCloseCommand(BaseModel):
    """
    停止推实况。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["camera.close"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: dict[str, Any]


class SnapshotModeParams(BaseModel):
    watched: Annotated[bool, Field(description="这台打印机现在有没有人在看")]


class SnapshotModeCommand(BaseModel):
    """
    切换抓拍频率。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["snapshot.mode"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[SnapshotModeParams, Field(title="SnapshotModeParams")]


class SnapshotReason(StrEnum):
    FIRST_VIEWER = "FIRST_VIEWER"
    ERROR = "ERROR"


class SnapshotNowParams(BaseModel):
    reason: Annotated[SnapshotReason, Field(title="SnapshotReason")]


class SnapshotNowCommand(BaseModel):
    """
    立刻抓拍一张。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["snapshot.now"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[SnapshotNowParams, Field(title="SnapshotNowParams")]


class TimelapseCollectParams(BaseModel):
    jobRef: Uuid


class TimelapseCollectCommand(BaseModel):
    """
    取回并上传这个任务的延时摄影。
    """

    commandId: Uuid
    printerId: Uuid
    kind: Literal["timelapse.collect"]
    recoveryGeneration: RecoveryGeneration
    expiresAt: Annotated[
        Timestamp,
        Field(
            description="送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
        ),
    ]
    params: Annotated[TimelapseCollectParams, Field(title="TimelapseCollectParams")]


class Command(
    RootModel[
        JobStartCommand
        | JobStopCommand
        | JobSkipPartsCommand
        | ErrorResolveCommand
        | ControlCommand
        | TraySetCommand
        | RefreshCommand
        | HotendPlanCommand
        | StorageListCommand
        | CameraOpenCommand
        | CameraCloseCommand
        | SnapshotModeCommand
        | SnapshotNowCommand
        | TimelapseCollectCommand
    ]
):
    root: Annotated[
        JobStartCommand
        | JobStopCommand
        | JobSkipPartsCommand
        | ErrorResolveCommand
        | ControlCommand
        | TraySetCommand
        | RefreshCommand
        | HotendPlanCommand
        | StorageListCommand
        | CameraOpenCommand
        | CameraCloseCommand
        | SnapshotModeCommand
        | SnapshotNowCommand
        | TimelapseCollectCommand,
        Field(
            description="面板发给 daemon 的命令。仅执行此处列出的类型，其他回 REJECTED（UNSUPPORTED_COMMAND）。同一 commandId 至多向设备发送一次：发送前持久化受理记录；重启后无法确认是否已发送时不重发。recoveryGeneration 与当前会话不一致时回 REJECTED（STALE_GENERATION）。camera.open 含短期推流令牌，不进入持久发件箱或日志，断线后重新签发，不补投；其他命令不含秘密。",
            title="Command",
        ),
    ]


class ConfigUpdate(RootModel[DaemonConfig]):
    root: Annotated[
        DaemonConfig,
        Field(description="面板设置变了且和 daemon 有关时下发。", title="ConfigUpdate"),
    ]


class DiscoveredPrinter(BaseModel):
    brand: str
    serial: str
    host: str
    modelId: str | None = None
    name: str | None = None
    supported: Annotated[
        bool,
        Field(
            description="按 modelId 查适配器数据文件和本地覆盖文件，都没有就是 false，面板列出但不能添加"
        ),
    ]
    lastSeenAt: Timestamp


class DiscoveryReport(BaseModel):
    """
    被动监听局域网广播听到的打印机，每次是完整列表，有变化时发，最多每 10 秒一次。只听不发。
    """

    printers: list[DiscoveredPrinter]


class EnrollRequest(BaseModel):
    """
    POST /daemon/v1/enroll 的请求体。
    """

    token: Annotated[
        str,
        Field(
            description="一次性注册令牌，15 分钟有效，用一次就作废。以 pre_ 开头，后接 32 字节随机数的 base64url",
            pattern="^pre_[A-Za-z0-9_-]{43}$",
        ),
    ]
    publicKey: Annotated[str, Field(description="daemon 公钥，SPKI DER 的 base64")]
    name: str
    platform: str
    daemonVersion: str
    protocolVersion: Annotated[str, Field(pattern="^\\d+\\.\\d+$")]


class EnrollResponse(BaseModel):
    """
    POST /daemon/v1/enroll 的响应体。
    """

    daemonId: Uuid


class Envelope(BaseModel):
    """
    控制通道上每个 JSON 文本帧的信封。
    """

    id: Annotated[Uuid, Field(description="每条消息唯一，接收方按它去重")]
    type: Annotated[
        str, Field(description="消息类型，如 printer.event；不认识的类型回 ack 后忽略")
    ]
    ts: Timestamp
    body: dict[str, Any]


class ModelInfo(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
    )
    modelId: str
    modelName: str
    bedTypes: Annotated[
        list[str], Field(description="这个机型能装的板型，取切片里的板型名")
    ]


class AdapterInfo(BaseModel):
    brand: str
    version: str
    models: Annotated[
        list[ModelInfo],
        Field(description="这个适配器支持的机型，静态描述，同一适配器版本不变"),
    ]


class Hello(BaseModel):
    """
    daemon 连上后发的第一条消息。
    """

    daemonId: Uuid
    protocolVersion: Annotated[
        str, Field(description="主.次，如 1.0", pattern="^\\d+\\.\\d+$")
    ]
    daemonVersion: str
    platform: Annotated[str, Field(description="linux / windows / docker 等")]
    bootId: Annotated[Uuid, Field(description="daemon 进程每次启动生成")]
    adapters: list[AdapterInfo]


class HostStats(BaseModel):
    """
    daemon 所在主机的状态，每 60 秒一次。磁盘指 daemon 临时目录所在的盘；拿不到的字段省略。面板只留最新一份，不需要确认。
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    cpuPercent: Annotated[float | None, Field(ge=0.0, le=100.0)] = None
    load1: Annotated[float | None, Field(ge=0.0)] = None
    load5: Annotated[float | None, Field(ge=0.0)] = None
    load15: Annotated[float | None, Field(ge=0.0)] = None
    memUsedBytes: Annotated[int | None, Field(ge=0)] = None
    memTotalBytes: Annotated[int | None, Field(ge=0)] = None
    diskFreeBytes: Annotated[int | None, Field(ge=0)] = None
    diskTotalBytes: Annotated[int | None, Field(ge=0)] = None
    uptimeSeconds: Annotated[int | None, Field(ge=0)] = None
    os: Annotated[str | None, Field(description="如 linux、windows")] = None
    arch: Annotated[str | None, Field(description="如 x86_64、arm64")] = None


class Ping(BaseModel):
    """
    心跳。
    """


class Pong(BaseModel):
    """
    心跳回应。
    """


class PrinterAccessCode(BaseModel):
    """
    管理员添加打印机或重填访问码时，面板经已认证的连接把访问码交给 daemon。daemon 写进本机凭据存储成功后才回 ack，失败回带 REJECTED 的 ack。面板只在内存里经手、等确认，不落库、不进发件箱和日志；连接断了没确认就要管理员重填。
    """

    printerId: Uuid
    accessCode: Annotated[
        str,
        Field(
            description="打印机访问码明文。只在这条消息里出现，任何一方都不得写日志。",
            max_length=64,
            min_length=1,
        ),
    ]


class ConnectionUpEvent(BaseModel):
    """
    daemon 重新连上打印机；面板随后按最新快照对账。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["connection.up"]
    data: dict[str, Any] | None = None


class ConnectionDownReason(StrEnum):
    """
    ACCESS_CODE_MISSING 本机没有能用的访问码，要人重填；AUTH_FAILED 打印机拒绝了访问码；UNREACHABLE 连不上（端口被拒、建连超时、连上后太久没有报文）；TLS_FAILED 加密连接建立失败；LAN_MODE_REQUIRED 打印机没开局域网或开发者模式；UNSUPPORTED_MODEL 连上后打印机报的机型在适配器数据文件和本地覆盖文件里都没有，不再重连，直到 daemon 重启；DISABLED 打印机已停用；UNKNOWN 其他。具体原因只写 daemon 本机日志。
    """

    ACCESS_CODE_MISSING = "ACCESS_CODE_MISSING"
    AUTH_FAILED = "AUTH_FAILED"
    UNREACHABLE = "UNREACHABLE"
    TLS_FAILED = "TLS_FAILED"
    LAN_MODE_REQUIRED = "LAN_MODE_REQUIRED"
    UNSUPPORTED_MODEL = "UNSUPPORTED_MODEL"
    DISABLED = "DISABLED"
    UNKNOWN = "UNKNOWN"


class ConnectionDownData(BaseModel):
    reason: Annotated[
        ConnectionDownReason,
        Field(
            description="ACCESS_CODE_MISSING 本机没有能用的访问码，要人重填；AUTH_FAILED 打印机拒绝了访问码；UNREACHABLE 连不上（端口被拒、建连超时、连上后太久没有报文）；TLS_FAILED 加密连接建立失败；LAN_MODE_REQUIRED 打印机没开局域网或开发者模式；UNSUPPORTED_MODEL 连上后打印机报的机型在适配器数据文件和本地覆盖文件里都没有，不再重连，直到 daemon 重启；DISABLED 打印机已停用；UNKNOWN 其他。具体原因只写 daemon 本机日志。",
            title="ConnectionDownReason",
        ),
    ]


class ConnectionDownEvent(BaseModel):
    """
    daemon 连不上这台打印机。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["connection.down"]
    data: Annotated[ConnectionDownData, Field(title="ConnectionDownData")]


class JobStagedEvent(BaseModel):
    """
    文件已放到打印机上，开打指令已调用一次发送。不表示固件已开始打印。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.staged"]
    jobRef: Uuid
    data: dict[str, Any] | None = None


class JobStartedData(BaseModel):
    runIdentity: RunIdentity
    source: JobSource


class JobStartedEvent(BaseModel):
    """
    观察到设备运行开始。适用所有 source；EXTERNAL 的 jobRef 由 daemon 生成。面板按打印机与 runIdentity 幂等处理，重连不重复建立任务。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.started"]
    jobRef: Uuid
    data: Annotated[JobStartedData, Field(title="JobStartedData")]


class PauseReason(StrEnum):
    USER = "USER"
    ERROR = "ERROR"
    RUNOUT = "RUNOUT"


class JobPausedData(BaseModel):
    reason: Annotated[PauseReason, Field(title="PauseReason")]


class JobPausedEvent(BaseModel):
    """
    任务暂停。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.paused"]
    jobRef: Uuid
    data: Annotated[JobPausedData, Field(title="JobPausedData")]


class JobResumedEvent(BaseModel):
    """
    任务从暂停恢复。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.resumed"]
    jobRef: Uuid
    data: dict[str, Any] | None = None


class JobFinishedData(BaseModel):
    runIdentity: RunIdentity


class JobFinishedEvent(BaseModel):
    """
    固件明确报告该运行完成。仅来自固件，daemon 不推断。同一运行的迟到结束事件幂等处理。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.finished"]
    jobRef: Uuid
    data: Annotated[JobFinishedData, Field(title="JobFinishedData")]


class JobFailedData(BaseModel):
    runIdentity: RunIdentity
    reason: Annotated[str, Field(description="固件失败原因原文或代码")]
    beforeStart: Annotated[
        bool | None,
        Field(description="true：确认开打前失败；false：已开打；无法确认时省略"),
    ] = None


class JobFailedEvent(BaseModel):
    """
    固件明确报告该运行失败。仅来自固件；文件传输等技术失败经 command.result 报告，不产生本事件。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.failed"]
    jobRef: Uuid
    data: Annotated[JobFailedData, Field(title="JobFailedData")]


class JobCancelledData(BaseModel):
    runIdentity: Annotated[
        RunIdentity | None,
        Field(description="已观察到设备运行时必填；开打前终止时省略"),
    ] = None
    commandId: Annotated[
        Uuid | None,
        Field(description="可确认对应的面板停止命令时填写；省略不表示由设备端停止"),
    ] = None
    beforeStart: Annotated[
        bool,
        Field(
            description="true：daemon 可证明未发送开打即终止（技术结束，不属打印失败）；false：发送开打后固件报告取消"
        ),
    ]


class JobCancelledEvent(BaseModel):
    """
    任务被停止。开打后的取消须有固件取消事实。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.cancelled"]
    jobRef: Uuid
    data: Annotated[JobCancelledData, Field(title="JobCancelledData")]


class JobPartsSkippedData(BaseModel):
    runIdentity: RunIdentity
    partIds: Annotated[list[int], Field(description="固件确认已跳过的零件的完整列表")]


class JobPartsSkippedEvent(BaseModel):
    """
    该运行中固件确认跳过的零件发生变化。仅含固件确认项；已发送未确认的跳过请求不计入。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["job.parts_skipped"]
    jobRef: Uuid
    data: Annotated[JobPartsSkippedData, Field(title="JobPartsSkippedData")]


class ErrorRaisedData(BaseModel):
    error: ActiveError


class ErrorRaisedEvent(BaseModel):
    """
    打印机出现一条新报错。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["error.raised"]
    jobRef: Uuid | None = None
    data: Annotated[ErrorRaisedData, Field(title="ErrorRaisedData")]


class ErrorClearedBy(StrEnum):
    PANEL = "PANEL"
    DEVICE = "DEVICE"
    UNKNOWN = "UNKNOWN"


class ErrorClearedData(BaseModel):
    errorId: str
    clearedBy: Annotated[ErrorClearedBy, Field(title="ErrorClearedBy")]


class ErrorClearedEvent(BaseModel):
    """
    一条报错消失了。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["error.cleared"]
    jobRef: Uuid | None = None
    data: Annotated[ErrorClearedData, Field(title="ErrorClearedData")]


class FilamentRefilledEvent(BaseModel):
    """
    固件自动续料换了槽，只记日志。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["filament.refilled"]
    jobRef: Uuid | None = None
    data: Annotated[
        dict[str, Any], Field(description="fromSlot、toSlot；具体字段等真机实测后再定")
    ]


class TimelapseFile(BaseModel):
    name: str
    sizeBytes: int


class TimelapseReadyData(BaseModel):
    files: list[TimelapseFile]


class TimelapseReadyEvent(BaseModel):
    """
    延时摄影文件已经生成，等 daemon 上传。
    """

    printerId: Uuid
    bootId: Uuid
    seq: Annotated[int, Field(ge=0)]
    kind: Literal["timelapse.ready"]
    jobRef: Uuid
    data: Annotated[TimelapseReadyData, Field(title="TimelapseReadyData")]


class PrinterEvent(
    RootModel[
        ConnectionUpEvent
        | ConnectionDownEvent
        | JobStagedEvent
        | JobStartedEvent
        | JobPausedEvent
        | JobResumedEvent
        | JobFinishedEvent
        | JobFailedEvent
        | JobCancelledEvent
        | JobPartsSkippedEvent
        | ErrorRaisedEvent
        | ErrorClearedEvent
        | FilamentRefilledEvent
        | TimelapseReadyEvent
    ]
):
    root: Annotated[
        ConnectionUpEvent
        | ConnectionDownEvent
        | JobStagedEvent
        | JobStartedEvent
        | JobPausedEvent
        | JobResumedEvent
        | JobFinishedEvent
        | JobFailedEvent
        | JobCancelledEvent
        | JobPartsSkippedEvent
        | ErrorRaisedEvent
        | ErrorClearedEvent
        | FilamentRefilledEvent
        | TimelapseReadyEvent,
        Field(
            description="打印机上的一个离散事件。面板靠事件推进状态，用快照对账。同一台打印机的事件按 seq 顺序处理。",
            title="PrinterEvent",
        ),
    ]


class StateReason(StrEnum):
    """
    state 为 NOT_READY 或 BUSY 时的具体原因，只用于显示；没有具体原因时省略
    """

    FIRMWARE_UPGRADING = "FIRMWARE_UPGRADING"


class SnapshotJob(BaseModel):
    """
    打印机正在跑或刚结束的任务，没有为 null。
    """

    jobRef: Annotated[
        Uuid,
        Field(
            description="任务 ID。PANEL：受理时的 ID；EXTERNAL：daemon 首次观察到时生成并持久化"
        ),
    ]
    runIdentity: Annotated[
        RunIdentity | None,
        Field(description="尚未观察到设备运行时省略。用于停止命令的目标核对"),
    ] = None
    source: JobSource
    name: Annotated[
        str | None,
        Field(description="打印机上的任务名或文件名；仅用于显示，不作为运行判定依据"),
    ] = None
    percent: Annotated[int | None, Field(ge=0, le=100)] = None
    remainingSeconds: Annotated[int | None, Field(ge=0)] = None
    layer: Annotated[int | None, Field(ge=0)] = None
    totalLayers: Annotated[int | None, Field(ge=0)] = None
    skippedParts: Annotated[
        list[int] | None,
        Field(description="固件确认已跳过的零件；未知时省略，不以空列表代替"),
    ] = None


class PendingStartStage(StrEnum):
    QUEUED = "QUEUED"
    DOWNLOADING = "DOWNLOADING"
    UPLOADING = "UPLOADING"


class PendingStart(BaseModel):
    jobRef: Uuid
    stage: Annotated[PendingStartStage, Field(title="PendingStartStage")]


class Temperature(BaseModel):
    current: float
    target: float | None = None


class Flow1(StrEnum):
    """
    照 Bambu Studio 解析类型码第 2 位；读不到省略
    """

    STANDARD = "STANDARD"
    HIGH = "HIGH"
    TPU_HIGH = "TPU_HIGH"
    E3D_HIGH = "E3D_HIGH"


class Material(StrEnum):
    """
    照类型码第 3–4 位；读不到省略
    """

    STAINLESS = "STAINLESS"
    HARDENED = "HARDENED"
    TUNGSTEN_CARBIDE = "TUNGSTEN_CARBIDE"


class SnapshotNozzle(BaseModel):
    extruder: Annotated[int, Field(ge=1)]
    diameterMm: float
    flow: Annotated[
        Flow1 | None, Field(description="照 Bambu Studio 解析类型码第 2 位；读不到省略")
    ] = None
    material: Annotated[
        Material | None, Field(description="照类型码第 3–4 位；读不到省略")
    ] = None
    wear: Annotated[
        float | None, Field(description="磨损程度，原样转发；读不到省略")
    ] = None
    reliable: Annotated[
        bool | None, Field(description="打印机报这个喷嘴的信息可靠")
    ] = None
    residuePresetId: Annotated[
        str | None, Field(description="残留耗材的预设 ID（fila_id）；没有或读不到省略")
    ] = None
    residueColour: Annotated[
        str | None,
        Field(description="残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略"),
    ] = None


class Status(StrEnum):
    """
    挂架在读取热端信息、换热端或出错时不能派单
    """

    IDLE = "IDLE"
    READING = "READING"
    MOVING = "MOVING"
    ERROR = "ERROR"


class Reading(BaseModel):
    """
    读取热端信息的进度，READING 时报
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    current: Annotated[int, Field(description="正在读第几个", ge=1)]
    total: Annotated[int, Field(ge=1)]


class Place(StrEnum):
    RACK = "RACK"
    TOOLHEAD = "TOOLHEAD"


class SnapshotHotend(BaseModel):
    label: Annotated[str, Field(description="挂架位号（1–6）或工具头（L、R）")]
    place: Place
    extruder: Annotated[int, Field(description="能装到哪个挤出机", ge=1)]
    empty: Annotated[bool, Field(description="空位")]
    diameterMm: float | None = None
    flow: Annotated[
        Flow1 | None, Field(description="照 Bambu Studio 解析类型码第 2 位；读不到省略")
    ] = None
    material: Annotated[
        Material | None, Field(description="照类型码第 3–4 位；读不到省略")
    ] = None
    wear: Annotated[
        float | None, Field(description="磨损程度，原样转发；读不到省略")
    ] = None
    reliable: Annotated[
        bool | None, Field(description="打印机报这个喷嘴的信息可靠")
    ] = None
    residuePresetId: Annotated[
        str | None, Field(description="残留耗材的预设 ID（fila_id）；没有或读不到省略")
    ] = None
    residueColour: Annotated[
        str | None,
        Field(description="残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略"),
    ] = None


class SnapshotHotendRack(BaseModel):
    """
    AB 热端挂架（如 H2C）；没有的机型省略。直连挂架 v1 不报
    """

    status: Annotated[
        Status, Field(description="挂架在读取热端信息、换热端或出错时不能派单")
    ]
    reading: Annotated[
        Reading | None, Field(description="读取热端信息的进度，READING 时报")
    ] = None
    calibrated: Annotated[bool, Field(description="挂架已完成初始化")]
    hotends: Annotated[
        list[SnapshotHotend], Field(description="挂架各位和工具头上的热端，空位也报")
    ]


class SnapshotFilamentSwitch(BaseModel):
    """
    耗材变轨器；照 Bambu Studio，装没装看 aux 第 29 位
    """

    installed: bool
    ready: Annotated[bool, Field(description="装了且每个 AMS 单元都读到了接法")]


class Pattern(StrEnum):
    """
    单色 / 渐变 / 多拼色；读不到省略
    """

    SOLID = "SOLID"
    GRADIENT = "GRADIENT"
    MULTI = "MULTI"


class Transparency(StrEnum):
    """
    不透明 / 半透明 / 完全透明；读不到省略
    """

    NONE = "NONE"
    TRANSLUCENT = "TRANSLUCENT"
    TRANSPARENT = "TRANSPARENT"


class SnapshotTray(BaseModel):
    unit: Annotated[int, Field(description="AMS 编号；外挂料 = -1")]
    slot: int
    label: str | None = None
    brand: Annotated[
        str | None, Field(description="耗材品牌，读得到才填（如拓竹 RFID 卷为 Bambu）")
    ] = None
    material: str | None = None
    subType: str | None = None
    colour: Annotated[
        str | None, Field(description="#RRGGBB，多色料卷为第一个颜色")
    ] = None
    colours: Annotated[
        list[str] | None,
        Field(description="多色料卷的全部颜色（#RRGGBB，按顺序）；单色省略"),
    ] = None
    pattern: Annotated[
        Pattern | None, Field(description="单色 / 渐变 / 多拼色；读不到省略")
    ] = None
    transparency: Annotated[
        Transparency | None, Field(description="不透明 / 半透明 / 完全透明；读不到省略")
    ] = None
    colourCode: Annotated[
        str | None,
        Field(
            description="厂商色号，原样转发（如拓竹 tray_id_name「A01-K1」）；读不到省略。面板按型号色卡取色名"
        ),
    ] = None
    rfidUid: Annotated[
        str | None,
        Field(description="RFID 卷的唯一号，非 RFID 卷省略；面板拿它判断是否换过料"),
    ] = None
    remainingPercent: Annotated[
        int | None,
        Field(description="打印机自己估的余量，照传但面板不用来算", ge=0, le=100),
    ] = None
    extruders: Annotated[
        list[int] | None,
        Field(
            description="这个料位能送到的挤出机，按所在单元的挤出机绑定和耗材变轨器算；读不到绑定省略，映射当作够不着"
        ),
    ] = None
    presetId: Annotated[
        str | None, Field(description="耗材预设 ID（拓竹 tray_info_idx）；读不到省略")
    ] = None
    settingId: Annotated[
        str | None, Field(description="具体耗材设置 ID（拓竹 setting_id）；读不到省略")
    ] = None


class StorageMedium(BaseModel):
    medium: Annotated[str, Field(description="存储介质：INTERNAL / SD / USB")]
    present: bool
    writable: bool | None = None
    freeBytes: int | None = None
    jobTarget: Annotated[
        bool | None,
        Field(
            description="下发的打印文件写到这个介质。所有 jobTarget 的介质都不在位时，面板不派单给这台打印机"
        ),
    ] = None


class Speed(StrEnum):
    """
    打印速度档位
    """

    SILENT = "SILENT"
    STANDARD = "STANDARD"
    SPORT = "SPORT"
    LUDICROUS = "LUDICROUS"


class FanSpeeds(BaseModel):
    """
    风扇转速，百分比
    """

    part: Annotated[int | None, Field(description="部件冷却风扇", ge=0, le=100)] = None
    aux: Annotated[int | None, Field(description="辅助风扇", ge=0, le=100)] = None
    chamber: Annotated[int | None, Field(description="机箱风扇", ge=0, le=100)] = None


class ControlState(BaseModel):
    """
    设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的项省略
    """

    light: Annotated[bool | None, Field(description="腔体灯是否开着")] = None
    speed: Annotated[Speed | None, Field(description="打印速度档位")] = None
    fans: Annotated[
        FanSpeeds | None, Field(description="风扇转速，百分比", title="FanSpeeds")
    ] = None


class Extruder(RootModel[int]):
    root: Annotated[int, Field(ge=1)]


class AmsDrying(BaseModel):
    """
    正在烘干时存在
    """

    targetC: float
    remainingSeconds: Annotated[int | None, Field(ge=0)] = None


class AmsUnit(BaseModel):
    unit: Annotated[int, Field(description="AMS 编号，和料位的 unit 一致", ge=0)]
    kind: Annotated[
        str,
        Field(description="单元型号，如 AMS、AMS_2_PRO、AMS_HT、AMS_LITE；原样透传"),
    ]
    extruders: Annotated[
        list[Extruder] | None,
        Field(
            description="照 Bambu Studio 解析 info（第 8–11 位所接挤出机；0xE 且装了变轨器时两侧都能送）得到的挤出机；读不到省略"
        ),
    ] = None
    humidityPercent: Annotated[
        int | None, Field(description="相对湿度；不支持时省略", ge=0, le=100)
    ] = None
    temperatureC: Annotated[
        float | None, Field(description="单元内温度；不支持时省略")
    ] = None
    drying: Annotated[
        AmsDrying | None, Field(description="正在烘干时存在", title="AmsDrying")
    ] = None


class CameraCapabilities(BaseModel):
    stream: bool
    snapshot: bool


class PrintOptionValue(StrEnum):
    AUTO = "AUTO"
    ON = "ON"
    OFF = "OFF"


class PrintOptionValues(RootModel[list[PrintOptionValue]]):
    root: Annotated[list[PrintOptionValue], Field(title="PrintOptionValues")]


class PrintOptionValues1(RootModel[list[PrintOptionValue]]):
    root: Annotated[list[PrintOptionValue], Field(title="PrintOptionValues")]


class PrintOptionValues2(RootModel[list[PrintOptionValue]]):
    root: Annotated[list[PrintOptionValue], Field(title="PrintOptionValues")]


class PrintOptionCapabilities(BaseModel):
    """
    打印机报告支持的开打前校准选项，每项列出可选值；不支持的项省略。随固件上报变化
    """

    model_config = ConfigDict(
        extra="forbid",
    )
    bedLeveling: Annotated[
        PrintOptionValues | None, Field(title="PrintOptionValues")
    ] = None
    flowCalibration: Annotated[
        PrintOptionValues1 | None, Field(title="PrintOptionValues")
    ] = None
    nozzleOffsetCalibration: Annotated[
        PrintOptionValues2 | None, Field(title="PrintOptionValues")
    ] = None


class PrinterSnapshot(BaseModel):
    """
    整台打印机的完整状态（不是增量），变化时发，同一台最多每秒一次。不确认、不重发，下一份会覆盖它。拿不到的字段省略，不填假值。
    """

    printerId: Uuid
    bootId: Annotated[Uuid, Field(description="daemon 这次启动的标识")]
    seq: Annotated[
        int,
        Field(
            description="这台打印机在这次启动里单调递增；面板丢掉比已处理的更旧的快照",
            ge=0,
        ),
    ]
    connected: Annotated[bool, Field(description="daemon 现在连不连得上这台打印机")]
    state: NormalizedState
    stateReason: Annotated[
        StateReason | None,
        Field(
            description="state 为 NOT_READY 或 BUSY 时的具体原因，只用于显示；没有具体原因时省略"
        ),
    ] = None
    substage: Substage | None = None
    job: Annotated[
        SnapshotJob | None,
        Field(
            description="打印机正在跑或刚结束的任务，没有为 null。", title="SnapshotJob"
        ),
    ] = None
    pendingStarts: Annotated[
        list[PendingStart] | None,
        Field(
            description="daemon 已受理、尚未发送开打指令的任务（处于本次执行的文件传输中）。已持久化为不再开打的不列。用于对账识别进行中的任务。"
        ),
    ] = None
    temps: Annotated[
        dict[str, Temperature] | None, Field(description="键如 nozzle1、bed、chamber")
    ] = None
    nozzles: Annotated[
        list[SnapshotNozzle] | None, Field(description="装在各挤出机上的喷嘴")
    ] = None
    hotendRack: Annotated[
        SnapshotHotendRack | None,
        Field(
            description="AB 热端挂架（如 H2C）；没有的机型省略。直连挂架 v1 不报",
            title="SnapshotHotendRack",
        ),
    ] = None
    filamentSwitch: Annotated[
        SnapshotFilamentSwitch | None,
        Field(
            description="耗材变轨器；照 Bambu Studio，装没装看 aux 第 29 位",
            title="SnapshotFilamentSwitch",
        ),
    ] = None
    trays: list[SnapshotTray] | None = None
    bedType: str | None = None
    storage: list[StorageMedium] | None = None
    activeErrors: list[ActiveError] | None = None
    modelId: Annotated[
        str | None,
        Field(
            description="打印机自己报的机型代号（如拓竹 X2D 是 N6），和切片文件里的机型代号是同一套；不知道时省略"
        ),
    ] = None
    modelName: Annotated[str | None, Field(description="给人看的机型名")] = None
    controls: Annotated[
        ControlState | None,
        Field(
            description="设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的项省略",
            title="ControlState",
        ),
    ] = None
    amsUnits: Annotated[
        list[AmsUnit] | None, Field(description="接着的 AMS 单元；外挂料不在其中")
    ] = None
    camera: Annotated[CameraCapabilities | None, Field(title="CameraCapabilities")] = (
        None
    )
    printOptions: Annotated[
        PrintOptionCapabilities | None,
        Field(
            description="打印机报告支持的开打前校准选项，每项列出可选值；不支持的项省略。随固件上报变化",
            title="PrintOptionCapabilities",
        ),
    ] = None
    deviceBoot: Annotated[
        str | None,
        Field(description="适配器给的打印机这次开机的标识，拿不到就省略；只用于显示"),
    ] = None
    runSeq: Annotated[
        int,
        Field(
            description="daemon 为该打印机维护的保守运行序号，持久化，单调递增：观察到一次新运行加一；失去观察期间无法证明未运行也加一。仅用于开打前检查（防止在可能未清板时开打）；不作为建立任务、判定旧任务失败或运行身份的依据。",
            ge=0,
        ),
    ]


class PrintersAssign(BaseModel):
    """
    这个 daemon 负责哪些打印机，每次都是完整列表。列表里没有的打印机，daemon 断开它并删掉它的本地状态。
    """

    printers: list[AssignedPrinter]


class TokenRenew(BaseModel):
    """
    HTTP 令牌到期前面板换新的。
    """

    httpToken: str
    httpTokenExpiresAt: Timestamp


class UpgradeRequired(BaseModel):
    """
    daemon 的协议版本太老，面板发完这条就断开。
    """

    minProtocolVersion: Annotated[str, Field(pattern="^\\d+\\.\\d+$")]
    upgradeCommand: Annotated[
        str, Field(description="给人执行的升级命令；daemon 只记进日志，不自动升级")
    ]


class Welcome(BaseModel):
    """
    认证通过。daemon 用 serverTime 算出和面板的时钟差，之后按面板的时间判断命令是否过期。
    """

    sessionId: Uuid
    protocolVersion: Annotated[str, Field(pattern="^\\d+\\.\\d+$")]
    recoveryGeneration: RecoveryGeneration
    serverTime: Timestamp
    heartbeatSeconds: Annotated[int, Field(ge=1)]
    httpToken: Annotated[
        str, Field(description="调 HTTP 接口用的令牌，和这条连接同生共死")
    ]
    httpTokenExpiresAt: Timestamp
    printers: list[AssignedPrinter]
    config: DaemonConfig

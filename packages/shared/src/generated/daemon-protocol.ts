// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/**
 * UUIDv7
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Uuid".
 */
export type Uuid = string
/**
 * RFC 3339 UTC 时间
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Timestamp".
 */
export type Timestamp = string
/**
 * 任务来源。PANEL：面板受理的打印请求；EXTERNAL：设备屏幕或其他软件发起、经 daemon 观察到的运行。两者生命周期相同。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "JobSource".
 */
export type JobSource = ("PANEL" | "EXTERNAL")
/**
 * 设备运行的稳定标识。daemon 首次观察到该运行时生成并持久化，与 jobRef 绑定；固件提供运行标识时以其为依据；不得仅凭文件名判定同一运行。重连后沿用。面板视为不透明字符串，仅做相等比较。与 runSeq 无关。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "RunIdentity".
 */
export type RunIdentity = string
/**
 * 面板命令的恢复代次。正常重连不变；面板每次从备份恢复后生成新值。daemon 仅受理与当前会话代次一致的命令；代次变化时，先持久化作废旧代次未发送的命令与未开打的传输流水线并清理其自有临时文件。已可能发送的开打不重放，不自动停止运行。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "RecoveryGeneration".
 */
export type RecoveryGeneration = string
/**
 * 适配器上报的标准设备状态，不是面板的打印机状态；换算只在面板做。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "NormalizedState".
 */
export type NormalizedState = ("OFFLINE" | "NOT_READY" | "IDLE" | "BUSY" | "PREPARING" | "PRINTING" | "PAUSED" | "ERROR_PAUSED" | "FINISHED" | "FAILED" | "CANCELLED" | "FAULT" | "UNKNOWN")
/**
 * 标准子阶段，只用于展示。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Substage".
 */
export type Substage = ("HEATING_BED" | "HEATING_NOZZLE" | "HEATING_CHAMBER" | "COOLING" | "HOMING" | "LEVELING" | "CALIBRATING" | "CLEANING_NOZZLE" | "INSPECTING_FIRST_LAYER" | "IDENTIFYING_PLATE" | "CHANGING_FILAMENT" | "LOADING_FILAMENT" | "UNLOADING_FILAMENT" | "OTHER")
/**
 * 报错可选的标准动作。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "StandardErrorAction".
 */
export type StandardErrorAction = ("RESUME" | "RESUME_ACCEPT_DEFECTS" | "RESUME_PROBLEM_SOLVED" | "RETRY" | "CONFIRM_DONE" | "IGNORE" | "IGNORE_PERMANENTLY" | "ACKNOWLEDGE" | "STOP" | "ABORT_OPERATION" | "SILENCE_ALARM" | "RECHECK" | "FIRMWARE_RESTART" | "EMERGENCY_STOP")
export type ErrorSeverity = ("FATAL" | "ERROR" | "WARNING" | "INFO")
/**
 * ACCEPTED：job.start 的传输流水线已受理，未开打。SENT：设备动作已调用一次发送且本地发送成功；不保证固件接受或执行，不推进任务阶段。DONE：只读查询或 daemon 技术工作已完成（如列目录）；不表示设备动作完成。REJECTED：未发送（不在白名单、状态不允许、目标运行已变、参数无效）。EXPIRED：受理时已过期，未发送，且此后不再发送。FAILED：发送调用或传输流水线失败；不等于打印失败。同一命令可先回 ACCEPTED 再回 SENT 或 FAILED，以最后一次为准。任务开始与结束仅依据固件事件。
 */
export type CommandStatus = ("ACCEPTED" | "SENT" | "DONE" | "REJECTED" | "EXPIRED" | "FAILED")
/**
 * 机器可读的原因。REJECTED：UNSUPPORTED_COMMAND 不认识或不在白名单；NOT_ALLOWED_IN_STATE 打印机当前状态或模式不允许（message 写具体哪种，如 PRINTER_BUSY、PRINTER_USED）；RUN_MISMATCH 目标运行已变化；INVALID_PARAMS 参数不对、超设备限值或这台打印机不归这个 daemon；STALE_GENERATION 命令的 recoveryGeneration 不是 daemon 当前记录的恢复代次。EXPIRED：EXPIRED。FAILED：DEVICE_REJECTED 固件拒绝，message 照传原文；SEND_FAILED 发送调用失败；TRANSFER_FAILED 传文件重试耗尽或 daemon 在发起打印前重启；STREAM_UNAVAILABLE 拉不到实况；INTERNAL daemon 自身出错。DONE：NOT_RUNNING 停止的目标没在打印机上跑，只记下不再开打，什么都没发给打印机。其余情况为 null。
 */
export type CommandResultCode = ("UNSUPPORTED_COMMAND" | "NOT_ALLOWED_IN_STATE" | "RUN_MISMATCH" | "INVALID_PARAMS" | "EXPIRED" | "DEVICE_REJECTED" | "SEND_FAILED" | "TRANSFER_FAILED" | "STREAM_UNAVAILABLE" | "INTERNAL" | "NOT_RUNNING" | "STALE_GENERATION" | null)
/**
 * 面板发给 daemon 的命令。仅执行此处列出的类型，其他回 REJECTED（UNSUPPORTED_COMMAND）。同一 commandId 至多向设备发送一次：发送前持久化受理记录；重启后无法确认是否已发送时不重发。recoveryGeneration 与当前会话不一致时回 REJECTED（STALE_GENERATION）。camera.open 含短期推流令牌，不进入持久发件箱或日志，断线后重新签发，不补投；其他命令不含秘密。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Command".
 */
export type Command = (JobStartCommand | JobStopCommand | JobSkipPartsCommand | ErrorResolveCommand | ControlCommand | TraySetCommand | RefreshCommand | HotendPlanCommand | StorageListCommand | CameraOpenCommand | CameraCloseCommand | SnapshotModeCommand | SnapshotNowCommand | TimelapseCollectCommand)
export type PrintOption = ("AUTO" | "ON" | "OFF")
export type PrintOption1 = ("AUTO" | "ON" | "OFF")
export type PrintOption2 = ("AUTO" | "ON" | "OFF")
export type SnapshotReason = ("FIRST_VIEWER" | "ERROR")
/**
 * 打印机上的一个离散事件。面板靠事件推进状态，用快照对账。同一台打印机的事件按 seq 顺序处理。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrinterEvent".
 */
export type PrinterEvent = (ConnectionUpEvent | ConnectionDownEvent | JobStagedEvent | JobStartedEvent | JobPausedEvent | JobResumedEvent | JobFinishedEvent | JobFailedEvent | JobCancelledEvent | JobPartsSkippedEvent | ErrorRaisedEvent | ErrorClearedEvent | FilamentRefilledEvent | TimelapseReadyEvent)
/**
 * ACCESS_CODE_MISSING 本机没有能用的访问码，要人重填；AUTH_FAILED 打印机拒绝了访问码；UNREACHABLE 连不上（端口被拒、建连超时、连上后太久没有报文）；TLS_FAILED 加密连接建立失败；LAN_MODE_REQUIRED 打印机没开局域网或开发者模式；UNSUPPORTED_MODEL 连上后打印机报的机型在适配器数据文件和本地覆盖文件里都没有，不再重连，直到 daemon 重启；DISABLED 打印机已停用；UNKNOWN 其他。具体原因只写 daemon 本机日志。
 */
export type ConnectionDownReason = ("ACCESS_CODE_MISSING" | "AUTH_FAILED" | "UNREACHABLE" | "TLS_FAILED" | "LAN_MODE_REQUIRED" | "UNSUPPORTED_MODEL" | "DISABLED" | "UNKNOWN")
export type PauseReason = ("USER" | "ERROR" | "RUNOUT")
export type ErrorClearedBy = ("PANEL" | "DEVICE" | "UNKNOWN")
/**
 * 打印机正在跑或刚结束的任务，没有为 null。
 */
export type SnapshotJob = ({
/**
 * UUIDv7
 */
jobRef: string
/**
 * 设备运行的稳定标识。daemon 首次观察到该运行时生成并持久化，与 jobRef 绑定；固件提供运行标识时以其为依据；不得仅凭文件名判定同一运行。重连后沿用。面板视为不透明字符串，仅做相等比较。与 runSeq 无关。
 */
runIdentity?: string
source: JobSource
/**
 * 打印机上的任务名或文件名；仅用于显示，不作为运行判定依据
 */
name?: string
percent?: number
remainingSeconds?: number
layer?: number
totalLayers?: number
/**
 * 固件确认已跳过的零件；未知时省略，不以空列表代替
 */
skippedParts?: number[]
} | null)
export type PendingStartStage = ("QUEUED" | "DOWNLOADING" | "UPLOADING")
export type PrintOptionValues = ("AUTO" | "ON" | "OFF")[]
export type PrintOptionValues1 = ("AUTO" | "ON" | "OFF")[]
export type PrintOptionValues2 = ("AUTO" | "ON" | "OFF")[]

/**
 * daemon 协议的全部消息，由 schema/daemon/v1/ 下的文件合成。
 */
export interface DaemonProtocol {
[k: string]: unknown
}
/**
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "ErrorActionOption".
 */
export interface ErrorActionOption {
action: StandardErrorAction
/**
 * 厂商原始按钮 ID，排查用
 */
vendorActionId?: (string | number)
label: string
/**
 * 必须有人在机器旁处理过才能点
 */
requiresOnSite: boolean
/**
 * 会终止任务
 */
destructive: boolean
}
/**
 * 打印机上一条还没消失的报错。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "ActiveError".
 */
export interface ActiveError {
/**
 * 本次报错的唯一 ID，适配器生成
 */
errorId: string
/**
 * 厂商原始码
 */
vendorCode: string
/**
 * 报错来源通道，如 print_error、hms
 */
channel: string
severity: ErrorSeverity
/**
 * 如 ams、toolhead
 */
module?: string
message?: string
helpUrl?: string
/**
 * 是否卡住了当前任务
 */
blocksJob: boolean
actions: ErrorActionOption[]
raisedAt: Timestamp
}
/**
 * 分配给这个 daemon 的一台打印机。是不是系统任务以面板下发的为准。不带访问码：访问码由 printer.access_code 单独交给 daemon 保存。维护中的打印机仍在列表中，照常连接与上报。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "AssignedPrinter".
 */
export interface AssignedPrinter {
printerId: Uuid
/**
 * 适配器品牌，如 bambu
 */
brand: string
serial: string
/**
 * 打印机在局域网里的地址
 */
host: string
currentJobRef: (string | null)
/**
 * 已结束且打印机上可能留有本系统文件待清理的任务。不构成删除授权；删除以 daemon 自有传输清单为依据
 */
cleanupJobRefs: Uuid[]
/**
 * 面板已知的这台打印机的最大运行序号；daemon 丢了本地状态时从比它大的数重新开始
 */
knownRunSeq?: number
}
/**
 * 面板下发给 daemon 的参数。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "DaemonConfig".
 */
export interface DaemonConfig {
snapshot: SnapshotConfig
/**
 * 下载或上传文件每次尝试的超时，从真正开始传起算
 */
transferTimeoutSeconds: number
/**
 * 同时下载的文件数
 */
downloadConcurrency: number
/**
 * 是否被动监听局域网里的打印机广播
 */
discoveryEnabled: boolean
}
export interface SnapshotConfig {
/**
 * 有人在看时的抓拍间隔
 */
watchedSeconds: number
/**
 * 没人看时的抓拍间隔
 */
unwatchedSeconds: number
/**
 * 多台打印机之间错开的秒数
 */
staggerSeconds: number
/**
 * 抓拍上传的总速率上限
 */
uploadKbps: number
}
/**
 * 接收方处理完一条需要确认的消息后回。重复收到的消息也直接回 ack，不再处理。带 REJECTED 的 ack 表示没有处理成功，目前只用于 printer.access_code。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Ack".
 */
export interface Ack {
/**
 * UUIDv7
 */
id: string
/**
 * 只用于 printer.access_code：没有处理成功。面板收到后不记访问码已更新，把 detail 原样显示给控制台里的管理员，提示重填或排查守护进程所在的电脑。
 */
rejected?: {
/**
 * INVALID：消息不合契约；STORE_FAILED：daemon 没能把访问码写进本机凭据存储
 */
reason: ("INVALID" | "STORE_FAILED")
/**
 * 给管理员看的完整诊断，如出错的字段和规则、系统错误码、文件路径。绝不包含访问码本身。
 */
detail: string
}
}
/**
 * daemon 用私钥对挑战签名。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Auth".
 */
export interface Auth {
/**
 * RSA-PSS（SHA-256，盐长 32）签名的 base64。签的是 UTF-8 字符串 "platerelay-daemon-auth/v1\n" + daemonId + "\n" + nonce + "\n" + 面板的 origin
 */
signature: string
}
/**
 * 面板对 hello 的回应。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Challenge".
 */
export interface Challenge {
/**
 * 32 字节随机数的 base64，只能用一次，30 秒内有效
 */
nonce: string
serverTime: Timestamp
}
/**
 * daemon 对一条命令的回复。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "CommandResult".
 */
export interface CommandResult {
commandId: Uuid
status: CommandStatus
code?: CommandResultCode
/**
 * 固件或打印机原样返回的内容
 */
message?: (string | null)
/**
 * 按命令类型：job.start 的 step（queued / download / upload）和 attempts，storage.list 的 media 和 files，hotend.plan 的 version 和 mapping 等
 */
data?: {

}
}
/**
 * 下载文件、上传至打印机并开打，均属同一任务；不要求关联订单。仅接受 .gcode.3mf。进入下载队列即回 ACCEPTED。下载与上传各自最多尝试 3 次；开打指令至多发送一次，发送后不再重试任何步骤。
 */
export interface JobStartCommand {
commandId: Uuid
printerId: Uuid
kind: "job.start"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: JobStartParams
}
export interface JobStartParams {
jobRef: Uuid
/**
 * 面板派单时见到的运行序号；发开打指令前对不上就拒绝，什么都不发
 */
expectedRunSeq: number
file: JobFile
plateIndex: number
bedType: string
mapping: FilamentMapping[]
timelapse: boolean
printOptions?: PrintOptions
}
export interface JobFile {
fileId: Uuid
sha256: string
sizeBytes: number
}
export interface FilamentMapping {
/**
 * 切片文件里的耗材槽
 */
sliceSlot: number
extruder: number
unit: number
slot: number
/**
 * 带 AB 热端挂架的机型：这个耗材用的热端（挂架位号 1–6 或工具头 L、R）；其他机型省略。daemon 照 Bambu Studio 的打印指令格式下发
 */
hotend?: string
}
/**
 * 开打前的校准选项，面板已按打印机能力和系统设置补齐；只带打印机支持的项。AUTO 由打印机判断是否需要
 */
export interface PrintOptions {
bedLeveling?: PrintOption
flowCalibration?: PrintOption1
nozzleOffsetCalibration?: PrintOption2
}
/**
 * 停止任务；适用于传输、准备、打印、暂停。未发送开打：中止传输，持久化不再开打，报 job.cancelled（beforeStart = true）。已在运行：发送前核对 jobRef 与 expectedRunIdentity，不一致或无法确认时回 REJECTED（RUN_MISMATCH），不发送无目标停止。固件仅支持无条件停止时，核对与执行之间不保证原子。
 */
export interface JobStopCommand {
commandId: Uuid
printerId: Uuid
kind: "job.stop"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: JobStopParams
}
export interface JobStopParams {
jobRef: Uuid
/**
 * 目标运行。已观察到运行的任务必填（任一 source）；传输中、未开打的任务省略
 */
expectedRunIdentity?: string
}
/**
 * 跳过零件。发送不表示已跳过；以固件确认（job.parts_skipped）为准。
 */
export interface JobSkipPartsCommand {
commandId: Uuid
printerId: Uuid
kind: "job.skip_parts"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: JobSkipPartsParams
}
export interface JobSkipPartsParams {
jobRef: Uuid
/**
 * 目标运行；与当前运行不一致时回 REJECTED（RUN_MISMATCH）
 */
expectedRunIdentity: string
partIds: number[]
}
/**
 * 对报错执行一个标准动作。终止任务的动作须带目标运行，核对规则同 job.stop。
 */
export interface ErrorResolveCommand {
commandId: Uuid
printerId: Uuid
kind: "error.resolve"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: ErrorResolveParams
}
export interface ErrorResolveParams {
errorId: string
action: StandardErrorAction
/**
 * UUIDv7
 */
jobRef?: string
/**
 * 终止任务的动作且已观察到运行时必填；核对规则同 job.stop
 */
expectedRunIdentity?: string
}
/**
 * 设备控制：灯、温度、风扇、速度、暂停、继续、烘干等。
 */
export interface ControlCommand {
commandId: Uuid
printerId: Uuid
kind: "control"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: ControlParams
}
export interface ControlParams {
/**
 * 须在该机型静态命令清单中。停止不经此命令，使用 job.stop
 */
action: string
/**
 * 设定值一律是目标值，不用切换或加减
 */
args: {

}
}
/**
 * 设置料位耗材（设定值命令）。RFID 料位或打印中正在使用的料位回 REJECTED（NOT_ALLOWED_IN_STATE）。
 */
export interface TraySetCommand {
commandId: Uuid
printerId: Uuid
kind: "tray.set"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: TraySetParams
}
export interface TraySetParams {
/**
 * AMS 编号；外挂料 = -1
 */
unit: number
slot: number
filament: FilamentSpec
}
/**
 * 与品牌无关的耗材描述；驱动换成本品牌的耗材编号，对不上时用该材料的通用预设
 */
export interface FilamentSpec {
/**
 * 如 Bambu；null = 通用
 */
brand: (string | null)
/**
 * 如 PLA、PETG
 */
material: string
/**
 * 如 Basic、HF、Matte
 */
subType: (string | null)
colour: string
nozzleTempMin: (number | null)
nozzleTempMax: (number | null)
}
/**
 * 让打印机重新上报一次完整状态（只读）。
 */
export interface RefreshCommand {
commandId: Uuid
printerId: Uuid
kind: "refresh"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: {

}
}
/**
 * 向打印机查自动热端方案（拓竹 get_auto_nozzle_mapping，只读）。带 AB 热端挂架的机型才用。结果在 CommandResult.data：status 为 DONE 时 data.mapping 为「分组（version 1）或耗材槽（version 0）→ 热端」，失败时 code 为 DEVICE_REJECTED，message 为打印机给的原因。
 */
export interface HotendPlanCommand {
commandId: Uuid
printerId: Uuid
kind: "hotend.plan"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: HotendPlanParams
}
export interface HotendPlanParams {
/**
 * 切片的逻辑喷嘴分组
 */
groups: NozzleGroup[]
/**
 * 各耗材所在分组和映射到的料位，供打印机不支持分组时按耗材回答
 */
filaments: PlanFilament[]
/**
 * 切片的换料顺序（耗材槽）
 */
sequence: number[]
/**
 * 这次打印选的动态流量校准；打印机按它分配热端，和开打时发的一致
 */
flowCalibration?: ("AUTO" | "ON" | "OFF")
}
export interface NozzleGroup {
group: number
extruder: number
diameterMm: number
flow: ("STANDARD" | "HIGH" | "TPU_HIGH" | "E3D_HIGH")
}
export interface PlanFilament {
sliceSlot: number
groups: number[]
unit: number
slot: number
presetId?: string
/**
 * #RRGGBB
 */
colour?: string
}
/**
 * 列出打印机存储里的文件（只读，不删不下载）。
 */
export interface StorageListCommand {
commandId: Uuid
printerId: Uuid
kind: "storage.list"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: {

}
}
/**
 * 开始往媒体服务推实况。
 */
export interface CameraOpenCommand {
commandId: Uuid
printerId: Uuid
kind: "camera.open"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: (VideoStreamParams | JpegFramesParams)
}
export interface VideoStreamParams {
srtUrl: string
rtspsUrl: string
publishToken: string
latencyMs: number
expiresAt: Timestamp
}
export interface JpegFramesParams {
framesUrl: string
}
/**
 * 停止推实况。
 */
export interface CameraCloseCommand {
commandId: Uuid
printerId: Uuid
kind: "camera.close"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: {

}
}
/**
 * 切换抓拍频率。
 */
export interface SnapshotModeCommand {
commandId: Uuid
printerId: Uuid
kind: "snapshot.mode"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: SnapshotModeParams
}
export interface SnapshotModeParams {
/**
 * 这台打印机现在有没有人在看
 */
watched: boolean
}
/**
 * 立刻抓拍一张。
 */
export interface SnapshotNowCommand {
commandId: Uuid
printerId: Uuid
kind: "snapshot.now"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: SnapshotNowParams
}
export interface SnapshotNowParams {
reason: SnapshotReason
}
/**
 * 取回并上传这个任务的延时摄影。
 */
export interface TimelapseCollectCommand {
commandId: Uuid
printerId: Uuid
kind: "timelapse.collect"
recoveryGeneration: RecoveryGeneration
/**
 * RFC 3339 UTC 时间
 */
expiresAt: string
params: TimelapseCollectParams
}
export interface TimelapseCollectParams {
jobRef: Uuid
}
/**
 * 面板设置变了且和 daemon 有关时下发。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "ConfigUpdate".
 */
export interface ConfigUpdate {
snapshot: SnapshotConfig
/**
 * 下载或上传文件每次尝试的超时，从真正开始传起算
 */
transferTimeoutSeconds: number
/**
 * 同时下载的文件数
 */
downloadConcurrency: number
/**
 * 是否被动监听局域网里的打印机广播
 */
discoveryEnabled: boolean
}
/**
 * 被动监听局域网广播听到的打印机，每次是完整列表，有变化时发，最多每 10 秒一次。只听不发。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "DiscoveryReport".
 */
export interface DiscoveryReport {
printers: DiscoveredPrinter[]
}
export interface DiscoveredPrinter {
brand: string
serial: string
host: string
modelId?: string
name?: string
/**
 * 按 modelId 查适配器数据文件和本地覆盖文件，都没有就是 false，面板列出但不能添加
 */
supported: boolean
lastSeenAt: Timestamp
}
/**
 * POST /daemon/v1/enroll 的请求体。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "EnrollRequest".
 */
export interface EnrollRequest {
/**
 * 一次性注册令牌，15 分钟有效，用一次就作废。以 pre_ 开头，后接 32 字节随机数的 base64url
 */
token: string
/**
 * daemon 公钥，SPKI DER 的 base64
 */
publicKey: string
name: string
platform: string
daemonVersion: string
protocolVersion: string
}
/**
 * POST /daemon/v1/enroll 的响应体。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "EnrollResponse".
 */
export interface EnrollResponse {
daemonId: Uuid
}
/**
 * 控制通道上每个 JSON 文本帧的信封。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Envelope".
 */
export interface Envelope {
/**
 * UUIDv7
 */
id: string
/**
 * 消息类型，如 printer.event；不认识的类型回 ack 后忽略
 */
type: string
ts: Timestamp
body: {

}
}
/**
 * daemon 连上后发的第一条消息。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Hello".
 */
export interface Hello {
daemonId: Uuid
/**
 * 主.次，如 1.0
 */
protocolVersion: string
daemonVersion: string
/**
 * linux / windows / docker 等
 */
platform: string
/**
 * UUIDv7
 */
bootId: string
adapters: AdapterInfo[]
}
export interface AdapterInfo {
brand: string
version: string
/**
 * 这个适配器支持的机型，静态描述，同一适配器版本不变
 */
models: ModelInfo[]
}
export interface ModelInfo {
modelId: string
modelName: string
/**
 * 这个机型能装的板型，取切片里的板型名
 */
bedTypes: string[]
}
/**
 * daemon 所在主机的状态，每 60 秒一次。磁盘指 daemon 临时目录所在的盘；拿不到的字段省略。面板只留最新一份，不需要确认。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "HostStats".
 */
export interface HostStats {
cpuPercent?: number
load1?: number
load5?: number
load15?: number
memUsedBytes?: number
memTotalBytes?: number
diskFreeBytes?: number
diskTotalBytes?: number
uptimeSeconds?: number
/**
 * 如 linux、windows
 */
os?: string
/**
 * 如 x86_64、arm64
 */
arch?: string
}
/**
 * 心跳。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Ping".
 */
export interface Ping {

}
/**
 * 心跳回应。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Pong".
 */
export interface Pong {

}
/**
 * 管理员添加打印机或重填访问码时，面板经已认证的连接把访问码交给 daemon。daemon 写进本机凭据存储成功后才回 ack，失败回带 REJECTED 的 ack。面板只在内存里经手、等确认，不落库、不进发件箱和日志；连接断了没确认就要管理员重填。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrinterAccessCode".
 */
export interface PrinterAccessCode {
printerId: Uuid
/**
 * 打印机访问码明文。只在这条消息里出现，任何一方都不得写日志。
 */
accessCode: string
}
/**
 * daemon 重新连上打印机；面板随后按最新快照对账。
 */
export interface ConnectionUpEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "connection.up"
data?: {

}
}
/**
 * daemon 连不上这台打印机。
 */
export interface ConnectionDownEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "connection.down"
data: ConnectionDownData
}
export interface ConnectionDownData {
reason: ConnectionDownReason
}
/**
 * 文件已放到打印机上，开打指令已调用一次发送。不表示固件已开始打印。
 */
export interface JobStagedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.staged"
jobRef: Uuid
data?: {

}
}
/**
 * 观察到设备运行开始。适用所有 source；EXTERNAL 的 jobRef 由 daemon 生成。面板按打印机与 runIdentity 幂等处理，重连不重复建立任务。
 */
export interface JobStartedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.started"
jobRef: Uuid
data: JobStartedData
}
export interface JobStartedData {
runIdentity: RunIdentity
source: JobSource
}
/**
 * 任务暂停。
 */
export interface JobPausedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.paused"
jobRef: Uuid
data: JobPausedData
}
export interface JobPausedData {
reason: PauseReason
}
/**
 * 任务从暂停恢复。
 */
export interface JobResumedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.resumed"
jobRef: Uuid
data?: {

}
}
/**
 * 固件明确报告该运行完成。仅来自固件，daemon 不推断。同一运行的迟到结束事件幂等处理。
 */
export interface JobFinishedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.finished"
jobRef: Uuid
data: JobFinishedData
}
export interface JobFinishedData {
runIdentity: RunIdentity
}
/**
 * 固件明确报告该运行失败。仅来自固件；文件传输等技术失败经 command.result 报告，不产生本事件。
 */
export interface JobFailedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.failed"
jobRef: Uuid
data: JobFailedData
}
export interface JobFailedData {
runIdentity: RunIdentity
/**
 * 固件失败原因原文或代码
 */
reason: string
/**
 * true：确认开打前失败；false：已开打；无法确认时省略
 */
beforeStart?: boolean
}
/**
 * 任务被停止。开打后的取消须有固件取消事实。
 */
export interface JobCancelledEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.cancelled"
jobRef: Uuid
data: JobCancelledData
}
export interface JobCancelledData {
/**
 * 设备运行的稳定标识。daemon 首次观察到该运行时生成并持久化，与 jobRef 绑定；固件提供运行标识时以其为依据；不得仅凭文件名判定同一运行。重连后沿用。面板视为不透明字符串，仅做相等比较。与 runSeq 无关。
 */
runIdentity?: string
/**
 * UUIDv7
 */
commandId?: string
/**
 * true：daemon 可证明未发送开打即终止（技术结束，不属打印失败）；false：发送开打后固件报告取消
 */
beforeStart: boolean
}
/**
 * 该运行中固件确认跳过的零件发生变化。仅含固件确认项；已发送未确认的跳过请求不计入。
 */
export interface JobPartsSkippedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "job.parts_skipped"
jobRef: Uuid
data: JobPartsSkippedData
}
export interface JobPartsSkippedData {
runIdentity: RunIdentity
/**
 * 固件确认已跳过的零件的完整列表
 */
partIds: number[]
}
/**
 * 打印机出现一条新报错。
 */
export interface ErrorRaisedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "error.raised"
jobRef?: Uuid
data: ErrorRaisedData
}
export interface ErrorRaisedData {
error: ActiveError
}
/**
 * 一条报错消失了。
 */
export interface ErrorClearedEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "error.cleared"
jobRef?: Uuid
data: ErrorClearedData
}
export interface ErrorClearedData {
errorId: string
clearedBy: ErrorClearedBy
}
/**
 * 固件自动续料换了槽，只记日志。
 */
export interface FilamentRefilledEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "filament.refilled"
jobRef?: Uuid
/**
 * fromSlot、toSlot；具体字段等真机实测后再定
 */
data: {

}
}
/**
 * 延时摄影文件已经生成，等 daemon 上传。
 */
export interface TimelapseReadyEvent {
printerId: Uuid
bootId: Uuid
seq: number
kind: "timelapse.ready"
jobRef: Uuid
data: TimelapseReadyData
}
export interface TimelapseReadyData {
files: TimelapseFile[]
}
export interface TimelapseFile {
name: string
sizeBytes: number
}
/**
 * 整台打印机的完整状态（不是增量），变化时发，同一台最多每秒一次。不确认、不重发，下一份会覆盖它。拿不到的字段省略，不填假值。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrinterSnapshot".
 */
export interface PrinterSnapshot {
printerId: Uuid
/**
 * UUIDv7
 */
bootId: string
/**
 * 这台打印机在这次启动里单调递增；面板丢掉比已处理的更旧的快照
 */
seq: number
/**
 * daemon 现在连不连得上这台打印机
 */
connected: boolean
state: NormalizedState
/**
 * state 为 NOT_READY 或 BUSY 时的具体原因，只用于显示；没有具体原因时省略
 */
stateReason?: "FIRMWARE_UPGRADING"
substage?: (Substage | null)
job?: SnapshotJob
/**
 * daemon 已受理、尚未发送开打指令的任务（处于本次执行的文件传输中）。已持久化为不再开打的不列。用于对账识别进行中的任务。
 */
pendingStarts?: PendingStart[]
/**
 * 键如 nozzle1、bed、chamber
 */
temps?: {
[k: string]: Temperature
}
/**
 * 装在各挤出机上的喷嘴
 */
nozzles?: SnapshotNozzle[]
hotendRack?: SnapshotHotendRack
filamentSwitch?: SnapshotFilamentSwitch
trays?: SnapshotTray[]
bedType?: string
storage?: StorageMedium[]
activeErrors?: ActiveError[]
/**
 * 打印机自己报的机型代号（如拓竹 X2D 是 N6），和切片文件里的机型代号是同一套；不知道时省略
 */
modelId?: string
/**
 * 给人看的机型名
 */
modelName?: string
controls?: ControlState
/**
 * 接着的 AMS 单元；外挂料不在其中
 */
amsUnits?: AmsUnit[]
camera?: CameraCapabilities
printOptions?: PrintOptionCapabilities
/**
 * 适配器给的打印机这次开机的标识，拿不到就省略；只用于显示
 */
deviceBoot?: string
/**
 * daemon 为该打印机维护的保守运行序号，持久化，单调递增：观察到一次新运行加一；失去观察期间无法证明未运行也加一。仅用于开打前检查（防止在可能未清板时开打）；不作为建立任务、判定旧任务失败或运行身份的依据。
 */
runSeq: number
}
export interface PendingStart {
jobRef: Uuid
stage: PendingStartStage
}
export interface Temperature {
current: number
target?: number
}
export interface SnapshotNozzle {
extruder: number
diameterMm: number
/**
 * 照 Bambu Studio 解析类型码第 2 位；读不到省略
 */
flow?: ("STANDARD" | "HIGH" | "TPU_HIGH" | "E3D_HIGH")
/**
 * 照类型码第 3–4 位；读不到省略
 */
material?: ("STAINLESS" | "HARDENED" | "TUNGSTEN_CARBIDE")
/**
 * 磨损程度，原样转发；读不到省略
 */
wear?: number
/**
 * 打印机报这个喷嘴的信息可靠
 */
reliable?: boolean
/**
 * 残留耗材的预设 ID（fila_id）；没有或读不到省略
 */
residuePresetId?: string
/**
 * 残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略
 */
residueColour?: string
}
/**
 * AB 热端挂架（如 H2C）；没有的机型省略。直连挂架 v1 不报
 */
export interface SnapshotHotendRack {
/**
 * 挂架在读取热端信息、换热端或出错时不能派单
 */
status: ("IDLE" | "READING" | "MOVING" | "ERROR")
/**
 * 读取热端信息的进度，READING 时报
 */
reading?: {
/**
 * 正在读第几个
 */
current: number
total: number
}
/**
 * 挂架已完成初始化
 */
calibrated: boolean
/**
 * 挂架各位和工具头上的热端，空位也报
 */
hotends: SnapshotHotend[]
}
export interface SnapshotHotend {
/**
 * 挂架位号（1–6）或工具头（L、R）
 */
label: string
place: ("RACK" | "TOOLHEAD")
/**
 * 能装到哪个挤出机
 */
extruder: number
/**
 * 空位
 */
empty: boolean
diameterMm?: number
/**
 * 照 Bambu Studio 解析类型码第 2 位；读不到省略
 */
flow?: ("STANDARD" | "HIGH" | "TPU_HIGH" | "E3D_HIGH")
/**
 * 照类型码第 3–4 位；读不到省略
 */
material?: ("STAINLESS" | "HARDENED" | "TUNGSTEN_CARBIDE")
/**
 * 磨损程度，原样转发；读不到省略
 */
wear?: number
/**
 * 打印机报这个喷嘴的信息可靠
 */
reliable?: boolean
/**
 * 残留耗材的预设 ID（fila_id）；没有或读不到省略
 */
residuePresetId?: string
/**
 * 残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略
 */
residueColour?: string
}
/**
 * 耗材变轨器；照 Bambu Studio，装没装看 aux 第 29 位
 */
export interface SnapshotFilamentSwitch {
installed: boolean
/**
 * 装了且每个 AMS 单元都读到了接法
 */
ready: boolean
}
export interface SnapshotTray {
/**
 * AMS 编号；外挂料 = -1
 */
unit: number
slot: number
label?: string
/**
 * 耗材品牌，读得到才填（如拓竹 RFID 卷为 Bambu）
 */
brand?: string
material?: string
subType?: string
/**
 * #RRGGBB，多色料卷为第一个颜色
 */
colour?: string
/**
 * 多色料卷的全部颜色（#RRGGBB，按顺序）；单色省略
 */
colours?: string[]
/**
 * 单色 / 渐变 / 多拼色；读不到省略
 */
pattern?: ("SOLID" | "GRADIENT" | "MULTI")
/**
 * 不透明 / 半透明 / 完全透明；读不到省略
 */
transparency?: ("NONE" | "TRANSLUCENT" | "TRANSPARENT")
/**
 * 厂商色号，原样转发（如拓竹 tray_id_name「A01-K1」）；读不到省略。面板按型号色卡取色名
 */
colourCode?: string
/**
 * RFID 卷的唯一号，非 RFID 卷省略；面板拿它判断是否换过料
 */
rfidUid?: string
/**
 * 打印机自己估的余量，照传但面板不用来算
 */
remainingPercent?: number
/**
 * 这个料位能送到的挤出机，按所在单元的挤出机绑定和耗材变轨器算；读不到绑定省略，映射当作够不着
 */
extruders?: number[]
/**
 * 耗材预设 ID（拓竹 tray_info_idx）；读不到省略
 */
presetId?: string
/**
 * 具体耗材设置 ID（拓竹 setting_id）；读不到省略
 */
settingId?: string
}
export interface StorageMedium {
/**
 * 存储介质：INTERNAL / SD / USB
 */
medium: string
present: boolean
writable?: boolean
freeBytes?: number
/**
 * 下发的打印文件写到这个介质。所有 jobTarget 的介质都不在位时，面板不派单给这台打印机
 */
jobTarget?: boolean
}
/**
 * 设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的项省略
 */
export interface ControlState {
/**
 * 腔体灯是否开着
 */
light?: boolean
/**
 * 打印速度档位
 */
speed?: ("SILENT" | "STANDARD" | "SPORT" | "LUDICROUS")
fans?: FanSpeeds
}
/**
 * 风扇转速，百分比
 */
export interface FanSpeeds {
/**
 * 部件冷却风扇
 */
part?: number
/**
 * 辅助风扇
 */
aux?: number
/**
 * 机箱风扇
 */
chamber?: number
}
export interface AmsUnit {
/**
 * AMS 编号，和料位的 unit 一致
 */
unit: number
/**
 * 单元型号，如 AMS、AMS_2_PRO、AMS_HT、AMS_LITE；原样透传
 */
kind: string
/**
 * 照 Bambu Studio 解析 info（第 8–11 位所接挤出机；0xE 且装了变轨器时两侧都能送）得到的挤出机；读不到省略
 */
extruders?: number[]
/**
 * 相对湿度；不支持时省略
 */
humidityPercent?: number
/**
 * 单元内温度；不支持时省略
 */
temperatureC?: number
drying?: AmsDrying
}
/**
 * 正在烘干时存在
 */
export interface AmsDrying {
targetC: number
remainingSeconds?: number
}
export interface CameraCapabilities {
stream: boolean
snapshot: boolean
}
/**
 * 打印机报告支持的开打前校准选项，每项列出可选值；不支持的项省略。随固件上报变化
 */
export interface PrintOptionCapabilities {
bedLeveling?: PrintOptionValues
flowCalibration?: PrintOptionValues1
nozzleOffsetCalibration?: PrintOptionValues2
}
/**
 * 这个 daemon 负责哪些打印机，每次都是完整列表。列表里没有的打印机，daemon 断开它并删掉它的本地状态。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrintersAssign".
 */
export interface PrintersAssign {
printers: AssignedPrinter[]
}
/**
 * HTTP 令牌到期前面板换新的。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "TokenRenew".
 */
export interface TokenRenew {
httpToken: string
httpTokenExpiresAt: Timestamp
}
/**
 * daemon 的协议版本太老，面板发完这条就断开。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "UpgradeRequired".
 */
export interface UpgradeRequired {
minProtocolVersion: string
/**
 * 给人执行的升级命令；daemon 只记进日志，不自动升级
 */
upgradeCommand: string
}
/**
 * 认证通过。daemon 用 serverTime 算出和面板的时钟差，之后按面板的时间判断命令是否过期。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Welcome".
 */
export interface Welcome {
sessionId: Uuid
protocolVersion: string
recoveryGeneration: RecoveryGeneration
serverTime: Timestamp
heartbeatSeconds: number
/**
 * 调 HTTP 接口用的令牌，和这条连接同生共死
 */
httpToken: string
httpTokenExpiresAt: Timestamp
printers: AssignedPrinter[]
config: DaemonConfig
}

/** 消息类型到消息体的对应。 */
export interface DaemonMessageBodies {
  "hello": Hello;
  "challenge": Challenge;
  "auth": Auth;
  "welcome": Welcome;
  "ack": Ack;
  "ping": Ping;
  "pong": Pong;
  "host.stats": HostStats;
  "printer.snapshot": PrinterSnapshot;
  "printer.event": PrinterEvent;
  "command.result": CommandResult;
  "discovery.report": DiscoveryReport;
  "printers.assign": PrintersAssign;
  "printer.access_code": PrinterAccessCode;
  "command": Command;
  "config.update": ConfigUpdate;
  "token.renew": TokenRenew;
  "upgrade_required": UpgradeRequired;
}

export type DaemonMessageType = keyof DaemonMessageBodies;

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
 * 任务是谁发起的：PANEL = 面板受理的打印请求；EXTERNAL = 在打印机屏幕或其他软件上发起、被 daemon 观察到的运行。两者是同一种任务，只是来源不同。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "JobSource".
 */
export type JobSource = ("PANEL" | "EXTERNAL")
/**
 * 一次真实设备运行的稳定标识。daemon 第一次观察到这次运行时生成并落盘，和 jobRef 绑定；能拿到固件自己的运行标识时以它为依据，不能只凭文件名认定是同一次运行。断线重连沿用同一个值。对面板是不透明字符串，只做相等比较；和 runSeq 无关。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "RunIdentity".
 */
export type RunIdentity = string
/**
 * 面板命令的恢复代次。正常重连不变；面板每次从备份恢复后换一个新值。daemon 只受理和当前会话代次一致的命令，发现代次变了就先作废旧代次还没发出的命令和还没开打的传输。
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
export type Substage = ("heating_bed" | "heating_nozzle" | "heating_chamber" | "cooling" | "homing" | "leveling" | "calibrating" | "cleaning_nozzle" | "inspecting_first_layer" | "identifying_plate" | "changing_filament" | "loading_filament" | "unloading_filament" | "other")
/**
 * 报错可选的标准动作。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "StandardErrorAction".
 */
export type StandardErrorAction = ("RESUME" | "RESUME_ACCEPT_DEFECTS" | "RESUME_PROBLEM_SOLVED" | "RETRY" | "CONFIRM_DONE" | "IGNORE" | "IGNORE_PERMANENTLY" | "ACKNOWLEDGE" | "STOP" | "ABORT_OPERATION" | "SILENCE_ALARM" | "RECHECK" | "FIRMWARE_RESTART" | "EMERGENCY_STOP")
export type ErrorSeverity = ("fatal" | "error" | "warning" | "info")
/**
 * accepted = daemon 已受理 job.start 的传输流水线，还没开打；sent = 设备动作已调用一次发送且本地发送成功，不保证固件接受或执行，不能据此推进任务阶段；done = 只读查询或 daemon 自己的技术工作做完了（如列目录），不表示设备动作完成；rejected = daemon 没发送（不在白名单、状态不允许、目标运行变了、参数不对）；expired = 受理时已过期，没发送，也保证以后不再发送；failed = 发送调用或传输流水线失败，不等于打印失败。一条命令可能先回 accepted 再回 sent 或 failed，以最后一次为准。任务的开始、结束只看固件事件。
 */
export type CommandStatus = ("accepted" | "sent" | "done" | "rejected" | "expired" | "failed")
/**
 * 面板发给 daemon 的命令。daemon 只执行这里列出的类型，别的一律 rejected。同一个 commandId 最多向设备发送一次：发送前先把它写进硬盘，daemon 重启后即使不确定是否已发送也不重发。recoveryGeneration 和当前会话不一致的命令回 rejected（stale_generation）。camera.open 带短期推流令牌，不进持久发件箱或日志，断线后重新签发、不补投旧令牌；其他命令不带秘密。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Command".
 */
export type Command = (JobStartCommand | JobStopCommand | JobSkipPartsCommand | ErrorResolveCommand | ControlCommand | RefreshCommand | StorageListCommand | CameraOpenCommand | CameraCloseCommand | SnapshotModeCommand | SnapshotNowCommand | TimelapseCollectCommand)
export type SnapshotReason = ("FIRST_VIEWER" | "ERROR")
/**
 * 打印机上的一个离散事件。面板靠事件推进状态，用快照对账。同一台打印机的事件按 seq 顺序处理。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrinterEvent".
 */
export type PrinterEvent = (ConnectionUpEvent | ConnectionDownEvent | JobStagedEvent | JobStartedEvent | JobPausedEvent | JobResumedEvent | JobFinishedEvent | JobFailedEvent | JobCancelledEvent | JobPartsSkippedEvent | ErrorRaisedEvent | ErrorClearedEvent | FilamentRefilledEvent | TimelapseReadyEvent)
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
 * 一次真实设备运行的稳定标识。daemon 第一次观察到这次运行时生成并落盘，和 jobRef 绑定；能拿到固件自己的运行标识时以它为依据，不能只凭文件名认定是同一次运行。断线重连沿用同一个值。对面板是不透明字符串，只做相等比较；和 runSeq 无关。
 */
runIdentity?: string
source: JobSource
/**
 * 打印机上的任务名或文件名，只用于显示，不能据此认定是哪次运行
 */
name?: string
percent?: number
remainingSeconds?: number
layer?: number
totalLayers?: number
/**
 * 固件确认已跳过的零件；不知道时省略，不当成空列表
 */
skippedParts?: number[]
} | null)
export type PendingStartStage = ("QUEUED" | "DOWNLOADING" | "UPLOADING")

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
 * 分配给这个 daemon 的一台打印机。不带访问码：访问码只经 printer.access_code 单独转交，daemon 本机没有时报 connection.down（access_code_missing）。处于维护中的打印机照样在列表里，照常连接和上报。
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
 * 已结束、但打印机上可能还留着本系统文件要收尾的任务。只列出任务不等于授权删除文件，删除仍要 daemon 自己的传输清单作证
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
 * 接收方处理完一条需要确认的消息后回。重复收到的消息也直接回 ack，不再处理。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "Ack".
 */
export interface Ack {
/**
 * UUIDv7
 */
id: string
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
/**
 * 机器可读的原因，如 unsupported_command、printer_busy、printer_used、job_mismatch、stale_generation、daemon_restarted、stream_unavailable
 */
code?: (string | null)
/**
 * 固件或打印机原样返回的内容
 */
message?: (string | null)
/**
 * 按命令类型：job.start 的 step（queued / download / upload）和 attempts，storage.list 的 media 和 files 等
 */
data?: {

}
}
/**
 * 下载文件、放到打印机上并开打，这些都属于同一个任务；不要求任务关联订单。进了下载队列就回 accepted。下载和上传各自最多试 3 次；开打指令最多发送一次，发出之后不再重试任何一步。只接受 .gcode.3mf。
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
}
/**
 * 停止一个任务，传文件、准备中、打印中、暂停中都用它。还没发开打：中止传输、落盘不再开打，报 job.cancelled（beforeStart = true）。已在运行：发送前再核对 jobRef 和 expectedRunIdentity，对不上或确认不了就 rejected（job_mismatch），不向打印机发无目标的停止。固件只支持无条件停止时，核对和固件执行之间仍有竞态。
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
 * 用户看到的那次设备运行。已观察到运行的任务必填（外部来源也一样）；还在传文件、没开打的任务省略
 */
expectedRunIdentity?: string
}
/**
 * 打印中跳过零件。发送不等于已跳过，以固件确认（job.parts_skipped）为准。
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
 * 要跳过零件的那次运行；和打印机当前运行对不上就 rejected
 */
expectedRunIdentity: string
partIds: number[]
}
/**
 * 对一条报错选一个动作。会终止任务的动作必须带目标运行，核对规则同 job.stop。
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
 * 动作会终止任务且已观察到运行时必填，核对规则同 job.stop
 */
expectedRunIdentity?: string
}
/**
 * 设备控制：灯、温度、风扇、速度、暂停、继续、进退料等。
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
 * 必须在这台打印机机型的静态命令清单里；停止不走这里，改用带目标运行的 job.stop
 */
action: string
/**
 * 设定值一律是目标值，不用切换或加减
 */
args: {

}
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
 * 一次性注册令牌，15 分钟有效，用一次就作废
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
 * 管理员添加打印机或重填访问码时，面板经当前已认证的连接转交访问码。这是秘密消息：面板只在内存里经手，不落库、不进命令台账、发件箱、日志或审计载荷；daemon 先成功写进本机专用凭据存储，再回 ack，保存失败不回 ack。会话断开时还没确认的，面板提示管理员重填，不跨断线重发。
 * 
 * This interface was referenced by `DaemonProtocol`'s JSON-Schema
 * via the `definition` "PrinterAccessCode".
 */
export interface PrinterAccessCode {
printerId: Uuid
/**
 * 打印机的局域网访问码，明文只在这条消息里出现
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
/**
 * 如 access_code_missing（daemon 本机没有这台的访问码，面板提示重填）、access_code_rejected、silent（连着但太久没收到报文）
 */
reason: string
}
/**
 * 文件已经放到打印机上，开打指令已调用一次发送。不代表固件已经开始打印。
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
 * 观察到一次设备运行开始。面板发起的任务和外部运行都报这个；外部运行的 jobRef 由 daemon 生成，面板按打印机和运行身份幂等接入，重连不重复建任务。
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
 * 固件明确报告这次运行打完。只来自固件，不由 daemon 推断。迟到的同一次运行结束要幂等接收。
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
 * 固件明确报告这次运行失败。只来自固件；文件传输等技术失败走 command.result，不报这个。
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
 * 固件给的失败原因原文或代码
 */
reason: string
/**
 * true = 能确认开打前就失败了；false = 已开打；确认不了就省略
 */
beforeStart?: boolean
}
/**
 * 任务被停止。开打后的取消必须有固件取消事实。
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
 * 一次真实设备运行的稳定标识。daemon 第一次观察到这次运行时生成并落盘，和 jobRef 绑定；能拿到固件自己的运行标识时以它为依据，不能只凭文件名认定是同一次运行。断线重连沿用同一个值。对面板是不透明字符串，只做相等比较；和 runSeq 无关。
 */
runIdentity?: string
/**
 * UUIDv7
 */
commandId?: string
/**
 * true = daemon 能证明没发出开打就停下了（技术结束，不是打印失败）；false = 已发开打后固件报告取消
 */
beforeStart: boolean
}
/**
 * 这次运行里固件确认跳过的零件变了。只写固件确认的，已发送但没确认的跳过请求不算。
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
substage?: (Substage | null)
job?: SnapshotJob
/**
 * daemon 已受理、还没发出开打指令的任务，只含这次执行的文件传输；已经落盘为不再开打的不列。对账靠它认出任务还在进行。
 */
pendingStarts?: PendingStart[]
/**
 * 键如 nozzle1、bed、chamber
 */
temps?: {
[k: string]: Temperature
}
nozzles?: SnapshotNozzle[]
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
/**
 * 设定值类控制的当前值，如灯、速度档
 */
controls?: {

}
camera?: CameraCapabilities
/**
 * 适配器给的打印机这次开机的标识，拿不到就省略；只用于显示
 */
deviceBoot?: string
/**
 * daemon 给这台打印机记的保守运行序号，落盘、只增不减：每看到打印机开始一次运行加一；有一段时间看不到打印机、证明不了它没跑过东西的也加一。只用于开打前检查（防止在可能没清板时开打），不能据此建新任务或判旧任务失败，也不是运行身份。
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
flow?: string
}
export interface SnapshotTray {
/**
 * AMS 编号；外挂料 = -1
 */
unit: number
slot: number
label?: string
material?: string
subType?: string
/**
 * #RRGGBB
 */
colour?: string
/**
 * RFID 卷的唯一号，非 RFID 卷省略；面板拿它判断是否换过料
 */
rfidUid?: string
/**
 * 打印机自己估的余量，照传但面板不用来算
 */
remainingPercent?: number
/**
 * 这个料位能供给的挤出机
 */
extruders?: number[]
}
export interface StorageMedium {
/**
 * internal / usb / sdcard 等
 */
medium: string
present: boolean
writable?: boolean
freeBytes?: number
}
export interface CameraCapabilities {
stream: boolean
snapshot: boolean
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

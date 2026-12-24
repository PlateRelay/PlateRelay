# 2.4 · 可插拔接口

> 属于 [文档 2](README.md)。编号 `IF-`。打印机适配器在 daemon 里，用 Python 写；其余在面板里，用 TypeScript 写（Q144）。这里只写接口签名和能力声明，不贴实现。

| 编号 | 接口 | 在哪 | 有几种实现 |
| --- | --- | --- | --- |
| IF-ADP | 打印机适配器 | daemon（Python） | v1 只有拓竹（F-PRT-01）+ 测试用的模拟适配器 |
| IF-STO | 文件存储 | 面板 | v1 只有本地目录；按多后端建模，S3 兼容推后（F-OPS-01、E-STB、Q552） |
| IF-PARSE | 文件解析与安全校验 | 面板 worker | `.gcode.3mf` 一种（NG-01） |
| IF-CAP | 人机验证 | 面板 | 内置工作量证明（默认）、Turnstile、reCAPTCHA、hCaptcha、自定义（F-ACC-02，Q506） |
| IF-SMS | 短信 | 面板 | 只发验证码：注册、找回密码（F-NTF-01） |
| IF-NTF | 通知渠道 | 面板 | 邮件、飞书；站内通知不走插件，必有 |
| IF-OIDC | 外部登录 | 面板 | 飞书、GitHub、通用 OIDC（Q509） |
| IF-POL | 排队与派单策略 | 面板 | 每个策略一个默认实现（NG-06） |
| IF-SEC | 密钥存放 | 面板 | 基础设施只走环境变量；业务集成和存储后端凭据加密存库、只写不读（Q507、Q538） |

## 1. 打印机适配器（IF-ADP）

### IF-ADP-01 结构

- 每个品牌一个目录：`platerelay_daemon/adapters/<brand>/`，接口和类型在 `platerelay_daemon/adapter_api/`。适配器跟 daemon 一起安装、一起定版本，v1 不用 entry point（Q251、DAE-ADP-01）。`adapters` 只能 import `adapter_api`，CI 用 import-linter 检查。
- 品牌库的类型（比如 pybambu 的对象）不越过适配器边界（F-PRT-01）：适配器对外只用本节定义的类型。
- 适配器只报“这台打印机现在是什么样”，不认识 `jobRef`；面板和外部来源的运行关联、`job.*` 事件、`runIdentity` 和 `beforeStart` 在 daemon 核心处理。来源不产生特殊任务类型；不知道的输入、操作者或物理时间留未知（R-JOB-01、Q515、DAE-ADP-02、DAE-ADP-03）。人工订单处置由面板按 R-PRT-31 执行，不增加适配器人工结果调用。
- 适配器有"只读模式"：打开时拒绝一切会改变打印机状态的调用，抛 `ControlNotAllowed`。开关为 daemon 本机配置中每台打印机的 `readOnly`，默认 `false`，不由面板下发；本地开发和调试真机时设为 `true`（项目开发规则：除非用户在开发驱动时明确同意，否则不发控制命令）。
- 版本：daemon 版本标识发布包；适配器接口版本（`adapter_api` 中的常量）标识核心与适配器之间的接口，适配器声明所需接口版本，不匹配时 daemon 拒绝加载该适配器；每个适配器另有自身 `version`，经 `hello.adapters` 上报，用于排查。适配器随 daemon 一起发布，v1 不单独发布适配器（DAE-ADP-01）。

### IF-ADP-02 静态描述

适配器按机型声明它能做什么。这份描述是**静态**的：同一个机型、同一个适配器版本，结果不变；不按打印机当前状态变化（文档 0 F-PRT-04）。

```python
class Adapter(Protocol):
    brand: ClassVar[str]                                # "bambu"
    version: ClassVar[str]

    @classmethod
    def models(cls) -> tuple[ModelDescription, ...]: ... # 自带数据的机型；daemon 核心再叠加本地覆盖文件

@dataclass(frozen=True)
class ModelDescription:
    model_id: str
    model_name: str
    capabilities: Capabilities                           # 驱动草稿 §2
    controls: list[ControlSpec]                          # 设备控制的静态命令清单
    limits: SafetyLimits                                 # 给 IF-PARSE 用的限值（INV-11）
    silence_timeout_s: int                               # 连着但多久没收到报文算离线（MSG-HB-03）
    bed_types: list[str]                                 # 能装的板型，取切片里的板型名；随 hello 报给面板（E-MODEL）

@dataclass(frozen=True)
class ControlSpec:
    action: str                                          # "light.set" / "fan.set" / "temp.set" / "speed.set" /
                                                         # "dry.start" / "dry.stop" / "job.pause" / "job.resume" /
                                                         # "tray.set"（非 RFID 料位的材料类型、子类型、颜色，R-DSP-14；可选，机型不支持就不声明，Q349）
    category: ControlCategory                            # 面板按类别套通用状态规则（IF-ADP-05）
    args: dict                                           # 参数的 JSON Schema（范围受 limits 约束）
    destructive: bool                                    # 界面上要二次确认

@dataclass(frozen=True)
class SafetyLimits:
    max_nozzle_temp_c: int
    max_bed_temp_c: int
    max_chamber_temp_c: int | None
    build_volume_mm: tuple[float, float, float]
    forbidden_gcodes: list[str]                          # 危险指令，固定拒收（R-SUB-03）
```

静态命令清单（`controls`）和 `SafetyLimits` 的默认值写成适配器包里的数据文件，随适配器版本发布，不写死在代码里。daemon 配置目录（DAE-PKG-07 的 `config/`）可以放一个本地覆盖文件 `model-overrides.toml`，按机型覆盖其中的值，用来不升级就修正默认值或适配新机型。两处都没有的机型就是不支持的机型（MSG-DISC `supported`、`connection.down` 的 `UNSUPPORTED_MODEL`，Q606）。daemon 启动时读取覆盖文件，改了要重启 daemon；文件有错就整份不用，本机记错误日志。读到时只在本机记一条 info 日志，面板和界面不做额外标记（Q590）。

能力字段沿用[驱动接口草稿 §2](../../printer-driver-interface-draft.md)，并加上 v1 用到的：`refresh`（能不能主动要一次完整状态）、`discovery`（能不能被动发现）、`skip_parts`、`camera.stream`、`camera.snapshot`、`timelapse`、`bed_type_reported`，以及 `print_options`（打印机报告支持的开打前校准项和各自的可选值，随状态上报，R-DSP-21）。

### IF-ADP-03 运行时接口

```python
class PrinterSession(Protocol):
    """一台打印机的一次连接。daemon 为每台分配到的打印机建一个。"""

    # 会话由 Adapter.open(PrinterTarget) 创建；PrinterTarget = { host, serial, access_code: Callable[[], str] }，
    # 访问码在用到时调用取得，不存进会话字段、不落盘、不进日志
    async def connect(self) -> None: ...
    async def close(self) -> None: ...

    def events(self) -> AsyncIterator[DriverEvent]: ...  # 只有设备层面的变化（连接、状态、报错、存储）；
                                                          # job.* 由 daemon 核心比较快照合成（Q258）
    def snapshot(self) -> DeviceSnapshot: ...             # 合并后的完整状态，返回缓存，不发起网络请求；daemon 转成 MSG-SNAPSHOT，不保证这是新收到的设备报告
    async def refresh(self) -> None: ...                  # 只读，拓竹 = pushall（R-PRT-12）
    async def ran_during_gap(self, since: datetime) -> bool | None: ...  # 看不到打印机的这段时间它跑没跑过东西；
                                                          # None = 证明不了，核心按跑过算，runSeq 加一（DAE-ADP-02）

    async def upload(self, local_file: Path, remote_name: str, on_data: Callable[[], None]) -> RemoteFile: ...  # FTPS 等；每送出一块数据调一次 on_data，超时和重试由核心管（MSG-CMD-START）
    async def start(self, job: StartJob) -> CommandResult: ...      # 只发开打指令，文件已在打印机上
    async def stop(self) -> CommandResult: ...                      # 发送停止当前设备运行；核心先核对预期 jobRef/runIdentity，外部也必须核对。
                                                                    # 固件不支持条件停止时无法保证核对与固件执行端到端原子。
    async def skip_parts(self, part_ids: list[int]) -> CommandResult: ...
    async def resolve_error(self, error_id: str, action: StandardErrorAction) -> CommandResult: ...
    async def control(self, action: str, args: dict) -> CommandResult: ...   # action 必须在 ControlSpec 里

    async def camera_snapshot(self) -> bytes | None: ...  # JPEG
    async def stream_source(self) -> StreamSource | None: ...  # H.264：打印机的 RTSP 地址（daemon 原样转推）；
                                                               # JPEG 帧：一个产出 JPEG 的异步迭代器；不支持：None
    async def storage_status(self) -> list[StorageStatus]: ...  # 每个介质：在不在位、可不可写、剩余空间，
                                                                # 以及下发的打印文件是不是写到它（job_target，Q586）

    async def list_files(self) -> list[RemoteFile]: ...   # 存储里的文件；对清单是核心的事（MSG-JOBREF-02）
    async def list_timelapses(self) -> list[RemoteFile]: ...
    async def fetch(self, file: RemoteFile) -> Path: ...
    async def delete(self, file: RemoteFile) -> CommandResult: ...  # 只能删 daemon 清单里的（INV-15）

class Discovery(Protocol):
    """被动监听局域网广播，只听不发（F-PRT-12）。"""
    def listen(self) -> AsyncIterator[DiscoveredPrinter]: ...
```

`DeviceSnapshot.job`（`DeviceJob`）含 `device_run_id: str | None`：固件提供的运行标识，适配器原样转交，核心视为不透明字符串，用作 `runIdentity` 的依据；另含 `device_started_at: datetime | None`：固件报告的开打时间。固件不提供时为 `None`，核心按无法判定处理，不以文件名或任务名代替。拓竹的取值字段待真机录制确认。

`StartJob = { remote_file, task_name, plate_index, bed_type, mapping, timelapse }`，`remote_file` 和 `task_name` 由核心按 MSG-JOBREF-01 起名（`pr-<jobRef 后 12 位>`），适配器不认识 `jobRef`（Q258）。适配器负责把 `mapping` 翻译成品牌自己的格式（拓竹是 `ams_mapping`），不改切片里定好的挤出机分配（R-DSP-11）。

### IF-ADP-04 标准状态到面板状态

适配器报标准状态（驱动草稿 §3.1），面板换算成打印机状态（文档 1 §4）。换算只在面板做，适配器不知道面板状态。

| 标准状态 | 面板 |
| --- | --- |
| `OFFLINE` | 按 MSG-HB-05 等待后挂异常原因 `OFFLINE`，不论原来在什么状态（Q399、Q614） |
| `NOT_READY`、`BUSY` | 不改状态，显示原因：适配器报了具体原因（如固件升级中）就显示它，没报就显示"打印机忙"；可用时派单拒绝（Q184、P-05、Q587） |
| `IDLE` | 不能据此判任务成功或失败。核心须结合报告新鲜度、现场确认及旧启动请求作废事实，按 R-JOB-05、R-PRT-31 收束旧未知记录；原结果仍未知，清板要求不变 |
| `PREPARING`、`PRINTING` | 对应普通任务阶段；没有匹配的已知运行则以外部来源建立普通任务，按运行身份去重 |
| `PAUSED` | 任务阶段暂停中，原因 `USER`；打印机仍是工作 |
| `ERROR_PAUSED` | 任务阶段暂停中，原因 `ERROR` 或 `RUNOUT`；挂异常原因 `ERROR` |
| `FINISHED`、`FAILED`、`CANCELLED` | 首次可靠确认属于同一次运行的固件终态时结束该任务，按 INV-01 待清板并映射订单；重连后的同次终态也要按持久记录去重，不要求必须亲眼观察状态边沿。拓竹打完后一直停在 FINISH，停留不算新结束，清板后不会因此再次待清板。已人工处置订单的旧未知任务晚到同次结果时只补历史，不回推订单、不改变当前打印机状态或重新触发待清板，也不影响新任务 |
| `FAULT` | 挂异常原因 `ERROR`；不自动判打印失败，缺固件结束事实保持未知，不提供人工填写任务结果入口。订单业务出口另见 R-PRT-31 |
| `UNKNOWN` | 不改状态，记日志 |

准备中、打印中、暂停中、子阶段都只是任务进度，第二稿不再是打印机状态（文档 1 §4，Q396）。

对账先读 daemon 持久结束记录，以及能匹配同次运行的固件末次终态；只有已实测验证可用的历史查询才能作为补充来源。不新增一个假定所有机型都支持的历史接口。仓库目前证实 X2D 的末次任务状态可保留到下一任务，重启后 MQTT 任务字段会清空；本机跨重启查询多次任务历史的能力尚未证实，不能据此宣称拓竹没有固件历史 API。Studio 云历史和 Farm Manager 软件侧记录也不是 LAN 历史查询能力的证据（Q517）。

`snapshot()` 的缓存和 `ran_during_gap()` 的判断都不能单独证明旧任务成功、失败或已经不再继续。未知跟踪收束仅接受 R-PRT-31 的两种情况，来源写入 E-JOB 的 `closure_evidence`：当前可信的新鲜报告明确是另一执行；或者当前真实报告为空闲，且操作员确认现场旧执行不再继续。两者均须确认仍可能开打的旧待执行请求及流水线全部已取消或失效，并持久保证不会再发；已实际发送的开打不重放，不伪造为取消或未开打。没有待执行请求时核实台账即可，不为人工订单处置另发停止。同次准备、打印或暂停仍在上报时不受理；旧快照、超时、同名文件、掉线或相似时间均不能释放。原记录可 `ENDED`，但 `outcome` 仍为空，不伪造物理 `ended_at`；清板另按现有机制处理。

### IF-ADP-05 设备控制的通用状态规则

面板只按控制的**类别**和打印机**当前状态**决定按钮能不能点；适配器只说"这个机型有哪些命令"（F-PRT-04）。固件拒绝时把原话显示出来（R-PRT-15）。

下表的"状态"都是打印机**上报的**状态（IF-ADP-04 左列），不是面板的四个状态。系统任务和外部任务一样，面板的状态是工作还是异常也一样（Q377、Q396）。

| 类别 | 允许的上报状态（Q185） |
| --- | --- |
| `LIGHT` | 联系得上就行 |
| `TEMPERATURE`、`FAN` | 联系得上就行（R-ARB-08：有任务时也能调温度） |
| `SPEED` | 打印中、暂停中 |
| `STOP` | 准备中、打印中、暂停中（要二次确认）；所有来源必须绑定用户所见预期运行身份，核心发送前复核，不允许无目标停止 |
| `PAUSE` | 打印中；准备中（打印机报了准备中之后，传文件期间不行，Q310） |
| `RESUME` | 暂停中且原因是 `USER`（准备阶段的暂停也算，Q240、Q310）；恢复后准备阶段回准备中，不提前算开打；报错和断料的继续走"处理报错"（R-PRT-14） |
| `DRY` | 联系得上就行。在跑任务时的限制由适配器在参数里声明（拓竹 AMS 2 Pro：边打边烘要单独接电源，最高 45°C），面板按它限制输入；固件拒绝时原样显示原因（R-PRT-15，Q346） |
| `TRAY`（改料位耗材信息，设定值） | 联系得上就行；在跑任务时，当前任务正在用的料位不行；RFID 料位和空料位不行（R-DSP-14，Q348） |
| `AUTO_REFILL`（自动续料开关，设定值命令，R-PRT-28） | 联系得上就行；字段等驱动实测（Q408） |

离线时所有命令都发不出去；维护标记不等于离线或异常，不强制断开，控制仍看真实上报状态和能力。上表不是物理完成队列：普通命令只追踪有效期内送达与设备发送结果，不等待物理完成，不用固定延时猜完成。有冲突的受理校验与记录须原子化，跳过校验须合并已确认及已受理未确认意图，停止不能排在普通动作后等它物理完成（Q522、Q524）。

### IF-ADP-09 料位耗材写入

- 面板给的是与品牌无关的耗材描述：品牌（可空，表示通用）、材料、子类型、喷嘴温度范围来自耗材型号（E-FTYPE），颜色另给。可选的耗材由面板决定，不由驱动上报。
- 驱动维护本品牌的对照：品牌、材料、子类型对得上就用本品牌的耗材编号；对不上（其他品牌、通用耗材、本品牌没有的子类型）就用该材料的通用预设，温度范围按描述下发。
- 颜色是 `#RRGGBB`，驱动按本品牌要求转换格式（如带透明度）后写入，不维护颜色对照表；温度范围照描述写入；驱动不改面板记的克数。
- 不能写的料位（RFID、空料位、在跑任务正在用的料位）按 IF-ADP-05 拒绝。
- 上报料位时，多色料卷带全部颜色和花色（单色 / 渐变 / 多拼色），透明耗材按半透明或完全透明上报（如拓竹颜色值的透明位 80 / 00），只做格式转换。
- 料位够得着哪个挤出机照 Bambu Studio 的解析：每个 AMS 单元的 `info`（第 0–3 位单元类型，第 8–11 位所接挤出机；为 `0xE` 时，装了耗材变轨器则看第 24–27 位接在变轨器哪个入口，两个挤出机都能送，否则读不到绑定），变轨器装没装看 `aux` 第 29 位，入口和出口看 `device.fila_switch`。驱动上报每个单元能送到的挤出机和变轨器状态，料位的 `extruders` 据此给出；读不到绑定的单元留空，映射当作够不着（R-DSP-06）。PTFE 四合一等被动配件固件不报，不建模。
- 喷嘴和热端照 Bambu Studio 的解析上报：类型码（如 `HS01`）第 2 位是流量（S、A、X 标准，H、E 高流量，U TPU 高流量，B E3D 高流量），第 3–4 位是材质（00 不锈钢、01 硬化钢、05 碳化钨），另报口径、磨损、状态是否可靠，以及残留耗材（`fila_id` 预设 ID 和 `color_m` 颜色，不关联料位）。带 AB 热端挂架的机型（H2C）还报挂架各位（空位也报）、工具头上的热端和挂架状态（读取中带读到第几个、共几个，移动中，出错），以及挂架是否已完成初始化。直连挂架（H3C、P3C）v1 不接。
- 热端方案（R-DSP-20）：面板经 `hotend.plan` 命令让 daemon 向打印机发 `get_auto_nozzle_mapping`（只读查询），带切片的逻辑喷嘴分组（编号、挤出机、口径、流量）、各耗材所在分组和映射到的料位；daemon 把打印机返回的"分组或耗材 → 热端"原样回给面板。开打时 `job.start` 带上最终的热端方案，daemon 照 Bambu Studio 的打印指令格式下发。
- 上报料位时带上能读到的品牌和厂商色号（如拓竹 RFID 卷的 `tray_id_name`），原样转发、只做格式转换；色名由面板按型号色卡取（E-FTYPE），驱动不带色名，也不带任何耗材品牌的色表。

### IF-ADP-06 对照 Moonraker（F-PRT-02）

| 接口 | Moonraker 对应 | 结论 |
| --- | --- | --- |
| `connect` / `events` / `snapshot` | WebSocket `printer.objects.subscribe` | 必需 |
| `refresh` | `printer.objects.query` | 必需 |
| `start` | `server.files.upload` + `printer.print.start` | 必需 |
| `stop` | `printer.print.cancel` | 必需 |
| `skip_parts` | `EXCLUDE_OBJECT` 宏（需要 `[exclude_object]`） | 可选能力 |
| `resolve_error` | 只有通用选项（驱动草稿 §6.4） | `errorActions: "generic"` |
| `control` | `printer.gcode.script`（限白名单内的 G-code） | 可选，命令清单按机器配置声明 |
| `camera_*` | 摄像头不归 Klipper 管，读 `server.webcams.list` 拿地址 | 可选能力 |
| `list/fetch/delete` 延时摄影 | moonraker-timelapse 插件 | 可选能力 |
| `Discovery` | 没有统一的广播，可用 mDNS | 可选能力；不支持就只能手填 IP |
| 料位（`trays`） | 没有统一的多色系统 | `materialSystem: "single"` 或插件 |

结论：接口里没有只适用于拓竹的必需方法。拓竹特有的（AMS、HMS、`pushall`）都在能力声明或适配器内部（P-07）。

### IF-ADP-07 错误分类

适配器调用失败时抛的异常分五类（驱动草稿 §7）。daemon 按下表翻译，码值见 MSG-CMD-RESULT 和 MSG-EVT（Q563、Q564）：

| 类 | 命令结果 | 其他 |
| --- | --- | --- |
| `transient` | 重试耗尽后 `FAILED` / `SEND_FAILED`；传文件为 `TRANSFER_FAILED` | 连接持续失败按 MSG-HB-03 报 `connection.down` |
| `needs_human` | `FAILED` / `DEVICE_REJECTED` | 打印机状态仍只按固件事件推进 |
| `fatal_config` | 不走命令结果 | 报 `connection.down`，`reason` 取 `AUTH_FAILED`、`LAN_MODE_REQUIRED` 等 |
| `unsupported` | `REJECTED` / `UNSUPPORTED_COMMAND` | — |
| `machine_fault` | `FAILED` / `DEVICE_REJECTED` | 同 `needs_human`；不据此判任务失败或给订单归因 |

### IF-ADP-08 测试

- 模拟打印机是独立驱动 `adapters/sim`，配套独立进程的设备本体 `platerelay_sim`（局域网接口加现场操作接口，可同时运行多台），不随 daemon 生产安装包发布。核心对 `sim` 无特殊处理（含访问码流程）。它是一台带完整状态机的模拟打印机，能注入报错、断料、断线、重启、固件拒绝、传输中断，用来测控制类流程（DAE-TST-01，Q260）。
- 品牌适配器另用录下来的真机消息回放，测状态换算（MSG-SCH-04、DAE-TST-02）。
- 一致性测试套件对所有适配器（`bambu`、`sim`）跑同一组用例：状态换算、事件顺序、白名单拒绝、只读模式拒绝、文件清单只删自己的。

## 2. 文件存储（IF-STO）

### 存储总览

| 内容 | 放在哪 | 怎么配置 | 这块磁盘坏了 |
| --- | --- | --- | --- |
| 数据库 | PostgreSQL 的数据卷 | 环境变量给连接（IF-SEC 基础设施） | 从最近一份快照恢复，丢失快照之后的改动 |
| 对象（模型、预览、照片、延时摄影、头像） | 数据目录下的 `objects/`（本地后端） | 部署时自动登记一个本地后端，v1 不能在界面添加或切换 | 从最近一份快照恢复，丢失快照之后新写入的对象 |
| 写入中的临时文件 | `objects/.tmp/`，与对象同一块盘，保证改名是原子的 | 不可配置 | 无影响 |
| 备份库 | 备份目录，默认数据目录下的 `backups/` | 环境变量指定路径；建议挂载另一块盘或 NAS | 备份丢失；与数据目录同盘时两者一起丢失，所以同盘要提示（Q550） |
| 主密钥 | 环境变量 | 只走环境变量 | 不进备份，管理员另行保管；丢了只需重填第三方凭据（Q554） |

- 冗余交给磁盘层（RAID、NAS 的冗余）和备份库；应用不做多后端镜像。以后需要副本时，在 E-BLOB 之外多登记位置即可，不改已有数据（Q552）。
- 两次备份之间写入的数据没有副本，丢失窗口等于定时备份间隔（CFG-BAK-01）。
- 面板对比备份目录和数据目录所在的设备，相同就在数据设置的备份卡片上提示「备份与数据在同一块磁盘上」（Q550）。

### 接口

```ts
interface ObjectStore {
  put(key: string, body: Readable, opts: { contentType: string; sizeBytes: number; sha256: string }): Promise<void>;
  head(key: string): Promise<{ sizeBytes: number; sha256?: string } | null>;
  get(key: string): Promise<Readable>;
  signedGetUrl(key: string, opts: { ttlSeconds: number; downloadName?: string }): Promise<string>;
  delete(key: string): Promise<void>;
}
```

- `put` 时核对大小和 SHA-256，对不上就删掉并报错（F-PRT-10 的核对靠它）。
- 每个存储后端（E-STB）一个 `ObjectStore` 实例。写入总是用活跃后端；读取、签名、删除按对象登记（E-BLOB）的 `backend_id` 找实例。v1 只有一个本地后端，代码仍按 `backend_id` 取实例，以后加 S3 实现不改调用方（Q552）。
- `LOCAL` 后端（Q549）：
  - 目录默认是数据目录下的 `objects/`。代码只经 `ObjectStore` 和签名链接访问文件，任何表都不存本机绝对路径，以后换成 S3 或多实例时只需新建后端（Q538）。
  - 落盘路径 = 目录 + `{类别}/{blob id 末两位}/{blob id 倒数三四位}/{blob id}`，按 ID 末尾的随机部分分层，避免单个目录文件过多。键写入前按格式校验，路径只由键拼出，不含用户输入；目录权限只给面板进程，不在网站根目录下。
  - 写入：先写到同一磁盘的 `.tmp/`，边写边算 SHA-256 和大小，核对一致后 fsync，再改名到正式位置；对象只新建、不覆盖。`.tmp/` 里超过一天的文件定时删除。
  - 磁盘写满（ENOSPC）时删掉临时文件，返回 507 `STORAGE_FULL`（Q544）；daemon 上传延时摄影、结束照片收到 507 时保留打印机上的原文件，稍后重试。
  - 下载：`signedGetUrl` 返回面板自己的地址，带过期时间和用主密钥派生的 HMAC 签名，有效期同 API-FILE-02；面板校验后输出文件，支持 Range，ETag 用 SHA-256，可长期缓存。
  - 管理员在数据设置里看到本地存储的已用空间（按 E-BLOB 求和）和所在磁盘的已用、总量。普通用户看不到这些信息。
- 对象键一律 `{类别}/{blob id}`，类别决定保留规则（Q540）：

| 类别 | 内容 | 什么时候删 |
| --- | --- | --- |
| `files` | 上传的 `.gcode.3mf` | R-SUB-10、R-FIL-01 |
| `previews` | 缩略图、零件图（上传解析时生成，属于文件） | 永久（R-FIL-01） |
| `store-photos` | 入库照片 | 永久保留（Q183） |
| `end-photos` | 结束照片（R-CAM-11） | 永久保留（Q217） |
| `timelapses` | 延时摄影 | CFG-FIL-02 |
| `avatars` | 头像，每次更换都是新对象 | 换头像后删旧对象 |

### 完整备份与对象一致性（R-OPS-05）

- 可配置定时备份、手动备份、迁移前备份都往**本机增量备份库**加一份快照（Q547、Q553）。v1 备份库只放在本机的备份目录，不新增远端目的地（S3 推后，Q545）。
- 备份库的结构：
  - `objects/{类别}/…/{blob id}`：对象原样副本，路径同本地后端。对象只新建、不覆盖，按 blob id 判断“已有就跳过”，增量是自然得到的。
  - `snapshots/{快照 ID}/`：数据库一致性导出、必要部署配置（不含密钥），最后写 `manifest.json`。
- 备份库和导出都不加密、不含主密钥（Q554）。库里的第三方凭据本来就用主密钥加密，拿到备份也读不出来；备份库与数据目录同等保护（目录权限只给面板进程），导出文件由管理员保管。
- 清单里每个对象一条 `{ id, sha256, size, enc }`，v1 的 `enc` 一律为 `none`；清单另记 `masterKeyFingerprint`（主密钥的 HMAC 指纹，不能反推密钥）。以后要加密时，算法和参数写成字段（`enc`、`kdf`、`kdfParams`、`cipher`），新旧对象可以并存，不改格式版本（Q553）。`formatVersion` 只在目录或清单结构变化时升级；新版本必须能读旧版本。
- 手动导出把选中的一份快照及其引用的对象打包成单个文件，用于下载或换机器。
- 每次备份先取得数据库一致性快照和对应的 E-BLOB 清单。面板用 `get` 只读拉取备份库里还没有的对象：未过期模型、永久保留的预览、入库及结束照片、未过期延时摄影，以及恢复所需的其他被引用对象；不要求管理员逐个下载。备份期间保留清单里的对象，不能让并发清理破坏一致性。
- 清单含格式版本、应用版本、数据库版本、引用的对象及其大小、哈希和 `enc`。必需对象缺失、下载失败、大小或哈希不符即这次备份失败，不写清单，不能报告可恢复成功。没有清单的快照不算数。
- 按 CFG-BAK-01 只保留最近几份快照；删旧快照后，删除不再被任何保留快照引用的对象副本。快照已记录过期且不需保留的模型不要求补回，不把打印机外部存储纳入对象拉取。
- PostgreSQL 快照用单一只读事务的一致性导出（如 `pg_dump`），面板在线备份不停机；部署须提供不低于数据库服务器大版本的导出客户端。
- 恢复仅经命令行，面板停止时执行。选一份快照（或手动导出的单个文件），先验证版本兼容、清单完整性和它引用的各对象哈希；目标数据库与存储后端须为空（非空即拒绝，不合并）；再原样恢复到新部署提供的目标存储后端，不依赖原存储后端或已失效签名链接。新部署的主密钥指纹与清单一致时凭据照常可用；不一致或没有提供原主密钥时照样恢复，清空 E-SET、E-STB 里加密的凭据，管理员页面提示逐项重新填写（Q554）；恢复不向打印机存储上传或删除文件。缺必需对象或材料不能宣称完整恢复。
- daemon 程序、私钥、打印机访问码和本机临时文件不备份。数据库中的 daemon 公钥注册身份可随快照恢复；原地址和身份仍有效才自动认证重连，否则更新地址、重新注册或填写访问码。恢复所有未完成命令作废、不重发，打印机先离线再对账，不自动开打（E-MIG-08）。

## 3. 文件解析与安全校验（IF-PARSE）

```ts
interface FileParser {
  readonly version: string;                                     // 写进 E-CHK.parser_version
  parse(file: Readable): Promise<ParsedUpload>;                 // 解出每一盘的元数据和零件
}

interface SafetyCheck {
  readonly id: "structure" | "consistency" | "bounds" | "dangerous";   // F-SUB-02 的四项
  readonly configurable: boolean;                                // structure、dangerous 为 false（R-SUB-03）
  run(upload: ParsedUpload, limits: SafetyLimits): Promise<Finding[]>;
}

type Finding = { check: SafetyCheck["id"]; code: string; plate?: number; detail: Record<string, unknown> };
```

- 跑在 worker 线程池里，不阻塞请求（F-SUB-02）。
- 限值 = 适配器的 `SafetyLimits`，组织设置只能收紧。温度或坐标超过设备硬限必须拒绝，不能降为警告、忽略或靠人工说明绕过（INV-11、Q526）。
- 元数据一致性、组织额外收紧阈值等可配置项按 CFG-SUB-01 决定拒收、警告或忽略；结构、危险指令及设备硬限始终拒收。
- 关联订单的派单与直接文件打印用同一套检查，按当前设备限值复核（R-DSP-04、R-JOB-02）。人工映射只能改建议，不能绕过物理限制、安全硬约束或配置为拦截的检查；仅警告级偏差可明确选择并填原因，默认申请者可见。
- 解析加固（Q327）：
  - 流式读压缩包，不解压到磁盘。
  - 条目路径白名单：只认 `Metadata/`、`3D/`、`[Content_Types].xml`、`_rels/` 等已知位置，含 `..`、绝对路径、符号链接的条目算结构损坏。
  - 设上限：单个条目和解压总量的大小、压缩比（防压缩炸弹），超了算结构损坏。上限是代码常量，不做参数。
  - G-code 先规范化再检查：指令转大写、去掉行内注释（`;` 之后）、去前导零（`M0104` → `M104`）、合并空白。
  - 危险指令仍用适配器给的黑名单（`forbidden_gcodes`），匹配在规范化之后做。不改白名单：拓竹 G-code 里大量专有 M 码，白名单会让几乎每个文件都报警。

## 4. 人机验证（IF-CAP）

```ts
interface CaptchaProvider {
  readonly id: string;                                          // "builtin-pow" / "turnstile" / "recaptcha" / "hcaptcha" / "custom"
  issue(): Promise<{ challengeId: string; payload: unknown }>;  // 内置：返回签过名的工作量证明挑战；外部：返回 site key
  verify(challengeId: string, answer: string, ctx: { ip: string }): Promise<boolean>;
}
```

一次挑战只能验一次，5 分钟过期。短信验证码发送前必须通过人机验证（R-ACC-02）；邮件验证码按 CFG-ACC-03 配置决定（R-ACC-03），不一律强制。

- **内置（默认，Q506）**：ALTCHA 式工作量证明。面板签发带签名、5 分钟过期、只能用一次的挑战；浏览器在 0 到上限之间找出让 SHA-256 命中的数。上限默认 150 000，只能在服务端配置里改，不进设置页。浏览器开两个预热的 Worker 分段求解；没有 Worker 时单线程。WebCrypto 只在安全上下文（https、localhost）里有，所以必须带纯 JS 或 WASM 的 SHA-256 兜底，用 http 加局域网 IP 打开面板也能用。
- **外部**：Turnstile、reCAPTCHA、hCaptcha，或自定义（脚本地址、校验地址、令牌字段名、site key、密钥）。策略交给提供商。
- **回落**：外部提供商连不上时，这次改用内置，并写日志。

## 5. 短信（IF-SMS）

```ts
interface SmsProvider {
  readonly id: string;
  send(phoneE164: string, code: string, purpose: "REGISTER" | "RESET_PASSWORD", locale: string): Promise<void>;
}
```

只发验证码（注册、找回密码），不发通知（F-NTF-01）。密钥按 IF-SEC 存。模板里验证码变量的名字由适配器按厂商对应（阿里云用 `${code}`，腾讯云用位置参数 `{1}`），设置页里填厂商模板的变量名。

## 6. 通知渠道（IF-NTF）

```ts
interface NotificationChannel {
  readonly id: "EMAIL" | "FEISHU";
  configured(): boolean;                                        // 没配置（如没填 SMTP）就不出现在个人设置里
  send(to: Recipient, event: NotificationEvent, data: object, locale: string): Promise<void>;
}
```

- 站内通知不走这个接口，直接写 E-NTF，一定发（R-NTF-01）。
- 发送失败记在 E-NDLV，退避重试；渠道失败不影响业务事务（通知在事务提交后发）。
- 文案按事件、渠道、语言查模板：只有一个查找函数 `(event, channel, locale)`，现在返回代码里的默认模板（和 i18n 一起维护）；v1 发布前加上管理员覆盖（存库，按事件 × 渠道 × 语言），没覆盖的回落到默认（R-NTF-03，Q508）。
- 模板只做 `{{变量}}` 替换，不支持条件和循环，每个事件有自己的变量白名单；列表、时长等由系统先格式化好，按渠道自动转义。邮件末尾加管理员设置的签名。通知里不放取件码，只放链接。

## 7. 外部登录（IF-OIDC）

提供商三种：飞书、GitHub（这两个不是标准 OIDC，内置实现）、其他（通用 OIDC，授权码 + PKCE；GitLab、Google、Keycloak 等都走这里）。OIDC 填 Issuer 地址，保存时面板读 `/.well-known/openid-configuration`，读不到就在字段下报错（Q509）。每个提供方的配置：`id`、`displayName`、`issuer`（仅 OIDC）、`clientId`、`clientSecret`（按 IF-SEC 存）、`scopes`、是否允许用它注册新账户、是否必须绑定。设置页只读显示回调地址，带复制按钮。按 `issuer + subject` 绑定账户（E-EXTID），不按邮箱自动合并。

## 8. 排队与派单策略（IF-POL）

规则只是参数 + 策略接口，不做规则引擎（NG-06）。每个策略都是**纯函数**：同样的输入一定得到同样的输出（R-DSP-10），不读数据库、不读时钟，方便按规则编号写表格测试。

```ts
interface RevisionPolicy {
  /** R-VER-07、R-VER-10：新版本相对上一个通过的版本要后退几位；-1 = 排到队尾，0 = 不动。 */
  placesBack(input: { prevApprovedSeconds: number; newSeconds: number; modelSwitch: boolean;
                      cfg: RevisionSettings }): number;
}

interface QueueMover {
  /** R-VER-12：从当前位置往后数 N 个有排序值的订单（冻结的也算），返回新的排序值。 */
  moveBack(queue: QueueEntry[], orderId: string, places: number): bigint;
}

interface DispatchSuggester {
  /** R-DSP-01：可用最久的打印机先挑，一台一单。 */
  suggest(input: { queue: QueueEntry[]; printers: PrinterAvailability[] }): Suggestion[];
}

interface MappingSuggester {
  /** R-DSP-10、R-DSP-11：照 Bambu Studio 给料位建议；热端方案来自打印机（R-DSP-20），不在这里算。 */
  suggest(input: { filaments: SliceFilament[]; trays: Tray[]; amsUnits: AmsUnit[];
                   filamentSwitch: FilamentSwitch; cfg: MappingSettings }): MappingEntry[];
  /** R-DSP-06、R-DSP-07、R-DSP-12、R-DSP-19：人工改过之后重新校验，返回每一项的检查结果。 */
  validate(input: { mapping: MappingEntry[]; filaments: SliceFilament[]; trays: Tray[];
                    nozzles: Nozzle[]; hotends: HotendSlot[]; colourPref: ColourPref; cfg: MappingSettings;
                    printer: { modelId: string; amsUnits: AmsUnit[]; filamentSwitch: FilamentSwitch };
                    studio: BambuCompat }): MappingCheck[];
  /** R-DSP-20：按切片的换料顺序和冲刷量矩阵估算一个热端方案的废料克数。 */
  flushGrams(input: { sequence: number[]; flush: number[][][]; hotendOf: (sliceSlot: number) => string | null;
                      hotends: HotendSlot[] }): number;
}

interface WaitEstimator {
  /** R-QUE-04：只给区间。 */
  estimate(input: { orderId: string; queue: QueueEntry[]; printers: PrinterAvailability[]; running: RunningEstimate[] }): { minSeconds: number; maxSeconds: number } | null;
}
```

- `BambuCompat` 是从 Bambu Studio 的 `resources` 目录生成、随代码提交的数据文件（`packages/shared/data/bambu-compat.json`，`pnpm bambu-compat <resources 目录>`），跟 Studio 版本走：耗材黑名单（`printers/filaments_blacklist.json`，每条带消息代码和中英文案，文案取自 Studio 的翻译）、多挤出机机型各挤出机的耗材兼容性（预设的 `filament_printable`、`filament_extruder_compatibility`）、各耗材 ID 的名称、厂商和要求的喷嘴硬度、喷嘴材质硬度（`info/nozzle_info.json`）。
- 黑名单按 Studio 打印前检查的口径匹配：料位实际耗材的 ID、类型、预设名和厂商，喷嘴或所选热端的流量、口径和挤出机，AMS 型号，外挂还是 AMS，耗材变轨器。同组只留优先级最高的一条；标了不在打印前检查显示的条目不显示。禁用 → BLOCK，严重警告和警告 → NOTICE；和预设兼容性的结论取更严的一方，一样严取黑名单。切片里耗材的支撑、模型用途还没传，要求这两项的条目不匹配；Studio 发打印前的检查不传流量动态校准模式，要求校准模式的条目也不匹配。
- 硬度用料位耗材预设要求的硬度对比喷嘴或所选热端的材质，材质未知不判。
- BLACKLIST、HARDNESS 的 `params` 带 `code` 和填充文案的 `values`；前端按当前语言从数据文件取文案，挤出机、热端、喷嘴材质的名称由前端按语言给出。

- 订单颜色要求的检查用 CIEDE2000（CFG-MAP-03、CFG-MAP-04）；料位建议的排序照 Bambu Studio 用 ΔE76 加透明度差（R-DSP-10）。
- CFG-QUE-10 决定初次排序值按提交或首次通过分配，默认提交顺序；读取队列按持久 `sort_key`，不在纯函数里用时间重算覆盖人工调序。审核列表始终最早提交在前，政策切换由事务层确保无待审核或排队订单（Q521）。
- 参考顺位按政策分别说明前方待审和已通过数量，不能承诺严格开打次序。等待估算仅让已通过订单成为确定执行负载，按兼容设备及耗材资源模拟队列，并计可估的当前运行剩余时间；不把不兼容设备拿来均摊，不预测审核、清板、换料或插队时间。数据不足返回 null，而非伪精确时刻（Q535）。
- 策略测试以规则内容描述场景，比如“变短不前进”；设计编号只用于本文之间引用，不进入实现或测试。

## 9. 密钥（IF-SEC）

Q507。凭据分两类：

| 类 | 例子 | 存在哪 | 接口 |
| --- | --- | --- | --- |
| 基础设施 | 数据库连接、主密钥 | 只走环境变量 | 不能通过接口修改。主密钥由安装脚本随机生成写进 `.env`，并提示管理员另行备份；不放进数据目录，免得和数据同盘一起丢（Q559） |
| 存储后端 | S3 访问密钥（S3 实现推后，Q552） | 用主密钥加密后存在 E-STB；也可以由环境变量提供 | 只写不读，可以轮换。定位字段（Endpoint、Bucket、前缀、本地目录）建好后不能改，换位置就新建后端（Q538），所以不会出现已有文件找不到 |
| 业务集成 | SMTP 密码、短信密钥、飞书和外部登录的 Client Secret、人机验证密钥 | 用主密钥加密后存库 | 只写不读：接口只返回"已设置"，可以整体替换 |

- 同名环境变量存在时以环境变量为准，接口标明"由环境变量提供"，不能替换。
- 任何接口都不返回密钥明文（INV-07）；审计只记"已替换"。
- 每个适配器声明自己的配置字段（哪些是密钥、有没有主题、是否支持 Markdown），设置接口按声明校验。
- 打印机访问码仅临时转交 daemon，面板不落库、不进日志，daemon 持久保存成功才 ACK；禁止将访问码放入 E-CMD 或通用可靠发件箱。短期摄像头令牌可重新签发，不入普通持久载荷（Q534）。
- 完整备份不含主密钥和任何明文密钥，也不加密；主密钥由管理员另行保管。恢复时没有原主密钥，加密存储的凭据清空待重填，不影响其他数据。不备份 daemon 私钥和访问码；目标部署的数据库连接及存储后端单独提供，不从备份擅自连接旧后端（R-OPS-05、Q554）。

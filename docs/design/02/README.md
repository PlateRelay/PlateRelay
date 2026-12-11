# 2 · 数据模型与通信契约

> 设计层文档第 2 份，共 4 份。与 [文档 0](../00-scope-and-principles.md)、[文档 1](../01-business-rules.md) 冲突时以上层为准，并修正本文。
>
> 状态：**第二稿，工作流评审修订**，2026-12-03。本轮只更新设计文档，不修改实现或契约代码；改动记录见 git 历史和 PR。
>
> 本文写"数据长什么样、两端怎么说话"，不写"什么时候允许做"。什么时候允许做，看文档 1 的状态转换和规则编号。

## 文件

| 文件 | 内容 | 编号前缀 |
| --- | --- | --- |
| [entities.md](entities.md) | 实体、字段、约束、索引、数据库迁移 | `E-` |
| [http-api.md](http-api.md) | HTTP 接口的通用约定：认证、错误、分页、幂等、并发、实时推送、权限声明 | `API-` |
| [openapi.yaml](../../../packages/shared/schema/openapi.yaml) | 接口的路径、参数、请求体和响应唯一来源（OpenAPI 3.1），已按本轮设计同步；契约与设计冲突时以设计为准修正契约 | 操作 ID |
| [api-rules.md](api-rules.md) | main 已有且仍成立的接口与设计规则对照，以及尚未编码或已移出 v1 的能力说明；不是新增接口已实现的声明 | — |
| [daemon-protocol.md](daemon-protocol.md) | daemon 和面板之间的协议：注册、认证、消息信封、消息清单、命令、媒体通道 | `MSG-` |
| [interfaces.md](interfaces.md) | 可插拔接口：打印机适配器、对象存储、文件解析、人机验证、通知渠道、外部登录、排队策略、密钥存放 | `IF-` |
| [logging.md](logging.md) | 报错的类型和受众、运行日志、系统日志（Q560–Q579） | `LOG-` |
| [daemon-internals.md](daemon-internals.md) | daemon 内部结构：进程模型、模块、适配器和核心的分工、本机持久化、传文件排队、媒体、打包、排查、测试（Q250–Q260） | `DAE-` |

## 怎么读

- **引用而不复述**（P-06）：本文提到业务规则时只写编号，比如"派单（S-ORD-T08，R-DSP-*）"。
- **语言**：协议字段、枚举值、错误码、审计动作名一律用英文（F-UI-02）；说明用中文。
- **枚举值对照**：订单状态、打印机状态、标记的英文值见 [entities.md §2](entities.md#2-枚举)，和文档 1 的 `S-` 编号一一对应。
- **唯一来源**：
  - 实体字段：本文 entities.md。
  - 已编码 HTTP 契约：openapi.yaml；与设计冲突时以本目录及上层规则为准修正契约，不另造第二份运行时定义。
  - 已编码 daemon 消息：`packages/shared/schema/daemon/v1/` 的 JSON Schema（Q141）；daemon-protocol.md 是设计目标，Schema 已按本轮设计同步。
  - 契约都在 `packages/shared/schema/`（Q150），属于代码，不写文档编号；仍适用的接口规则对照见 api-rules.md。
- **生成与检查目标**：服务端请求校验、前端客户端、Python daemon 类型从 Schema 生成；CI 应检查路由/权限与契约一致。本轮已同步 Schema 与生成物；服务端与 daemon 实现另行跟进，未实现前不视为已落地。

## 和现有代码的差异

下表保留早期设计记录中的实现差异，作为迁移背景，不代表本轮逐项核实后的代码现状；当前契约的工作流评审差异单列在后。这里不修改实现，也不把设计动作冒称为现有 `operationId`。

| 历史实现记录 | 目标设计 | 依据 |
| --- | --- | --- |
| 订单、版本主键是自增整数 | 一律 UUIDv7，订单另有给人看的编号 | Q140、E-ORD |
| `roles` 表 + `user_roles`（带 scope） | 角色是 `users.role` 一个枚举，权限矩阵写在代码里 | Q95 |
| daemon 用长期令牌认证 | 一次性注册令牌 + RSA-PSS 挑战签名 | F-DMN-01、F-DMN-02 |
| 失败归因、`retry_of` 等列 | 不存在 | F-PRT-07 |
| 打印机遥测是一个随意的 JSON | 快照有固定结构（MSG-SNAPSHOT） | Q142 |
| 设置是一张随意的键值表 | 每个分区一行，带版本号 | Q139、E-SET |
| 接口没有前缀版本 | `/api/v1` | F-API-01 |
| 写操作没有幂等键 | 所有写操作带 `Idempotency-Key` | Q138 |
| 停止请求可以撤销；已派单可以撤回 | 停止不能撤销、派单后不能取消/修改；普通命令只追踪投递/发送结果，不等待物理完成。有冲突的受理检查与记录须原子化，停止不能排在普通动作后等物理完成 | R-CMD、INV-16、API-ASYNC |

### 本轮新增设计与契约同步

下表左列为修订前的契约状态，右列为设计目标；第三列为同步后的契约位置。契约在首次正式发布前原地修改 v1 与 daemon 协议 1.0，不保留废弃别名；API-COMPAT 自首次正式发布起执行。

| 修订前契约 | 设计目标 | 同步后契约 |
| --- | --- | --- |
| `reconcileOrder`、`printOrderOffline`、`failOrderOnStore`、`takeOverPrinter`、`endTakeover`、`archivePeriod` | 删除 | 已删除 |
| 无未知结局订单处置 | R-PRT-31 | `resolveUnknownOrder`；`OrderDetail.unknownOutcome`；待办 `UNKNOWN_OUTCOME` |
| 无未知跟踪收束 | R-JOB-05 | `closeUnknownJob`；`Job.closure` |
| `enterMaintenance`、`exitMaintenance`；异常原因 `MAINTENANCE` | 独立维护标记（R-PRT-30） | `setMaintenance`、`clearMaintenance`；`PrinterCardFields.maintenance`；`AttentionReason` 去掉 `MAINTENANCE`；`dispatchOrder`、`printFile` 的 `maintenanceConfirmed` |
| `releasePrinter` 带人工 `outcome` | R-PRT-27 | `releasePrinter` 仅 `expectedState`、`reason` |
| 无普通打印请求的无订单分支 | R-JOB-02 | `printFile`；`getDispatchOptions` 增加 `fileId`、`plate` |
| 无任务视图、补关联、任务级零件 | R-JOB-01、R-JOB-03、R-JOB-06 | `Job` schema；`getJob`、`linkJobOrder`、`skipJobParts`；`listPrinterJobs`、`OrderDetail.printJobs` 改用 `Job`；删除订单级 `skipParts` |
| 订单任务视图 `offline`、`storeFailed`、归档阻止原因；打印机 `takenOver`、`maintenanceReason`、`currentDispatchId` | 删除 | 已删除；`reprintBlockedReason` 为 `file_expired`、`declined`、`job_active` |
| `reprintOrder` 仅 `FAILED` | R-PRT-09 | `expectedStatus` 为 `FAILED` 或 `PRINTED` |
| `stopPrint` 外部任务无目标 | R-PRT-04、API-CONC-02 | 必带 `expectedJobId`、`expectedRunIdentity`；`resolveError` 终止类动作同 |
| `storeOrder`、`confirmBedCleared` 不核对目标任务 | INV-12、R-PCK-01、R-PCK-02 | 必带 `expectedJobId` |
| 无备份接口 | R-OPS-05 | `listBackups`、`createBackup`、`downloadBackup`（导出一份快照）；`Backup` schema；不加密、无备份密码；恢复仅经命令行 |
| 无排序政策切换约束 | R-QUE-06 | `saveSettingsSection` orders 分区：`queue_not_empty` |
| SSE 命令广播 | API-RT-04 | `stream` 说明：`command.updated` 仅推送发起会话 |
| daemon 快照 `job.external`；`external.started`、`external.ended` | R-JOB-01、MSG-SNAPSHOT | `job.source`、`job.runIdentity`；外部运行使用 `job.*` 事件 |
| `job.stop` 的 `{ external: true }` | MSG-CMD | `job.stop` 为 `{ jobRef, expectedRunIdentity? }`；`job.skip_parts`、`error.resolve` 带目标运行 |
| 无 `recoveryGeneration`、`sent` | MSG-AUTH-04、MSG-CMD-RESULT | `welcome` 与全部命令带 `recoveryGeneration`；`command.result` 增加 `sent` |
| 分配列表带访问码密文 | MSG-ACCESS | 新增 `printer.access_code`；`AssignedPrinter` 去掉 `accessCodeCipher`、`keyFingerprint` |
| 任务无最后进度 | 未知结局页显示最后一次上报的进度和时间（画布） | `Job.lastProgress` |
| 密钥只有 `set`、`fromEnv` | 设置页显示密钥更新时间和末 4 位（画布） | `SettingsSection.secrets.*.updatedAt`、`hint` |
| 无单个通知事件的测试 | F-NTF-01、IF-NTF；通知事件编辑的测试按钮（画布） | `testNotificationEvent`；渠道与短信服务的连接测试用 `testService` |
| 无站点图标、登录提供方图标上传 | 站点和账户分区的图标（画布） | `uploadSettingsImage`；`PublicSettings.siteIconUrl`；`AuthMethods.oidc[].iconUrl`、`LoginMethods.providers[].iconUrl` |

以下为同步前的差异原文，保留作记录。

| 现有契约或待补能力 | 修订后的设计目标 |
| --- | --- |
| `reconcileOrder`、`printOrderOffline`、`failOrderOnStore`、`takeOverPrinter`、`endTakeover` 仍在 OpenAPI | 已废弃，不属于 v1 新设计映射；删除人工填写任务成功失败、特殊线下任务、入库改判和断线接管入口。旧 `reconcileOrder.outcome` 不能作为新订单处置的实现（Q516、Q517） |
| 尚无 R-PRT-31 未知结局订单人工处置契约 | 确认旧执行不会继续，仍可能开打的旧待执行请求及流水线全部已持久作废后，操作员或管理员可“确认已打印”至待入库（S-ORD-T24），或“重新排队”至原排序值（S-ORD-T25）。没有待执行请求时核实台账即可，已发送的开打不重放，不要求伪造为取消或再发停止。仅处理订单并记人、时间和动作；原任务 `outcome` 仍空，不新增状态或质量判断，不自动清板放行或重发开打。可靠的同次晚到固件结果只补历史，不回推已处理订单或干扰当前打印机及新任务（Q517） |
| 订单任务视图仍有 `offline`、`storeFailed`、归档重打阻止原因；打印机详情仍有 `takenOver`、异常原因 `MAINTENANCE` | 普通单盘任务含本次执行的传输，来源只用 `PANEL` 或 `EXTERNAL`；订单和版本关联可空，外部输入、操作者、真实时间未知留空。维护独立字段，不伪装离线或自动停止已有任务（Q515、Q524） |
| `enterMaintenance`、`exitMaintenance` 和 `releasePrinter` 仍使用异常原因或人工结局的旧语义 | 维护与真实异常独立；解除异常不补填任务结果。未知跟踪按 R-JOB-05、R-PRT-31 的当前新鲜报告、现场确认及旧下发作废条件收束，记 `closed_at`、`closure_reason`、`closure_evidence`，保留未知 `outcome` 和物理时间 |
| 尚无普通打印请求、任务补关联和任务级零件的完整 HTTP 定义 | 受理请求才创建含本次传输的普通任务；选审核通过订单自动带版本及盘并关联，或上传 `.gcode.3mf` 发起无订单任务，同样检查安全条件、占用和清板。自动关联及事后关联须匹配通过版本并留依据，不重放开打、扣料或拍照，不改变外部文件所有权；实际零件及跳过状态归任务（Q515、Q516） |
| 任务 schema 尚未表达 E-JOB 的完整可空关联、不可变输入、当前身份和跟踪收束字段 | `FINISHED`、`FAILED` 只取固件；技术结束原因与打印失败分开。对账先用 daemon 持久结束记录及能匹配同次运行的固件末次终态，已验证历史查询可补充，不用文件名或旧快照猜结局。当前执行唯一、同次运行跨重连去重，零件跳过与任务结果独立（Q516、Q517） |
| `reprintOrder`、版本修改、队列与文件保留相关旧约束需要同步 | 失败及待入库直接重打，沿用原文件和原排序值，新执行新任务，不先改判失败；首次通过前不可替换文件。两种排序政策持久存顺位，默认按提交；文件保留默认 45 天、0 永久，临时上传默认 2 小时（Q518–Q521、Q528） |
| 入库、清板和停止请求尚未覆盖修订后的全部身份约束 | 固定格位布局、一格一单及 E-ORD 的占格唯一约束按已确认设计保留。入库登记照片和清板，只联动当前最近待清板任务；停止含外部运行都绑定预期运行身份，面板与 daemon 发送前复核（Q523、Q527）。现有操作的存在不表示本轮扩展约束已编码 |
| main 已有密码重置、个人外部身份列表及解绑、存放格位列表和五个公告操作 | 已按最新 main 契约核对，保留 api-rules 中对应九项映射。`listStorageSlots` 已提供布局与占用读取；这不表示本轮新增的任务身份、安全校验或未知订单人工处置已经编码，不能沿用旧基线的缺失结论 |
| daemon 快照仍将外部运行与系统 `jobRef` 分开，停止示例 `command.job.stop.external.json` 仅有 `external: true`；`runSeq` 不是稳定运行身份 | 新 `runIdentity` 支持外部普通任务归并、跨重连去重和停止目标校验；具体消息字段及事件需同步 JSON Schema，不能把旧序号当作完整保证 |
| daemon 普通动作结果与恢复握手尚未同步 | 普通 `command.result: sent` 仅表示发送成功，开打 `accepted` 仅受理传输；恢复握手需让 daemon 旧未发开打流水线作废，已发送指令不重放、不自动停止真实运行（Q522、Q529） |
| 尚未定义完整备份导出 HTTP 契约与产物格式 | 本机增量备份库：每份快照含一致性 DB、配置（不含密钥）、清单和哈希，对象按 ID 原样复制、已有的跳过；备份和导出不加密、不含主密钥，恢复时没有原主密钥则清空第三方凭据待重填（Q553、Q554）；备份目录与数据同盘时提示（Q550）；失败不可报成功（Q547）。不含 daemon 私钥和访问码；恢复不依赖原桶，未完成命令作废、先离线对账、不自动开打（Q529） |
| `archivePeriod` 仍在 OpenAPI；部分旧设计依赖归档标记 | 归档仅保留后续设计，非 v1；v1 重打与流转不得依赖归档字段或操作（Q531） |
| 对象存储只有一个后端，由环境变量选定；业务表直接存对象键 | 存储后端登记在 E-STB（活跃 / 只读 / 退役），每个对象在 E-BLOB 登记所在后端，业务表存 `*_blob_id`；v1 只实现本地后端，部署时自动登记；设置的“数据”分区只读显示本地存储的目录、已用和磁盘占用；存储后端的增改查、切换活跃、退役和连接测试接口随 S3 实现推后（Q536–Q540、Q552） |
| 没有 `storage_full` 错误码；daemon 不上报主机状态 | 存储写满返回 507 `storage_full`（Q544）；daemon 发 `host.stats`，管理员在守护进程详情看最新值（Q546） |
| `X-Request-Id`、SSE 事件 ID、daemon 注册令牌的格式未约束 | 请求 ID 只沿用安全字符，SSE 事件 ID 带面板启动标识，注册令牌带 `pre_` 前缀（Q541–Q543） |
| 幂等、验证码、SSE 和秘密投递的旧文字与实现仍需对齐 | 指纹含真实目标、语义查询及 multipart 文件内容；邮件验证码按配置、短信必做人机验证；保留详情在场但移除命令点击广播；访问码和短期令牌不进入一般持久发件箱，访问码只由 daemon 持久保存（Q525、Q534） |
| 报错与日志（Q560–Q579）：契约已同步全局错误码枚举 `ProblemCode`、`type: about:blank`、版本头说明、`healthCheck`、`listSystemLogs`、`listServiceStatus`、`testService`，daemon Schema 的命令结果码和 `connection.down` 原因枚举 | 尚未做：各操作列出自己可能返回的错误码；服务端实现这些接口、运行日志和系统日志表 |

上述“需同步”包括相关响应枚举、字段裁剪、错误码、权限声明、操作说明和生成类型，已随契约同步完成；面板服务端与 daemon 的实现另行跟进。业务角色枚举 `APPLICANT` / `STAFF` / `ADMIN` 不变，自然语言分别称申请者、操作员、管理员。

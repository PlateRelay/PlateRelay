# 2.2 · HTTP 接口约定

> 属于 [文档 2](README.md)。编号 `API-`。现有接口具体定义在 [openapi.yaml](../../../packages/shared/schema/openapi.yaml)；本轮设计尚未同步契约代码，差异见 [README](README.md#和现有代码的差异)。下面的通用约定及新增设计动作不能被解释为现有契约已经具备该能力。

## 1. 基本

| 编号 | 约定 |
| --- | --- |
| API-BASE-01 | 前缀 `/api/v1`。前端用的接口就是公开接口，没有"内部接口"（F-API-01）。 |
| API-BASE-02 | 请求和响应都是 JSON（UTF-8），字段名 camelCase。上传文件用 `multipart/form-data`。 |
| API-BASE-03 | 时间是 RFC 3339 的 UTC 字符串，带 `Z`（F-OPS-07）。时长是整数秒，字段名以 `Seconds` 结尾。 |
| API-BASE-04 | ID 是 UUIDv7 字符串。订单另有 `number`（整数），只用来显示和搜索（Q140）。 |
| API-BASE-05 | 枚举值和 [entities.md §2](entities.md#2-枚举) 一致。客户端必须能处理不认识的枚举值（按"未知"显示），这样加新值不算破坏兼容（API-COMPAT-01）。 |
| API-BASE-06 | 服务端只返回用户自己填写的文字（备注、原因、名字），不返回界面文案。界面文案、错误提示都由前端按 `code` 查 i18n（F-UI-02）。 |
| API-BASE-07 | 每个响应带 `X-Request-Id`。请求里带的值只有在 20–200 个字符、只含字母数字和 `+` `/` `=` `-` `_` 时才沿用，否则丢掉；没带或被丢掉时服务端生成一个 UUIDv7。审计日志记下它（Q541）。 |
| API-BASE-08 | 每个响应带 `X-PlateRelay-Version`，值是面板的构建版本。前端发现它和自己加载时的版本不同，提示有新版本、由用户自己刷新，不自动刷新；错误页和系统日志也带这个版本（Q578、Q579）。 |

## 2. 认证

| 编号 | 约定 |
| --- | --- |
| API-AUTH-01 | 浏览器用会话 Cookie：`pr_session`，`HttpOnly`、`Secure`、`SameSite=Lax`、`Path=/`。库里只存哈希（E-SESS）。 |
| API-AUTH-02 | 防 CSRF（Q153）：所有写请求检查 `Origin`（缺了就看 `Sec-Fetch-Site`），不是本站来源一律 403；再加上 `SameSite=Lax`。不另发 CSRF 令牌。 |
| API-AUTH-03 | 没登录 = 访客。访客只能调声明为 `guest` 的接口，并且要看开关（概况页 CFG-UI-01、实况 CFG-CAM-01、概况卡片文件名 CFG-UI-02）。 |
| API-AUTH-04 | 用户被停用或改了角色，他的会话立刻按新状态生效：停用 = 全部会话作废，改角色 = 下一个请求就用新权限。两种情况服务端都立刻断开这个用户所有的 SSE 连接（API-RT-04）和实况会话（API-CAM-01，WHEP / LL-HLS / WebSocket 令牌作废），让他按新状态重连（Q235）。 |
| API-AUTH-05 | v1 没有个人访问令牌（文档 0 §7）。daemon 不走这套接口，走 [daemon 协议](daemon-protocol.md)。 |
| API-AUTH-06 | 设备令牌（Q182）：第一次成功登录后，服务器给这个浏览器发一个签名的长期 Cookie `pr_device`（`HttpOnly`、`Secure`，1 年），只用来区分设备、放宽 IP 兜底限频，不能用来登录。不收集浏览器指纹。 |

## 3. 权限声明

| 编号 | 约定 |
| --- | --- |
| API-PERM-01 | openapi.yaml 里每个操作都有 `x-permission`，值是文档 1 §2.2 的一个权限节点，或者下面三个特殊值之一。CI 遍历代码里的路由，没有声明的、和 openapi.yaml 不一致的都失败（F-API-02）。 |
| API-PERM-02 | 特殊值：`public` = 谁都能调（登录、注册、初始化向导）；`guest` = 访客也能调，但受开关约束（API-AUTH-03）；`authenticated` = 登录就行（个人设置、自己的通知）。 |
| API-PERM-03 | 一个操作要求"自己的或者有某权限"时写成 `x-permission: [order:cancel:own, order:cancel:any]`，表示满足任意一个即可；`:own` 由服务端按订单所有者判断。 |
| API-PERM-04 | 字段按权限裁剪：schema 标 `x-requires: <权限节点>` 的字段，无权限时响应中省略而非置空。概况默认公开、可配置需登录；当前订单申请人/原文件名按原展示设置（R-VIS-01/02），非操作员/管理员不能由卡片进入打印机详情。不新增登录后隐私分层；无订单/外部任务的内部文件和操作者不得向普通用户展示。 |
| API-PERM-05 | 看不到的东西返回 404，不返回 403，免得暴露"它存在"。比如申请者查别人的订单。只有"看得到但不能做"才返回 403。 |
| API-PERM-06 | 被拒绝的写请求也记审计，`result = DENIED`。 |

## 4. 错误

### 4.1 格式

错误一律用 RFC 9457 `application/problem+json`：

```json
{
  "type": "about:blank",
  "title": "state_conflict",
  "status": 409,
  "code": "state_conflict",
  "detail": "order is QUEUED, expected PENDING_REVIEW",
  "params": { "current": "QUEUED" },
  "requestId": "0192f3c1-…"
}
```

- `code`：英文错误码，前端靠它查文案。
- 响应里没有规则编号字段（Q358）：文档编号只用来在文档之间互相引用，不进代码、不进接口。前端要区分的情况一律给单独的 `code`；排查时看 `detail` 和 `requestId`。
- `params`：显示文案要用的参数。
- `detail`：英文说明，写清是哪条业务限制、当前是什么状态。同一个响应谁调都一样，所以只写业务层原因，不写服务器内部细节（文件路径、主机、异常、堆栈）；内部细节只进运行日志（[LOG-04](logging.md)）。申请者界面不显示，控制台对操作员、管理员折叠显示（Q562）。
- 参数校验失败时多一个 `errors: [{ path, code, params }]`，`path` 是 JSON Pointer（RFC 6901），如 `/plates/0/filaments/1`（Q573）。
- `type` 固定为 `about:blank`（RFC 9457 允许），`title` 等于 `code`；不为每个错误码维护说明网页（Q573）。
- 500 只带 `requestId`，不带异常和堆栈，完整诊断凭请求 ID 在系统日志查（[LOG-11](logging.md)）。

### 4.2 错误码

完整的错误码清单以 openapi 为准：一个全局枚举，每个操作在响应里列出自己可能返回的码（Q560）。本节只定类型；类型决定运行日志级别和谁看到什么（[logging.md §3](logging.md)）。

| 类型 | 错误码 | 运行日志级别 |
| --- | --- | --- |
| 输入错误 | `bad_request` `validation_failed` `unsupported_file` `payload_too_large` `captcha_required` `idempotency_key_required` `bad_credentials` `username_taken` `bad_public_key` `pickup_code_invalid` | 只在请求摘要里 |
| 业务冲突 | `state_conflict` `job_mismatch` `version_conflict` `idempotency_key_reused` `idempotency_in_progress` `printer_not_available` `file_expired` `model_not_supported` `queue_limit_reached` `revision_limit_reached` `order_dispatched` `order_started` `reprint_not_allowed` `skip_all_parts` `rule_violation` `camera_limit` `already_enrolled` `key_changed` `bed_type_mismatch` `mapping_blocked` `mapping_reason_required` | info |
| 认证与权限 | `unauthenticated` `forbidden` `origin_rejected` `rate_limited` `bad_enrollment_token` | `origin_rejected` 为 warn，其余 info |
| 依赖不可用 | `printer_unreachable` `stream_unavailable` `storage_full` `maintenance` `parse_busy` | warn |
| 内部缺陷 | `internal` | error，带堆栈 |

下表是迁入 openapi 前的过渡清单，迁完删除；以后新增错误码只改 openapi。

| HTTP | `code` | 什么时候 |
| --- | --- | --- |
| 400 | `bad_request` | 请求格式不对、JSON 解析失败 |
| 401 | `unauthenticated` | 需要登录 |
| 403 | `forbidden` | 看得到但没权限做（API-PERM-05） |
| 403 | `origin_rejected` | CSRF 检查没过（API-AUTH-02） |
| 404 | `not_found` | 不存在或看不到 |
| 409 | `state_conflict` | 预期状态对不上（API-CONC-02），`params.current` 是当前状态 |
| 409 | `job_mismatch` | 停止、跳过零件带的 `expectedJobId` 或预期设备 `expectedRunIdentity` 不匹配当前运行；外部停止也必须绑定运行身份（API-CONC-02） |
| 409 | `version_conflict` | 版本号对不上（API-CONC-01），`params.currentVersion` |
| 409 | `idempotency_key_reused` | 同一幂等键的目标/语义参数/内容指纹不同（API-IDEM-04） |
| 409 | `idempotency_in_progress` | 同一个幂等键的上一个请求还没处理完 |
| 409 | `printer_unreachable` | 打印机的 daemon 不在线，命令发不出去 |
| 409 | `printer_not_available` | 打印机不是可用（工作、异常、待清板）或已停用，不能派单（R-DSP-15，Q233、Q396），`params.state`、`params.reasons`（异常原因列表），停用时 `params.state` 为 `DISABLED` |
| 409 | `stream_unavailable` | 拿不到实况：机型不支持或断流，前端改看抓拍（API-CAM-02） |
| 409 | `camera_limit` | 观看人数到了上限（R-CAM-07、API-CAM-02） |
| 410 | `file_expired` | 文件已过保留期被删（R-PRT-10、R-FIL-01） |
| 413 | `payload_too_large` | 上传超过上限 |
| 415 | `unsupported_file` | 不是 `.gcode.3mf`（R-SUB-01） |
| 422 | `validation_failed` | 参数校验失败，带 `errors` |
| 422 | `captcha_required` | 这次请求需要先过人机验证（R-ACC-02–04；上传见 R-SUB-13） |
| 422 | `model_not_supported` | 机型或喷嘴和开放的打印机都对不上（R-SUB-05） |
| 422 | `queue_limit_reached` | 超过排队上限，整次拒绝（R-SUB-08） |
| 422 | `revision_limit_reached` | 修改次数用完（R-VER-09） |
| 422 | `order_dispatched` | 订单已派单，不能修改或取消，请操作员先停止（R-VER-04、R-CAN-03） |
| 422 | `order_started` | 订单已经开始打印或之后，不能修改或取消（R-VER-08、R-CAN-04），`params.current` 是当前状态 |
| 422 | `reprint_not_allowed` | 只有失败、待入库且符合 R-PRT-09、R-PRT-10 的订单能由操作员、管理员重打；过期文件、已标不重打等拒绝，不再有 v1 归档阻止原因（Q518） |
| 422 | `skip_all_parts` | 申请者的请求与已确认跳过及已受理未确认意图合计将全跳，须原子检查；有停止权限者按对应停止/全跳规则处理 |
| 422 | `rule_violation` | 其他违反业务规则、前端不需要单独文案的情况，`detail` 写明是哪条限制 |
| 428 | `idempotency_key_required` | 写请求没带幂等键 |
| 429 | `rate_limited` | 限频，带 `Retry-After` |
| 500 | `internal` | 服务端错误，只带 `requestId` |
| 507 | `storage_full` | 存储后端空间不足，写不进去（Q544）。写入失败时删掉临时文件；响应不带路径、剩余空间等服务器细节 |
| 503 | `maintenance` | 正在升级迁移 |

新增错误码不算破坏兼容；改已有错误码的含义算。

## 5. 幂等（Q138）

| 编号 | 约定 |
| --- | --- |
| API-IDEM-01 | 所有 `POST`、`PUT`、`PATCH`、`DELETE` 都必须带 `Idempotency-Key` 请求头，没带返回 428。例外：`/auth/login`、`/auth/logout`、`/stream`。 |
| API-IDEM-02 | 键由客户端生成（UUID），一次用户意图一个键；网络重试、用户连点都用同一个键。8–128 个字符。 |
| API-IDEM-03 | 服务端按“调用者 + 方法 + 路由模板 + 键”保存首次状态码和响应 24 小时（E-IDEM），并核对 API-IDEM-04 的完整指纹；只有相同指纹才能返回原结果并带 `Idempotent-Replayed: true`。不能因路由模板相同把另一资源的请求当成重试。 |
| API-IDEM-04 | 请求指纹包括具体目标路径（含资源 ID）、语义查询参数、内容类型和请求内容。JSON 用规范化内容；multipart 用每个文件的内容哈希及全部语义字段，不只比较 JSON 或文件名。同一键不同指纹返回 409 `idempotency_key_reused`。 |
| API-IDEM-05 | 第一次请求还在处理时又来一个，返回 409 `idempotency_in_progress`，客户端稍后重试。 |
| API-IDEM-06 | 5xx 和 429 不记，重试时重新执行；其他 4xx 记下来，重试拿到同样的错误。 |
| API-IDEM-07 | 幂等记录和业务写入在同一个事务里提交，不会出现"做了但没记"或"记了但没做"。 |

访问码转交、短期摄像头令牌等秘密不写幂等响应或普通发件箱；只保存非秘密的受理/投递状态，不能靠重放响应泄露秘密。需要重新签发的短期令牌按专用会话流程处理（E-CMD、IF-SEC）。

## 6. 并发

| 编号 | 约定 |
| --- | --- |
| API-CONC-01 | **编辑冲突**（Q139）：可编辑的资源（E-GEN-04）在响应里带 `version`，保存时请求体必须带上读到的 `version`；不一致返回 409 `version_conflict`，响应里带当前版本的完整内容，前端提示"已被别人修改"。 |
| API-CONC-02 | **状态转换**（Q138）：订单和打印机的转换请求分别带用户所见 `expectedStatus`、`expectedState`，服务端行锁后核对，不符返回 409。任务动作带 `expectedJobId`；所有停止（含外部来源）还必须绑定预期设备运行身份 `expectedRunIdentity`，面板受理和 daemon 发送前复核，晚到或运行变化返回 `job_mismatch`。尚在传输的面板任务按 `jobRef` 绑定该次执行。固件不支持条件停止时不宣称端到端原子。入库和清板须带所见最近结束任务身份，只在它仍是当前待清板对象时联动释放，不得释放别的任务。未知结局订单人工处置也须绑定所见订单状态和原任务，按 R-PRT-31 原子核对未知结局、安全条件及既有处置记录，不能与固件对账并发重复推动订单。 |
| API-CONC-03 | 每个转换接口可能触发的文档 1 转换编号（如 `S-ORD-T02`）列在 [api-rules.md](api-rules.md)；openapi.yaml 在代码目录里，不写文档编号。 |
| API-CONC-04 | 队列写操作（提交分配顺位、首次通过、派单、调序、修改后退、重打、未知结局人工重新排队、排序政策切换）使用同一排队锁；无待审核或排队订单才能切换 CFG-QUE-10。补关联还锁目标订单、任务和打印机，原子核对通过版本、排队状态、文件匹配、当前执行唯一性（R-JOB-03、R-JOB-04）。 |

## 7. 分页、排序、筛选

| 编号 | 约定 |
| --- | --- |
| API-PAGE-01 | 列表用游标分页：`?limit=50&cursor=…`，响应 `{ items: [...], nextCursor: string \| null }`。`limit` 默认 50，最大 200。 |
| API-PAGE-02 | 每个列表接口的排序是固定的（在 openapi.yaml 里写明），不开放任意排序。游标是不透明字符串。 |
| API-PAGE-03 | 筛选用查询参数，多选用逗号分隔：`?status=QUEUED,DISPATCHED`。 |
| API-PAGE-04 | 队列（`GET /queue`）和概况（`GET /overview`）不分页，一次返回全部，因为它们的大小受打印机和订单数量自然限制。 |

## 8. 打印机命令是异步的

| 编号 | 约定 |
| --- | --- |
| API-ASYNC-01 | 会发命令给打印机的接口（派单、停止、处理报错、设备控制、跳过零件、刷新）只负责"记下请求并发出命令"，返回 `202 Accepted` 和命令 ID（E-CMD）。 |
| API-ASYNC-02 | 202 表示已受理，不表示设备执行完成。受理打印会创建普通任务并占用该次执行（含传输）；订单与任务的后续物理阶段只按固件事实推进，不靠 202 推断打印已开始或成功。R-PRT-31 只处理订单，不属于设备命令，不返回伪造的固件结局。 |
| API-ASYNC-04 | 不建物理完成等待队列，不因普通命令未物理完成让停止排队。动作许可按固件状态和 IF-ADP-05 判断，服务端执行同样校验；有冲突的受理校验与命令记录须原子完成，跳过零件同时计已确认状态和已受理未确认意图，不能并发绕过申请者权限边界。daemon 持久去重同一命令 ID，只调用一次设备发送并返回发送结果；已发送不等于已执行，失败经操作人自己的 `command.updated` 反馈（Q522）。 |
| API-ASYNC-03 | 打印机的 daemon 不在线时直接返回 409 `printer_unreachable`，不排队等它上线；命令有效期见 MSG-CMD-TTL。 |

## 9. 实时推送

| 编号 | 约定 |
| --- | --- |
| API-RT-01 | 浏览器用一条 Server-Sent Events 连接：`GET /api/v1/stream`（Q151、Q161）。只需要服务端往下推，SSE 自带断线重连，过代理也简单。 |
| API-RT-02 | 事件类型：`printer.updated`、`order.updated`、`queue.changed`、`todo.changed`、`notification.created`、`command.updated`、`printer.presence`、`stream.opened`、`file.checked`、`snapshot.updated`、`resync`。`snapshot.updated` 只带 `{ printerId, capturedAt }`，不带图片；不广播他人的点击/命令动作。 |
| API-RT-03 | 事件内容是变化后的那个资源的完整视图（和对应 GET 接口返回的一样，按权限裁剪过），不是差量，前端直接替换。`queue.changed` 和 `todo.changed` 只是提示，前端收到后重新拉列表。 |
| API-RT-04 | 按连接权限过滤：申请者收到概况、自己的订单和通知，访客只收概况允许的打印机视图；`command.updated` 仅反馈给发起操作的会话，不作为他人点击广播。停用或改角色即断开连接，重连按新权限裁剪（API-AUTH-04）。 |
| API-RT-05 | 同一台打印机的 `printer.updated` 最多每秒一条（Q142）。 |
| API-RT-06 | 每个事件带 `id`，格式 `{面板本次启动标识}-{递增序号}`；面板重启后启动标识变化，收到旧启动标识的 `Last-Event-ID` 直接发 `resync`（Q542）。断线重连时浏览器带 `Last-Event-ID`，服务端补发最近 5 分钟内的，按重连时的权限过滤（不是断线前的，Q235）；超过了发一个 `resync`，前端重新拉全部数据。 |
| API-RT-07 | 打印机详情在场提示（R-VIS-10、Q525）：SSE 建立后先发 `stream.opened { streamId }`；详情每 20 秒调用 `putPrinterPresence` 带此 ID，离开时调用 `deletePrinterPresence`，45 秒未续则离开。名单只放内存，仅计对该机有 `printer:operate` 的详情连接，变化时向这些连接推 `printer.presence { printerId, viewers: [Person] }`，客户端排除自己的会话，仅作他人在场提示，不规定界面布局。停用或改角色即断开并移除在场记录。不推“某人刚刚点了某命令”；操作人自身反馈、审计和正常状态更新保留。 |

## 10. 文件和摄像头

| 编号 | 约定 |
| --- | --- |
| API-FILE-01 | 上传：`POST /files`，`multipart/form-data`，单个文件上限默认 200 MB，部署时可以用环境变量改（Q155）。返回文件 ID，解析和安全校验在后台跑（F-SUB-02），完成后推 `file.checked`，也可以轮询 `GET /files/{id}/check`。 |
| API-FILE-02 | 下载（模型文件、预览图、入库照片、延时摄影）：接口返回 `302` 跳到对象所在后端的短期签名链接，有效 5 分钟（Q154）；v1 只有本地目录后端，由面板签名并输出（IF-STO）；以后的 S3 桶不公开。 |
| API-FILE-03 | 看延时摄影每次都记审计（F-PRT-10）。 |
| API-CAM-01 | 实况：`POST /printers/{id}/camera/session` 申请观看。H.264 机型返回 WebRTC（WHEP）地址和 LL-HLS 地址（"自动"时前端先试 WebRTC，不通换 LL-HLS），带一次性令牌；JPEG 帧机型返回一个 WebSocket 地址（Q162、Q173、MSG-MEDIA）。播放器：WHEP 用 mediamtx 自带的读取脚本，LL-HLS 用 hls.js。浏览器关掉播放器或页面时连接断开，面板据此算观众数。用户被停用或改角色时，他手上的观看令牌立刻作废、连接断开（API-AUTH-04，Q235）。 |
| API-CAM-02 | 没登录时，CFG-UI-01 或 CFG-CAM-01 有一个关着就返回 401（访客只在 CFG-UI-01 开着时存在，Q323）。拿不到实况时返回 409：`stream_unavailable`（机型不支持、断流）或 `camera_limit`（到了 CFG-CAM-05 / CFG-CAM-06 的上限，R-CAM-07），前端改看抓拍（R-CAM-02）。 |
| API-CAM-03 | 抓拍：`GET /printers/{id}/camera/snapshot`，返回内存里最新一张 JPEG，响应头 `X-Captured-At` 和 `ETag`；带 `If-None-Match` 且没变时返回 304。前端收到 SSE 的 `snapshot.updated` 才去取，不轮询（Q166）。 |

## 11. 限频

| 编号 | 对象 | 限制 |
| --- | --- | --- |
| API-RATE-01 | 登录 | 按用户名：连续错 3 次后要人机验证，再错等待时间翻倍，最长 15 分钟（R-ACC-04）。按 IP 只做兜底：每分钟 300 次；带有效设备令牌的不计入（Q182） |
| API-RATE-02 | 发验证码 | CFG-ACC-02；短信一律先过人机验证（R-ACC-02），邮件按 CFG-ACC-03（R-ACC-03） |
| API-RATE-03 | 刷新打印机状态 | 每台打印机 CFG-PRT-03（R-PRT-12） |
| API-RATE-04 | 上传 | 每人每分钟 10 个 |
| API-RATE-05 | 签发取件码 | 每单每分钟 3 次 |

超限返回 429 和 `Retry-After`。

## 12. 兼容规则

| 编号 | 约定 |
| --- | --- |
| API-COMPAT-01 | `v1` 里只做不破坏兼容的改动：加接口、加可选的请求字段、加响应字段、加枚举值、加错误码。 |
| API-COMPAT-02 | 破坏兼容的改动（删字段、改类型、改含义、把可选改成必填）只能放进 `/api/v2`，并且 `v1` 至少再保留一个大版本。 |
| API-COMPAT-03 | 要废弃的接口在 openapi.yaml 里标 `deprecated: true`，响应带 `Deprecation` 头。 |
| API-COMPAT-04 | CI 拿上一个发布版的 openapi.yaml 和当前的比较，发现破坏兼容的改动就失败。 |

## 13. 资源分组

openapi.yaml 按下面的分组（tag）组织：

| 分组 | 路径 | 对应文档 1 |
| --- | --- | --- |
| auth | `/auth/*`、`/setup` | §2、R-ACC |
| me | `/me/*` | §9.3 |
| files | `/files/*` | R-SUB |
| orders | `/orders/*` | §3、R-SUB、R-REV、R-VER、R-CAN、R-NTE |
| queue | `/queue/*` | R-QUE、R-DSP |
| printers | `/printers/*` | §4、R-PRT、R-CAM |
| pickup | `/pickup/*` | R-PCK |
| overview | `/overview`、`/resources`、`/todo` | F-UI-01、R-SUB-11 |
| catalog | `/catalog/*` | §9.2 耗材目录 |
| admin | `/users/*`、`/invites/*`、`/daemons/*`、`/form`、`/settings/*`、`/audit` | §9；归档仅后续，不属 v1 |
| notifications | `/notifications/*` | R-NTF |
| stream | `/stream` | API-RT |

## 14. 部署与反向代理

Q511。面板一般放在反向代理后面（自带的 Caddy，或者已有的 Nginx、宝塔、1Panel）。

| 编号 | 约定 |
| --- | --- |
| API-DEPLOY-01 | 真实 IP 和协议：只信任环境变量里配置的代理（默认本机和 compose 内网）发来的 `X-Forwarded-For`、`X-Forwarded-Proto`，按跳数取。限频（API-RATE）、工作量证明计数、审计 IP 都用这个结果。 |
| API-DEPLOY-02 | 公开地址：环境变量 `PLATERELAY_PUBLIC_ORIGIN` 必填，写外部访问用的 `https://域名`；`Origin` 检查（API-AUTH-02）、安装命令、通知里的链接都用它。代理要透传 `Host`。 |
| API-DEPLOY-03 | HTTPS 不在面板设置里配（配错会把自己锁在外面），由反向代理终止 TLS。局域网优先用自己的域名解析到局域网 IP，用 DNS-01 签证书，不用在任何设备上装根证书；不得已才用 Caddy 的内部证书。 |
| API-DEPLOY-04 | 自带 Caddy 可选：安装脚本先问"已有反向代理吗"。没有就启用 compose 的 `caddy` profile 并问域名；有就只把面板端口绑到 `127.0.0.1`，打印一段 Nginx 配置。也提供非交互参数。 |
| API-DEPLOY-05 | 自己配 Nginx 时要做到：透传 `Host` 和 `X-Forwarded-*`；WebSocket 升级；SSE 不缓冲、超时放长；`client_max_body_size` 不小于上传上限（API-FILE-01，默认 200 MB）；实况的 WHEP 和 LL-HLS 路径也要代理。部署文档给出自带 Caddy 和自配 Nginx 两份完整配置。 |
| API-DEPLOY-06 | 健康检查：`GET /healthz`（不在 `/api/v1` 下，不要登录）。数据库可用回 200，否则 503，响应不带任何细节。compose 的 healthcheck 和反向代理用它（Q571）。 |
| API-DEPLOY-07 | 启动时先校验环境变量、数据库连接和迁移、当前写入存储，任何一项不通过就写一条 error 运行日志并退出，不带病运行（Q571）。 |


## 15. 尚未同步契约的设计动作

以下描述本轮 v1 目标，不分配虚构的现有 `operationId`；具体路径以及请求和响应 schema 必须在后续契约代码同步时定义（R-JOB-*、R-PRT-30、R-PRT-31、R-OPS-05）。

- **普通打印请求**：操作员、管理员可选择合格订单，自动带当前审核通过版本及盘并关联；也可上传 `.gcode.3mf` 发起无订单打印。两者均先解析并复核安全条件、当前占用和清板要求，受理才创建普通任务，包含为本次执行进行的传输。维护下的明确选择仅越过维护标记，不规定界面布局，不新增纯 `.gcode`（Q515、Q524）。
- **任务查询、零件与补关联**：所有来源共用任务视图，订单、版本、已知文件和物理时间可空；零件清单和已跳过状态取任务，不复制“实际零件”到订单。任务进行中或结束后可关联仍排队且已通过、无另一活跃任务的订单，实际文件须对应通过版本。系统可核对则自动核对，外部未知内容可由操作员确认并记录人、时间和依据；不是补做系统安全复核。只映射已有阶段及已知结局，不开打、不重放扣料或拍照等副作用，不改变外部文件所有权（Q515、Q516）。
- **未知结局订单人工处置**：仅操作员、管理员凭 `order:dispatch` 权限处理仍为已派单或打印中的未知结局订单。先用 daemon 持久结束记录、可匹配同次运行的固件末次终态及已验证可用的历史查询对账，仍无可靠结果才走 R-PRT-31。“确认已打印”只把订单改为待入库（S-ORD-T24）；“重新排队”只把订单放回原排序值（S-ORD-T25），不换文件、不增加申请者修改次数。原任务 `outcome` 保持空，沿 E-REC、E-AUD 记录处理人、时间、动作和原任务，不额外要求原因。
  - 受理前须取得当前可信的新鲜报告：固件运行身份明确为另一执行；或者报告为空闲且操作员确认现场旧执行不再继续。两种情况均须确认仍可能开打的旧待执行请求及流水线全部已取消或失效，并持久保证不会再发，按 E-JOB 留收束来源；已实际发送的开打不重放，不要求伪造为取消或未开打。根本没有待执行请求时核实命令台账即可，不为处置订单另发停止。若仍上报同一次准备、打印或暂停则拒绝；只有旧快照、超时、掉线、同名文件或相似时间不够，看不清或旧待执行下发未作废就继续待确认结果。
  - 同一事务锁定订单、原任务和打印机，重新核对 API-CONC-02；重新排队还按 API-CONC-04 取排队锁。已取得明确固件结局的不走此入口，若已存在人工处置记录则不重复转换。未知跟踪记录可记 `ENDED` 及 `closed_at`、`closure_reason`、`closure_evidence`，不伪造 `ended_at`。本动作不自动停止另一运行、不直接清板放行、不重发开打，现有清板和派单安全要求不变。
  - 后来补到可靠的同次固件结果只补原任务历史，不再让已人工处理的订单回跳，也不重放开打、扣料、拍照，不改变当前打印机状态或重新触发待清板，更不干扰新任务。旧 `reconcileOrder.outcome` 不是本动作的请求模型，不能作为已实现接口使用（Q517）。
- **独立维护标记**：维护的读写与真实异常分开；不下线、不停止已有任务，仍按能力和真实状态提供上报、摄像头及控制；维护本身不发异常告警（Q524）。
- **重打、入库与清板**：失败及待入库订单可直接由操作员、管理员用原文件安排重打，不先改判失败，不增申请者修改次数、不检查新提交上限，但排队后如实计数。回原排序值，新执行新任务，原结果不改（Q518）。入库只选固定空格位并登记照片、确认清板，不手填格位；满格先扩真实布局，一格一单。仅当前最近任务仍待清板时联动释放；离线等真实异常下只登记入库，不清异常或维护。无订单任务只清板、不入库。固定格位布局及占格约束按 Q527 保留；本轮新增的安全约束仍须同步契约。
- **完整备份导出与恢复**：可配置定时备份和手动触发都往本机增量备份库加一份快照；手动导出把一份快照打包成单个文件下载，不加密、不含主密钥（IF-STO、Q547、Q553、Q554）。快照实际包含一致性数据库快照、必要配置（不含密钥）、清单和哈希；对象按 ID 只存一次，不能只导出引用或下载链接。面板自动只读拉取对象，任何必需对象缺失、哈希错误或下载失败均失败。目标存储后端由新部署提供，恢复前验证完整性；恢复时提供原主密钥（与清单里的主密钥指纹一致）则凭据照常可用；没有就照样完整恢复，所有加密存储的第三方凭据清空并在管理员页面提示重新填写（Q554）；恢复后作废全部未完成命令、先离线再对账且不自动开打。包内不含 daemon 程序、私钥、访问码和临时文件，也不含打印机外部存储；原 daemon 地址和备份内注册身份仍有效时才可自动重连，其他情况需更新地址、重新注册或提供访问码。不新增远端备份目的地管理。

人工填写任务结局、特殊线下打印、入库改判失败、手动接管均已删除；旧契约中的相关操作不是这些新动作的兼容别名。归档设计保留在后续，不作为上述 v1 动作前提。

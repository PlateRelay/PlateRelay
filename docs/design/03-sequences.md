# 3 · 核心交互时序图

> 设计层文档第 3 份，共 4 份。与文档 [0](00-scope-and-principles.md)、[1](01-business-rules.md)、[2](02/README.md) 冲突时以上层为准，并修正本文。
>
> 状态：**第二稿，工作流评审修订**，2026-12-03。改动记录见 git 历史和 PR。

## 0. 怎么读

- **本文不新增规则**（Q199、P-06）。步骤引用上层状态转换 `S-`、规则 `R-`、协议 `MSG-` 和接口约定 `API-`。既有操作 ID 仅在语义仍成立时沿用；标注“设计动作”的新增入口已同步 OpenAPI / JSON Schema，对应操作见 [api-rules](02/api-rules.md)；实现另行跟进。
- 每个流程一张 Mermaid 时序图，只画正常路径；出错的情况写在图下面的"失败分支"表里。
- 图里省略了每个写请求都带的 `Idempotency-Key`（API-IDEM）和预期状态（API-CONC-02），除非它决定了结果。
- 打印机事件先落到当前打印任务（E-JOB），再按文档 1 §4A.2 的映射表在同一个事务里改订单和打印机。图里写“订单 X、打印机 Y”的地方都是这一步。已按 R-PRT-31 人工处理的订单不因旧任务晚到事件回跳；可靠的旧结局只补任务历史，不重放设备动作或其他副作用。
- 参与者：

| 简称 | 是谁 |
| --- | --- |
| 申请者 / 操作员 / 管理员 | 浏览器里的人 |
| 面板 | NestJS 服务和它的数据库事务 |
| Worker | 面板的解析 worker 线程池（IF-PARSE） |
| 存储 | 对象存储：v1 只有本地目录；按多后端建模（IF-STO） |
| daemon | 场地里的 daemon（IF-ADP 在它里面） |
| 打印机 | 真机 |
| 媒体 | mediamtx（MSG-MEDIA-01） |

| 编号 | 流程 |
| --- | --- |
| SEQ-01 | 提交到审核通过 |
| SEQ-02 | 修改文件 |
| SEQ-03 | 派单到开始打印 |
| SEQ-04 | 停止打印（含开打前停止） |
| SEQ-05 | 取消订单 |
| SEQ-06 | 报错和处理报错 |
| SEQ-07 | 断线、重连和对账 |
| SEQ-08 | 打完、铲件入库、核销 |
| SEQ-09 | 已结束未入库订单直接重打 |
| SEQ-10 | daemon 安装注册和连接认证 |
| SEQ-11 | 看实况 |
| SEQ-12 | 归档本期（后续设计，非 v1） |
| SEQ-13 | 统一直接打印、外部执行记录与补关联 |
| SEQ-14 | 完整面板增量备份与恢复 |

## SEQ-01 提交到审核通过

```mermaid
sequenceDiagram
  autonumber
  actor A as 申请者
  participant P as 面板
  participant W as Worker
  participant O as 存储
  actor M as 管理员
  A->>P: uploadFile（.gcode.3mf）
  P->>O: put files/{fileId}，核对大小和 SHA-256
  P-->>A: 202 FileCheck（QUEUED）
  P->>W: 解析 + 四项安全校验（R-SUB-02）
  W-->>P: plates、findings、verdict
  P-->>A: SSE file.checked
  A->>P: getResources（耗材目录、预计等待）
  A->>P: submitOrders（选盘、颜色要求、表单答案）
  P->>P: 检查 R-SUB-05..09、排队上限（R-SUB-08、R-ARB-05）
  P->>P: 每盘建订单和版本 1，进入待审核（S-ORD-T01）
  P->>P: 按提交顺序政策锁定首次提交排序值（R-QUE-06）
  P-->>A: 201 订单列表
  P-->>M: 通知"新的待审核"（R-NTF-01）
  M->>P: getOrder（含警告项，R-VIS-08）
  M->>P: approveOrder（expectedStatus=PENDING_REVIEW，versionId）
  P->>P: 首次通过，按队列政策原子确定排序值（R-REV-01、S-ORD-T02）
  P-->>A: 通知"审核通过"，SSE order.updated
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 1 | 不是 `.gcode.3mf` / 太大 | 415 `unsupported_file` / 413 | R-SUB-01、API-FILE-01 |
| 5 | 结构损坏、危险指令 | verdict=REJECT，不能提交 | R-SUB-03 |
| 5 | 越界 / 元数据不一致 | 按 CFG-SUB-01、CFG-SUB-06 拒收或警告 | R-SUB-04 |
| 9 | 机型或喷嘴和开放的打印机都对不上 | 422 `model_not_supported`（R-SUB-05） | R-SUB-05 |
| 9 | 超过排队上限 | 整次拒绝，422 `queue_limit_reached`（R-SUB-08） | R-ARB-05 |
| 9 | 表单已被管理员改过 | 409 `version_conflict`，前端重新拉表单 | E-FORM |
| 1 | 手上已有 CFG-SUB-08 − 1 个没提交的文件（默认从第 3 个起） | 422 `captcha_required`，前端弹人机验证后重传 | R-SUB-13、Q236 |
| 8 之前 | 过了 CFG-SUB-07（默认 2 小时）没提交 | 删文件 | R-SUB-10 |
| 15 | 另一个管理员已经审过 | 409 `state_conflict` | API-CONC-02 |
| 15 | 驳回 | rejectOrder，必须填原因 → 已驳回（S-ORD-T03） | R-REV-02 |

审核列表始终最早提交在前。两种排序政策见 R-QUE-06，默认 CFG-QUE-10 按提交顺序：待审不阻塞已通过后单；先提交的单后来通过可以排到仍未派出的后单前，不撤回已派任务。参考顺位分别说明前方待审和已通过数量；通过顺序政策下未通过不取得打印排位。排序值持久保存，不按时间重算覆盖人工调序；仅无待审和排队订单时可切换政策（Q521）。等待按兼容资源和已通过工作负载模拟粗区间，不用不兼容设备均摊；资料不足显示无法估计，不预测审核、清板、换料或插队耗时（Q535）。

## SEQ-02 修改文件

本流程仅适用于首次审核通过后仍排队的订单。首次通过前不能替换文件；要换文件须取消原订单后重新提交，保留原单历史（SEQ-05、Q519）。修改对比上一个通过版本时长，变短不前进；次数默认 3，由管理员填写正整数上限，关闭修改为独立开关（Q520）。

```mermaid
sequenceDiagram
  autonumber
  actor A as 申请者
  participant P as 面板
  actor M as 管理员
  A->>P: uploadFile 新文件（同 SEQ-01 步骤 1–6）
  A->>P: reviseOrder（expectedStatus，fileId，plate）
  P->>P: 检查次数上限、换机型（R-VER-09、R-VER-10），算后退位数（R-VER-07）
  P->>P: 新版本 PENDING，订单 待审核 + 冻结（S-ORD-T06、R-VER-02）
  P-->>M: 通知"新的待审核"
  alt 通过
    M->>P: approveOrder（versionId = 新版本）
    P->>P: 新版本成为当前版本，按算好的位数后退（R-REV-04、R-VER-12）
  else 驳回修改
    M->>P: rejectOrder（必填原因）
    P->>P: 退回上一个通过的版本，原位（S-ORD-T04、R-REV-03）
  else 申请者撤回修改
    A->>P: withdrawRevision
    P->>P: 回到上一个通过的版本，原位，不算次数（S-ORD-T05、R-VER-05）
  end
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 3 | 次数用完 | 422 `revision_limit_reached`（R-VER-09） | R-VER-09 |
| 3 | 已派单、打印中或之后 | 已派单须操作员停止且确认未开打、回排队后才可改；已开始打印后不能修改原订单模型，需要新订单 | R-VER-04、R-VER-08、Q207 |

换机型按 R-VER-10 单独算次数和位置。

恢复旧版本（restoreVersion）走同一套：生成新版本、算一次修改、自动通过、按时长规则后退（S-ORD-T07、R-VER-06），不经过管理员；只能恢复曾经通过的版本。

## SEQ-03 派单到开始打印

```mermaid
sequenceDiagram
  autonumber
  actor S as 操作员
  participant P as 面板
  participant O as 存储
  participant D as daemon
  participant R as 打印机
  S->>P: getDispatchSuggestions（R-DSP-01）
  S->>P: getDispatchOptions（printerId，orderId）
  P->>P: 可行性、映射建议、板型、按当前限值复核（R-DSP-03..12）
  P-->>S: DispatchOptions
  S->>P: dispatchOrder（mapping，原因，bedType）
  P->>P: 原子校验安全与占用，受理执行并建普通任务（R-DSP-06、R-DSP-07）
  P->>P: 任务进入 TRANSFERRING，订单已派单，打印机工作（S-ORD-T08、S-PRN-T20）
  P->>P: 记录越过的订单（R-DSP-02）
  P->>D: command job.start（jobRef = 打印任务 ID，60 秒有效）
  P-->>S: 202 CommandAccepted
  D-->>P: command.result accepted（进下载队列，DAE-XFER）
  D->>P: GET /daemon/v1/files/{fileId}（MSG-HTTP-02）
  P->>O: 签名读取
  D->>D: 核对 SHA-256
  D->>R: FTPS 上传 pr-{jobRef 后 12 位}.gcode.3mf（面板显示传输进度）
  D->>D: 发送前复核设备空闲及预期运行身份（MSG-CMD-START）
  D->>R: 发开打指令（带映射）
  D-->>P: printer.event job.staged（R-CMD-04 的 CFG-CMD-05 从这里算）
  R-->>D: 状态：准备中 → 打印中
  D-->>P: printer.event job.started
  P->>P: 订单 打印中（S-ORD-T11、R-PRT-01），任务阶段 打印中，打印机仍是工作
  P-->>S: SSE printer.updated / order.updated
```

| 阶段 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 受理派单 | 别人已经派走，或打印机已不可用 | 409 `state_conflict` | API-CONC-02 |
| 受理派单 | 打印机在工作、真实异常、待清板或已停用 | 不受理；公共推荐也排除维护设备。详情主动打印只可越过维护标记，不越过其余条件 | R-DSP-15、Q524 |
| 安全校验 | 映射违反硬约束或配置拦截，或警告未明确确认并填原因 | 不派；人工映射只改建议，不能绕过拦截 | R-DSP-06、R-DSP-07、Q526 |
| 安全校验 | 板型和要求不一致没二次确认 | 422 | R-DSP-09 |
| 受理派单 | daemon 不在线 | 409 `printer_unreachable`，不建派单 | API-ASYNC-03 |
| 传输 | 传文件期间有人点停止 | daemon 中止传输、删掉传了一半的文件、记下这个 jobRef 不再发开打，回 job.cancelled beforeStart=true → 任务结局 STOPPED_BEFORE_START，订单回原位（SEQ-04） | MSG-CMD-START、Q223 |
| 传输 | 下载或上传失败、哈希不对 | daemon 在同一条命令里自动重试，各最多 3 次，每次超时 CFG-CMD-02；用完回 failed → 文件下发失败，订单回排队中原位（S-ORD-T09、R-DSP-08），任务结局 SEND_FAILED。开打指令发出后不再重试 | MSG-CMD-START |
| 命令受理 | 命令过期 | daemon 回 expired → 文件下发失败处理 | MSG-CMD-TTL |
| 待开打回执 | job.staged 后超过 CFG-CMD-05 仍无准备上报 | 提醒“开打回执待核对”；任务仍进行，保留占用，不自动重发开打。可按 SEQ-04 请求停止；只有确证从未发出开打或固件取消事实才走对应技术结束或取消分支。事实不足则按 SEQ-07 对账；不能补结局但旧执行已安全收束时，可按 R-PRT-31 处理订单，不由人标任务成功、失败或没开打。迟到事件核对同一次运行，不重复建任务 | R-CMD-04、R-PRT-31、MSG-CMD-START、Q517 |
| 发送开打前 | 打印机在跑任务，或预期运行身份已过时 | 准备、打印、暂停均回 rejected printer_busy；runSeq 与 expectedRunSeq 不同或传输期间失去打印机观察则回 rejected printer_used。不发开打，订单回原位；打印机按最新真实上报处理，外部运行进入工作，否则待清板。这两种不挂文件下发失败原因 | MSG-CMD-START、S-PRN-T21、Q239、Q317、Q363、Q370 |
| 传输 | 重试用完（如打印机存储放不下） | 任务结局 SEND_FAILED，订单回原位，打印机挂异常原因“文件下发失败”，操作员看过后解除异常 | R-PRT-27、§4A.2、Q400 |
| 准备 | 开打前报错（如加热失败） | job.failed beforeStart → 订单回原位（S-ORD-T09），打印机进待清板，不另挂原因（Q397） | Q87、R-PRT-23 |
| 准备 | 打印机屏幕上有人取消 | job.cancelled 无 commandId、beforeStart → 订单回原位 | S-ORD-T09 |

## SEQ-04 停止打印（含开打前停止）

```mermaid
sequenceDiagram
  autonumber
  actor S as 操作员
  participant P as 面板
  participant D as daemon
  participant R as 打印机
  S->>P: stopPrint（expectedState、expectedJobId，必选原因，前端已二次确认）
  P->>P: 锁行，核对状态和当前任务，对不上 409 job_mismatch（Q313）
  P->>P: 不挂标记，订单和打印机状态都不动（P-01）
  P->>D: command job.stop（预期任务或运行身份，60 秒有效）
  P-->>S: 202（仅表示受理）
  D->>D: 发送前复核预期运行身份，过时拒绝
  D->>R: 调用一次停止发送
  D-->>P: command.result（发送结果，不代表设备已停止）
  R-->>D: 状态：已停止
  D-->>P: printer.event job.cancelled（带 commandId，beforeStart）
  D->>P: 结束照片（R-CAM-11、MSG-HTTP-05）
  alt 已经开打
    P->>P: 订单失败，打印机待清板（S-ORD-T13、S-PRN-T21、R-PRT-04）
  else 还没开打
    P->>P: 任务 STOPPED_BEFORE_START，订单回原位，打印机待清板（S-ORD-T09、S-PRN-T21）
  end
  P-->>S: SSE printer.updated / order.updated
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 1 | 状态已经变了 | 409 `state_conflict` | API-CONC-02 |
| 3 | daemon 不在线 | 409 `printer_unreachable`，不挂标记 | API-ASYNC-03 |
| 7 | daemon 回 expired / rejected / failed，或打印机还报打印中 / 暂停中这个任务 | 不挂标记、不进待办；停止按钮照常可点，操作员看摄像头决定要不要再点（新命令）；固件给的失败原因原样显示 | R-CMD-05、Q243 |
| 6 前 | 操作员改主意 | 停止不能撤销，没有对应接口 | R-PRT-04 |
| 7 | 有人在打印机屏幕上停的（job.cancelled 不带 commandId） | 同样按 beforeStart 走；时间线记"在设备端停止"，操作员可以用 addDeviceStopNote 补一条备注；照样拍结束照片 | R-CAM-11、Q217 |
| 5 | 任务还在传文件（开打指令没发） | daemon 不碰打印机：中止传输、删掉自己传了一半的文件（INV-15）、先把"这个 jobRef 不再发开打"写进硬盘，再回 job.cancelled（带 commandId，beforeStart=true）→ 走"还没开打"分支。开打指令只有 daemon 发，以它为准 | MSG-CMD-START、Q223 |
| 7 | 打印机在停下之前自己打完了 | 收到 job.finished → 按 SEQ-08 处理 | P-01 |

所有停止均绑定用户所见运行；外部执行同样携带预期运行标识。停止不排在其他普通动作之后等待物理完成；固件不支持条件停止时，不宣称检查与设备停止之间具有端到端原子保证（Q523）。没有固件结束事实就保持原阶段或未知待确认结果；未知结局订单的业务出口见 SEQ-07，不代替停止操作。

## SEQ-05 取消订单

只有待审核、排队中的订单能取消（S-ORD-T18、R-CAN-01、R-CAN-02），不涉及打印机：cancelOrder（expectedStatus，必填原因）→ 已取消，未审的版本撤下（R-CAN-05）。

| 失败 | 处理 | 依据 |
| --- | --- | --- |
| 已派单 | 422 `order_dispatched`，请操作员先停止（SEQ-04），回到排队中后再取消 | R-CAN-03、Q207 |
| 打印中、失败、待入库、待取件 | 422 `order_started`；失败只能重打，打完的单长期没取走按 R-PCK-05 | R-CAN-04、Q210 |
| 状态已经变了 | 409 `state_conflict` | API-CONC-02 |

## SEQ-06 报错和处理报错

```mermaid
sequenceDiagram
  autonumber
  participant R as 打印机
  participant D as daemon
  participant P as 面板
  actor S as 操作员
  R-->>D: print_error / HMS
  D-->>P: printer.event job.paused（reason=ERROR 或 RUNOUT）
  D-->>P: printer.event error.raised（ActiveError，含可选动作）
  P->>P: 任务 暂停中，打印机挂异常原因 ERROR（S-PRN-T22、R-PRT-03），记 E-PERR 和事件日志
  P->>D: command snapshot.now（reason=ERROR，R-CAM-10）
  P-->>S: 通知"打印机异常"，待办
  S->>P: getPrinter（报错详情、选项、抓拍）
  S->>P: resolveError（action，onSiteConfirmed）
  P->>D: command error.resolve（60 秒有效）
  D->>R: 对应的厂商命令（驱动草稿 §6.3）
  D-->>P: printer.event error.cleared（clearedBy=PANEL）
  D-->>P: printer.event job.resumed
  P->>P: 任务回打印中，去掉 ERROR，打印机回工作（S-PRN-T23）
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 8 | 选的动作不在这条报错的选项里 | 422 | R-PRT-14 |
| 8 | 需要现场处理的选项没确认在现场 | 422 | E-PERR、驱动草稿 §6.5 |
| 8 | 别人已经处理了 | 409 | 驱动草稿 §6.5 |
| 2 | 报错发生在准备阶段（进料失败、堵头、自检，开打前） | 任务 准备中 → 暂停中（paused_from=PREPARING），订单仍是已派单，打印机挂 ERROR 进异常；同样走 resolveError；恢复后任务回准备中，真正开打才进打印中。这时停止 → STOPPED_BEFORE_START，订单回原位 | S-JOB、Q240 |
| 10–12 | 发送成功但尚无报错清除事实 | 继续显示设备实际上报；操作员可查看摄像头后发新命令，不固定延时推断完成，不自动重发 | R-CMD-01、Q243 |
| 10 | 固件拒绝 | command.result failed，原样显示固件的话 | R-PRT-15 |
| 11 | 有人在打印机屏幕上处理了 | error.cleared clearedBy=DEVICE，记"在设备端处理" | MSG-EVT |
| 12 | 选的是"停止" | 按 job.stop 发，走 SEQ-04；任务结束时这次报错挂的 ERROR 一并去掉 | R-PRT-04、Q203、Q226 |
| 13 | 暂停太久没人管 | 超过 CFG-PRT-01 提醒；不自动继续、不自动停止 | R-PRT-06 |

人工暂停（reason=USER）不挂异常原因，打印机仍是工作，继续走设备控制 `job.resume`（IF-ADP-05）。

## SEQ-07 断线、重连和对账

先自动对账，不把普通断线都当作结局未知。优先使用 daemon 持久结束记录及能匹配同一次运行的固件末次终态；历史查询仅在已验证可用时使用。X2D 已观察到末状态保留到下一任务，重启后 MQTT 任务字段清空；本机跨重启的多任务历史查询尚未证实，不能据此断言固件没有历史接口，也不能把 Studio 云历史或 Farm Manager 软件侧记录当作 LAN 查询能力（R-JOB-05、Q517）。

```mermaid
sequenceDiagram
  autonumber
  participant R as 打印机
  participant D as daemon
  participant P as 面板
  actor S as 操作员或管理员
  Note over D,P: 心跳超时（MSG-HB-02）
  P->>P: 挂 OFFLINE，订单状态不动（S-PRN-T22、R-ARB-12）
  P-->>S: 通知“打印机异常：离线”
  Note over R,D: 断线期间继续监听<br/>事件持久保存（MSG-ENV-03）
  D->>P: 认证重连（SEQ-10）
  D->>P: printer.snapshot 及未确认事件（MSG-RECON-01）
  P->>P: 按运行身份自动对账（MSG-RECON-02）
  alt 同一次执行仍在进行或待开打
    P->>P: 保留原任务和占用，按真实事实推进
  else 找到可靠结局或技术结束记录
    P->>P: 记录事实，按映射推进订单和打印机
  else 任务结局仍未知
    P->>P: 保留 outcome=null，订单待确认结果
    opt 满足旧执行收束及订单处置条件
      S->>P: 选择“确认已打印”或“重新排队”（设计动作）
      P->>P: 原子复核旧执行、旧下发及订单状态（R-PRT-31）
      P->>P: 收束旧跟踪为 ENDED，保留 outcome=null
      alt 确认已打印
        P->>P: 订单待入库（S-ORD-T24）
      else 重新排队
        P->>P: 订单按原排序值排队（S-ORD-T25）
      end
      P->>P: 记录处理人、时间和选择，不放行打印机或发命令
    end
  else 没有已知当前任务
    P->>P: 新观察运行建普通外部任务（SEQ-13）
  end
  Note over D,P: 连接真实恢复才移除 OFFLINE，维护标记保留
  Note over S,P: 无运行仍须清板，人工处理订单不等于清板
```

| 阶段 | 失败或边界 | 处理 | 依据 |
| --- | --- | --- | --- |
| 认证重连 | 协议版本不兼容 | 4426 断开，挂异常原因“daemon 需要升级” | MSG-VER-02 |
| 认证重连 | daemon 已删除或公钥已作废 | 4403，不再重连 | MSG-AUTH-05 |
| 事件补投 | 事件缺号 | 等 10 秒，还没来就要快照对账；事件按顺序补投，比快照旧的打印机事件丢弃，结束记录除外 | MSG-ENV-06、Q368 |
| 连接恢复 | 只有 daemon 连得上面板、连不上打印机，或太久没收到打印机报文 | connection.down，继续保留该打印机真实离线状态 | MSG-HB-03、Q484 |
| 自动对账 | 固件结局或真实结束时间缺失 | 不推测成功或失败，不伪造 ended_at；先查可靠的持久结束记录和同次运行末次终态，再判断是否满足人工订单处置条件 | R-JOB-05、R-PRT-31、Q516、Q517 |
| 人工订单处置 | 固件当前运行身份明确是另一次执行 | 仅在所有仍可能发出开打的旧待执行请求和流水线均已持久作废，且已发送的开打不会重放时，允许收束旧跟踪和处理旧订单；另一次真实任务继续按自身事实运行，不自动停止或释放其占用 | R-PRT-31、R-JOB-04、Q517 |
| 人工订单处置 | 当前新鲜报告为空闲 | 还须操作员确认现场旧执行不再继续，并按上一行核实旧待执行请求和流水线已持久作废、已发送开打不会重放，才可受理；仍保留清板要求 | R-PRT-31、Q517 |
| 人工订单处置 | 固件仍报同一次准备、打印或暂停，运行身份看不清，或仍可能发出开打的旧请求尚未持久作废 | 不受理，保持待确认结果。旧快照、超时、掉线、同名文件及相似时间都不能替代上述条件；不能通过停止另一真实任务来满足条件 | R-PRT-31、Q517、Q523 |
| 人工订单处置 | 原订单已有明确固件结局，或订单状态已变 | 不走未知结局入口；失败或待入库订单的既有重打见 SEQ-09。并发变化时拒绝，不处理新执行或其他订单 | R-PRT-31、API-CONC-02 |
| 人工处理后 | 晚到旧任务事件或可靠固件历史结果 | 仅补旧任务历史，可补历史 outcome；不使订单回跳，不重复开打、扣料或拍照，不干扰新任务 | R-PRT-31、R-JOB-05、Q517 |
| 维护 | 需要维护或驱动上报有问题 | 仅设独立维护标记，保留真实连接、上报和摄像头，按能力和实际状态控制；不伪装离线、不填任务结局、不停止已有任务。移除维护后，无运行也须清板才放行 | R-PRT-30、Q524 |
| 命令补投 | 断线时尚未送达的命令 | 仍有效且未作废的命令按同一 commandId 补投；daemon 按落盘 ID 去重，过期回 expired，同一命令最多发送一次。人工处置中作废的旧下发不得补投 | MSG-ENV-04、R-CMD-08、R-PRT-31 |
| 重新分配 | 打印机换 daemon，或重装丢了本地清单 | 按 MSG-ASSIGN 的 currentJobRef、cleanupJobRefs 与明确运行事实核对；不能确认则待确认结果，不因重连重复建任务；只清理系统已知所有权文件 | MSG-JOBREF-02、INV-15 |

人工入口为 `resolveUnknownOrder`（订单）与 `closeUnknownJob`（任务跟踪），不沿用已删除的 `reconcileOrder.outcome`。它只处置订单并留审计，不将任务改成 FINISHED 或 FAILED，也不增加质量判断或必填原因。旧跟踪可记 `phase=ENDED`，保留 `outcome=null`，记录 `closed_at`、`closure_reason` 和 `closure_evidence`，不伪造固件 `ended_at`。选择“重新排队”不直接创建新任务或下发开打，后续仍走正常安全校验和派单；选择“确认已打印”后按 SEQ-08 登记入库，不能借旧订单入库释放另一任务。

上述作废只针对仍可能发出开打的旧待执行请求和流水线，不把已经实际发送或执行的开打伪造为取消、未开打。若命令台账确认没有旧待执行请求，核实已发送开打不会重放即可，无需为处理订单再发送一次停止。

## SEQ-08 打完、铲件入库、核销

```mermaid
sequenceDiagram
  autonumber
  participant R as 打印机
  participant D as daemon
  participant P as 面板
  participant O as 存储
  actor S as 操作员
  actor A as 申请者
  R-->>D: 打印完成
  D-->>P: printer.event job.finished
  D->>D: 立刻拍结束照片，随结束记录落盘（R-CAM-11、DAE-STO-03）
  D->>P: PUT /daemon/v1/end-photos/{jobRef}（MSG-HTTP-05）
  P->>O: 写入活跃后端 end-photos/{blob id}，登记 E-BLOB，永久保留
  P->>P: 订单 待入库（S-ORD-T12），打印机 待清板（S-PRN-T21、INV-01）
  P-->>S: 通知"打印完成待入库"
  D->>R: 仅删除系统下发且符合清理条件的 3mf（MSG-JOBREF-03），外部文件不动
  opt 适配器支持延时摄影
    P->>D: command timelapse.collect
    D->>R: FTPS 下载延时摄影
    D->>P: PUT /daemon/v1/timelapses/{jobRef}/{part}
    P->>O: put，核对大小和哈希
    P-->>D: 201
    D->>R: 删掉原文件（F-PRT-10）
  end
  S->>P: storeOrder（固定格位、照片、清板确认、预期最近结束任务）
  P->>P: 原子登记待取件，仅匹配待清板任务才联动放行（S-ORD-T16）
  P-->>A: 通知"可取件"（不能关，R-NTF-02）
  A->>P: issuePickupCode
  P-->>A: PR1-XXXX-XXXX（10 分钟，新码作废旧码，R-PCK-04）
  A->>S: 出示二维码
  S->>P: lookupPickup → redeemPickup（expectedStatus=READY）
  P->>P: 订单 已完成（S-ORD-T17），码失效（INV-05）
```

| 阶段 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 延时摄影上传 | 哈希不对 | 面板不返回 201，daemon 不删原文件，下次重试 | F-PRT-10 |
| 入库 | 未确认热床已清理或未提供照片 | 422 | R-PCK-01 |
| 待清板 | 打印机进待清板超过 CFG-PRT-04（默认 10 分钟）还没入库或清板 | 提醒操作员，之后每隔 CFG-PRT-04 再提醒，直到清板 | R-PRT-21、Q241 |
| 入库放行 | 订单不是打印机当前最近结束任务、打印机已开始另一任务，或已不在待清板 | 只登记本订单位置和照片，不释放另一任务或改变其占用；清板确认不匹配则拒绝其放行效果 | R-PCK-01、INV-12 |
| 查验取件码 | 码过期、作废、不存在 | 404，申请者重新签发 | R-PCK-03 |
| 核销 | 两个操作员同时扫 | 后到的 409 `state_conflict` | INV-05 |
| 待取件 | 长期没人取 | 每 CFG-PCK-02 提醒；管理员可以 disposeOrder（S-ORD-T21） | R-PCK-05 |
| 入库 | 固定格位已占或已满 | 一格一单；满格先扩真实布局，不能手填虚拟位置绕过 | R-PCK-01、Q527 |
| 入库放行 | 入库事务失败，或打印机真实离线、异常 | 失败不放行任何任务；异常时可只入库订单，不移除异常；维护不会随入库自动清除 | INV-12、Q527 |

结束照片和待上传记录随结束记录持久保存；上传失败时退避重试，收到 201 才删除本机照片（Q319）。无订单任务结束后不走仓储，只用 confirmBedCleared，携带预期最近结束任务或运行身份，原子校验确是当前待清板任务后才放行（S-PRN-T25、R-PCK-02、Q527）。入库不评估成品质量、不修改固件任务结局。零件仅记录本次任务固件确认的跳过或未跳过，与结局独立；未知清单不伪造空列表（Q516）。

## SEQ-09 已结束未入库订单直接重打

```mermaid
sequenceDiagram
  autonumber
  actor S as 操作员或管理员
  participant P as 面板
  actor A as 申请者
  Note over P: 订单失败或待入库，原执行已结束且尚未入库
  S->>P: 安排重打（设计动作：expectedStatus，原任务身份，备注）
  P->>P: 原子校验后按原文件、原排序值回排队（R-PRT-09）
  P->>P: 保留原任务结局和其他任务占用，不先判失败
  P-->>A: 通知"重打"
  S->>P: 如仍待清板，confirmBedCleared（匹配当前最近结束任务，S-PRN-T25）
  Note over S,P: 之后按 SEQ-03 派单
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 1 | 文件已过保留期 | 410 `file_expired`；请申请者重新提交 | R-PRT-10、R-ARB-03 |
| 1 | 已被标为不重打 | 重打按钮隐藏，422 `reprint_not_allowed`（`DECLINED`）；管理员 revokeReprintDecline 后恢复 | R-PRT-18、R-PRT-19 |
| 1 | 原执行未结束，或已待取件、已完成 | 不受理；未知结局先按 SEQ-07 自动对账，满足条件时可直接选择人工重新排队（S-ORD-T25），不人工改任务为失败来满足重打条件 | R-PRT-31、API-CONC-02、Q517 |

版本、文件、修改次数都不变（R-VER-11）。仅操作员、管理员可重打，申请者没有此入口（F-PRT-07）；回队列清空文件到期时间，不检查提交上限，但如实计入未打完数量，可暂超限。下次受理执行创建新任务，旧任务零件清单和跳过记录不覆盖。

模型需要修改时须新提交订单，不能在失败原单改模型。不重打决定仅处理业务待办，不得修改原任务结局；失败及待入库订单可直接重打，不需要先作失败判定（Q518）。

## SEQ-10 daemon 安装注册和连接认证

```mermaid
sequenceDiagram
  autonumber
  actor M as 管理员
  participant P as 面板
  participant D as daemon
  M->>P: createEnrollment（name）
  P->>P: 建 E-ENR，令牌 15 分钟、一次性（F-DMN-01）
  P-->>M: 一条安装命令（--token，Q156）
  M->>D: 在场地机器上执行
  D->>D: 本机生成 RSA-3072 密钥对，私钥只留本机（F-DMN-02）
  D->>P: POST /daemon/v1/enroll（token，publicKey，平台，版本）
  P->>P: 校验并作废令牌，建 E-DMN
  P-->>D: daemonId
  D->>D: 显示公钥指纹，由管理员核对后绑定打印机（MSG-ENR、Q330）
  D->>P: wss 连接 + hello（MSG-AUTH-01）
  P-->>D: challenge（nonce）
  D->>P: auth（RSA-PSS 签名，MSG-AUTH-03）
  P->>P: 用存的公钥验签，协商版本（MSG-VER）
  P-->>D: welcome（httpToken，printers.assign，config）
  D->>D: 读本机加密存的访问码（MSG-ACCESS，INV-07）
  D->>P: 每台打印机 printer.snapshot
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 7 | 令牌过期 | 401，管理员重新生成 | F-DMN-01 |
| 7 | 令牌已被使用 | 401，脚本提示管理员去 daemon 列表查有没有陌生的注册 | MSG-ENR、Q156 |
| 12 | 签名不对 | 4401 断开 | MSG-AUTH-05 |
| 12 | 同一个 daemon 又连了一条 | 新的顶掉旧的，旧的收到 4409；审计记"连接被替换"和新旧 IP，不告警（Q510） | MSG-AUTH-05、R-OPS-02 |
| 14 | 本机没有这台打印机的访问码（换了新机器、重新绑定） | connection.down（access_code_missing），面板提示重填 | MSG-ASSIGN、MSG-ACCESS |

添加打印机：管理员填访问码，createPrinter（F-PRT-12）；面板发新的 printers.assign，再用 printer.access_code 仅转交访问码给 daemon，daemon 加密持久保存成功后才 ack，面板不落库、不进日志（MSG-ACCESS、INV-07、Q534）。秘密消息不进入一般可靠发件箱或 E-CMD；未确认保存不能视为交付完成。

更换密钥：管理员点"更换密钥"并填原因，面板作废旧公钥、断开现有连接（4403），给出同一条安装命令；之后照上面的注册流程走，只是不新建 E-DMN，新公钥写回原记录（R-OPS-04）。删除守护进程后，它的打印机出现在别的守护进程"添加打印机"列表里，标"重新绑定"，重填访问码即可，保留 ID 和记录。

## SEQ-11 看实况

```mermaid
sequenceDiagram
  autonumber
  actor V as 观众
  participant P as 面板
  participant X as 媒体
  participant D as daemon
  participant R as 打印机
  Note over V,P: 卡片平时显示抓拍（R-CAM-05）
  V->>P: openCameraSession
  P->>P: 检查权限、CFG-CAM-05 / CFG-CAM-06 上限（R-CAM-07）
  alt 这台还没在推流
    P->>D: command camera.open（媒体地址、短期推流令牌）
    D->>D: 核对绑定媒体主机及 ffmpeg 安全参数（Q328）
    D->>R: 拉 RTSP（只读）
    D->>X: 原样推流，SRT，不通退 RTSPS（Q170）
    X->>P: 推流令牌鉴权回调
    D-->>P: command.result done（transport）
  end
  P-->>V: 201 whepUrl / hlsUrl + 观看令牌
  V->>X: WebRTC（WHEP），不通换 LL-HLS
  X->>P: 观看令牌鉴权回调
  X-->>V: 画面
  Note over V,X: 观众离开
  P->>X: 查观众数，最后一个离开超过 30 秒（固定值）
  P->>D: command camera.close
  D->>X: 断流
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 2 | 没登录且 CFG-UI-01 或 CFG-CAM-01 关 | 401（Q323） | R-VIS-03、API-CAM-02 |
| 2 | 机型不支持 / 断流 | 409 `stream_unavailable`，看抓拍 | R-CAM-02 |
| 2 | 到上限 | 409 `camera_limit`，看抓拍 | R-CAM-07 |
| 7 | 拉流失败 | command.result failed `stream_unavailable` → 观众看抓拍 | MSG-MEDIA-07 |
| 10 | 浏览器 WebRTC 不通 | 换 LL-HLS | R-CAM-01 |

JPEG 帧机型（P1、A1）把步骤 5–8 换成 daemon 的 `wss .../frames/{printerId}`，面板用 WebSocket 转给浏览器（MSG-MEDIA-03）。抓拍的频率和错峰见 MSG-SNAP。

camera.open 的短期令牌不进普通持久载荷，可重新签发（Q534）。daemon 拒绝未绑定的推流主机；ffmpeg 不经 shell，使用 `-nostdin` 和协议白名单，到期强制结束（Q328）。

## SEQ-12 归档本期（后续设计，非 v1）

本节只保留后续设计，不是 v1 入口、验收流程或重打前提；v1 不依赖归档标记（Q531）。

```mermaid
sequenceDiagram
  autonumber
  actor M as 管理员
  participant P as 面板
  participant O as 存储
  M->>P: 本期归档（后续设计动作，非现有 API 承诺）
  P->>P: 有已派单或打印中的订单？（R-ARC-01、R-ARB-02）
  P->>P: 原子执行后续归档转换（R-ARC-02）
  P->>P: 每单记一条记录，作废取件码，建 E-ARC，记审计
  opt 选了导出
    P->>O: put exports/{archiveId}.zip
  end
  P-->>M: 201 计数 + 导出链接
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 2 | 还有已派单或打印中的 | 422 `archive_blocked`（R-ARC-01），`params.orderIds` 列出是哪些单 | R-ARC-01 |
| 5 | 导出失败 | 归档照常完成，导出可以单独重试 | F-OPS-04 |

归档事务将待审核、排队中订单改为已取消，待入库、待取件改为已处置，失败保持失败并记 archived_at（R-ARC-02）。订单编号不重置（E-ORD），审计日志不受影响（INV-06）。

## SEQ-13 统一直接打印、外部执行记录与补关联

本节新增入口对应 `dispatchOrder`、`printFile`、`getJob`、`linkJobOrder`、`skipJobParts`。一次单盘执行是一个普通任务（R-JOB-01、Q515）：有订单、无订单、外部来源共用生命周期。系统只在打印请求受理时创建任务，前置上传、解析、提交、排队不建任务；任务包含本次下载、上传、准备、打印、暂停和结束，技术传输失败不冒称固件打印失败。

```mermaid
sequenceDiagram
  autonumber
  actor S as 操作员或管理员
  participant P as 面板
  participant O as 存储
  participant D as daemon
  participant R as 打印机
  alt 操作员或管理员主动发起执行（R-JOB-02）
    S->>P: 选择可派订单，或上传 .gcode.3mf 并选一盘（设计动作）
    P->>P: 有订单自动带通过版本和盘；无订单同样解析、安全校验和映射
    S->>P: 确认发起本次执行（设计动作）
    P->>P: 原子复核安全、占用、清板及版本（R-JOB-02）
    P->>P: 建普通任务及可选关联，锁定文件和盘元数据
    P->>D: job.start（同 SEQ-03）
    D->>P: 读取本次文件
    P->>O: 只读获取文件
    D->>R: 上传并发一次开打（同 SEQ-03 身份复核）
  else 屏幕或其他软件发起
    R-->>D: 观察到新的真实运行
    D-->>P: 上报运行身份与已知事实
    P->>P: 去重后建外部普通任务，未知事实留空
  end
  R-->>D: 准备、打印、暂停及固件结束事实
  D-->>P: 同一普通任务事件流
  P->>P: 按事实推进任务及关联订单，旧任务晚到事件遵守 R-PRT-31
  opt 原未关联任务执行中或结束后补关联（R-JOB-03）
    S->>P: 选择仍排队且已通过审核的订单（设计动作）
    P->>P: 原子校验订单无另一活跃执行、任务未关联、文件对应通过版本
    alt 可自动核对内容
      P->>P: 记录匹配依据
    else 外部内容未知
      S->>P: 人工确认实际文件匹配，记录人、时间及依据
      P->>P: 记录人工匹配，不冒称系统安全复核
    end
    P->>P: 仅关联业务归属，按已有阶段或结局推动订单
    Note over P,D: 不再下发开打，不重放扣料、照片等已发生副作用
  end
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 发起前 | 文件非 `.gcode.3mf`、选多盘执行、硬限越界或配置拦截 | 不受理；单任务仅单盘，不新增纯 `.gcode` 入口，硬限不能降级警告 | R-JOB-01、R-JOB-02、R-SUB-01 |
| 受理 | 打印机被占用、未清板、真实异常或订单已有活跃执行 | 原子拒绝，不创建第二次执行；维护不提供绕过这些检查的特权 | R-JOB-04、R-PRT-30 |
| 外部观察 | 重连或迟到上报指向同一次运行 | 归并到原任务，不重复建任务；完全没被观察到的执行不声称自动覆盖 | R-JOB-04 |
| 补关联 | 文件不匹配、订单不在已通过排队状态、已有另一活跃任务或关联竞争 | 不关联，不开打，不改写旧任务结果 | R-JOB-03、R-JOB-04 |
| 结束 | 没有明确固件结局 | 按 SEQ-07 保留未知，不人工填写打印成功或失败；关联订单可在符合安全条件后按 R-PRT-31 处理 | R-JOB-05、R-PRT-31、Q516、Q517 |
| 结束后 | 无订单 | 只清板，不入库；事后关联后按已有事实推进业务，仍不重放设备动作 | R-JOB-01、R-JOB-03 |

系统不因观察或补关联而控制、下载或删除外部文件；关联不改变文件所有权。外部任务不知道的文件哈希、操作者、真实时间保持未知（Q515）。任务保存原始零件清单或不可变解析元数据引用，以及固件确认的 skipped_parts；未知清单不造空列表。未决跳过意图留命令记录参与原子并发校验，已确认事实与已受理意图共同保护申请者不能停止或全跳的边界（R-JOB-06、Q522）。跳过记录与任务结局独立；重打新任务不覆盖旧记录（Q516）。

普通设备动作只追踪有效期内可靠投递、同一命令 ID 落盘去重和一次向设备发送结果；已发送不等于物理执行，不建立通用物理完成等待队列（Q522）。保留操作人自身反馈、审计、正常状态更新和详情在场提示；在场续期和超时见文档 2 的 HTTP 技术契约，本文不重复计时参数。不广播 command.sent 或“某人刚点了命令”（Q525）。

## SEQ-14 完整面板增量备份与恢复

依据 R-OPS-05、Q529、Q547、Q553、Q554。本节备份与恢复为设计动作，不声明已有 operationId。定时和手动备份都往本机增量备份库加一份快照，手动导出把一份快照打包成单个文件；v1 不新增远端备份目的地。

```mermaid
sequenceDiagram
  autonumber
  actor M as 管理员
  participant P as 面板
  participant O as 存储
  participant N as 新部署
  participant T as 目标存储
  participant D as daemon
  M->>P: 手动导出，或触发已配置定时备份（设计动作）
  P->>P: 创建一致性数据库快照，枚举快照仍需保留的实际对象
  P->>O: 只读读取备份库里还没有的对象（按各自所在后端读取）
  O-->>P: 实际对象字节
  P->>P: 核对哈希后原样写入备份库；写入数据库快照、部署配置（不含密钥）
  P->>P: 最后写这份快照的清单；按保留份数删旧快照和无人引用的对象
  P-->>M: 全部读取校验成功后显示备份成功；可把一份快照导出为单个文件
  Note over M,P: 备份不加密、不含主密钥<br/>主密钥由管理员另行保管
  M->>N: 提供备份库（或导出文件）、选定快照，可选提供原主密钥，配置目标数据库及存储后端（设计动作）
  N->>N: 完整校验，恢复数据库和必要配置
  N->>N: 主密钥指纹不符或未提供：清空加密存储的第三方凭据，提示管理员重填
  N->>T: 写入并核对全部必需对象，不依赖原存储后端可用
  N->>N: 所有未完成命令作废，不重放；打印机先离线，不自动开打
  D->>N: 原地址和已备注册身份仍可用时自动认证重连
  N->>D: 恢复握手：作废旧未发开打流水线（E-MIG-08）
  D->>D: 阻止旧流水线继续开打；已发送指令不重放，不自动停止真实运行
  N->>N: 按 SEQ-07 以真实设备事实对账
```

| 步骤 | 失败 | 处理 | 依据 |
| --- | --- | --- | --- |
| 导出读取或校验 | 任一必需对象缺失、下载失败或哈希不符 | 整次完整备份失败，不用引用或下载链接代替实物，不报成功；只读拉取不改变源对象 | R-OPS-05 |
| 写清单前中断 | 断电、磁盘写满 | 这份快照不算数；已写入的对象留给下次备份复用，没有清单引用的由清理删除 | R-OPS-05 |
| 恢复校验 | 版本不兼容、对象或清单损坏 | 不启动为成功恢复的面板，不投递旧命令 | R-OPS-05 |
| 主密钥 | 未提供或指纹不符 | 照样恢复，第三方凭据清空待重填；不尝试用错的密钥解密 | R-OPS-01 |
| daemon 重连 | 地址改变、daemon 丢失或注册晚于快照 | 更新连接地址，必要时重新注册并重填访问码；不承诺每次无需人工 | R-OPS-05 |
| 迁移 | 迁移前完整备份尚未成功 | 不继续迁移 | R-OPS-05 |

完整校验包括清单、版本、全部必需对象的大小和哈希。主密钥不写入备份、日志或命令行。备份不含 daemon 程序、私钥、访问码或本机临时文件，不读取或修改打印机外部存储。面板备份保留数据库中需恢复的注册身份，不把 daemon 本地秘密放入备份；短期摄像头令牌重新签发。备份恢复不把未知任务结局变成成功或失败，不重新发送历史开打或其他未完成命令（Q529、Q534）。

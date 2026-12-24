# 2.3 · daemon 协议

> 属于 [文档 2](README.md)。编号 `MSG-`。本文定义协议；`packages/shared/schema/daemon/v1/` 下的 JSON Schema 及生成类型已按本文同步（普通任务、运行身份、命令送达、恢复代次、秘密消息隔离）。daemon 与面板实现另行跟进。

## 1. 总体

```
 打印机 ──局域网── daemon ──wss（控制通道）──▶ 面板
                    │   └─https（文件、抓拍、延时摄影）─▶ 面板
                    └──SRT/UDP（退 RTSPS）或 wss（媒体，按需）─▶ 媒体服务 ──WebRTC / LL-HLS──▶ 浏览器
```

| 编号 | 约定 |
| --- | --- |
| MSG-GEN-01 | 永远是 daemon 主动连面板，面板不连进局域网（NG-08）。 |
| MSG-GEN-02 | 控制通道：一条 WebSocket 长连接 `wss://<面板>/daemon/v1/ws`，只传 JSON 文本帧（F-DMN-03）。 |
| MSG-GEN-03 | 大的东西不走控制通道：模型文件、抓拍、延时摄影走 HTTPS（MSG-HTTP），实况走单独的媒体通道（MSG-MEDIA），免得把控制消息堵住（F-PRT-09）。 |
| MSG-GEN-04 | 只能用 TLS。开发时允许连 `localhost` 的明文 `ws://`，靠一个只在开发构建里存在的开关。 |
| MSG-GEN-05 | 时间是 RFC 3339 UTC 字符串；ID 是 UUIDv7。 |
| MSG-GEN-06 | 命名同 HTTP 接口（API-BASE-09）：字段 camelCase，取值和原因码 UPPER_SNAKE_CASE；消息类型名（`printer.event`、`job.start`）用点分小写。协议另以 AsyncAPI 3 描述，由消息 Schema 生成。 |

## 2. 注册（MSG-ENR）

| 步骤 | 内容 |
| --- | --- |
| 1 | 管理员在 daemon 页点"生成安装命令"。面板新建 E-ENR，令牌 15 分钟有效、只能用一次（F-DMN-01）。 |
| 2 | 面板按平台给出**一条**命令（Linux / Windows / Docker，F-DMN-06），令牌用 `--token` 参数传给安装脚本（Q156），面板地址用 `--panel` 传。原生安装的命令是"下载安装脚本并执行"，例如 `curl -fsSL <下载源>/<版本>/install.sh \| sh -s -- --panel <面板地址> --token <令牌> --name <名称>`，Windows 用 PowerShell 的 `install.ps1`。脚本不由面板提供：它和 daemon 同版本发布在下载源上（DAE-PKG-06），面板只拼命令。脚本也接受环境变量 `PLATERELAY_ENROLL_TOKEN`，给不想让令牌出现在命令行里的人用。用掉令牌后，脚本尽量把这条命令从 shell 历史里删掉，删不掉不影响安装。 |
| 3 | daemon 在本机生成 RSA-3072 密钥对。私钥只存在本机：Linux 是权限 0600 的文件，Windows 用 DPAPI 加密后存，Docker 放在挂载卷里（F-DMN-02、INV-07）。 |
| 4 | daemon 调 `POST /daemon/v1/enroll`：`{ token, publicKey, name, platform, daemonVersion, protocolVersion }`，`publicKey` 是 SPKI DER 的 base64。 |
| 5 | 面板校验令牌，作废它，新建 E-DMN（更换密钥时令牌绑着已有的守护进程，只替换它的公钥，R-OPS-04），返回 `{ daemonId }`。daemon 把面板地址写进本机配置文件的 `endpoint`（DAE-CFG），`daemonId` 存 SQLite；令牌和名称不写进配置文件。 |
| 6 | 安装脚本在终端显示公钥指纹（SHA-256，分组显示）；面板 daemon 卡片显示同一个指纹。管理员给这个 daemon 绑打印机（填访问码）之前先核对两边一致，防止令牌被人抢先用掉、骗走访问码。不加"待放行"状态（Q330）。 |

更换密钥（R-OPS-04，Q510）走同一套步骤：面板作废旧公钥，给出和添加时同一条安装命令，令牌绑在原来的守护进程上；在原机或新机器上跑完，新公钥替换旧公钥，打印机和记录都不变。在原机上换，本地的访问码还在，不用重填；本机配置文件不变。换到新机器，本地没有访问码，按 MSG-ASSIGN 的 `ACCESS_CODE_MISSING` 提示管理员重填（MSG-ACCESS）。

一次性令牌出现在安装命令里，是 F-DMN-01 明确允许的唯一例外：它 15 分钟过期、用一次就作废，daemon 不把它写进配置或日志。真正的保护靠这几点，而不是传法：只能用一次、15 分钟过期、安装成功即作废；注册时如果报"令牌已被使用"，安装脚本明确提示管理员去 daemon 列表里查有没有陌生的注册。

## 3. 连接与认证（MSG-AUTH）

```
daemon                                  面板
  │── hello ───────────────────────────▶│  daemonId、协议版本、daemon 版本、适配器
  │◀─────────────────────── challenge ──│  32 字节随机数、服务器时间
  │── auth ────────────────────────────▶│  RSA-PSS 签名
  │◀───────────────────────── welcome ──│  会话、心跳间隔、打印机分配、参数
  │── printer.snapshot × N ────────────▶│  每台打印机一份，用来对账
```

| 编号 | 约定 |
| --- | --- |
| MSG-AUTH-01 | `hello`：`{ daemonId, protocolVersion, daemonVersion, platform, bootId, adapters: [{ brand, version }] }`。`bootId` 是 daemon 进程每次启动生成的 UUID。 |
| MSG-AUTH-02 | `challenge`：`{ nonce, serverTime }`，`nonce` 是 32 字节随机数的 base64，每次连接新生成，只在这次连接内有效，只能用一次。从连接建立到认证通过限时 60 秒，两边一致；超时就断开，daemon 按 MSG-AUTH-06 重连（Q612）。 |
| MSG-AUTH-03 | `auth`：`{ signature }`。签名算法 RSA-PSS（SHA-256，盐长 32），签的内容是 UTF-8 字符串 `"platerelay-daemon-auth/v1\n" + daemonId + "\n" + nonce + "\n" + 面板的 origin`。带上 origin，签名就不能拿到别的面板去用。 |
| MSG-AUTH-04 | `welcome`：`{ sessionId, protocolVersion, recoveryGeneration, serverTime, heartbeatSeconds, httpToken, httpTokenExpiresAt, printers: [MSG-ASSIGN 的条目], config: MSG-CFG }`。`httpToken` 仅留内存，用于 MSG-HTTP，与本连接同生共死，到期前 `token.renew` 换新。`recoveryGeneration` 是面板命令恢复代次：正常重连保持不变，每次恢复备份后生成新 UUID，不沿用备份旧值；daemon 持久化代次并按恢复规则作废旧流水线。 |
| MSG-AUTH-05 | 失败时面板用关闭码断开：`4401` 签名不对、`4403` 守护进程已删除或公钥已作废（更换密钥中）、`4409` 同一个 daemon 有了更新的连接（新的顶掉旧的，审计记"连接被替换"和新旧 IP；不告警，R-OPS-02、Q510）、`4426` 协议版本不兼容。 |
| MSG-AUTH-06 | daemon 断线后按指数退避重连：1 秒起，翻倍，最长 60 秒，加 ±20% 随机抖动（Q175）。收到 `4403` 不再重连；收到 `4401` 在本机日志写明可能是面板公开地址没有同步改，或连到了另一个面板。 |

## 4. 版本协商（MSG-VER）

| 编号 | 约定 |
| --- | --- |
| MSG-VER-01 | 协议版本是 `主.次`，从 `1.0` 开始。次版本只加东西：加可选字段、加消息类型、加命令类型。双方都忽略不认识的字段和消息类型（会回 `ack`，不报错）。 |
| MSG-VER-02 | 面板支持当前主版本和上一个主版本（F-DMN-05）。更老的 daemon 连上来，面板回 `upgrade_required { minProtocolVersion, upgradeCommand }` 后用 `4426` 断开，记下它报的版本，在守护进程上显示"需要升级"和升级命令。名下打印机收不到状态，只算离线（S-RSN-OFFLINE），不另挂异常原因（Q605）。 |
| MSG-VER-03 | daemon 不自动升级（NG-10），只把面板给的升级命令记进日志，由人去执行（F-DMN-07）。 |
| MSG-VER-04 | daemon 收到一个它不认识的命令类型，回 `command.result { status: "rejected", code: "unsupported_command" }`，不执行（INV-14）。 |

## 5. 消息信封与可靠投递（MSG-ENV）

```json
{
  "id": "0192f3c1-7b2e-7c4a-9d1e-3f5a6b7c8d9e",
  "type": "printer.event",
  "ts": "2026-11-04T12:00:00.000Z",
  "body": { }
}
```

| 编号 | 约定 |
| --- | --- |
| MSG-ENV-01 | 每条消息都有唯一 `id`（F-DMN-03）。 |
| MSG-ENV-02 | 需要确认的消息：除了 `ack`、`ping`、`pong`、`printer.snapshot`、`host.stats` 以外的全部。接收方处理完（面板是提交数据库事务）才回 `ack { id }`。访问码必须由 daemon 成功保存到专用凭据存储后才 ACK（MSG-ACCESS），不能收到消息就确认。ACK 只确认消息处理，不确认设备物理动作完成。 |
| MSG-ENV-03 | 普通消息：发送方把没收到 `ack` 的消息留在发件箱，重连后按原顺序重发。daemon 的普通发件箱落盘，最多留 24 小时或 10000 条，超了丢最老的并记日志（Q176）；面板的普通命令发件箱是 E-CMD。**秘密载荷例外**：`printer.access_code`、带令牌的 `welcome` / `token.renew` / `camera.open` 等不进普通持久载荷、E-CMD、发件箱或日志；必要的消息 ID、状态等非秘密元数据可持久化。访问码仅在当前认证会话内存中等 ACK、重试；会话结束未确认则提示管理员重新填写，不能从普通发件箱恢复秘密。短期 HTTP / 摄像头令牌重连后重新签发，不补投旧令牌。 |
| MSG-ENV-04 | 接收方按 `id` 去重：面板记 24 小时内处理过的 ID（E-IDEM 的 daemon 部分）。daemon 收到命令后、**发送给设备之前**，先把命令 ID 及必要的受理记录写盘，留到 `expiresAt` 过去为止（之后再来只会回 `EXPIRED`），同一命令只调用一次设备发送；重启后即使不确定是否已发送也不重发（Q206、R-CMD-08）。重复消息回 ACK 和已有结果，不重复处理。`job.start` 的传输流水线另按 MSG-CMD-START，不把下载重试误算成再次开打。 |
| MSG-ENV-05 | `printer.snapshot` 不确认、不重发，因为下一份会覆盖它；断线期间只发最新一份。 |
| MSG-ENV-06 | 同一台打印机的消息带 `bootId` 和 `seq`（这台打印机在这次启动里单调递增）。面板丢掉 `seq` 比已处理的还小的快照；事件按 `seq` 顺序处理，中间有缺口时等重发，等 10 秒还没到就要一份快照对账（Q177）。 |

## 6. 心跳（MSG-HB）

| 编号 | 约定 |
| --- | --- |
| MSG-HB-01 | 双方每 `heartbeatSeconds`（默认 15 秒，Q174）发 `ping`，对方回 `pong`。面板用自己发出 `ping` 到收到 `pong` 的时间算往返延迟，只在内存里留最新一次，不存历史，只给有 `daemon:manage` 的人看（Q592）。 |
| MSG-HB-02 | 面板 3 个周期（45 秒）没收到任何消息，就认为 daemon 断了：它名下的每台打印机都挂异常原因 `OFFLINE`（S-RSN-OFFLINE），不论原来在什么状态（Q399）；当前任务和订单状态不动（R-ARB-12）。连接明确断开时不等 45 秒，但也不马上挂，按 MSG-HB-05 等 30 秒。 |
| MSG-HB-03 | daemon 连得上面板、但连不上某台打印机，用 `printer.event { kind: "connection.down" }` 报，面板按 MSG-HB-05 处理那一台（S-RSN-OFFLINE）。连接还在但太久没收到这台打印机的任何报文，也算连不上（Q484）：超时由适配器声明（IF-ADP），拓竹按约 1 秒一条整包，默认 30 秒，开发驱动时实测再定。报文恢复后 daemon 发 `connection.up` 和一份快照，面板按 MSG-RECON 对账。 |
| MSG-HB-04 | daemon 每 60 秒发一次 `host.stats { cpuPercent, load1, load5, load15, memUsedBytes, memTotalBytes, diskFreeBytes, diskTotalBytes, uptimeSeconds, os, arch }`，磁盘指 daemon 临时目录所在的盘；拿不到的字段省略。面板只在内存里留最新一份，不存历史、不告警（告警推后），只在管理员的守护进程详情里显示，普通用户和接口其他地方都看不到（Q546）。 |
| MSG-HB-05 | 短暂断开不算离线（Q614）。daemon 或打印机的连接断开后，面板立即暂停对这些打印机派单和发命令（按打印机连不上拒绝），但保留断开前的状态，30 秒（固定值）内没恢复才挂 `OFFLINE`。时间从最后一次收到消息算起，已经静默满 30 秒的直接挂。30 秒内恢复：对账后 `runSeq` 没变，或同一个任务还在进行，就继续原来的状态，不挂 `OFFLINE`，也不要求清板；否则照挂 `OFFLINE`，再按 MSG-RECON 对账。面板重启后等 daemon 重连，同样适用。等下去也不会恢复的不等，立即挂：`connection.down` 的原因不是 `UNREACHABLE`、协议版本太老、daemon 已删除、打印机停用、从没连上过。 |

## 7. daemon → 面板

### MSG-SNAPSHOT `printer.snapshot`

整台打印机的状态，变化时发，同一台最多每秒 1 次（Q142）。是**完整状态**，不是增量：拓竹的增量包由 daemon 合并成完整状态后再发（R-PRT-13）。

```json
{
  "printerId": "…", "bootId": "…", "seq": 1042,
  "connected": true,
  "state": "PRINTING",
  "substage": null,
  "job": {
    "jobRef": "0192…",
    "runIdentity": "0192…",
    "source": "PANEL",
    "name": "pr-a1b2c3d4e5f6.gcode.3mf",
    "percent": 37,
    "remainingSeconds": 3120,
    "layer": 58, "totalLayers": 210,
    "skippedParts": [3]
  },
  "pendingStarts": [{ "jobRef": "0193…", "stage": "DOWNLOADING" }],
  "temps": { "nozzle1": { "current": 220, "target": 220 }, "bed": { "current": 55, "target": 55 }, "chamber": { "current": 31 } },
  "nozzles": [{ "extruder": 1, "diameterMm": 0.4, "flow": "standard" }],
  "trays": [{ "unit": 0, "slot": 0, "label": "AMS 1 · 1", "material": "PLA", "subType": "PLA Basic", "colour": "#FFFFFF", "rfidUid": "…", "remainingPercent": 80, "extruders": [1] }],
  "bedType": "textured_pei",
  "storage": [{ "medium": "internal", "present": true, "writable": true, "freeBytes": 1234567890 }],
  "activeErrors": [],
  "controls": { "light": "on", "speedLevel": 2 },
  "camera": { "stream": true, "snapshot": true },
  "deviceBoot": "…",
  "runSeq": 17
}
```

- `state` 用适配器的标准状态（IF-ADP-03），不是面板的打印机状态；换算规则在面板（IF-ADP-04）。
- `substage` 是标准子阶段（驱动草稿 §3），界面只在准备中显示（R-VIS-11）。
- `pendingStarts` 是 daemon 已受理、尚未发开打指令的普通任务（`stage`：`QUEUED`、`DOWNLOADING`、`UPLOADING`）；这里的队列仅限本次执行的文件传输，不是普通设备动作的物理完成队列。持久化为不再开打的不列。对账靠它认出任务仍在进行。
- `job.jobRef` 是普通打印任务 ID（E-JOB），可有关联订单，也可无订单；`source: PANEL | EXTERNAL` 只说明面板发起或设备外部发起，不是不同任务类型（R-JOB-01）。一次已受理的面板执行包括为该次执行的下载、上传、准备、打印和暂停；面板前置上传、解析、排队不产生任务。
- `job.runIdentity` 是本次真实设备运行的稳定关联标识，对应 E-JOB `run_identity`，daemon 在观察到新运行时持久化，并与 `jobRef` 绑定；优先利用固件运行标识，不能仅凭文件名认定同一次运行。重连沿用已知绑定，不能每次生成新任务；无法判定是否新运行时保持待确认结果，不用猜测创建重复任务（R-JOB-04）。尚在传输、未观察到设备运行时留空，不伪造身份。停止前用它核对用户所见运行（MSG-CMD）。它不等同于 `runSeq`。
- `deviceBoot` 是适配器给的打印机本次开机标识，拿不到省略，只显示在详情和事件日志，不用它猜任务结局。
- `runSeq` 是 daemon 持久化的保守运行序号：确认一次新运行就加一；失去视线后证明不了期间未运行也加一，用来阻止在可能未清板时开打。这样的保守递增不证明发生了新运行，不能据此创建新任务或判旧任务失败。daemon 丢失本地状态时从大于面板已知值的数开始；适配器能否证明期间未运行仍待实测。
- `trays[].rfidUid` 是 RFID 卷的唯一号，非 RFID 卷省略；面板拿它和材质、颜色、有没有料一起判断换料（文档 1 R-DSP-16）。`remainingPercent` 是打印机自己估的余量，照传但面板不用来算（误差太大，Q409）。
- 拿不到的字段省略，不填假值。
- 本次任务原始零件清单可引用不可变文件/版本解析元数据，固件确认的 `skippedParts` 属于本任务（R-JOB-06）。清单或跳过状态未知时不伪造空列表；未确认跳过意图仅留命令记录，重打新任务不覆盖旧任务数据。

### MSG-EVT `printer.event`

离散事件。面板靠事件推进状态，用快照对账（Q142）。

```json
{ "printerId": "…", "bootId": "…", "seq": 1043, "kind": "job.started", "jobRef": "0192…", "data": {} }
```

| `kind` | `data` | 面板做什么 |
| --- | --- | --- |
| `connection.up` | | 按 MSG-RECON 对账，对完去掉 `OFFLINE`；断开没有记过事件日志的，恢复也不记（MSG-HB-05） |
| `connection.down` | `{ reason, silentSeconds? }`，`reason` 取值见下表；`silentSeconds` 是报这个事件时已有多少秒没收到打印机报文，不填按 0 算 | 按 MSG-HB-05 等待或立即挂 `OFFLINE`（S-PRN-T22）；挂上时才记事件日志 |
| `job.staged` | | 文件已经放到打印机上 |
| `job.started` | `{ runIdentity, source }` | 推进本次普通任务；有关联订单时再推进订单（S-ORD-T11）。外部新运行也建立普通任务，但不自动控制或读取其文件 |
| `job.paused` | `{ reason: "USER" \| "ERROR" \| "RUNOUT" }` | 任务进暂停中（R-PRT-03）；`ERROR`、`RUNOUT` 挂 `ERROR` 原因；记事件日志 |
| `job.resumed` | | 任务回到暂停前的阶段，去掉这个任务的 `ERROR` 原因（可能 S-PRN-T23）；记事件日志 |
| `job.finished` | `{ runIdentity }` | 仅由固件明确成功上报产生；推进任务及已关联订单（S-ORD-T12、S-PRN-T21）。已按 R-PRT-31 人工处置的旧任务仅补历史，不再推进订单或当前打印机状态（Q516、Q517） |
| `job.failed` | `{ runIdentity, reason, beforeStart? }` | 仅由固件明确失败上报产生；能确认开打前则 `START_FAILED`（S-ORD-T09），已开打则 S-ORD-T13；阶段无法确认时保留未知阶段，不猜物理时间。已按 R-PRT-31 人工处置的旧任务仅补历史，不再推进订单或当前打印机状态（Q516、Q517） |
| `job.cancelled` | `{ runIdentity?, commandId?, beforeStart }` | 已发开打后的取消必须有固件取消事实；`commandId` 仅在可确认关联时填写。开打前由 daemon 确认不再开打的终止是技术结果 `STOPPED_BEFORE_START`，不是固件打印失败。有关联订单时开打前回原位、开打后按 S-ORD-T13；已按 R-PRT-31 人工处置的旧任务仅补历史，不再推进订单或当前打印机状态 |
| `job.parts_skipped` | `{ runIdentity, partIds }` | 只把固件确认的已跳过列表写进本次 E-JOB `skipped_parts`，记跳过记录（R-SKP-04、R-SKP-06）；与任务成功失败完全独立，未确认意图不写入此列表 |
| `error.raised` | `{ error: ActiveError }` | 记 E-PERR 和事件日志；需要人处理的（暂停类）挂 `ERROR` 原因（R-PRT-03）；信息级 HMS（如存储快满）只显示，不挂原因（Q400） |
| `error.cleared` | `{ errorId, clearedBy: "PANEL" \| "DEVICE" \| "UNKNOWN" }` | 更新 E-PERR；外部任务或空闲时挂上的 `ERROR` 原因，打印机上没有待处理的暂停类报错时去掉（Q429） |
| `filament.refilled` | `{ fromSlot, toSlot }` | 固件自动续料换了槽，只记事件日志，不暂停、不挂原因（R-PRT-28，Q407）。字段等驱动实测（Q408） |
| `timelapse.ready` | `{ files: [{ name, sizeBytes }] }` | 等 daemon 上传（MSG-HTTP-04） |

`connection.down` 的 `reason`（Q564）。适配器只能报这些值，新增值先加进本表：

| `reason` | 意思 | 人要做什么 |
| --- | --- | --- |
| `ACCESS_CODE_MISSING` | daemon 本机没有这台的访问码（MSG-ASSIGN） | 重填访问码 |
| `AUTH_FAILED` | 打印机拒绝了访问码 | 核对或重填访问码 |
| `UNREACHABLE` | 连不上：端口被拒、建连超时，或连上后超过适配器声明的时限没收到任何报文（MSG-HB-03）。具体是哪一种只写 daemon 本机日志 | 去打印机跟前查电源、网络、IP 和屏幕 |
| `TLS_FAILED` | 加密连接建立失败 | 查固件版本 |
| `LAN_MODE_REQUIRED` | 打印机没开局域网模式或开发者模式 | 在打印机上打开 |
| `UNSUPPORTED_MODEL` | 连上后打印机报的机型在适配器数据文件和本地覆盖文件里都没有（手动填 IP 添加的才会遇到，Q606）。daemon 不再重连，改好后重启 daemon 再连 | 加本地覆盖文件或升级适配器；用不上就删除这台 |
| `DISABLED` | 打印机已停用（R-PRT-20） | — |
| `UNKNOWN` | 其他 | 看 daemon 本机日志 |

`ActiveError` 的结构见[驱动接口草稿 §6.2](../../printer-driver-interface-draft.md)，`actions` 只能是标准动作（R-PRT-14）。

### MSG-CMD-RESULT `command.result`

```json
{ "commandId": "…", "status": "accepted", "code": null, "message": null, "data": {} }
```

| `status` | 含义 |
| --- | --- |
| `ACCEPTED` | daemon 已受理 `job.start` 传输流水线；不代表已向打印机开打，更不代表物理完成 |
| `SENT` | 普通设备动作已调用一次设备发送且本地发送成功；不保证固件接受或物理执行，不能据此推进任务阶段 |
| `DONE` | 只读查询或 daemon 技术工作已完成（如列目录、文件上传）；不表示设备物理动作完成 |
| `REJECTED` | daemon 没发送：不在白名单（INV-14）、状态不允许、目标运行已变化或参数不对，`code` 说明原因 |
| `EXPIRED` | 受理时已经过期（MSG-CMD-TTL），没发送 |
| `FAILED` | 发送调用或技术流水线失败；可用的固件错误原文照传（R-PRT-15），但不能把命令失败当成打印任务失败 |

`code`（Q563）。除下表 `DONE` / `NOT_RUNNING` 外，`ACCEPTED`、`SENT`、`DONE` 时为 null；新增值先加进本表：

| `status` | `code` | 意思 |
| --- | --- | --- |
| `REJECTED` | `UNSUPPORTED_COMMAND` | 不认识的命令类型或不在白名单（MSG-VER-04、INV-14） |
| `REJECTED` | `NOT_ALLOWED_IN_STATE` | 打印机当前状态或模式不允许（IF-ADP-05）；`message` 写具体哪种，如 `PRINTER_BUSY`、`PRINTER_USED` |
| `REJECTED` | `RUN_MISMATCH` | 目标运行已变化（API-CONC-02） |
| `REJECTED` | `INVALID_PARAMS` | 参数不对、超过设备限值，或这台打印机不归这个 daemon |
| `EXPIRED` | `EXPIRED` | 受理时已经过期（MSG-CMD-TTL） |
| `FAILED` | `DEVICE_REJECTED` | 固件拒绝；厂商错误码放 `data.vendorCode`，原文放 `message`（R-PRT-15） |
| `FAILED` | `SEND_FAILED` | 发送调用失败：连接断开、超时 |
| `FAILED` | `TRANSFER_FAILED` | 传文件重试耗尽，或 daemon 在发起打印前重启（DAE-XFER、Q422） |
| `FAILED` | `STREAM_UNAVAILABLE` | 机型不支持实况或拉流失败（MSG-MEDIA-07） |
| `FAILED` | `INTERNAL` | daemon 自身出错 |
| `DONE` | `NOT_RUNNING` | 停止的目标没在打印机上跑：只记下不再开打，什么都没发给打印机 |

普通设备动作只返回一次发送结果，不等物理完成，也不等待上一条动作完成才发送下一条。`job.start` 可先报受理及传输进度、再报发送或技术失败；任务的准备、打印、暂停、成功和失败另看固件事件。

### MSG-DISC `discovery.report`

被动监听局域网广播听到的打印机（F-PRT-12），每次是完整列表，有变化时发，最多每 10 秒一次：

`{ printers: [{ brand, serial, host, modelId, name, supported, lastSeenAt }] }`

`supported`：daemon 按 `modelId` 查适配器数据文件和本地覆盖文件（IF-ADP），都没有就是 `false`，面板列出但置灰、标"不支持的机型"，不能添加（Q606）。

只听不发。面板放内存，不存表；"添加打印机"时列出来。听到的某台已经分配给这个 daemon、但 IP 变了，面板自动更新 `host` 并记审计。

## 8. 面板 → daemon

### MSG-ASSIGN `printers.assign`

这个 daemon 负责哪些打印机，每次都发**完整列表**（在 `welcome` 里，以及之后有变化时）：

```json
{ "printers": [{ "printerId": "…", "brand": "bambu", "serial": "…", "host": "192.168.0.106",
                 "currentJobRef": "…", "cleanupJobRefs": ["…"], "knownRunSeq": 17 }] }
```

- `currentJobRef` 是面板记的当前普通任务（没有为 null）；`cleanupJobRefs` 是已结束且仍有本系统文件要收尾的任务。订单关联、来源和文件清理所有权是独立事实；仅列出任务 ID 不构成删文件授权（MSG-JOBREF-02）。
- `knownRunSeq` 是面板见过的这台打印机最大的 `runSeq`；daemon 丢了本地状态时从比它大的数重新开始（见 MSG-SNAPSHOT 的 `runSeq`）。面板还没见过时省略。
- 停用的打印机（E-PRN `disabled_at`）不在列表里（R-PRT-20）。
- 维护是独立管理标记（R-PRT-30），不从分配列表移除，不断开连接、不取消已有任务，继续上报和按能力、真实状态提供控制及摄像头；面板负责退出公共推荐和默认接单。详情显式发起的普通任务只可越过维护标记，不能越过真实异常、占用、清板或安全检查。

- 列表里没有的打印机，daemon 断开它、删掉它的本地状态。
- 列表里不带访问码。daemon 本地没有某台打印机的访问码时回 `printer.event { kind: "connection.down", data: { reason: "access_code_missing" } }`，面板提示重填。

### MSG-ACCESS `printer.access_code`

管理员添加打印机或重填访问码时，面板经当前已认证连接转交 `{ printerId, accessCode }`。daemon 先成功写入专用凭据存储，再回 `ack`；面板收到该 ACK 才记 E-PRN `access_code_set_at`（Q510、Q534）。保存失败不确认成功。

- 面板只在转交时内存经手，不落库、不进日志、普通 E-CMD、持久发件箱或审计载荷；审计仅记“访问码已更新”（INV-07）。未确认而会话丢失时须重新填写，不承诺跨断线自动恢复这条秘密消息。
- daemon 单独保存：Windows 用 DPAPI，Linux 用权限 0600 的文件，Docker 放挂载卷，不进普通 SQLite 载荷或日志。ACK 后面板立即丢弃内存中的访问码。
- 守护进程删除后，打印机被别的守护进程重新绑定时要重填访问码。

### MSG-CMD `command`

```json
{ "commandId": "…", "printerId": "…", "recoveryGeneration": "…", "kind": "job.start", "expiresAt": "2026-11-04T12:01:00Z", "params": {} }
```

| `kind` | `params` | 有效期（送达） | 类 | 什么上报算"状态变了" | 对应 |
| --- | --- | --- | --- | --- | --- |
| `job.start` | `{ jobRef, expectedRunSeq, file: { fileId, sha256, sizeBytes }, plateIndex, bedType, mapping: [{ sliceSlot, extruder, unit, slot }], timelapse, printOptions? }`（`printOptions` 只带打印机支持的校准项，R-DSP-21） | 60 秒 | 控制 | 打印机进入准备中、开始打印或报开打前失败；传文件见 MSG-CMD-START | S-ORD-T08 |
| `job.stop` | 已观察运行：`{ jobRef, expectedRunIdentity }`；尚未开打：`{ jobRef }` | 60 秒 | 控制 | 面板先核对用户所见任务及运行，daemon 发送前再次核对 `jobRef` 和 `expectedRunIdentity`；外部任务也必须携带预期运行身份，不再允许无目标的 `{ external: true }`。目标已变化或不能确认时拒绝。设备结束只看固件事件；传输中停止见 MSG-CMD-START | R-PRT-04、R-PRT-05 |
| `job.skip_parts` | `{ jobRef, expectedRunIdentity, partIds }` | 60 秒 | 控制 | daemon 发送前核对目标运行，不一致回 `REJECTED`（`RUN_MISMATCH`）；发送不等于已跳过；仅固件确认后更新任务跳过列表 | F-SUB-07、R-SKP-02、R-JOB-06 |
| `error.resolve` | `{ errorId, action, jobRef?, expectedRunIdentity? }` | 60 秒 | 控制；动作是“停止”时必须按 `job.stop` 携带和复核目标运行 | 报错消失或状态改变仍看固件，不等其物理完成才回发送结果 | R-PRT-14 |
| `control` | `{ action, args }`，`action` 必须在静态命令清单（IF-ADP-02）；若动作是停止，必须改走带目标运行的 `job.stop` | 30 秒 | 按动作的 `category`：`LIGHT` `TEMPERATURE` `FAN` `SPEED` 是设定值，其余（`PAUSE` `RESUME` `DRY`）是控制 | 只追踪送达和一次发送，不等物理完成；设定值短暂保持用户目标值后显示真实上报（R-CMD-06） | R-PRT-15 |
| `tray.set` | `{ unit, slot, filament: { brand, material, subType, colour, nozzleTempMin, nozzleTempMax } }`，耗材描述与品牌无关 | 30 秒 | 设定值 | 驱动换成本品牌耗材编号后一次发送；RFID 料位、空料位、在跑任务正在用的料位回 `REJECTED`（`NOT_ALLOWED_IN_STATE`）（IF-ADP-05、IF-ADP-09） | R-DSP-14 |
| `refresh` | `{}` | 10 秒 | 只读 | — | R-PRT-12（拓竹 = 一次 `pushall`，只读） |
| `storage.list` | `{}` | 10 秒 | 只读 | — | R-PRT-22、F-PRT-11。回 `DONE`，`data = { media: [{ medium, present, freeBytes, totalBytes }], files: [{ medium, name, sizeBytes, modifiedAt, system }] }`；`system` 按 MSG-JOBREF-02 判断。只列，不删不下载 |
| `camera.open` | H.264 机型：`{ srtUrl, rtspsUrl, publishToken, latencyMs, expiresAt }`；JPEG 帧机型：`{ framesUrl }` | 30 秒 | 只读 | — | MSG-MEDIA、R-CAM-06 |
| `camera.close` | `{}` | 30 秒 | 只读 | — | R-CAM-06 |
| `snapshot.mode` | `{ watched: bool }`：这台打印机现在有没有人在看 | 30 秒 | 只读 | — | R-CAM-08 |
| `snapshot.now` | `{ reason: "FIRST_VIEWER" \| "ERROR" }` | 30 秒 | 只读 | — | R-CAM-08、R-CAM-10 |
| `timelapse.collect` | `{ jobRef }` | 1 小时 | 只读 | — | R-CAM-04 |

**MSG-CMD-TTL**（Q143）：

- 有效期是可靠投递至 daemon 并受理的截止时间，不是设备物理动作完成期限。`job.start` 在有效期内受理进入下载队列后，传输仍属本次任务，不因排队过期（DAE-XFER-02）。
- daemon 按 `welcome.serverTime` 计算时钟差，以面板时间判断过期；已过期的命令不受理、不发送，回 `EXPIRED`，避免断线后执行积压旧命令。
- daemon 明确回 `EXPIRED` 才能确认该命令没发送：`job.start` 记录技术终止、`outcome` 留空，有关联订单时回原位（R-DSP-08）；`job.stop` 只说明此次停止没发送，不能结束任务。
- 面板自行发现超过 `expiresAt` 而未收到回复，不证明命令没发送或任务结束；可记录送达超时用于排查，业务仍等事实。恢复备份时所有未完成命令另按恢复规则作废，不重发。

**MSG-CMD-STATE**（R-CMD-01–08、Q215、Q243、Q522、Q523；替代已删除的 MSG-CMD-LOCK）：

- 面板只追踪命令送达及 daemon 一次发送结果，不把已发送当成设备已执行。任务阶段和打印成功失败只跟固件事实走（P-01）；传输中止等 daemon 技术结束另行记录，不冒充固件结果。
- 不建全设备物理完成等待队列，不用固定延时猜动作完成，也不因一条普通动作尚未完成锁住后续动作；停止不能排在普通动作后等待其物理完成。动作是否允许依据真实状态和权限，不依据预计状态。
- 有冲突的受理校验和记录应原子化。跳过请求同时校验固件确认列表与已受理未确认意图，并持久化命令记录，避免并发绕过申请者不能停止或全跳的边界；意图不冒充已跳过。
- 重复暂停、继续、交叉运动等固件如何处理仍待真机验证，不能宣称固件必然忽略或安全串行。本轮没有执行控制试验，不把未实测能力写成保证。
- 设定值命令用目标值而非切换/加减；设备最终值看真实上报，不保证固件按送达顺序完成。温度、坐标超过适配器设备硬限必须拒绝，组织配置只能收紧，不能改成警告或忽略。
- 相同命令 ID 的可靠补投不重复发送给设备；面板不自动发反向命令。`FAILED` / `REJECTED` 原因反馈给操作人，并保留审计，不广播“某人刚点了命令”。
- 所有停止（含报错动作）都核对预期任务与运行身份。面板、daemon 的两次校验能拒绝已知过时目标，但若固件只有无条件停止，校验后到固件执行间仍有竞态；不得宣称固件支持原子目标停止。

**MSG-CMD-START**（传文件，Q205、Q515、Q517）：

- 面板发起普通执行并受理时建立任务；可选订单关联由面板保存，daemon 不要求存在订单。daemon 收到 `job.start` 后持久化命令和流水线参数、进入下载队列，再回 `ACCEPTED`。同时下载的文件数由本机配置决定（DAE-CFG），不做本机缓存；本次下载和上传均属于同一任务。只接收本轮支持的 `.gcode.3mf`。
- 下载（MSG-HTTP-02）与 FTPS 上传按既有重试预算进行（各自首次失败后按 DAE-CFG 的 `retry_delays` 重试，默认 3 次、间隔 5 秒、15 秒、45 秒；连续没有数据的时间超过 CFG-CMD-02 才算超时，不限总时长，从真正传输开始计）。只覆盖本次本系统拥有的半成品，传完核对大小和 SHA-256。
- 传输重试不产生新任务或新命令；开打指令最多发送一次，发送之后不再重试传输或开打。文件已放到打印机且开打发送调用成功后报 `job.staged` 和发送结果，不代表固件已开始打印。
- 开打前检查真实状态、清板和安全条件，并复核 `expectedRunSeq`：正在准备、打印、暂停则 `PRINTER_BUSY`；运行序号变更或传输期间失去视线则 `PRINTER_USED`，不发送开打。任务记录技术结束，`outcome` 留空；有关联订单才回原位。当前设备仍在其他运行就保持工作，否则待清板，不自动回可用；`PRINTER_BUSY` / `PRINTER_USED` 不挂传输异常，其他传输失败挂 `SEND_FAILED`。
- 尚未发开打指令时收到匹配 `jobRef` 的停止：中止下载和上传、持久化“不再开打”及命令 ID，再报 `job.cancelled { commandId, beforeStart: true }`。这是 daemon 能证明的技术结束 `STOPPED_BEFORE_START`，不是打印失败；只清理本系统拥有的临时文件，有关联订单才回原位。
- 开打指令可能已发送后，目标正在运行时必须按预期运行身份复核才发送停止；目标已改变或无法确认时不向设备发送无目标停止，只持久化不再开打。仅当适配器能提供明确、经验证的未开打及不会迟到开打证据时才记录开打前技术结束；删除文件本身不能当成固件不会迟到开打的保证。否则继续等固件事实，缺结局保持未知（R-JOB-05）。不提供人工填任务成功、失败或“没开打”的入口；订单可在满足 MSG-RECON-03 安全条件后按 R-PRT-31 处置。
- 发送开打前先持久化 `startIssuedAt`（仅表示指令可能已发送，不是物理开打时间）。传输期间 daemon 重启：没该记录则确认未发送，清理自有半成品并记录 `daemon_restarted` 技术终止；有记录则不重发、不猜结局，等固件和对账（DAE-JOB-03）。
- 重试耗尽回 `FAILED`，只记录传输技术失败，任务 `outcome` 留空，有关联订单按 R-DSP-08 回原位；绝不合成 `job.failed`。`command.result.data.attempts` 保存 `{ step: download | upload, error, at }`，`data.step` 报 `queued` → `download` → `upload`。

**MSG-CMD-WL**（INV-14）：daemon 只执行上表里的命令类型，`control` 只执行适配器静态清单里的动作。别的一律 `REJECTED`。

### MSG-CFG `config.update`

面板设置变了且和 daemon 有关时下发：`{ snapshot: { watchedSeconds, unwatchedSeconds, staggerSeconds, uploadKbps }, transferIdleTimeoutSeconds }`。对应 CFG-CAM-02、07、09 和 CFG-CMD-02。`staggerSeconds`（1 秒）是固定值，照样在消息里下发，方便以后改成参数。同时传输数等由 daemon 所在网络决定的参数不下发，写在本机配置文件里（DAE-CFG，Q611）；一个参数只有一个来源。

### 其他

`ack { id }`、`ping`、`pong`、`token.renew { httpToken, httpTokenExpiresAt }`、`upgrade_required { minProtocolVersion, upgradeCommand }`。

## 9. 任务标识与对账（MSG-JOBREF、MSG-RECON）

| 编号 | 约定 |
| --- | --- |
| MSG-JOBREF-01 | `jobRef` 是普通 E-JOB 的 ID，一次已受理执行一个（R-JOB-01）。面板发起的任务在受理时取得 ID；外部运行在首次明确观察时由 daemon 持久化 UUIDv7 及运行绑定并上报，面板按打印机和稳定运行身份幂等接入，不能因重连或补关联重复建任务。系统上传的文件名为 `pr-<jobRef 后 12 位十六进制>.gcode.3mf`，清单仍记完整 ID；名称仅辅助定位，不独自证明运行身份或文件所有权。 |
| MSG-JOBREF-02 | daemon 持久化本系统实际传入打印机的文件清单及任务、路径、传输来源；面板可下发可核实的系统传输所有权记录以恢复清单。仅凭 `currentJobRef` / `cleanupJobRefs`、文件名前缀或订单关联不能认领文件。外部运行也有普通 `jobRef`，未知哈希、操作者、真实时间留空，不能为补关联下载外部文件；由操作员在面板确认匹配并留审计（R-JOB-03）。 |
| MSG-JOBREF-03 | 只清理有系统所有权证据的清单文件（INV-15）：本系统传入的 3mf 在不再使用后清理，属于本系统任务且有所有权证据的延时摄影在上传核对成功后清理。外部文件不下载、不删除；外部任务补关联订单不改变所有权。清单丢失且无可核实传输记录时，不猜测删除。 |
| MSG-RECON-01 | 重连后先发每台打印机快照；面板按稳定运行身份、`jobRef`、持久化运行绑定及固件事实对账（R-PRT-07、R-JOB-04），同一次运行不重复建任务。真实连通恢复即可去掉 `OFFLINE`，缺结局另作待确认结果，不能伪装离线。对账先补取 daemon 已持久化的结束记录，再检查能匹配同一次运行的固件末次终态；只有已验证可用的历史查询才能作为额外来源。普通断线不直接转成人工处置。 |
| MSG-RECON-02 | 对账按下表处理；打印成功失败只能来自可归属到该运行的固件明确结局，缺证据保留未知（R-JOB-05、Q516）。不能把订单人工处置当成固件结局或技术未开打结果。 |

| 面板记录 | 快照 | 处理 |
| --- | --- | --- |
| 有当前任务 | ① 同一次运行仍在准备、打印或暂停，或 `pendingStarts` 仍有它，或 `job.start` 仍待送达或受理确认 | 保持同一任务、按真实阶段推进；仅补观察时间，未获真实物理时间不能伪造。可选订单关联不影响此判断；此时不能按 R-PRT-31 受理人工处置 |
| 有当前任务 | ② 有该运行的固件明确结束记录，或 daemon 可证明的开打前技术终止 | 幂等登记事实；固件成功或失败写 `outcome`，技术终止只写技术原因。能确认结果但不能确认物理阶段和时间的字段继续留空；已有明确固件结局不走未知结局人工入口 |
| 有当前任务 | ③ 缺明确结局且不能确认仍是当前运行 | 保持 `outcome = null`，挂待确认结果原因 `JUDGE`（S-RSN-JUDGE），真实连通恢复仍可去掉 `OFFLINE`。不因空闲、文件名、`runSeq` 或 `deviceBoot` 猜结果。只有满足 MSG-RECON-03 才可收束旧跟踪并按 R-PRT-31 处置订单；无证据时继续阻止派单，不自动退单或放行 |
| 没有当前任务，或按 MSG-RECON-03 确认旧任务已非当前 | 观察到可区分的新运行 | 先按稳定运行身份去重，必要时建立 `source = EXTERNAL` 的普通任务；不自动关联原订单、不控制外部运行，不把旧任务判失败 |
| 没有当前任务 | 打印机没在运行 | 去掉真实 `OFFLINE`，无其他异常则待清板（S-PRN-T24）；维护标记保持。不能据此补历史结局 |

**MSG-RECON-03：未知结局的旧执行释放与订单处置**（Q517）：能否释放、由谁确认，条件只看文档 1 R-PRT-31。协议侧的做法：

- 仍可能发送开打的旧待执行请求，经命令台账和不再开打标记持久作废后才算作废；只看到送达超时或面板本地 `expiresAt` 已过不够。台账确认没有旧待执行请求时，无须为处置订单再发停止；确要停止仍在运行的旧任务，走带预期运行身份的 `job.stop`。
- 已实际发送或可能已发送的开打绝不重放，也不改记为取消或未开打。
- 可安全收束时，旧任务记 `ENDED` 和 `closed_at`、`closure_reason`、`closure_evidence`；`outcome`、实际 `started_at`、`ended_at` 仍留空，已有可信字段不覆盖。
- 订单处置是面板的 `resolveUnknownOrder`，daemon 不发 `job.finished`、`job.failed`，不自动停止另一运行、清板或重发开打；已删除的 `reconcileOrder.outcome` 不得复用。

同一个文件或旧 `jobRef` 名称再次运行，只有明确证明是新一次运行才建立新的普通任务；不覆盖旧结果、不自动挂回原订单。无法区分重连观察和新运行时先待确认结果，不凭名称重复建任务。

补关联只是面板业务归属变化，按任务已有阶段或固件结局推动订单，不给 daemon 再发 `job.start`、不重放扣料/照片等副作用，也不改变清理所有权。完全未被系统观察的打印不由此自动补出。

对账后旧阶段事件不能倒退当前阶段；同一运行的结束事件和固件确认跳过事实即使迟到也须幂等接收，分别补足所属任务，不能误当新运行。首次收到能归属同一次运行的固件终态即可对账，不要求亲眼看到状态切换；持续停在同一末次终态不产生新结束。daemon 的结束记录保留到面板 ACK；两边都缺结局时任务仍未知。R-PRT-31 已人工处置的订单不因旧任务的晚到结局回跳，不重复开打、扣料或拍照，不重新改变当前打印机的清板状态，也不干扰新任务；可靠固件结局只补旧任务历史，人工处理记录独立保留。

已实测范围仅能支持：X2D 的末次任务状态保留到下一任务，打印机重启后 MQTT 任务字段会清空；本机跨重启的多任务历史查询尚未证实，不能断言拓竹不存在历史 API。Studio 云端历史不等于 LAN 历史接口，Farm Manager 的软件侧记录也不能证明固件提供该能力或保证补回缺失结局。

### 面板备份恢复后的连接

完整面板备份不含 daemon 程序、SQLite、私钥、访问码、本机临时文件，也不碰打印机存储（R-OPS-05）。恢复后的面板先把设备标为待重连/离线，作废全部未完成命令且不重发，不自动开打。原面板地址及快照中的注册公钥身份仍可用、daemon 本机私钥和配置仍在时，daemon 可按既有认证自动重连；地址变化须更新配置，daemon 丢失或注册晚于快照则需重新注册并按本机凭据是否仍在补填访问码。不能承诺每次无人工操作。

恢复对账仍按 MSG-RECON：先确认真实当前运行身份，不因备份较旧重建同一次运行；只接受能归属的固件结局和可证明的技术事实。历史缺结局保持未知，不能靠恢复补成功/失败或重放过期控制。命令带 `recoveryGeneration`，daemon 仅受理与当前认证会话一致的代次；发现代次改变时，先持久化作废所有旧代次未发送命令、尚未发开打的传输流水线并清理其自有临时文件，再确认恢复握手完成。已经可能发过开打的任务不重放，也不自动停止真实运行，转入对账。开打发送前须有有效的当前控制会话并复核代次；控制通道断开时不继续发新的开打，等重连确认，不能让旧下载完成后绕过恢复作废。

## 10. HTTP 接口（MSG-HTTP）

都在 `/daemon/v1/` 下，用 `Authorization: Bearer <httpToken>`（MSG-AUTH-04）。

| 编号 | 接口 | 用途 |
| --- | --- | --- |
| MSG-HTTP-01 | `POST /daemon/v1/enroll` | 注册（MSG-ENR），用一次性令牌，不用 `httpToken` |
| MSG-HTTP-02 | `GET /daemon/v1/files/{fileId}?jobRef=` | 下载要打印的文件。只有派给这个 daemon 的打印机、还没结束的任务能下载。daemon 下完核对 SHA-256 |
| MSG-HTTP-03 | `PUT /daemon/v1/snapshots/{printerId}` | 上传最新一张抓拍（`image/jpeg`），请求头 `X-Captured-At`。频率和错峰见 MSG-SNAP。面板只留内存里最新一张（R-CAM-03） |
| MSG-HTTP-04 | `PUT /daemon/v1/timelapses/{jobRef}/{part}` | 仅收集有系统所有权证据的延时摄影，外部文件不下载。请求头 `X-Content-SHA256`；面板写文件存储、核对大小和哈希后返回 `201`，daemon 收到才删对应系统自有原文件（F-PRT-10） |
| MSG-HTTP-05 | `PUT /daemon/v1/end-photos/{jobRef}` | 上传结束照片（`image/jpeg`，请求头 `X-Captured-At`）。daemon 实时观察到结束并发 `job.finished`、`job.failed`、`job.cancelled` 时自己立刻拍，不等面板命令（R-CAM-11）；不走抓拍的替换队列，失败按退避重试，直到面板返回 `201`。照片和待上传记录跟结束记录一起落盘（DAE-STO-03），收到 `201` 才删；结束事件的 `ack` 不算（Q319）。未知记录收束和订单人工处置不触发结束照片；历史补账不补拍，只继续既有照片的原上传重试，不能把新运行的现场照片充作旧任务结束照片（Q517） |

## 11. 媒体通道（MSG-MEDIA）

实时优先于分辨率（F-PRT-09）：不转码、不攒缓冲，网络差时丢帧。

| 编号 | 约定 |
| --- | --- |
| MSG-MEDIA-01 | 媒体服务用 mediamtx（MIT），在官方 docker compose 里单独一个容器，由面板管理：配置由面板生成，健康状态显示在系统设置·运维，管理接口不对外，WHEP 和 LL-HLS 地址经面板的域名反代（Q172）。对外开放 UDP + TCP 8189（WebRTC）和 UDP 8890（SRT）。v1 不上 CDN（Q171）。 |
| MSG-MEDIA-02 | **H.264 机型**（X1、X2D、H2 等，打印机本身出 RTSP）：面板发 `camera.open`，带一次性的推流地址和令牌；daemon 从打印机拉 RTSP，**原样**（不解码、不转码）推到媒体服务（Q163）。默认用 SRT（UDP，延迟上限 `latencyMs` = 200 毫秒（固定值，Q391），超时的包直接丢）；连不上 SRT 时自动退到 RTSPS（TCP），并在 `command.result.data.transport` 里报实际用的是哪种，界面上标出来（Q170）。仍然是 daemon 往外连（NG-08）。daemon 只往注册时绑定的那个面板的媒体主机推：`camera.open` 里地址的主机名必须和面板地址配置的媒体主机一致，否则回 `REJECTED`（Q328）。不拦内网地址：面板和 daemon 常在同一个局域网。 |
| MSG-MEDIA-03 | **JPEG 帧机型**（P1、A1，打印机只给一帧帧 JPEG）：daemon 开一条 `wss://<面板>/daemon/v1/frames/{printerId}`，每个二进制帧是一张 JPEG，原样转发；面板再用 WebSocket 发给浏览器。帧率本来就低，带宽不是问题。 |
| MSG-MEDIA-04 | 推流令牌由面板签发，只对这台打印机、这一次推流有效，到期或 `camera.close` 后作废。媒体服务向面板校验令牌（HTTP 鉴权回调），浏览器拉流用的令牌同理。用户被停用或改角色时，面板作废他的观看令牌，并经媒体服务的管理接口踢掉他正在看的会话（API-AUTH-04，Q235）。 |
| MSG-MEDIA-05 | 按需（R-CAM-06）：第一个观众点播放时面板发 `camera.open`；面板从媒体服务查观众数，最后一个离开超过 30 秒（固定值，Q391）后发 `camera.close`。 |
| MSG-MEDIA-06 | 上限（R-CAM-07）：面板在发 `camera.open` 之前检查 CFG-CAM-05（这台的观众数）和 CFG-CAM-06（场地同时推流的打印机数），到了上限就不开流，让这个观众看抓拍。 |
| MSG-MEDIA-07 | 打印机不支持实况、拉流失败时，daemon 回 `command.result { status: "failed", code: "stream_unavailable" }`，面板让观众改看抓拍（R-CAM-02）。 |
| MSG-MEDIA-08 | 看实况和抓拍都只读摄像头，不发任何控制命令（F-PRT-09）。 |

## 11a. 抓拍（MSG-SNAP）

| 编号 | 约定 |
| --- | --- |
| MSG-SNAP-01 | 频率（R-CAM-08）：面板用 `snapshot.mode` 告诉 daemon 每台打印机现在有没有人在看（有人开着概况页或这台的详情，靠 SSE 的订阅知道）。有人看：按 `watchedSeconds`，不分状态；没人看：按 `unwatchedSeconds`。 |
| MSG-SNAP-02 | 第一个人打开时面板发 `snapshot.now`，daemon 立刻补拍一张；打印机报错时也发一次（R-CAM-10）。任务结束时 daemon 自己拍结束照片，走 MSG-HTTP-05（R-CAM-11）。 |
| MSG-SNAP-03 | 正在推流时，daemon 从流里截帧当抓拍，不另外去拍。 |
| MSG-SNAP-04 | 错峰（R-CAM-09）：daemon 把它名下的打印机按 ID 排序，第 k 台的拍照时间偏移 `k × staggerSeconds`，再加 ±10% 随机抖动；`snapshot.now` 同时来了好几台时，也按这个顺序依次拍。 |
| MSG-SNAP-05 | 上传队列：一个 daemon 只有一个抓拍上传队列，一张传完再传下一张，总速率不超过 `uploadKbps`。同一台打印机还没传出去的旧图被新图替换，不补传旧的。 |
| MSG-SNAP-06 | 抓拍和视频都不走控制通道，不会耽误命令（MSG-GEN-03）。 |

## 12. Schema 与代码生成

| 编号 | 约定 |
| --- | --- |
| MSG-SCH-01 | 每种消息一个 JSON Schema（2020-12）文件，放在 `packages/shared/schema/daemon/v1/`，`$id` 带协议主版本。 |
| MSG-SCH-02 | TypeScript 类型用 `json-schema-to-typescript` 生成，Python 用 `datamodel-code-generator` 生成 pydantic v2 模型（Q157）。生成的文件提交进仓库，CI 检查它们和 Schema 一致。 |
| MSG-SCH-03 | 两边收到消息先按 Schema 校验；普通坏消息 ACK 后丢弃，只记消息 ID、类型与脱敏错误，避免卡住队列。访问码等秘密坏消息只返回脱敏校验拒绝，不回成功 ACK；成功确认必须满足专用保存条件。不记录原始载荷，避免泄漏访问码、令牌。 |
| MSG-SCH-04 | 协议一致性测试：仓库里放一组录好的消息样本（含拓竹真机录的），两边的生成代码都要能解析。 |

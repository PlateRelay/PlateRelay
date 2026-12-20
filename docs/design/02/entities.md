# 2.1 · 实体与字段

> 属于 [文档 2](README.md)。实体编号 `E-`。业务含义看文档 1，这里只定存什么、怎么约束。

## 1. 通用约定

| 编号 | 约定 |
| --- | --- |
| E-GEN-01 | 主键一律 UUIDv7（Q140），列名 `id`。按时间有序，可以直接按主键排序。 |
| E-GEN-02 | 时间一律 `timestamptz`，存 UTC（F-OPS-07）。显示和按天统计用"组织时区"（系统设置·通用）。列名以 `_at` 结尾。 |
| E-GEN-03 | 时长用整数秒，列名以 `_seconds` 结尾；暂停累计这类需要精度的用毫秒，以 `_ms` 结尾。 |
| E-GEN-04 | 可编辑的实体（打印机、设置分区、申请表单、耗材目录行、用户）带 `version integer`，每次保存加 1。保存时必须带上读到的版本号，不一致返回 409（Q139，API-CONC-01）。 |
| E-GEN-05 | 订单和打印机的状态转换不用 `version`，用行锁 + "预期的当前状态"（Q138，API-CONC-02）。 |
| E-GEN-06 | 不做软删除列。会被引用的东西（用户、打印机、daemon）用"停用 / 删除时间"表示不再使用，不真删；只有从没被引用过的才能真删（Q158）。 |
| E-GEN-07 | 枚举用 PostgreSQL enum，值用英文大写（F-UI-02），和文档 1 的 `S-` 编号一一对应（§2）。 |
| E-GEN-08 | 凭据（令牌、验证码、外部服务密钥）只存哈希或密文，不存明文；任何接口都不返回（INV-07）。打印机访问码面板不存，只在守护进程本机（Q510）。邀请码不是凭据，明文存（R-ACC-13）。 |
| E-GEN-09 | 文件内容放文件存储（F-OPS-01）。每个对象在 E-BLOB 登记一行，业务表只存 `blob_id`，列名以 `_blob_id` 结尾，不直接存对象键（Q536）。 |
| E-GEN-10 | 只追加的表（审计日志、订单记录）用数据库触发器拒绝 UPDATE 和 DELETE（INV-06）。 |

## 2. 枚举

### 2.1 订单状态 `order_status`

| 值 | 文档 1 |
| --- | --- |
| `PENDING_REVIEW` | S-ORD-PENDING |
| `REJECTED` | S-ORD-REJECTED |
| `QUEUED` | S-ORD-QUEUED |
| `DISPATCHED` | S-ORD-DISPATCHED |
| `PRINTING` | S-ORD-PRINTING |
| `FAILED` | S-ORD-FAILED |
| `PRINTED` | S-ORD-PRINTED |
| `READY` | S-ORD-READY |
| `COMPLETED` | S-ORD-COMPLETED |
| `CANCELLED` | S-ORD-CANCELLED |
| `DISPOSED` | S-ORD-DISPOSED |

### 2.2 打印机状态 `printer_state` 和异常原因 `attention_reason`

第二稿（Q396）：四个状态，v1 的八个状态值和 `printer_flag` 枚举删除。

| 状态值 | 文档 1 | | 原因值 | 文档 1 |
| --- | --- | --- | --- | --- |
| `AVAILABLE` | S-PRN-AVAILABLE | | `OFFLINE` | S-RSN-OFFLINE |
| `WORKING` | S-PRN-WORKING | | `ERROR` | S-RSN-ERROR |
| `ATTENTION` | S-PRN-ATTENTION | | `JUDGE` | S-RSN-JUDGE |
| `CLEARING_REQUIRED` | S-PRN-CLEARING | | | |
| | | | `SEND_FAILED` | S-RSN-SEND |
| | | | `DAEMON_UPGRADE` | S-RSN-UPGRADE |

### 2.3 其他枚举

| 枚举 | 值 | 用在 |
| --- | --- | --- |
| `role` | `APPLICANT` `STAFF` `ADMIN` | E-USER（Q95；访客不是角色，是没登录） |
| `pause_reason` | `USER` `ERROR` `RUNOUT` | E-PRN（R-PRT-03） |
| `printer_event_kind` | `PAUSED` `RESUMED` `ERROR` `HMS` `CONNECTION_DOWN` `CONNECTION_UP` `REFILL` | E-PEVT（R-PRT-26） |
| `version_kind` | `SUBMIT` `REVISION` `RESTORE` | E-VER（首次通过前不替换文件） |
| `version_state` | `PENDING` `APPROVED` `REJECTED` `WITHDRAWN` | E-VER |
| `colour_pref` | `EXACT` `SIMILAR` `ANY` | E-ORD（一致 / 相近 / 无所谓） |
| `process_node` | `SUBMIT` `REVIEW` `QUEUE` `PRINT` `STORE` `PICKUP` | E-REC（Q146） |
| `job_phase` | `TRANSFERRING` `PREPARING` `PRINTING` `PAUSED` `ENDED` | E-JOB（文档 1 §4A，S-JOB-*） |
| `job_outcome` | `SEND_FAILED` `START_FAILED` `STOPPED_BEFORE_START` `FAILED` `FINISHED` | E-JOB |
| `job_source` | `PANEL` `EXTERNAL` | E-JOB；仅区分发起来源，不改变任务类型或生命周期 |
| `command_status` | `QUEUED` `SENT` `ACCEPTED` `REJECTED` `EXPIRED` `FAILED` `DONE` | E-CMD；投递和技术进度，不是物理完成状态 |
| `command_class` | `CONTROL` `SETPOINT` `READ` | E-CMD（R-CMD 控制命令 / 设定值命令 / 只读命令） |
| `actor_type` | `USER` `SYSTEM` `DAEMON` `PRINTER` | E-REC、E-AUD |
| `storage_kind` | `LOCAL` `S3`（v1 只用 `LOCAL`，Q552） | E-STB |
| `storage_state` | `ACTIVE` `READ_ONLY` `RETIRED` | E-STB（活跃 / 只读 / 退役，Q539） |

## 3. 实体总表

| 编号 | 表 | 一句话 |
| --- | --- | --- |
| E-USER | `users` | 本地账户，一个角色 |
| E-EXTID | `external_identities` | 外部登录（OIDC / OAuth2）绑定 |
| E-SESS | `sessions` | 浏览器会话 |
| E-INV | `invite_codes` | 邀请码 |
| E-OTP | `verification_codes` | 短信 / 邮件验证码 |
| E-DMN | `daemons` | 一个 daemon 和它的公钥 |
| E-ENR | `daemon_enrollments` | 一次性注册令牌 |
| E-PRN | `printers` | 一台打印机的配置和业务状态 |
| E-PRSN | `printer_reasons` | 打印机的异常原因（第二稿取代 E-PFLAG） |
| E-PEVT | `printer_events` | 打印机事件日志（R-PRT-26） |
| E-PLIVE | `printer_live` | 最新一份状态快照 |
| E-TRAY | `tray_grams` | 每个料位的剩余克数（R-DSP-16） |
| E-PERR | `printer_errors` | 打印机报过的错和处理结果 |
| E-STB | `storage_backends` | 存储后端 |
| E-BLOB | `blobs` | 对象登记：每个存储对象一行 |
| E-FILE | `files` | 上传的 `.gcode.3mf` |
| E-CHK | `file_checks` | 文件解析和安全校验结果 |
| E-ORD | `orders` | 订单（一盘） |
| E-VER | `order_versions` | 订单的不可变文件版本 |
| E-JOB | `print_jobs` | 一次单盘执行，含该次执行的传输，可不关联订单 |
| E-CMD | `daemon_commands` | 发给 daemon 的命令 |
| E-PCK | `pickup_codes` | 取件码 |
| E-REC | `order_records` | 订单时间线记录 |
| E-AUD | `audit_log` | 审计日志 |
| E-SLOG | `system_log_entries` | 系统日志：面板的警告和错误，按指纹去重 |
| E-SVC | `service_status` | 每个外部服务最近一次成功和失败 |
| E-SET | `settings` | 系统设置，每个分区一行 |
| E-FORM | `form_versions` | 申请表单的版本 |
| E-CAT | `filament_catalog` | 耗材目录的每一行（手动添加或打印机录入） |
| E-FTYPE | `filament_types` | 耗材型号：品牌、材料、子类型、喷嘴温度范围 |
| E-MODEL | `printer_models` | 机型的面板侧记录：备注 |
| E-BED | `model_bed_types` | 打印板目录：每个机型本场能用的板型 |
| E-NTF | `notifications` | 站内通知 |
| E-NDLV | `notification_deliveries` | 邮件、飞书的投递记录 |
| E-NPREF | `notification_prefs` | 个人通知设置 |
| E-TL | `timelapses` | 延时摄影 |
| E-IDEM | `idempotency_keys` | 幂等记录 |
| E-ARC | `archives` | 后续归档设计，非 v1 |
| E-ANN | `announcements` | 公告（文档 1 §5.15） |
| E-ANND | `announcement_dismissals` | 谁关掉了哪条公告 |

不建表的东西：

- **待办**：从订单状态、打印机状态和标记实时算出来，不存。
- **自动发现到的打印机**：daemon 每次上报完整列表，面板只放内存（F-PRT-12）。
- **定时抓拍**：每台打印机只留内存里最新一张，不长期保存（R-CAM-03）。
- **权限矩阵**：写在代码里，以文档 1 §2.2 为准（Q81、Q95）。

## 4. 账户

### E-USER `users`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | |
| `username` | text | 登录名，大小写不敏感唯一 |
| `display_name` | text | |
| `email` | text? | 大小写不敏感唯一；验证过才写 `email_verified_at` |
| `email_verified_at` | timestamptz? | F-ACC-02 |
| `phone` | text? | E.164 格式，唯一 |
| `password_hash` | text? | argon2id；只用外部登录的账户为空 |
| `role` | role | 默认 `APPLICANT` |
| `avatar_blob_id` | uuid? | 每换一次头像建一个新对象，不覆盖旧对象（Q540） |
| `locale` | text | `zh-CN` / `en`，默认跟系统设置 |
| `disabled_at` | timestamptz? | 停用后会话全部作废 |
| `terms_accepted_at` | timestamptz? | 注册时同意用户协议和隐私政策的时间（R-ACC-09，Q468）；当时两份都为空则为空 |
| `version` | int | E-GEN-04 |
| `created_at` | timestamptz | |

- 最后一个没停用的 `ADMIN` 不能改角色、不能停用（INV-13）：在同一个事务里锁住所有管理员行再检查。
- 注册时对非空协议/隐私文本校验同意，只留 `terms_accepted_at`；不存文本快照、同意版本或独立同意记录，不能靠注册时间还原当时文案。

### E-EXTID `external_identities`

`id`、`user_id`、`provider_id`、`issuer`、`subject`、`account_label?`、`created_at`。按 `issuer + subject` 唯一，不按邮箱匹配。OIDC 的 `issuer` 是提供方的 issuer；通用 OAuth2 没有 issuer，存 `oauth2:` 加预设或提供方的固定标识（如 `oauth2:feishu`），提供方改名不影响绑定（Q464）。`account_label` 是登录方式页显示的对方账户名，每次登录时按提供方返回的名字或邮箱更新。解绑删行并记审计；唯一的登录方式不能删（R-ACC-07），必须绑定的提供方不能删（R-ACC-08）。

### E-SESS `sessions`

`token_hash`（主键，SHA-256）、`user_id`、`created_at`、`expires_at`、`last_seen_at`、`ip`、`user_agent`。Cookie 里是原始令牌，库里只有哈希（E-GEN-08）。

### E-INV `invite_codes`

`id`、`code`（明文，存大写，在没撤销、没过期、没用完的邀请码里唯一，R-ACC-13，Q489）、`label`、`max_uses`（0 = 不限）、`used_count`、`expires_at?`、`created_by`、`created_at`、`revoked_at?`。邀请码只注册为 `APPLICANT`（Q178），要别的角色由管理员事后改。

### E-OTP `verification_codes`

`id`、`channel`（`SMS` / `EMAIL`）、`target_hash`、`purpose`（`REGISTER` / `VERIFY_EMAIL` / `RESET_PASSWORD`）、`code_hash`、`expires_at`、`attempts`、`consumed_at?`、`created_at`、`ip`。限频按 CFG-ACC-02 查这张表计数。验证码为 6 位数字，10 分钟有效，固定值，不做参数（Q582）。

## 5. daemon 与打印机

### E-DMN `daemons`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | |
| `name` | text | 管理员起的名字 |
| `public_key` | text | RSA-3072 公钥，SPKI DER 的 base64（F-DMN-02） |
| `key_fingerprint` | text | 公钥 SHA-256，唯一。安装终端和面板的 daemon 卡片上都显示，给 daemon 绑打印机前管理员核对两边一致（MSG-ENR 步骤 6，Q330） |
| `protocol_version` | text | 最近一次握手报的协议版本（F-DMN-05） |
| `daemon_version` | text | |
| `adapters` | jsonb | 最近一次握手报的适配器 `[{brand, version}]`，手动添加打印机时据此定品牌 |
| `platform` | text | `linux` / `windows` / `docker`（F-DMN-06） |
| `last_seen_at` | timestamptz? | |
| `deleted_at` | timestamptz? | 删除后拒绝连接（`4403`），名下打印机解除绑定，可被别的守护进程重新绑定（R-OPS-04，Q510） |
| `key_replaced_at` | timestamptz? | 最近一次更换密钥的时间；更换时清空 `public_key`、`key_fingerprint`，等新的安装命令跑完再填（R-OPS-04） |
| `created_by` | uuid | |
| `created_at` | timestamptz | |
| `version` | int | |

"在线"和当前连接的 IP 不存，看内存里有没有它的连接。被新连接顶掉时审计记"连接被替换"和新旧 IP（R-OPS-02）。没有私钥泄露告警（Q510，取代 Q238）。

### E-ENR `daemon_enrollments`

`id`、`token_hash`、`expires_at`（签发后 15 分钟）、`used_at?`、`daemon_id?`（用掉后填）、`created_by`、`created_at`。用过即作废（F-DMN-01）。令牌明文带固定前缀 `pre_`，后接 32 字节随机数的 base64url，方便在日志、聊天记录里扫描泄漏（Q543）。

### E-PRN `printers`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | 驱动之外只认它（INV-08） |
| `brand` | text | `bambu` |
| `serial` | text | `brand + serial` 唯一（INV-08） |
| `name` | text | 唯一 |
| `daemon_id` | uuid | 它所属的 daemon，只由面板记录和分派（INV-09） |
| `host` | text | IP 或主机名；同序列号换了 IP 自动更新并记审计（F-PRT-12） |
| `model_id` | text? | 打印机上报，不手填 |
| `model_name` | text? | 打印机上报 |
| `capabilities` | jsonb | 适配器的能力声明和静态命令清单（IF-ADP-02），连上时更新 |
| `open_to_applicants` | bool | 开放给申请者，新加的默认关 |
| `state` | printer_state | 由 E-PRSN 有没有行、当前任务和打印机上报一起决定，转换只有文档 1 S-PRN-T20–T26；因任务进出工作、待清板只能经打印任务映射表改（文档 1 §4A） |
| `state_since` | timestamptz | |
| `current_job_id` | uuid? | 当前普通任务，不因面板或外部来源而区分；`CLEARING_REQUIRED` 时指向最近结束且尚待清板的任务；`ATTENTION` 时也可有任务 |
| `bed_type` | text? | 打印机报的板型；报不了时为空（R-DSP-09） |
| `access_code_set_at` | timestamptz? | 访问码最近一次交给守护进程并确认的时间。访问码本身面板不存（Q510，MSG-ACCESS） |
| `starred` | bool | 概况页置顶 |
| `disabled_at` | timestamptz? | 停用时间（R-PRT-20，Q229）。有值时概况页、派单都不显示，不在 MSG-ASSIGN 列表里；记录都保留，清空即重新启用 |
| `maintenance_since`、`maintenance_by`、`maintenance_reason` | timestamptz?、uuid?、text? | 独立维护标记（R-PRT-30、Q524），不在 E-PRSN 中，不伪装离线、不强制断开设备；任务结束和入库均不自动清除 |
| `version` | int | E-GEN-04；只管配置字段，状态字段走 E-GEN-05 |
| `created_at` | timestamptz | |

约束：

- `state = 'ATTENTION'` ⇔ 这台打印机在 E-PRSN 里至少有一行。暂停原因记在 E-JOB 上（`pause_reason`），不在打印机上。
- 换到别的 daemon 只能在原 daemon 删除后，由管理员在新 daemon 上重新绑定（INV-09、R-OPS-04）；daemon 之间不交互。
- 维护只退出公共推荐和普通接单；操作员、管理员仍可明确选择打印，须检查真实异常、当前执行、清板与安全条件。维护不取消已有任务；移除标记且无运行任务时，需清板确认后放行。

### E-PRSN `printer_reasons`

`id`、`printer_id`、`reason`（`attention_reason`）、`since`、`job_id?`、`note?`（解除异常的原因）、`data jsonb`、`by?`。每个原因一行，`unique (printer_id, reason, coalesce(job_id, '00000000-0000-0000-0000-000000000000'))`。已知任务结束时按文档 1 §4A.2 处理对应异常；未知结局不能靠解除异常改写。最后一行去掉时打印机按 S-PRN-T23 / T24 离开异常。解除异常（R-PRT-27）不删除真实 `OFFLINE`，不修改维护标记，不人工填写任务结果。

| 原因 | `data` |
| --- | --- |
| `ERROR` | `{ errorId? }`（E-PERR） |
| `JUDGE` | `{ lastKnown, reported }` |
| `SEND_FAILED` | `{ code, attempts }`（MSG-CMD-START 的失败结果） |
| `DAEMON_UPGRADE` | `{ daemonVersion, protocolVersion }` |

### E-PEVT `printer_events`

只追加。`id`、`printer_id`、`job_id?`、`kind`（`printer_event_kind`）、`at`（面板收到的时间；打印机时钟不准，不存设备时间，Q570）、`data jsonb`（暂停原因、HMS 代码和等级、续料的前后料位等）。打印机详情的事件日志读这张表（R-PRT-26）；人在面板上的操作照常记 E-AUD，不重复记这里。保留期和订单记录一样永久（E-GEN-10 的触发器同样适用）。

### E-TRAY `tray_grams`

| 列 | 说明 |
| --- | --- |
| `printer_id`、`unit`、`slot` | 主键；外挂料 `unit = -1` |
| `grams` | integer，剩余克数，不小于 0 |
| `unconfirmed` | boolean，换料后重置为 CFG-MAP-06 时为 true，人改过克数后为 false |
| `loaded_tag` | jsonb，上次看到的 `{ present, rfidUid?, material?, colour? }`，用来判断换料（R-DSP-16） |
| `updated_at`、`updated_by?` | `updated_by` 只在人改时填 |

每次快照比对 `loaded_tag`，变了就重置。任务结束的扣减（R-DSP-17）和任务结束在同一个事务里做；断料、续料（E-PEVT `REFILL`）收到时就改。人改克数记 E-AUD，不写回打印机。

### E-PLIVE `printer_live`

`printer_id`（主键）、`snapshot jsonb`（MSG-SNAPSHOT 的 `body`）、`seq`、`reported_at`。每次快照覆盖，不留历史，不记审计。面板重启后用来先显示最后已知的状态。

### E-PERR `printer_errors`

| 列 | 说明 |
| --- | --- |
| `id` | |
| `printer_id`、`job_id?` | 报错时在打哪个任务 |
| `error_id` | 驱动生成的本次报错 ID；`(printer_id, error_id)` 唯一 |
| `channel`、`vendor_code`、`severity`、`module?`、`message?`、`help_url?` | 驱动草稿 §6.2 |
| `actions` | jsonb，可选的标准动作（R-PRT-14） |
| `raised_at`、`cleared_at?` | |
| `cleared_by` | `PANEL` / `DEVICE` / `UNKNOWN` |
| `resolved_action?`、`resolved_by?`、`command_id?` | 面板上谁点了哪个选项 |

## 6. 文件与订单

### E-STB `storage_backends`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | 后端标识，UUIDv7（Q537）。对象只按它找后端，不按名字 |
| `name` | text | 显示名，可以改，改名不影响已有对象 |
| `kind` | `storage_kind` | `LOCAL` 本地目录 / `S3` S3 兼容 |
| `location` | jsonb | 定位字段：`LOCAL` 是目录；`S3` 是 Endpoint、Region、Bucket、键前缀、是否 path-style。建好后不能改，触发器拒绝（Q538） |
| `credentials` | bytea? | S3 的访问密钥，用主密钥加密（IF-SEC）；只写不读，可以整体替换（轮换） |
| `from_env` | boolean | 由环境变量提供：启动时按定位字段找到对应行，没有就新建；凭据以环境变量为准，界面不能改 |
| `state` | `storage_state` | 部分唯一索引保证 `ACTIVE` 恰好一行 |
| `version` | integer | E-GEN-04 |
| `created_by?`、`created_at`、`retired_at?` | | |

- 换桶、换目录、换前缀 = 新建一个后端，不改旧行；这样已有对象永远能按原位置找到（Q538）。
- 切换活跃后端在一个事务里完成：新后端变 `ACTIVE`，原活跃后端变 `READ_ONLY`。之后新对象写进新后端，旧对象留在原处。
- `READ_ONLY` 照常读，也照常删除到期对象（模型过期、临时上传清理），只是不再写入。
- `RETIRED` 不再读写，是终态。只有没有任何未清除的 E-BLOB 指向它时才能退役（Q539）。行不删（E-GEN-06），已清除对象的登记仍指向它。
- 新建和切换前先做连接测试：写一个探测对象、读回核对、删除；失败不能保存为活跃。
- v1 不做后端之间的迁移工具。以后要做时按"复制 → 核对哈希 → 改 `backend_id` → 删旧对象"逐个对象进行。

### E-BLOB `blobs`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | UUIDv7 |
| `backend_id` | uuid | 所在的存储后端（E-STB），读取和删除都按它找后端 |
| `key` | text | 后端内的对象键，`{类别}/{blob id}`（Q540）；`(backend_id, key)` 唯一 |
| `category` | text | `files` `previews` `store-photos` `end-photos` `timelapses` `avatars`（以后加 `exports`） |
| `sha256`、`size_bytes`、`content_type` | | 写入时核对（IF-STO） |
| `created_at`、`purged_at?` | | 对象被删除时填 `purged_at`，行保留 |

- 对象键里不放用户文件名、业务 ID 或后端信息；下载时的文件名由签名链接的 Content-Disposition 给出。
- 业务表通过 `*_blob_id` 引用它。备份清单、孤儿清理、按后端统计对象都只查这一张表。
- 先写对象、核对成功后才建登记行；写到一半失败的对象由清理任务按"后端里有、登记表里没有"删除。

### E-FILE `files`

`id`、`sha256`、`blob_id`、`file_name`、`size_bytes`、`uploaded_by`、`uploaded_at`、`submitted_at?`、`purged_at?`。`sha256`、`size_bytes` 与 E-BLOB 相同，留在本表供"同一用户同一哈希复用"查找。

- 未提交也未受理执行的临时上传超过 CFG-SUB-07（默认 2 小时）清理；直接打印已受理后成为任务引用，不再当临时上传删（R-SUB-10）。用户被停用时不提前删（Q415）。
- 上传前数这个人没提交、而且校验没被拒的文件，到了 CFG-SUB-08 − 1 个就要人机验证（R-SUB-13，Q236）。
- 文件保留默认 45 天，管理员自填天数，0 表示永久；永久对应 `files_expire_at = null`。订单按每次失败或进入终态时写入的到期时刻，无订单任务按记录结束时刻计算；参数变化不回溯，重打或未知结局人工重新排队后清空订单到期时刻。删除前须确认所有有效订单版本和任务引用的保留都已结束，且没有当前活跃执行使用它；未知结局但仍是当前执行的记录也受保护。订单、审计、元数据、预览和照片不随模型对象删除（R-FIL-01、E-JOB、Q528）。
- 复用和清理在同一把锁里做（锁这一行 `files`，`select … for update`）：清理拿锁后重新确认没有引用再删；复用拿锁后看到 `purged_at` 不为空或正在删，就当新文件重新上传，不复用（Q314）。
- 同一个用户上传同一个哈希时复用已有行；不同用户之间不共用，免得能推断出别人传过什么（Q179）。

### E-CHK `file_checks`

| 列 | 说明 |
| --- | --- |
| `file_id` | 主键 |
| `status` | `QUEUED` / `RUNNING` / `DONE` / `ERROR` |
| `parser_version` | 解析器版本，解析逻辑变了能看出来 |
| `plates` | jsonb，每盘的元数据：盘号、名字、机型、喷嘴、耗材、时长、克数、零件、预览图的 `blob_id`（IF-PARSE） |
| `findings` | jsonb，校验发现：`{ check, severity, code, detail }[]`；`check` 是四项之一（F-SUB-02） |
| `verdict` | `PASS` / `WARN` / `REJECT` |
| `limits` | jsonb，校验时用的限值（适配器限值收紧后） |
| `finished_at` | |

### E-ORD `orders`

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | Q140 |
| `number` | bigint | 给人看的编号，全局递增，后续归档也不重置、不复用 |
| `owner_id` | uuid | |
| `status` | order_status | 存在订单上，不在读取时推算；任务驱动的状态按文档 1 §4A 映射，补关联只应用已有阶段和已知结果。未知结局订单可按 R-PRT-31 走 S-ORD-T24 或 S-ORD-T25，不修改任务结局、不增加订单状态 |
| `sort_key` | bigint? | 持久排序值（INV-10、R-QUE-06）：默认提交顺序在首次提交分配，按首次通过顺序则首次通过分配；不靠时间每次重算。重打、未知结局人工重新排队、开打前停止、传输失败均回原排序值 |
| `active_version_id` | uuid | 会被打印的版本 |
| `pending_version_id` | uuid? | 首次通过后提交的待重审版本；是否冻结由已有通过版本判断，不能只看排序值 |
| `colour_pref` | colour_pref | |
| `bed_type` | text? | 申请者自选的板型（CFG-QUE-09）；空 = 按切片 |
| `form_version_id` | uuid | 提交时的表单版本 |
| `answers` | jsonb | 表单答案快照：`{ fieldId, label, type, value }[]` |
| `revision_count` | int | 已用修改次数（R-VER-09） |
| `model_switch_count` | int | 已用换机型次数（R-VER-10） |
| `printer_id` | uuid? | 当前所在的打印机（已派单到待入库期间） |
| `current_job_id` | uuid? | 当前的打印任务 |
| `bypassed_since` | timestamptz? | 第一次被后面的单越过的时间；派单时清空 |
| `bypass_count` | int | 被后面的单越过的次数（R-DSP-02）；派单时清零 |
| `storage_slot` | text? | 入库暂存位编号，如 `A-2-3`（R-PCK-01、R-PCK-08）。部分唯一索引：`status = READY`（待取件）的订单里不重复，并发入库同一格时后到的失败。布局改了不回改旧值 |
| `store_photo_blob_id` | uuid? | 入库照片 |
| `submitted_at` | timestamptz | |
| `closed_at` | timestamptz? | 进终态或进失败的时间；文件保留期从这里算（R-FIL-01、R-FIL-02）。重打时清空 |
| `reprint_declined_at`、`reprint_declined_by`、`reprint_declined_reason` | timestamptz?、uuid?、text? | 操作员点了“不重打，请申请者重新提交”（R-PRT-18）。管理员撤销时三列一起清空（R-PRT-19）；不依赖归档标记 |
| `files_expire_at` | timestamptz? | 进终态或每次失败时按当时 CFG-FIL-01 算好；默认 45 天，0 为永久（空值），参数变化不回溯。重打清空。到期不能下载/重打，实际共享文件删除仍按 E-FILE 的全部引用判断 |

约束：

- 冻结 = `status = 'PENDING_REVIEW' and pending_version_id is not null`，表明已有通过版本、正在重审；首次待审即便有排序值也不冻结。
- `pending_version_id` 不为空 ⇒ `status = 'PENDING_REVIEW'`，并且本订单存在已通过版本。
- 两个版本指针都只能指向本订单的版本（复合外键 `(version_id, order_id)`）。
- 队列索引：`(status, sort_key)`。

**排序值的分配**（Q159）：用 `bigint`，相邻两单之间留 2^20 的间隔。插到两单之间取中点；没有空隙时在排队锁里把整个队列重新编号，重新编号只改数字、不改先后顺序，记一条审计。拖拽（R-QUE-02）和后退 N 位（R-VER-12）都只改 `sort_key`。

排序政策存在 E-SET 的订单分区（CFG-QUE-10）：`SUBMITTED`（默认）或 `FIRST_APPROVED`；只有没有待审核或排队订单时可切换。按提交顺序的待审不阻塞已通过订单，较早提交的订单后来通过可排在仍未派出的后单前，不撤回已派任务。审核列表始终按最早提交在前；打印排序值不用于替代审核列表顺序（Q521）。

谁在什么时候做了什么（审核人、取消人、核销人……）不放订单表，查 E-REC。未知结局订单的“确认已打印”和“重新排队”也用既有记录保存处理人、处理时间和选择，并关联原 `job_id`（R-PRT-31、Q517）；不新增人工任务结果、质量表单或重复的处置状态字段。

### E-VER `order_versions`

| 列 | 说明 |
| --- | --- |
| `id` | |
| `order_id`、`n` | `n` 从 1 开始；`(order_id, n)` 唯一。界面显示"第 N 版" |
| `kind` | `SUBMIT` / `REVISION` / `RESTORE`（R-VER-06）；首次通过前换文件须取消旧单再新提交 |
| `restored_from_id?` | `RESTORE` 时指向被恢复的版本；只能是曾经 `APPROVED` 的版本（R-VER-06） |
| `state` | `PENDING` / `APPROVED` / `REJECTED` / `WITHDRAWN` |
| `file_id`、`plate_index`、`plate_count`、`plate_name` | 一单一盘（INV-03），不可变的输入引用 |
| `model_id`、`model_name`、`nozzles`、`filaments`、`print_seconds`、`weight_grams` | 从 E-CHK 复制的不可变快照，重新解析不覆盖已有版本 |
| `thumbnail_blob_id`、`parts`、`parts_top_blob_id`、`parts_pick_blob_id` | 不可变输入的预览和原始零件元数据；实际跳过状态只在 E-JOB，不在订单/版本重复存 |
| `delta_seconds?`、`places_back?` | 每次只相对上一个通过版本计算时长差和后退位数（R-VER-07），不累计；`places_back = -1` 表示队尾，变短不前进 |
| `counted` | 是否计入修改次数；撤回修改时退回（R-VER-05） |
| `model_switch` | 是否算一次换机型（R-VER-10） |
| `created_at` | |
| `decided_by?`、`decided_at?`、`reason?` | 审核结果；只能写一次 |

- 不可变（INV-04）：触发器只允许把 `state` 从 `PENDING` 改成别的值一次，并同时写 `decided_*`、`reason`；不允许删除。
- 版本里的文件被删（E-FILE `purged_at`）不影响版本行。

### E-JOB `print_jobs`

一次受理的单盘执行产生一个普通任务（R-JOB-01、Q515）：包含为这次执行下载和上传文件，以及准备、打印、暂停、结束。面板的前置上传、解析、提交和排队不建任务；打印请求明确发起并受理才建。设备屏幕或其他软件发起的运行被观察到时也建同一种任务，只标来源 `EXTERNAL`。重打是新任务，旧记录不覆盖。阶段变化与关联订单、打印机的业务映射在同一事务里写入。

| 列 | 说明 |
| --- | --- |
| `id` | 普通任务标识；面板发起时也是 daemon 的 `jobRef`，外部任务不伪造一个曾发出的开打命令 |
| `source` | `job_source`，`PANEL` 或 `EXTERNAL`，不是两种任务生命周期 |
| `run_identity?` | daemon 确认的设备运行身份，跨重连稳定；尚在传输、设备身份未知时为空，不能用文件名或重连次数冒充 |
| `attempt?` | 关联订单后该订单的第几次执行；未关联为空，补关联时分配 |
| `order_id?`、`version_id?` | 可空且成对；自动派单关联当前通过版本；执行中或结束后按 R-JOB-03 补关联，版本必须属于该订单且实际文件匹配 |
| `printer_id` | 执行所在设备；外部任务也属于观察到的真实设备 |
| `file_id?`、`plate_index?`、`input_metadata?` | 本次执行不可变的文件、盘及解析元数据引用或快照；外部内容未知留空，不伪造哈希、文件或安全复核。已关联版本的输入也不随订单当前版本变化 |
| `parts?` | 本次输入的原始零件清单，可引用不可变版本/文件解析元数据；未知为 null，不造空清单 |
| `skipped_parts?` | 固件确认的已跳过零件 ID；未知为 null，已知且未跳过为 []。与任务结果完全独立，未决意图只存 E-CMD |
| `phase`、`phase_since` | `job_phase`；`ENDED` 表示本记录已收束，是否已知物理结束和结局仍看下列事实字段 |
| `paused_from?`、`pause_reason?`、`paused_ms` | 暂停前阶段、固件暂停原因与累计时间；不确定数据不补造 |
| `dispatched_by?`、`dispatched_at?`、`observed_at` | 面板发起人和受理时间可空，首次观察时间必存；外部操作者或真实开始时间未知不推断 |
| `suggested?`、`bypassed_order_ids?` | 面板订单派单的建议和越过信息；其他来源可空 |
| `bed_type?`、`mapping?`、`mapping_settings_version?`、`safety_limits?`、`print_options?`、`timelapse?` | 面板执行复核时的输入；`print_options` 是发给打印机的校准选项（含按默认值补上的项），`timelapse` 是开打时是否录制（R-DSP-21）；外部没有的数据留空，补关联不伪称曾经过复核 |
| `start_command_id?` | 面板开打命令 E-CMD，外部为空 |
| `prepared_at?`、`started_at?`、`ended_at?` | 固件可确认的物理时间；未知留空，`job.staged`/观察时间不冒充物理时间 |
| `outcome?` | `job_outcome`；`FINISHED` 和 `FAILED` 只能来自固件（Q516）。传输等技术结束可记 `SEND_FAILED`，不得当作固件打印失败。停止前未开打等结论也须有对应明确事实。未知保持空，R-PRT-31 的人工订单处置不能填此字段；晚到的同次可靠固件结果可补齐原任务历史 |
| `closed_at?`、`closure_reason?`、`closure_evidence?` | 记录收束时间、原因与来源依据；技术结束或按 R-JOB-05 确认旧执行不再继续时可将 `phase` 收束为 `ENDED`，不冒充物理 `ended_at`。`NO_LONGER_CURRENT` 的依据引用当前报告及接收时间、运行身份，以及仍可能开打的旧待执行请求及流水线的持久作废记录；没有待执行请求时引用命令台账核实结果。空闲分支另引用操作员的现场确认记录。沿用已有报告、命令和审计，不建独立证据模型 |
| `linked_at?`、`linked_by?`、`link_basis?` | 补关联时间、人、匹配依据；自动核对与操作员确认须区分。补关联只推动业务归属和已有阶段，不重发开打、不重放扣料或拍照等副作用 |
| `files_expire_at?` | 无订单任务从记录结束按 CFG-FIL-01 计算；0 天表示永久。关联订单后引用按有效保留规则一起判断，不能提前删活跃任务文件 |
| `end_progress?` | 固件最后确认的结束进度，未知为空；耗材结算只执行一次，补关联不重算扣减 |
| `end_photo_blob_id?`、`end_photo_at?` | 结束照片永久保留，不用于改写任务结果 |
| `fail_reason?` | 固件或技术失败原因，也可记录停止原因；不存人工任务成功失败、质量验收或入库改判字段 |

约束：非 `ENDED` 记录不能有 `outcome`；`ENDED` 允许 `outcome = null`，但必须有 `closed_at` 和收束依据。确认旧执行现在不会继续，不等于确认过去成功或失败。收束须满足 R-JOB-05、R-PRT-31：当前可信的新鲜报告明确为另一运行；或者当前真实报告为空闲且操作员确认现场旧执行不再继续。两种情况都须确认仍可能开打的旧待执行请求及流水线全部已取消或失效，并持久保证不会再发；已实际发送的开打不重放，不要求把它伪造为取消或未开打。根本没有待执行请求时核实台账即可，不需要为处置订单再发停止。同次准备、打印或暂停仍在上报时不能收束；只有旧快照、超时、掉线、同名文件或相似时间不够，看不清或旧待执行下发未作废则继续待确认结果。

对账先读取 daemon 持久结束记录和能匹配同一次运行的固件末次终态；已经验证可用的固件历史查询也可作为来源。不能用文件名或旧快照猜结局。按 R-PRT-31 人工处理订单后，原任务仍可补齐可靠的同次固件历史结果，但不得据此使订单回跳、重放开打、扣料或拍照，不修改当前打印机状态、不重新触发待清板，也不得干扰新任务。是否已人工处置由关联原 `job_id` 的 E-REC 记录判断，不另加任务结果或业务状态字段（Q517）。

索引：`(printer_id, observed_at desc, id desc)`，供详情打印记录翻页。相同 `(printer_id, run_identity)` 在身份已知时唯一；重连和补关联不能给同一次设备运行建第二条任务（R-JOB-04）。

`mapping` 的结构：

```json
{
  "entries": [
    {
      "sliceSlot": 1,
      "extruder": 1,
      "tray": { "unit": 0, "slot": 2 },
      "suggested": { "unit": 0, "slot": 2 },
      "checks": [{ "rule": "COLOUR", "result": "WARN", "deltaE": 7.4 }],
      "mismatchReason": "相近色可接受",
      "reasonVisibleToApplicant": true
    }
  ]
}
```

约束：

- 一台打印机同一时间最多一个当前执行：`unique (printer_id) where phase <> 'ENDED'`（INV-02、R-JOB-04）。已据明确证据收束为 `ENDED`、但 `outcome` 仍未知的历史记录不占用新执行。
- 一个已关联订单同一时间最多一个当前执行：`unique (order_id) where phase <> 'ENDED' and order_id is not null`。补关联须锁订单、打印机和任务：目标已通过且仍排队、没有另一活跃执行、实际文件匹配；不依赖订单当前版本覆盖旧任务输入。关联不改变外部设备文件所有权，也不将其纳入可删除清单。

### E-CMD `daemon_commands`

| 列 | 说明 |
| --- | --- |
| `id` | 命令 ID，也是协议里的 `commandId`（Q143） |
| `daemon_id`、`printer_id?`、`job_id?` | 和任务有关的命令（开打、停止、跳过零件、处理报错）挂在任务上（Q218） |
| `kind` | MSG-CMD 的类型，如 `job.start` |
| `class` | `CONTROL` / `SETPOINT` / `READ`，由 `kind` 决定；`control` 按动作的 `category` 决定（MSG-CMD 表） |
| `payload` | jsonb，不含任何凭据 |
| `requested_by?` | 用户；系统发起的为空 |
| `created_at`、`expires_at` | 有效期见 MSG-CMD-TTL |
| `status` | `QUEUED` 为待投递，`SENT` 为面板已投递；`ACCEPTED` 仅开打流水线受理传输，拒绝/过期/失败记对应值；普通动作返回发送结果 `SENT` 后记 `DONE`，不表示物理完成 |
| `result` | jsonb，daemon 回报的原样结果（含固件拒绝原因，R-PRT-15） |
| `finished_at?` | |

普通动作的 `command.result: sent` 只表示 daemon 已调用一次设备发送成功，落 `result` 并收束为 `DONE`，不表示固件受理或物理执行完成；`ACCEPTED` 仅表示 `job.start` 流水线已受理传输。任务的物理阶段和打印结局只跟随固件事实，只读或技术完成与物理结果分开。未知订单的人工业务处置不写命令结果（Q517、Q522）。

- 不建全设备物理完成等待队列，不因普通动作未完成让停止排队；命令投递由有效期和同 ID 持久去重保障，不用固定延时猜动作已完成。
- 有冲突的受理校验和命令记录必须原子化。跳过零件将已确认和已受理未确认的意图合并检查，防并发绕过申请者不能停止或全跳的边界；意图不是实际跳过状态。
- 停止命令记录用户所见的 `expectedJobId`（有系统任务时）及 `expectedRunIdentity`；所有来源都绑定预期运行，面板受理及 daemon 发送前再次核对，过时拒绝。固件不支持条件停止时不宣称端到端原子保证（Q523）。
- `payload`、结果、审计和幂等响应均不得持久保存打印机访问码或短期摄像头令牌。访问码仅临时转交，daemon 持久保存成功后才 ACK；这种秘密消息不进入普通可靠发件箱 E-CMD，失败需重新提供。摄像头令牌可重新签发（Q534）。

### E-PCK `pickup_codes`

`id`、`order_id`、`code_hash`、`issued_at`、`expires_at`、`revoked_at?`、`redeemed_at?`、`redeemed_by?`。

- 取件码只在签发时返回一次明文；要再看就重新签发，新码作废旧码（R-PCK-04）。
- 同一订单同时最多一个没作废、没核销的码：签发时在同一个事务里作废旧码。
- 码的格式（Q180）：前缀 `PR1-` + 8 位 Crockford Base32（去掉易混字符），按 `PR1-XXXX-XXXX` 显示，二维码里是同一个字符串。
- 二维码由客户端按签发返回的明文生成，内容就是这个码，不是链接，不加签名或加密（防伪靠服务端只认存过哈希的码）（Q476）。

### E-REC `order_records`

订单时间线（R-NTE-01）。只追加（E-GEN-10）。R-PRT-31 的两种订单处置复用 `actor_type`、`actor_id`、`at` 和 `kind` 记录处理人、时间和选择；`job_id` 指向原未知任务，`from_status` 和 `to_status` 记录 S-ORD-T24 或 S-ORD-T25 的实际转换。`kind` 区分“确认已打印”和“重新排队”，不是任务结果。同步写 E-AUD 的动作审计，不另要求原因或质量判断；旧任务晚到结果仅补历史时保留原人工处理记录。

| 列 | 说明 |
| --- | --- |
| `id` | |
| `order_id`、`at` | |
| `node` | process_node，按文档 1 §5.8 的归属表 |
| `kind` | 记录类型，英文点分，如 `order.approved`、`version.withdrawn`、`dispatch.stopped_before_start`、`print.stopped_on_device`、`note.added`、`reprint.declined`、`reprint.decline_revoked`、`parts.skipped`（`data: { partIds }`，actor 是操作员时对申请者只显示角色）；完整清单在代码里，和 i18n 文案一一对应，CI 检查每个 `kind` 都有中英文案（R-NTE-02） |
| `actor_type`、`actor_id?` | |
| `from_status?`、`to_status?` | 状态变化时有 |
| `version_n?`、`job_id?` | |
| `note?` | 备注 |
| `note_visible` | 申请者可见（R-NTE-03，默认值按动作） |
| `data` | jsonb，显示文案要用的参数（后退几位、跳过哪些零件……） |

### E-TL `timelapses`

`id`、`job_id`、`blob_id`、`part`（一次打印可能分成几个文件）、`created_at`。独立按 CFG-FIL-02 保留（R-CAM-04）；模型保留期 0 按无限解释，不作普通数字上限比较；不把录像默认扩大为永久。

## 7. 配置

### E-SET `settings`

| 列 | 说明 |
| --- | --- |
| `section` | 主键，文档 1 §9.1 的分区：`site` `accounts` `orders` `filament` `devices` `notifications` `data`（Q502） |
| `values` | jsonb，这个分区的全部参数，键名是 CFG 编号的英文名（如 `revision.maxCount`） |
| `version` | 按分区保存，每次加 1（Q139） |
| `updated_by`、`updated_at` | |

- 参数的类型、默认值、范围、互相校验写在一份代码里的参数定义表中，和文档 1 §6 一一对应；读取时缺的键用默认值。
- 每次保存记审计，`before` / `after` 是改动的键（F-OPS-06）。
- 外部服务的密钥（SMTP 密码、短信密钥、飞书和外部登录的 Client Secret、人机验证密钥）不进 `values`，单独加密存（主密钥从环境变量读），接口只返回"已设置"；同名环境变量存在时以环境变量为准，界面显示"由环境变量提供"、不能改。数据库连接、主密钥只走环境变量；存储后端的凭据存在 E-STB，规则同上（Q507、Q538，IF-SEC）。

### E-FORM `form_versions`

`id`、`fields jsonb`、`created_by`、`created_at`。每次保存新增一行，当前表单 = 最新一行；订单记住提交时的版本。保存时带上读到的最新版本 ID，不是最新的返回 409（Q139）。

字段结构：`{ id, label, type: "text" | "textarea" | "single" | "multi" | "number", required, options? }`。

### E-CAT `filament_catalog`

| 列 | 说明 |
| --- | --- |
| `id` | |
| `origin` | `MANUAL`（手动添加）/ `PRINTER`（打印机录入，文档 1 R-SUB-16）。只说明来源，两种行的管法完全一样 |
| `model_ids` | text[]，适用的机型；空 = 全部 |
| `type_id` | 耗材型号（E-FTYPE） |
| `colour`（#RRGGBB）、`colour_name?` | 颜色；色名只用于显示，为空时按型号色卡取 |
| `hidden`、`sort`、`note?` | |
| `version` | E-GEN-04 |

`(type_id, colour)` 唯一：手动加一行和已有行重复时返回 409，改已有行的适用机型即可；自动加入按这个键找行（R-SUB-16）。

目录就是这张表，提交校验（R-SUB-06、R-SUB-07）只读这张表的未隐藏行。"已装上 / 需要换料"不存，返回时按开放给申请者的打印机当前料位现算（R-SUB-11、Q499）。不存数量、位置、最后出现时间，以后做库存管理时按 `id` 关联（Q501）。

### E-FTYPE `filament_types`

| 列 | 说明 |
| --- | --- |
| `id` | |
| `brand?`、`material`、`sub_type?` | 品牌为空表示通用耗材；打印机录入时取打印机报的品牌 |
| `nozzle_temp_min?`、`nozzle_temp_max?` | 喷嘴温度范围（℃） |
| `support`、`pairs_with` | 支撑专用耗材，以及它适配的主体材料（text[]，如 `{PLA,PETG}`；非支撑为空）。"支撑"不是子类型。派单映射不检查这两项，用哪卷料由切片决定；留作以后切片使用 |
| `colours` | jsonb，色卡：这个系列出的颜色 `{ colour, colours[], pattern, transparency, names: { 语言: 色名 }, code? }[]`。`colour` 是主色（多色取第一个），`colours` 是全部颜色；`pattern` 为单色 / 渐变 / 多拼色，`transparency` 为不透明 / 半透明 / 完全透明，只分这三档。`code` 是厂商色号，格式与打印机上报的料位色号一致；通用型号一般为空 |
| `origin` | `MANUAL` / `PRINTER` / `BUILTIN`（随版本内置的官方型号，首批为拓竹） |
| `version` | E-GEN-04 |

`(coalesce(brand, ''), material, coalesce(sub_type, ''), support, pairs_with)` 唯一。色卡只给颜色起名，型号本身不含颜色：目录行（E-CAT）和料位各自记录颜色，不另设颜色映射表。色名按型号色卡取：先比厂商色号，再比颜色值（大小写不敏感，忽略透明度）；都对不上为空，界面显示为自定义色。色卡由管理员维护或导入，与打印机品牌无关，各家耗材品牌都按同样方式。

内置型号随版本更新：缺的型号补上，色卡按新版本覆盖；内置型号的色卡不能手动改，温度范围可改。管理员删掉的内置型号不再补回。

打印机换料时先按品牌、材料、子类型找型号，没有就新建，再按型号和颜色找目录行。

可选的耗材由型号表决定，与打印机品牌无关：设置料位耗材时选一个型号和一个颜色，打印机驱动只负责换成本品牌的耗材编号并转换颜色格式（IF-ADP-09）。料位按品牌、材料、子类型匹配到的型号返回为 `typeId`，对不上为空。还有目录行引用的型号不能删。

### E-MODEL `printer_models`

| 列 | 说明 |
| --- | --- |
| `model_id` | 主键，适配器报的机型 ID |
| `note` | text?，备注，给工作人员看 |
| `version` | E-GEN-04 |

第一台这个机型的打印机加入时建行，打印机都删掉后保留。名称、品牌、能装的板型不存，取 daemon `hello` 里适配器的机型描述（IF-ADP-02）。

### E-BED `model_bed_types`

| 列 | 说明 |
| --- | --- |
| `model_id` | 机型（适配器报的机型 ID） |
| `bed_type` | 板型，取切片里的板型名（`curr_bed_type`） |

主键 `(model_id, bed_type)`。管理员在打印机页的机型编辑里勾选，整组替换，只能选适配器声明的板型（IF-ADP-02）（R-SUB-11、Q274）。不记块数、不分装没装上（Q265）。R-SUB-15 和自选板选项（R-SUB-09）按这张表算。v1 没有"板系列"，同一块板能上哪些机型留给以后的资源管理。

## 8. 通知、审计、幂等、归档

### E-NTF `notifications`

`id`、`user_id`、`event`（文档 1 §5.10 的事件，英文名）、`order_id?`、`printer_id?`、`data jsonb`、`created_at`、`read_at?`。站内通知必发（R-NTF-01）。

### E-NDLV `notification_deliveries`

`id`、`notification_id`、`channel`（`EMAIL` / `FEISHU`）、`status`（`PENDING` / `SENT` / `FAILED`）、`attempts`、`last_error?`、`sent_at?`。失败按退避重试，最多 5 次（Q181）。

### E-NPREF `notification_prefs`

`user_id`、`event`、`channel`、`enabled`，主键 `(user_id, event, channel)`。无行时用系统默认（CFG-NTF-01）；“驳回”和“可取件”站内通知不能关闭，管理员默认也不能消除它们。外部渠道按渠道配置。控制台只展示待办、不复制站内通知，新待办外部推送一次（R-NTF-02）。

### E-ANN `announcements`

`id`、`body_md`、`expires_at?`、`created_by`、`created_at`、`updated_at`、`withdrawn_at?`。有效公告 = 没撤下、没过期的最新一条；同一时间最多一条有效（R-ANN-01），发布新的时在同一个事务里把旧的标为撤下。`body_md` 按 R-ANN-03 的子集渲染，服务端不存渲染结果。

### E-ANND `announcement_dismissals`

`user_id`、`announcement_id`、`dismissed_at`，主键 `(user_id, announcement_id)`。关掉时建这一行（R-ANN-04）。

### E-AUD `audit_log`

| 列 | 说明 |
| --- | --- |
| `id` | bigint 自增（审计按插入顺序读，不用 UUID） |
| `at` | |
| `actor_type`、`actor_id?` | |
| `action` | 英文点分，如 `printer.control`、`settings.update` |
| `target_type?`、`target_id?` | |
| `before?`、`after?` | jsonb，不含凭据 |
| `reason?` | |
| `result` | `OK` / `FAILED` / `DENIED` |
| `request_id?`、`ip?`、`user_agent?` | |

只追加、永久保留（INV-06）。拖拽排序只记在这里，不进订单时间线（R-QUE-02）。设备命令的审计在 `after` 里带 `commandId`，和 E-CMD 对上；E-CMD 不另加请求 ID 列（Q568）。登录被锁记 `auth.lockout`（R-ACC-04，Q569）。

### E-SLOG `system_log_entries`

系统日志（[LOG-20](logging.md)）。不是只追加表，不受 E-GEN-10 约束。

| 列 | 说明 |
| --- | --- |
| `id` | |
| `fingerprint` | 唯一；来源 + 错误码或异常类型 + 出错位置的哈希 |
| `level` | `WARN` / `ERROR` |
| `source` | `panel`，或外部服务键（同 E-SVC `service`） |
| `code`、`message` | 最近一次的错误码和说明 |
| `first_seen_at`、`last_seen_at`、`count` | |
| `last_context` | jsonb：最近一次的 `requestId`、`userId`、`printerId`、`daemonId`、`commandId`、`jobId`、`version`、`err { type, message, stack }`；写入前已按 LOG-05 打码 |

最后出现 30 天后删除；超过 1000 行时删 `last_seen_at` 最早的（Q566）。

### E-SVC `service_status`

`service`（主键：`storage:{backendId}`、`smtp`、`sms`、`feishu`、`oidc:{providerId}`、`captcha`）、`last_success_at?`、`last_failure_at?`、`last_failure_code?`、`last_failure_message?`。只有管理员能读，系统设置里显示（[LOG-23](logging.md)，Q577）。说明是完整诊断，不含秘密（INV-07）。

### E-IDEM `idempotency_keys`

`principal`（`user:<id>` 或 `daemon:<id>`）、`method`、`route`（路由模板）、`key`、`request_hash`、`status_code`、`response jsonb`、`created_at`、`expires_at`（24 小时）。主键 `(principal, method, route, key)`；`request_hash` 覆盖具体目标路径（含资源 ID）、语义查询参数、内容类型及请求内容。JSON 规范化，multipart 对文件内容计算哈希并包含全部语义字段，而非只哈希路由模板/JSON。响应不得保存秘密（见 E-CMD）。规则见 API-IDEM。

### E-ARC `archives`

**后续设计，非 v1。** `id`、`by`、`at`、`cancelled_count`、`disposed_count`、`export_blob_id?`。仅后续启用归档时按 R-ARC-02 记录；v1 不写归档标记、不用其限制重打/流转，不依赖此表。

## 9. 数据库迁移

| 编号 | 约定 |
| --- | --- |
| E-MIG-01 | 用 drizzle 生成的 SQL 迁移文件，提交进仓库；不在启动时自动推断 schema（Q145）。 |
| E-MIG-02 | 每个迁移文件第一行注明 `-- phase: expand` 或 `-- phase: contract`（F-OPS-05）。 |
| E-MIG-03 | expand 只加东西：新表、新的可空列或带默认值的列、新索引（`CONCURRENTLY`）、新枚举值。上一版代码在新 schema 上照常能跑。 |
| E-MIG-04 | contract 只删东西或收紧约束，必须和引入它的 expand 至少隔一个已发布版本，并且确认代码里已经没有地方在读写旧列。 |
| E-MIG-05 | 改名 = expand 新列 + 双写 + 回填 + 下一版 contract 旧列；不直接 `RENAME`。 |
| E-MIG-06 | 迁移前按 R-OPS-05 往备份库加一份快照，一致性快照及全部必需对象校验成功、清单写完才继续迁移；只备数据库不算完整成功。回滚 = 装回上一版程序；expand 阶段上一版能直接在新 schema 上跑，不需要反向迁移。 |
| E-MIG-07 | 触发器、检查约束、部分唯一索引（INV-02、INV-04、INV-06）写在迁移里，CI 用真 PostgreSQL 跑迁移和这些约束的测试。 |
| E-MIG-08 | 恢复用命令行（F-OPS-03、R-OPS-05），从备份库选一份快照（或手动导出的单个文件），验证版本、清单和它引用的全部对象哈希；目标数据库与存储后端必须为空，非空即拒绝，不合并；原样恢复 DB、实际对象和必要配置；主密钥指纹不符或未提供时清空 E-SET、E-STB 里加密的凭据并提示重填（Q554）；目标存储后端由新部署提供，不依赖原存储后端。恢复把全部对象写进目标后端并改 E-BLOB 的 `backend_id`，备份里原有的后端行改为 `RETIRED`。启动前作废所有未完成 E-CMD，恢复握手使 daemon 旧的未发开打流水线作废；已发送指令不重放、不自动停止真实运行。打印机先挂离线再对账、不自动开打，未知结局不改成功或失败，显示恢复时间。daemon 程序、私钥、访问码和临时文件不在包内；原地址与已备注册身份仍可用才自动认证重连，地址变化需更新，daemon 丢失或注册晚于快照需重新注册或提供访问码。对象清理按恢复后的引用和保留规则，不触碰外部打印机文件（Q529）。 |

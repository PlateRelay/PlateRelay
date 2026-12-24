# 2.5 · daemon 内部结构

> 属于 [文档 2](README.md)。编号 `DAE-`。对外消息看 [daemon-protocol.md](daemon-protocol.md)（MSG-），适配器接口看 [interfaces.md](interfaces.md)（IF-ADP）；本文只写 daemon 进程内部的分块、持久化、打包和测试。本轮普通任务、稳定运行身份、送达与发送结果、秘密消息隔离、恢复及未知结局订单人工处置流程的 JSON Schema 与生成类型已同步；daemon 实现另行跟进，未实现前不视为已落地。

## 1. 进程模型（DAE-PROC）

| 编号 | 约定 |
| --- | --- |
| DAE-PROC-01 | 一个 daemon 是**一个进程**，asyncio 事件循环（Q250）。 |
| DAE-PROC-02 | 每台分配到的打印机一个受监督的任务（printer worker）。它抛异常只重启它自己，按 MSG-AUTH-06 同样的退避重连，不影响别的打印机。 |
| DAE-PROC-03 | 阻塞的库（pybambu 的 paho 线程、ftplib）放进线程池，每台打印机最多占 2 个线程，回调转回事件循环再处理。 |
| DAE-PROC-04 | 实况转推和截帧用 ffmpeg 子进程（DAE-MED），一个卡死只影响那一路流。 |
| DAE-PROC-05 | 整个进程挂了由外层拉起：Linux 是 systemd，Windows 是 `start.bat`（DAE-PKG-09，可关闭），Docker 是 `restart: unless-stopped`。发送前落盘命令台账（DAE-STO），重启后不重复调用同一命令的设备发送；崩溃窗口内未知是否已发送也不自动重发。 |
| DAE-PROC-06 | 以后真需要更强的隔离（某个驱动泄漏内存），再把 printer worker 改成子进程，IF-ADP 接口不变。v1 不做。 |

## 2. 模块（DAE-MOD）

```
platerelay_daemon/
  link/         和面板的连接
  store/        本机持久化（SQLite）
  printers/     每台打印机一个 worker：业务判断都在这里
  jobs/         job.start 流水线、传文件中停止、结束收尾
  media/        实况转推、JPEG 帧、抓拍调度和上传队列
  discovery/    被动 SSDP
  adapter_api/  适配器接口、标准类型、一致性测试（IF-ADP）
  adapters/
    bambu/      拓竹，内置 pybambu（_vendor/）
    sim/        模拟打印机驱动（DAE-TST-01）
  protocol/     消息模型与消息清单；_generated/ 由 packages/shared/schema/daemon/v1 生成（MSG-SCH-02），不手改
  cli/          run、status、logs、doctor、upgrade
```

仓库中 `daemon/` 是标准 Python 应用：hatchling 构建，`[project.scripts]` 提供 `platerelay` 命令；包的 `__init__` 只做导出；本机目录用 `platformdirs` 解析（DAE-PKG-07 的安装目录优先）。模拟打印机的设备本体 `platerelay_sim` 是同一 uv 工作区中的独立项目 `daemon/sim/`；安装与服务文件在 `daemon/deploy/`。CI 对 daemon 运行 ruff、pyright、import-linter、pytest。

| 编号 | 模块 | 负责 | 对应 |
| --- | --- | --- | --- |
| DAE-MOD-01 | `link` | wss 连接、挑战认证、心跳、重连退避、和面板的时钟差、消息信封、发件箱收发、按 `id` 去重、按 Schema 校验；MSG-HTTP 的下载和上传客户端 | MSG-AUTH、MSG-ENV、MSG-HB、MSG-HTTP、MSG-SCH-03 |
| DAE-MOD-02 | `store` | DAE-STO 的全部内容；所有写入走一个写线程 | MSG-ENV-03、MSG-ENV-04、MSG-JOBREF-02、R-CMD-08 |
| DAE-MOD-03 | `printers` | 拿适配器会话；完整快照按每秒 1 次限流；编 `bootId` 和 `seq`；持久化普通任务 `jobRef`、`source`、稳定 `runIdentity` 绑定，跨重连去重；只依固件事实合成任务阶段与打印结局事件，可确认才判 `beforeStart`；维护 `runSeq`、失去视线时段、`pendingStarts`、托盘 `rfidUid`；按白名单、过期、硬限、预期运行身份及命令台账受理并一次发送；维护标记不停止连接和上报；提供当前状态、持久结束记录和旧启动已作废事实供对账，不替面板人工处置订单 | MSG-SNAPSHOT、MSG-EVT、MSG-CMD-WL、MSG-CMD-TTL、MSG-JOBREF、MSG-RECON、R-JOB-01、R-JOB-04、R-PRT-30、R-PRT-31 |
| DAE-MOD-04 | `jobs` | 同一普通任务内跑下载排队 → 下载 → 核对 → FTPS 上传 → 开打前检查（含 `expectedRunSeq`）→ 持久化发起记录 → 一次发送开打；无须订单关联；处理匹配任务的传输中止、运行身份校验后的停止、重启收尾、系统自有文件清理、结束照片及系统所有权范围内的延时摄影；技术失败不合成固件打印失败 | MSG-CMD-START、F-PRT-10、F-PRT-11、R-CAM-11 |
| DAE-MOD-05 | `media` | 按需拉流转推、JPEG 帧转发、抓拍频率、错峰、单一上传队列 | MSG-MEDIA、MSG-SNAP |
| DAE-MOD-06 | `discovery` | 被动监听，只听不发，汇总后发 `discovery.report` | F-PRT-12、MSG-DISC |
| DAE-MOD-07 | `adapter_api` / `adapters` | 见 DAE-ADP | IF-ADP |

**依赖方向**：`link` ← `printers` / `jobs` / `media` / `discovery` → `adapter_api` ← `adapters`；`store` 被 `link`、`printers`、`jobs` 共用。`adapters` 只能 import `adapter_api`，`adapter_api` 不 import daemon 的其他部分，CI 用 import-linter 检查（Q251）。

## 3. 适配器和核心的分工（DAE-ADP）

| 编号 | 约定 |
| --- | --- |
| DAE-ADP-01 | 适配器放在 daemon 包里，跟 daemon 一起安装、一起发布；v1 不用 entry point（Q251）。版本各自独立：daemon 版本标识发布包；协议版本标识与面板的消息（MSG-SCH）；适配器接口版本是 `adapter_api` 中的常量，适配器声明所需接口版本，不匹配时拒绝加载该适配器；每个适配器另有自身 `version`，经 `hello.adapters` 上报（IF-ADP）。有了第二个品牌或社区驱动，再把 `adapter_api` 拆成独立的包。 |
| DAE-ADP-02 | **适配器只说“打印机现在是什么样”**：协议收发、增量合并、原始状态换算、`ActiveError`、`deviceBoot`、可用的固件运行身份、任务名、文件列表，以及一次开打、停止或控制发送调用。它不认识订单或业务 `jobRef`。设备硬温度限和坐标限由适配器声明，越限必拒绝。能否证明失去视线期间未运行、能否确认迟到开打不会再发生、重复动作及交叉动作如何执行，均需驱动实测，未知就不提供保证。普通动作只报告发送调用结果，不等待物理动作完成。末次终态只有能匹配同一次运行才能补历史；本机跨重启的多任务历史查询尚未证实，不断言不存在，也不以 Studio 云历史或 Farm Manager 软件侧记录代替能力验证。 |
| DAE-ADP-03 | **业务判断在核心 printer worker**：把可用运行信息绑定到普通任务；同一真实运行重连沿用 `jobRef` 和 `runIdentity`，不能仅凭名称或保守 `runSeq` 变化重复建任务。固件明确成功或失败才能合成相应事件；未见活动不等于结束。核心维护 `pendingStarts`、结束记录、`bootId`、`seq`、限流、命令台账和不再开打标记；停止发送前复核用户所见运行身份，但固件无条件停止时不宣称端到端原子停止。外部运行只是 `source = EXTERNAL` 的普通任务，未知文件信息和时间留空。R-PRT-31 的人工选择只改变订单，不由核心合成 `job.finished` 或 `job.failed`（R-JOB-01、R-JOB-04、R-JOB-05、Q516、Q517、Q523）。 |

## 4. 本机持久化（DAE-STO）

| 编号 | 约定 |
| --- | --- |
| DAE-STO-01 | 一个 SQLite 文件，Python 自带的 sqlite3，WAL，`synchronous=FULL`（Q252）。 |
| DAE-STO-02 | 存普通发件箱（MSG-ENV-03）、命令 ID 及非秘密受理和发送结果到过期为止（MSG-ENV-04）、当前 `recoveryGeneration`、任务不再开打标记、带系统传输所有权证据的文件清单、普通任务与稳定运行身份绑定及来源、固件确认跳过事实、已受理未确认跳过意图、结束记录到面板 ACK、结束照片待上传记录到 HTTP `201`、`runSeq`、未结束 `job.start` 的非秘密参数和 `startIssuedAt`、`daemonId`。任务不再开打标记及运行绑定不随短期消息去重记录过期而消失，必须能阻止恢复旧流水线或同一运行重新发送开打。普通发件箱和命令载荷均不得含访问码、短期 HTTP 令牌、摄像头令牌等秘密。 |
| DAE-STO-03 | 原子提交任务结束记录、普通发件箱结束事件、**系统自有**清单文件待删标记与结束照片待上传记录（`jobRef`、拍摄时间、路径、sha256；拍照失败如实记未拍到）。JPEG 提交前先写临时文件、fsync、改名；收到 MSG-HTTP-05 的 `201` 才删照片和待上传记录，结束事件 ACK 不算。命令 ID、冲突校验后的受理记录及必要的不再开打标记在发送前提交；跳过校验同时计入固件确认与已受理未确认意图，不能并发全跳。`startIssuedAt` 在发送开打前提交（DAE-JOB-02），`runSeq` 和新运行绑定在上报前持久化。技术终止照实登记技术原因，不伪造固件事件；未知记录收束只保存 `closed_at`、`closure_reason`、`closure_evidence` 等事实，不合成结束事件或触发结束拍照。历史补账不补拍结束照片，也不因可靠固件结局晚到重放已人工处置订单的开打、扣料或拍照，或干扰新任务；既有照片仅继续原上传重试。运行结束、人工处置和补关联均不改写外部文件所有权。 |
| DAE-STO-04 | 不进 SQLite 或普通发件箱：私钥按 MSG-ENR 单独存；访问码经 MSG-ACCESS 交来后写专用凭据存储（Windows DPAPI，Linux 和 Docker 用 0600 文件），保存成功才 ACK，绝不回显或写日志。HTTP 和摄像头短期令牌只在内存，重连重新签发；含秘密消息不持久化，必要的非秘密消息 ID 和状态可存。快照只在内存留最新一份；抓拍不落盘，结束照片除外（DAE-STO-03、Q534）。 |
| DAE-STO-05 | 不做打印文件缓存：每次面板发起执行都重新下载，用完删本机临时文件（Q388）。外部运行不自动下载打印机文件，补关联订单也不改变这一点。 |

## 5. 传文件排队（DAE-XFER）

| 编号 | 约定 |
| --- | --- |
| DAE-XFER-01 | 从面板下载（多半走公网）和向打印机上传（走局域网）分别限制同时进行的文件数（DAE-CFG），其余是本次普通打印任务的传输排队；一台打印机同时只传一个文件，每个文件只用一条连接。等待重试时让出名额。这不是普通动作等物理完成的长队列，停止不排在普通动作后等待完成。 |
| DAE-XFER-02 | 有效期内受理、命令及流水线记录落盘并进入下载队列后回 `ACCEPTED`，不因排队过期（MSG-CMD-TTL）；CFG-CMD-02 从真正传输开始计，只看连续没有数据的时间。受理不表示已发开打，发送不表示固件执行。 |
| DAE-XFER-03 | 已删除（Q388：没有缓存，不跳过下载）。 |
| DAE-XFER-04 | 进度 `queued` → `download` → `upload` 经 `command.result.data` 上报；传输中断或失败是技术原因，`outcome` 留空，不能产生固件 `job.failed`。 |

## 5A. 开打流程（DAE-JOB）

一条 `job.start` 对应一次已受理的普通执行，包含为本次执行的文件传输；有无订单不改变流程。外部运行在观察时接入同一任务实体，但不倒补下载和上传流水线、不自动控制（R-JOB-01、Q515）。

```
收到并受理（命令 ID 和流水线落盘）
 → 本次传输排队 → 下载 → 上传 → 开打前检查（真实状态、清板、安全、expectedRunSeq、未失去视线、当前控制会话和恢复代次有效）
 → 发起记录（落盘 startIssuedAt，非物理开打时间）
 → 一次发送开打 → job.staged 及发送结果 → 阶段、打印成功失败只看固件
```

| 编号 | 约定 |
| --- | --- |
| DAE-JOB-01 | 未发开打前停止 → daemon 证明的 `STOPPED_BEFORE_START` 技术终止；传输重试耗尽 → `command.result FAILED` / `SEND_FAILED`；开打前检查不通过 → `REJECTED`（`PRINTER_BUSY` / `PRINTER_USED`）。这些都不写固件成功/失败 `outcome`，有关联订单时才按 R-DSP-08 回原位。 |
| DAE-JOB-02 | **发起记录**：检查通过后先提交 `startIssuedAt`，再调用一次开打发送。这是“开打指令可能已发出”的分界，不是物理开始时间，也不保证固件受理。 |
| DAE-JOB-03 | **重启收尾**：逐条检查未结束 `job.start`；无 `startIssuedAt` 则确认未发开打，清理系统自有半成品、持久化不再开打，报 `daemon_restarted` 技术失败，`outcome` 留空，有关联订单回原位。有 `startIssuedAt` 则不重发、不猜结局：同一运行仍在进行则继续观察；先补持久结束记录，再接收能匹配该运行的固件末次终态，已有明确结局不转人工处置；仍缺结局才保持未知待确认结果（MSG-RECON）。收束历史占用及订单人工出口按 DAE-JOB-06，不人工补任务成功、失败或“没开打”（R-JOB-05、R-PRT-31、Q517）。 |
| DAE-JOB-04 | 重启后不自动续传或续打。能否证明失去视线期间未运行仍待实测，不能把未验证能力写成恢复保证。维护不触发重启收尾、不停止已有任务，也不伪造 `connection.down`。 |
| DAE-JOB-05 | 停止绑定用户所见任务与运行。传输中按 `jobRef` 原子记录不再开打并中止；已观察运行则在面板和 daemon 发送前分别核对 `jobRef` 与 `expectedRunIdentity`，目标变化或未知就拒绝，不向其他运行发无目标停止。开打可能已发送而未观察运行时，除非有经验证的明确证据能证明未开打且不会迟到开打，否则结局未知；仅删文件不能提供该保证。固件不支持条件停止时，保留校验后到执行间竞态限制，不宣称原子目标停止（Q523）。 |
| DAE-JOB-06 | **未知旧执行的安全收束**：条件见 R-PRT-31，协议做法见 MSG-RECON-03。daemon 只负责：持久作废仍可能发送开打的旧请求；已发送或可能已发送的开打绝不重放，也不改记为取消或未开打；不生成 `job.finished` 或 `job.failed`，不自动停止另一运行、清板或重发开打（Q517）。 |

## 6. 媒体（DAE-MED）

| 编号 | 约定 |
| --- | --- |
| DAE-MED-01 | H.264 机型：每路正在推的流一个 ffmpeg 子进程，拉 RTSPS，`-c copy` 推 SRT，连不上退回 RTSPS（MSG-MEDIA-02，Q253）。断了由 `media` 重拉。参数列表直接传给子进程，不经过 shell；加 `-nostdin` 和 `-protocol_whitelist`（只放 RTSP/RTSPS/SRT/TCP/TLS/UDP 等需要的）；推流令牌到期或 `camera.close` 后强制结束进程（先 SIGTERM，几秒不退就 SIGKILL）（Q328）。 |
| DAE-MED-02 | 推流期间的截帧（MSG-SNAP-03）在同一个 ffmpeg 里多开一路输出，`-skip_frame nokey` 只解关键帧。 |
| DAE-MED-03 | JPEG 帧机型（P1、A1）不用 ffmpeg，用适配器自己的实现，走 MSG-MEDIA-03。 |
| DAE-MED-04 | 延时摄影不转码（F-PRT-10），不经过 ffmpeg。 |
| DAE-MED-05 | ffmpeg 跟着安装包走，要带 libsrt：Windows 和原生 Linux 用静态构建（如 BtbN），Docker 用发行版的包。每个构建带不带 libsrt 实现时核实，`doctor` 会检查。 |

## 7. 打包与安装（DAE-PKG）

| 编号 | 约定 |
| --- | --- |
| DAE-PKG-01 | 原生安装（Windows、Linux、树莓派）用 CI 预构建的可整体搬动压缩包，每个平台一个：linux-x86_64、linux-aarch64、windows-x86_64。包内含固定版本的独立 Python（python-build-standalone）、按 `uv.lock` 装好依赖的 venv、daemon、ffmpeg，Windows 包另含 `start.bat`；单包约 35–45 MB。安装时只解压，不在现场装依赖。包内 Python 以隔离模式（`-I`）运行，不读系统 Python 的环境变量和 site 目录，与已有 Python 互不影响（F-DMN-07，Q256）。不用系统 Python，也不用 PyInstaller（Windows 杀毒误报、arm64 要单独构建）；Nuitka standalone 留作以后的选项。 |
| DAE-PKG-02 | 运行方式：Linux 是 systemd unit，以专用用户 `platerelay` 运行，日志进 journald。Windows 不注册服务，以当前登录用户运行 `start.bat`（DAE-PKG-09，Q612）；私钥和访问码用 DPAPI 的当前用户范围加密，换一个 Windows 用户就解不开，要重新注册并重填访问码。 |
| DAE-PKG-03 | Docker：基础镜像 `python:3.12-slim`，依赖按同一个 `uv.lock` 装，buildx 出 amd64 和 arm64，发布到 GHCR，每个版本固定 tag，面板给的命令带镜像 digest。非 root 运行，`network_mode: host`（F-DMN-06），`/data` 卷放 SQLite、私钥、下载中的临时文件。面板生成 compose 片段，注册令牌走环境变量 `PLATERELAY_ENROLL_TOKEN`。 |
| DAE-PKG-04 | Docker 只支持 Linux 主机，含树莓派。Windows 和 macOS 的 Docker Desktop 跑在虚拟机里，host 网络和组播到不了局域网，不支持；Windows 一律用原生安装（Q257）。 |
| DAE-PKG-05 | 升级只由人执行（NG-10、F-DMN-07），不做自动更新。原生：执行面板给的升级命令（`platerelay upgrade`）→ 下载新压缩包并核对 sha256 → 解压到 `app.new/` → 用新程序自检 → 有文件传输进行中则拒绝 → 停服务，`app/` 改名为 `app.prev/`，`app.new/` 改名为 `app/` → 启动；启动或自检失败回滚到 `app.prev/`。Windows 上没有服务可停：守护进程还在运行时拒绝升级，提示先关闭它的窗口；替换后运行 `start.bat`。`config/`、`data/` 不随升级替换。Docker 是 `docker compose pull && docker compose up -d`。文档写明不要用 Watchtower 一类自动更新。 |
| DAE-PKG-06 | 下载源：安装脚本（`install.sh`、`install.ps1`）和各平台压缩包按版本发布在同一个下载源上，默认 GitHub 发布页，也可以是项目自己的站点或国内镜像。面板不提供脚本下载，只按"下载源 + daemon 版本"拼出安装或升级命令，所以面板升级和脚本维护互不牵连。下载源不是面板设置：管理员在添加、更换密钥、升级守护进程的弹窗里选平台和下载源（官网 / GitHub / 自定义地址），面板记住上次的选择（Q558）。现场访问 GitHub 不稳时选官网或镜像。完整性：CI 为每个发布文件生成 SHA-256 清单；面板拼出的命令带上脚本和压缩包的 `--sha256`，脚本核对不符即中止，所以换成镜像也不降低校验。不用私钥签名；可选附加 GitHub 免密钥构建来源证明（build provenance attestation）。 |
| DAE-PKG-07 | 安装目录：Linux 默认 `/opt/platerelay`，安装脚本 `--dir` 可改；Windows 默认 `%LOCALAPPDATA%\PlateRelay`（当前用户可写，不需要管理员权限，Q612），安装脚本 `-Dir` 可改；Docker 只挂载数据目录 `/data`（DAE-PKG-03）。原生安装的结构为 `daemon/app/`（程序，升级时整体替换）、`daemon/bin/`、`daemon/config/config.toml`、`daemon/data/`（`daemon.db`、`keys/`、`secrets/`、`spool/`）；面板另在 `panel/`。Linux 上 `data/` 权限 700，`config/` 权限 640，属主为 `platerelay`。daemon 主目录按 `--home` → 环境变量 `PLATERELAY_HOME` → 安装位置的顺序确定。 |
| DAE-PKG-08 | 生产安装包只含 daemon 和内置适配器。模拟打印机设备本体（`platerelay_sim`）、测试和 `tools/printer_mcp` 调试工具不进安装包。 |
| DAE-PKG-09 | Windows 的 `start.bat`（Q612）：安装命令解压、注册后运行它，以后双击运行。守护进程在这个窗口里运行，关闭窗口即停止；注销或重启电脑后，要等用户登录并运行 `start.bat` 才恢复。停止期间打印机上已开始的打印不受影响，恢复后照常对账（MSG-RECON）。<br>**崩溃后自动重启**：默认开，异常退出后等 5 秒再拉起；不需要时把 `start.bat` 开头的 `AUTO_RESTART=1` 改成 `0`。正常停止、配置错误、已有实例在运行这三种退出不拉起，窗口保留并显示原因。<br>**登录后自动启动**：安装时询问，默认不开，也可用参数 `-AutoStart` 指定；做法是在当前用户的"启动"文件夹放快捷方式，删掉快捷方式即关闭。<br>同一个数据目录只允许一个守护进程运行，后启动的直接退出，免得两个进程互相顶掉连接（MSG-AUTH-05）。启动时关闭窗口的"快速编辑"模式，免得误点窗口使进程暂停。`start.bat` 在 `daemon/` 下，升级时不替换，保留用户的修改。 |
| DAE-PKG-10 | Windows 防火墙：守护进程要接收局域网广播才能自动发现打印机、自动更新 IP。首次运行时系统可能询问是否允许，放行需要管理员权限；没有放行时这两项不可用，手动填 IP 添加和控制打印机不受影响。安装脚本不改防火墙，只提示这一点，放行方法写进部署文档。 |

## 8. 排查（DAE-OPS）

| 编号 | 约定 |
| --- | --- |
| DAE-OPS-01 | daemon 本机没有网页，界面就是面板（Q259）。 |
| DAE-OPS-02 | 日志是结构化 JSON：systemd 进 journald，Windows 写滚动文件并显示在 `start.bat` 窗口，Docker 写标准输出。自动打码访问码、令牌、签名（INV-07）；每条带上有关的 `printerId`、`commandId`、`jobRef`。字段名、级别规则和打码规则与面板运行日志一致（[LOG-01–LOG-05](logging.md)）。日志只留在本机，不上传面板（Q567）。 |
| DAE-OPS-03 | `platerelay doctor`：面板能不能连、时钟差、私钥能不能读、ffmpeg 在不在、带不带 libsrt、磁盘剩余、每台打印机 MQTT 和 FTPS 端口通不通。查打印机只做 TCP 连通，不发任何命令。 |
| DAE-OPS-04 | `platerelay status`：只读打开 SQLite，显示是否在运行、面板连接、发件箱积压、公钥指纹、每台打印机的型号、名称、地址和连接状态。 |
| DAE-OPS-05 | `platerelay logs`：把本机保存的 JSON 日志显示成和运行窗口相同的格式，`-f` 持续显示。Windows 读滚动文件，Linux 读 journald；Docker 用 `docker logs`。 |
| DAE-OPS-06 | 命令行遵循 [Command Line Interface Guidelines](https://clig.dev/)，写法见[工程约定](../../conventions.md)。退出码 2 表示要人处理，外层不自动重启：配置有误、密钥被拒、版本过旧、已有一个在运行、注册被拒绝。 |

面板完整备份不包含本机 SQLite、程序、私钥、访问码或临时文件，也不碰打印机存储。恢复后的 `welcome` 带新 `recoveryGeneration`：daemon 先原子记录新代次、作废旧代次未发送命令及尚未发开打的流水线，再完成握手；只清理系统自有临时文件。已有 `startIssuedAt` 的任务不重放，也不自动停止真实运行。开打前须复核当前有效控制会话和代次，控制通道断开不继续发新开打。原面板地址与快照登记身份仍适用且本机私钥/配置保留时才能自动认证重连；地址变更需更新配置文件的 `endpoint`，daemon 丢失或注册晚于快照需重新注册，本机访问码丢失则重填。重连对账稳定运行身份和固件事实，历史未知仍未知，不能恢复旧命令自动开打（MSG-RECON、R-OPS-05）。

## 9. 本机配置（DAE-CFG）

配置目录里的 `config.toml`，只放由 daemon 所在机器和网络决定的参数（Q611）。面板设置里有的参数由面板下发（MSG-CFG），不放这里。

| 参数 | 默认 | 范围 | 说明 |
| --- | --- | --- | --- |
| `endpoint` | 无，必填 | https 地址 | 面板地址 |
| `max_concurrent_panel_downloads` | 3 | 1–100 | 同时从面板下载的文件数 |
| `max_concurrent_printer_uploads` | 8 | 1–100 | 同时向打印机上传的文件数 |
| `retry_delays` | `[5, 15, 45]` | 最多 10 个，每个 0–3600 秒 | 传文件失败后每次重试前等待的秒数，有几个数就重试几次 |
| `log_level` | `info` | `debug` `info` `warn` `error` | 本机日志级别 |

| 编号 | 约定 |
| --- | --- |
| DAE-CFG-01 | 首次注册成功后生成，写入面板地址和其余项的默认值；已有的文件不改动。启动时读取，改了要重启。项名、类型或范围不对就不启动，并指出是哪一项。 |
| DAE-CFG-02 | 令牌、访问码、私钥不进配置文件（INV-07）。协议和实现细节（重连退避、端口、心跳、发件箱上限）不开放配置。 |
| DAE-CFG-03 | 同一个面板换域名：面板的公开地址和 `endpoint` 都改成新地址并重启，`daemonId`、密钥和本机数据沿用。 |
| DAE-CFG-04 | 一个 daemon 只注册到一个面板，v1 不支持换到另一个面板：已注册时，安装命令里的面板地址和 `endpoint` 不同就拒绝，不改动任何文件；要换先卸载并清除本机数据（Q611）。 |

## 10. 测试（DAE-TST）

| 编号 | 约定 |
| --- | --- |
| DAE-TST-01 | `adapters/sim` 是独立驱动，配套独立进程的设备本体 `platerelay_sim`（不进生产安装包）；核心对它无特殊处理。设备本体是一台**模拟打印机**，有完整状态机：收下 start 后走准备、打印、完成，时间可加速；暂停、继续、停止、跳过零件都有反应。脚本可注入：报错、断料、断线、断电重启（`deviceBoot` 变）、开打前失败、固件拒绝、FTPS 传到一半断开（Q260）；第二稿起还要能模拟：断线期间跑了别的任务（测 `runSeq`）、固件自动续料（`filament.refilled`）、RFID 卷和换卷（`rfidUid`）。 |
| DAE-TST-02 | 回放模式：用录下来的真机报文（X2D 等）测拓竹适配器的状态换算（IF-ADP-08、MSG-SCH-04）。 |
| DAE-TST-03 | 假面板：按 JSON Schema 收发消息，daemon 的单元和集成测试对着它跑。 |
| DAE-TST-04 | 崩溃注入设计：命令 ID 写盘后、设备发送前后杀进程，断言不重复发送；结束记录提交后重启应补事件；发起记录前后重启，前者是 `outcome` 留空的技术失败、后者不重发开打且不伪造结局。另覆盖同一运行重连去重、已受理跳过意图并发保护、过时外部运行停止拒绝、访问码保存成功前不 ACK、秘密不进普通发件箱、备份恢复作废未完成命令。未知结局场景应覆盖：旧运行仍在活动、报告不新鲜或仍可能发送开打的旧请求未作废时不释放；明确另一运行，或新鲜空闲且有现场确认时可收束未知历史；已发送的旧开打不重放、不伪造取消，台账确认没有旧待执行请求时不再发停止；订单人工处置不造固件结束事件、不自动清板或开打；晚到可靠固件结局只补旧历史、不回跳订单或重放副作用。上述是待实现测试要求，本轮未运行。 |
| DAE-TST-05 | 面板联调用真 daemon + sim 驱动，可以起多台模拟打印机；面板那边不另写假 daemon，只有一条代码路径。 |
| DAE-TST-06 | 真机上的控制命令只在用户开发驱动、当时明确同意时才验证（项目开发规则）。 |

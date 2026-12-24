# PlateRelay daemon

站在打印机所在的局域网里，主动连面板，替面板和打印机说话。这个目录里有两样东西：

| 包 | 是什么 |
| --- | --- |
| `platerelay_daemon` | daemon 本体 |
| `platerelay_sim` | 一台模拟打印机。它是独立的设备，不 import daemon，也不知道面板协议 |

## daemon 的结构

```
platerelay_daemon/
  link/         和面板的连接：挑战认证、心跳、退避重连、发件箱、文件下载
  store/        本机持久化（SQLite）：发件箱、命令台账、不再开打、文件清单、运行序号、没走完的开打流程
  printers/     每台打印机一个 worker：快照、任务事件的判断、运行序号、命令执行
  jobs/         开打流程：排队 → 下载 → 传到打印机 → 开打前检查 → 发起打印 → 发指令
  adapter_api/  适配器接口和标准类型
  adapters/
    sim/        模拟打印机的驱动
    bambu/      拓竹：目前只有只读的状态换算和只读保护，还没接成完整适配器
  config.py     本机配置文件 config.toml
  paths.py      本机目录的布局
  log.py        日志：终端里一行一条给人看，其余是 JSON
  instance.py   同一个目录只允许运行一个 daemon
  models.py     认得哪些机型：适配器自带的数据叠上本机覆盖文件
  protocol/     从 packages/shared/schema/daemon/v1 生成的消息类型
  cli/          run、status、logs、doctor
```

适配器只回答"这台打印机现在是什么样"并执行动作；哪个任务是系统派的、什么时候算开始和结束，
都在 `printers/` 里比较前后两份状态判断，所有品牌共用。

## 配置文件

配置目录里的 `config.toml`，第一次启动时自动生成。改完重启 daemon 生效；写错项名、类型或范围时不启动，并指出是哪一项。

| 项 | 默认值 | 说明 |
| --- | --- | --- |
| `endpoint` | 无，必填 | 面板地址，第一次注册时自动写入。同一个面板换了域名就改这里，密钥和本机数据照旧；面板的 `PLATERELAY_PUBLIC_ORIGIN` 也要同步改 |
| `max_concurrent_panel_downloads` | `3` | 同时从面板下载几个文件。面板在同一局域网或带宽充足时可以调大 |
| `max_concurrent_printer_uploads` | `8` | 同时往几台打印机上传文件。每台打印机同时只传一个 |
| `retry_delays` | `[5, 15, 45]` | 下载或上传失败后每次重试前等待的秒数，有几个数就重试几次 |
| `log_level` | `"info"` | `debug`、`info`、`warn`、`error` |

面板设置里有的参数（如传输超时、抓拍间隔）由面板下发，不在这里。令牌和访问码也不写进这个文件。

在面板上更换密钥后，在本机重新运行面板给出的命令：生成新密钥、保留本机数据。一台机器只注册到一个面板；
要换到另一个面板，先卸载并清除本机数据。

## 机型数据和本机覆盖文件

每个适配器的机型数据是包里的 `models.json`。要不升级就修正数据或加新机型，在配置目录放一个 `model-overrides.toml`，
按品牌和机型代码写要改的项，重启 daemon 生效：

```toml
[sim.N6]
skipParts = false

[sim.X9]
modelName = "New printer"
bedTypes = ["Cool Plate"]
```

配置目录是 daemon 目录下的 `config/`。新机型没写 `controls` 就不放行任何控制命令；
文件有错就整份不用，并在日志里记错误。两处都没有的机型不受支持：连上后会断开并报离线，不再重连。

## 模拟打印机

它有自己的固件状态（`idle` / `preparing` / `printing` / `paused` / `done` / `failed` / `stopped` …）、
自己的局域网接口（HTTP + WebSocket，连上先给完整状态，之后只推变化的字段）和自己的报错码，
接口说明在 `src/platerelay_sim/server.py` 开头。daemon 像对接真机一样，只通过这套接口工作。

另有一组"现场接口"（`/operator/...`），代表站在机器旁的人和物理世界，驱动不用它：

```bash
# 起两台，机器时间 10 倍速
PYTHONPATH=src uv run python -m platerelay_sim run --count 2 --speed 10

# 扮演现场的人
PYTHONPATH=src uv run python -m platerelay_sim op 7130 starts_local_print        # 在屏幕上直接开打
PYTHONPATH=src uv run python -m platerelay_sim op 7130 filament_runs_out '{"unit":0,"slot":0}'
PYTHONPATH=src uv run python -m platerelay_sim op 7130 loads_filament '{"unit":0,"slot":0}'
PYTHONPATH=src uv run python -m platerelay_sim op 7130 press_pause               # press_resume / press_stop
PYTHONPATH=src uv run python -m platerelay_sim op 7130 raises_alert '{"level":"pause"}'
PYTHONPATH=src uv run python -m platerelay_sim op 7130 unplug_network '{"seconds":20}'
PYTHONPATH=src uv run python -m platerelay_sim op 7130 power_cycle
PYTHONPATH=src uv run python -m platerelay_sim op 7130 fail_next_prepare         # 下一次开打在准备阶段失败
PYTHONPATH=src uv run python -m platerelay_sim op 7130 reject_next_print         # 下一次开打被固件拒绝
PYTHONPATH=src uv run python -m platerelay_sim op 7130 cut_next_upload           # 下一次上传传到一半断开
```

面板里添加模拟打印机时：品牌 `sim`，地址填 `127.0.0.1:7130`，序列号 `SIM-0001`（第二台 `SIM-0002`，依此类推）。
默认不校验访问码；要校验就在启动前设环境变量 `PLATERELAY_SIM_ACCESS_CODE`。

## 安装包和安装脚本

```bash
uv run python deploy/build.py --out dist                          # 三个平台的包、两个安装脚本、SHA256SUMS
uv run python deploy/build.py --out dist --platform linux-x86_64  # 只构建一个平台
```

安装包自带 Python 和依赖，安装时只解压。`install.sh`（Linux）和 `install.ps1`（Windows，兼容 PowerShell 5.1，只能写 ASCII 字符）
负责安装、升级和卸载；构建时把版本号和各个包的 SHA-256 写进脚本，所以一个脚本只安装它自己那个版本。
装好后的 `platerelay upgrade` 下载新版本的脚本，交给它升级；`platerelay uninstall` 由本机留的那份脚本执行。

推送 `v<版本号>` 标签后，CI 构建、在真实的 Windows 和 Linux 机器上装一遍，再生成发布草稿，由人检查后发布。
面板给出的安装命令指向 GitHub 发布页，版本号在 `apps/server/src/daemons/release.ts`，要和 `pyproject.toml` 一致，有测试检查。

## 启动 daemon

```bash
# 第一次：用面板生成的一次性注册令牌
export PLATERELAY_ENROLL_TOKEN=...          # 也可以用 --token
export PLATERELAY_DEV_INSECURE=1            # 只在开发时：允许明文连本机的面板
PYTHONPATH=src uv run python -m platerelay_daemon --home ./.daemon-data run --panel http://localhost:3000

# 之后直接启动，面板地址从配置文件读
PYTHONPATH=src uv run python -m platerelay_daemon --home ./.daemon-data run

# 只读查看；安装后的命令名是 platerelay，如 platerelay status
PYTHONPATH=src uv run python -m platerelay_daemon --home ./.daemon-data status
PYTHONPATH=src uv run python -m platerelay_daemon --home ./.daemon-data doctor
```

| 命令 | 作用 |
| --- | --- |
| `run` | 在当前终端运行；第一次运行时先注册 |
| `status` | 是否在运行、面板连接、公钥指纹、每台打印机的连接状态 |
| `logs` | 看日志，`-f` 持续显示，`-n` 指定行数 |
| `doctor` | 检查面板、本机和打印机端口能否连通。只建立 TCP 连接，不向打印机发送任何内容 |

每个命令都有 `-h`。退出码：`0` 成功；`1` 失败，可以重试；`2` 要人处理，不应自动重启。

环境变量：

| 变量 | 作用 |
| --- | --- |
| `PLATERELAY_HOME` | daemon 目录，等同 `--home` |
| `PLATERELAY_PANEL_URL` | 第一次启动时的面板地址，等同 `run --panel` |
| `PLATERELAY_ENROLL_TOKEN` | 一次性注册令牌，等同 `run --token` |
| `PLATERELAY_DEV_INSECURE` | 设为 `1` 时允许明文连本机的面板，只用于开发 |
| `NO_COLOR` | 设了就不用颜色，等同 `--no-color` |

## 日志

在终端里运行时，每行是 `时间 级别 [来源] 内容 键=值`；输出到 systemd、Docker 或管道时是一行一条 JSON。
Windows 上另写滚动文件 `logs/daemon.log`（每个 10 MB，留 5 个）。
打印机名称是打印机自己设的名称，读到后记在本机；还没读到时用 IP 代替。

## 本机目录

```
config/config.toml            配置
data/daemon.db                本机记录（SQLite）
data/keys/daemon.key          私钥，权限 0600
data/secrets/access-codes.json  打印机访问码
data/spool/                   传输中的临时文件
logs/daemon.log               日志文件，只有 Windows 写
```

访问码由面板交来后只存在这个文件里：Linux 和 Docker 权限 0600，Windows 上每条再用系统数据保护接口（DPAPI，绑定运行 daemon 的账户）加密。不进 SQLite，不进日志；换机器后要在面板重填。

## 测试

```bash
uv run pytest
```

安装脚本的测试用假的 `systemctl` 和一个很小的安装包；找得到 `pwsh` 时也测 `install.ps1`。
`test_install_systemd.py` 和 `test_install_windows.py` 会真的安装到当前电脑，只在 CI 里跑。

集成测试起的是真 daemon、真的模拟打印机进程内实例和一个假面板（`tests/fake_panel.py`，按契约收发、校验签名，没有业务）。

## 还没做

实况和抓拍、结束照片、延时摄影、局域网发现、Docker 镜像、安装包里的 ffmpeg（做实况时再加）、在面板里选择下载源、Windows 上私钥的系统加密、
固件自动续料事件、拓竹的完整适配器（要用户在场、明确同意后才对真机发命令）。

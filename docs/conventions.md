# 工程约定

日志、命令行、环境变量、参数、代码和交互统一按这一页来。每类以一份公开规范为底，这里只写选了什么和本项目自己定的部分；没写到的按对应规范。

| 类别 | 依据 |
| --- | --- |
| 日志 | [OpenTelemetry 日志模型](https://opentelemetry.io/docs/specs/otel/logs/data-model/)（级别）、[RFC 3339](https://datatracker.ietf.org/doc/rfc3339)（时间）、[12-Factor](https://12factor.net/logs)（输出） |
| 命令行 | [clig.dev](https://clig.dev/) |
| 环境变量 | [12-Factor](https://12factor.net/config) |
| 配置文件 | [TOML 1.0](https://toml.io/en/latest) |
| 代码 | [Google TypeScript 规范](https://google.github.io/styleguide/tsguide.html)、[PEP 8](https://peps.python.org/pep-0008/) |
| 接口 | [Zalando RESTful API 规范](https://opensource.zalando.com/restful-api-guidelines/)，细则见 [schema/README](../packages/shared/schema/README.md) |
| 交互 | [尼尔森十大可用性原则](https://www.nngroup.com/articles/ten-usability-heuristics/)、[W3C 组件交互指南](https://www.w3.org/WAI/ARIA/apg/) |

已有代码里不符合的地方逐步改，新代码直接照做。

## 语言

| 内容 | 语言 |
| --- | --- |
| 网页界面 | 中文为默认，文案都放在文案文件里 |
| 终端输出：帮助、提示、报错、安装脚本 | 英文 |
| 日志 | 英文 |
| 配置文件和 `.env.example` 里的注释 | 英文 |
| 代码注释、测试名、提交说明 | 英文 |
| 仓库文档、接口契约里的说明 | 中文 |

- 一句话里不混用两种语言。打印机名称、文件名、厂商报错原文等数据保持原样。
- 守护进程传给面板的失败原因用错误码，网页按错误码显示中文。附带的诊断原文是英文，只给控制台的人在详情里看，不直接当作提示语。

## 日志

- 级别只用 `DEBUG`、`INFO`、`WARN`、`ERROR`。`ERROR` 要人处理，`WARN` 是暂时不可用或重试用尽，`INFO` 是启动、连接等生命周期，`DEBUG` 默认关闭。
- 面板和守护进程的日志都是一行一条 JSON，字段名相同。时间字段是带时区的 RFC 3339，例如 `2026-12-24T21:37:12.345+09:00`。
- 级别看程序自己有没有出问题。打印机自己报的故障（断料、堵头、固件报错）记 `INFO`；守护进程和打印机之间出的问题（连不上、断开、传输失败、驱动出错）才记 `WARN` 或 `ERROR`。
- 守护进程在终端里运行时，窗口显示便于阅读的格式：时间、`[级别]`、打印机名称、内容。启动时列出加载的驱动；连接成功、断开和驱动出错时带上品牌、型号和 IP。

  ```
  2026-12-24 21:37:10 [INFO] Loaded drivers: bambu, sim
  2026-12-24 21:37:12 [INFO] Printer-01: connected (bambu X2D, 192.168.1.104)
  2026-12-24 21:40:03 [INFO] Printer-01: print started
  2026-12-24 21:47:45 [INFO] Printer-01: printer reported an error: filament ran out
  2026-12-24 21:52:30 [WARN] Printer-01: connection lost, retrying (bambu X2D, 192.168.1.104)
  ```

- JSON 日志里，和打印机有关的每条都带打印机 ID 和品牌。
- 持续运行的程序把日志写到标准输出，不自己管理日志文件。例外是 Windows 上的守护进程：没有系统日志可接，由它写滚动文件。
- 密码、访问码、令牌、签名不进日志，按字段名统一打码。
- 代码里不用 `console.log`、`print` 记日志，一律走日志库。命令直接给人看的结果除外。

## 命令行

- 选项用小写加连字符：`--no-color`。每个命令都有 `-h`、`--help`，程序有 `--version`。
- `status` 这类执行完就退出的命令直接显示结果，不带时间和级别。
- 结果写标准输出，报错写标准错误。
- 退出码：`0` 成功；`1` 失败，可以重试；`2` 要人处理，例如参数或配置写错，自动重启的脚本遇到 `2` 就停下。
- 报错写明出了什么问题和下一步怎么做。
- 只在终端里用颜色；设了 `NO_COLOR` 或加了 `--no-color` 就不用。
- 删除数据前要确认。不在终端里运行时直接报错退出，不停在那里等输入。
- 密码和密钥不作为命令行参数。例外是守护进程的注册令牌：只能用一次，而且很快过期。

## 环境变量

- 自己定义的都以 `PLATERELAY_` 开头，大写加下划线。通行的名字保持原样：`NODE_ENV`、`PORT`、`DATABASE_URL`、`NO_COLOR`。
- 同一个名字只有一个含义。面板和守护进程可能装在同一台机器上，各自的目录不能用同一个变量。
- 每个变量都写进对应的 README；面板的还要写进 `.env.example`。
- `NODE_ENV=production` 由正式启动命令、镜像或安装脚本设好，不要求部署的人手动设。
- 只在开发或测试时有效的变量，名字里带 `DEV` 或 `TEST`。

## 参数

- 面板的部署参数用环境变量，运行中能改的放在网页的系统设置里；守护进程的本机参数用 `config.toml`。一个参数只有一个来源。
- `config.toml` 的项名用小写加下划线。
- 同一项有多处来源时，优先级是：命令行选项、环境变量、配置文件、默认值。注册时用的面板地址和令牌除外：注册后以配置文件里的地址为准。
- 项名不认识、类型或范围不对时不启动，并指出是哪一项。
- 新增的时长和大小参数，名字带单位，如 `_SECONDS`、`_MB`。时长一律用秒。

## 代码

| | TypeScript | Python |
| --- | --- | --- |
| 变量、函数 | `lowerCamelCase` | `snake_case` |
| 类、类型 | `UpperCamelCase` | `UpperCamelCase` |
| 常量 | `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` |
| 文件名 | 服务端和共享包用小写加连字符；网页里组件用 `UpperCamelCase.tsx`，其余用 `lowerCamelCase.ts` | `snake_case.py` |
| 自动排版 | Prettier | Ruff |

- 排版交给工具，不靠人记，CI 会检查。和规范不同的只有两处：TypeScript 用双引号，文件名按上表，因为现有代码都是这样。
- 所有文本文件用 UTF-8（不带 BOM）和 LF 换行。`.bat` 用 CRLF。
- Python 读写文本文件时写明 `encoding="utf-8"`。

## 交互

- 布局、文案和交互以设计画布为准，本节只写通用规则。
- 同一件事只用一种说法。请求失败统一写“请稍后重试”，内容已被他人修改时写“请刷新后重试”。
- 不能撤销的操作要弹窗确认，按钮写具体动作，如“删除”，不写“确定”。
- 报错说明原因和下一步；字段的错误显示在字段旁边。
- 所有操作都能用键盘完成；弹窗能用 Esc 关闭，关闭后焦点回到打开它的按钮。

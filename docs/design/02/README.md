# 2 · 数据模型与通信契约

> 设计层文档第 2 份，共 4 份。与 [文档 0](../00-scope-and-principles.md)、[文档 1](../01-business-rules.md) 冲突时以上层为准，并修正本文。
>
> 状态：**第二稿，工作流评审修订**，2026-12-03。改动记录见 git 历史和 PR。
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
- **角色枚举**：`APPLICANT` / `STAFF` / `ADMIN`，说明里分别叫申请者、操作员、管理员。
- **生成与检查目标**：服务端请求校验、前端客户端、Python daemon 类型从 Schema 生成；CI 应检查路由/权限与契约一致。本轮已同步 Schema 与生成物；服务端与 daemon 实现另行跟进，未实现前不视为已落地。

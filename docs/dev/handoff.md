# 交接

临时文档，下面的事做完后删掉。分支 `web/printer-card`（基于 PR #87 的分支 `claude/project-thread-upimsq`）。

两件事互不依赖，各自提交：

- 一、控制台订单详情页（前端）
- 二、daemon 端协议的三项

# 一、控制台订单详情页

## 已完成

- 契约（已提交）：
  - `GET /orders/by-number/{number}`（`getOrderByNumber`）：页面地址用订单编号，看不到一律 404；拿到详情后，其余接口用返回里的 `id`。
  - `POST /orders/{orderId}/notes`（`addOrderNote`）：通用备注，记 `note.added`，归到订单当前所在的流程节点，「用户可见」默认关，权限 `order:view:any`。设计文档 R-NTE-07 已补。
- 共享包：`packages/shared/src/orders/recordKinds.ts`，列出时间线全部记录类型 `kind` 及所属流程节点（按设计文档 1 §5.8 的归属表），每种类型的 `data` 参数写在注释里。
- 文案：`apps/web/src/i18n/order.zh-CN.ts`、`order.en.ts`（`orderDetail.*` 和 `orderRecord.*`）。
  - **注意**：这一份是单独的命名空间 `order`，不登记到 i18next 的全局类型里。放进主翻译会让 key 类型推导超出深度，全项目报 TS2589。
  - 用 `apps/web/src/i18n/order.ts` 的 `useOrderT()` 取文案，key 用 `OrderKey` 校验。
  - 记录文案的 key 是记录类型去掉下划线改驼峰：`queue.moved_back` → `orderRecord.queue.movedBack`。
- mock：`apps/web/src/mock/orderDetail.ts`，按订单状态生成详情、流程节点、时间线记录、关联任务（进度、失败原因、结束照片）、入库信息和可执行操作 `actions`。已接路由：按编号取详情、记录、备注、重打、不重打。
  - 订单 45 改成在 X1C-01 上打印、结果未知。
  - 可覆盖的状态：排队中 38、打印中 41、失败 32、结果未知 45、待取件 39、已驳回 26。
- `components/printer/detail/dialogs.tsx` 导出了 `useSend`、`ErrorLine`、`Field`、`CheckLine`、`TextInput`。`JudgeDialog` 的参数已放宽，订单详情可以直接用它做「处理订单」。
- `pages/console/OrdersPage.tsx` 导出了 `STATUS_TONE` 和 `OrderStatusPill`。

## 待做

按 UI 稿实现，用到的帧：`ConsoleOrderDetailQueued`、`Printing`、`Failed`、`Unknown`、`Ready`、`Rejected`、`Ended`、`NoReprint`（结束订单弹窗）。

1. **路由**：`App.tsx` 里 `/console/orders/:number`（现在落在 `orders/*` 的占位页）。
2. **页面** `pages/console/OrderDetailPage.tsx`：用 `getOrderByNumber` 取详情、`listOrderRecords` 取记录；加载和失败用 `components/ui/states.tsx` 的 `Skeleton`、`LoadFailed`。
   - 页头：返回、「文件名（去掉 .gcode.3mf）· 第 N 盘」、状态胶囊、「#0041 · 头像 申请人 · 时间 提交」。右侧按钮按 `actions` 显示：
     - `dispatchOrder`：打印，打开派单弹窗并选中这张订单；`PrintDialog` 要加一个预选订单的参数；
     - `reprintOrder`：重新打印，**弹确认框，可填备注**（用户定的，UI 稿没画，照「结束订单」弹窗的样式）；
     - `declineReprint`：结束订单，原因必填，「用户可见」默认开；
     - `resolveUnknownOrder`：处理订单，用 `JudgeDialog`。
   - 左栏按状态：
     - 排队：位置、预计等待；
     - 审核：驳回原因；
     - 取件：暂存位、入库时间和人；
     - 打印：打印机行、抓拍或结束照片、进度条；失败时显示报错框，结果未知时显示提示框；
     - 文件：缩略图、文件名、版本和盘号、下载；机型、喷嘴、时长、用量；耗材标签；
     - 申请信息：表单回答、颜色要求、打印板。
   - 右栏：「记录」加「添加备注」按钮（`addOrderNote`，弹窗样式照结束订单），下面是时间线。
3. **时间线组件**（申请者详情以后复用，放 `components/order/`）：
   - 6 个流程节点：已完成是深色实心点；进行中和出问题用订单状态色；未到是空心圈，名字变灰。连接线：已完成之间实线，当前节点往后虚线。
   - 节点状态文字：审核用 `node.label`，其余按订单状态取 `orderDetail.nodeState.*`。
   - 记录按 `record.node` 挂在节点下：时间（HH:mm）、`orderRecord.<kind>` 文案（参数来自 `data` 和 `versionN`），末尾灰字是 `data.printer`、操作人名字或「系统」；有备注的下面加灰色气泡，`noteVisible` 时带「用户可见」标签。

## 待用户确认（做完后一起问）

- UI 稿写「第 1 版 · 第 1 / 2 盘」，契约的 `Plate` 没有文件总盘数。目前只显示「第 1 版 · 第 1 盘」，要不要给契约加总盘数。
- 记录类型清单是照文档自拟的，请用户过一遍。

## 前端检查

- `apps/web`：`pnpm exec tsc --noEmit -p .`、`pnpm exec eslint src`、`pnpm exec vitest run`。
- mock 调试：`VITE_MOCK=1` 启动；页面地址加 `?mockDelay=1500` 看加载状态，加 `?mockFail=1` 看失败状态。

# 二、daemon 端协议

契约（daemon 协议 Schema 在 `packages/shared/schema/daemon/v1/`，pydantic 模型 `daemon/src/platerelay_daemon/protocol/v1.py` 已重新生成）已经定好，daemon 还没实现。规则见设计文档 `docs/design/02/interfaces.md` 里喷嘴、热端、挂架和 `hotend.plan` 的条目，以及 `docs/design/01-business-rules.md` 的热端方案和打印选项规则。

照 Bambu Studio 实现（开源：github.com/bambulab/BambuStudio），要看的文件都在 `src/slic3r/GUI/DeviceCore/`：

- `DevNozzleSystem.cpp`：喷嘴、热端解析；
- `DevNozzleRack.cpp`：挂架状态、读取进度、初始化状态；
- `DevMappingNozzle.cpp`：`get_auto_nozzle_mapping` 的请求和结果；
- `DevPrintOptions.cpp`、`DevConfig.cpp`：打印选项。

## 1. 模拟器喷嘴流量改大写

`daemon/src/platerelay_sim/printer.py` 发出的 `flow` 是小写 `"standard"`，契约枚举是 `STANDARD`、`HIGH`、`TPU_HIGH`、`E3D_HIGH`。查一遍 `adapters/sim/state_map.py`、`printers/worker.py` 里流量的传递，改成契约的值。

## 2. 快照上报挂架、热端、变轨器、打印选项

快照在 `adapters/bambu/driver.py` 的 `snapshot()` 组装，`printers/worker.py` 转成协议报文。快照 Schema 里要补的字段：

- `nozzles[].flow`、`material`：照 Studio 解析热端类型码，第 2 位是流量，第 3–4 位是材质；
- `hotendRack`：AB 热端挂架（H2C），包括：
  - `status`：IDLE / READING / MOVING / ERROR；
  - `reading`：`{current, total}`，READING 时报；
  - `calibrated`：挂架是否已完成初始化；
  - `hotends[]`：挂架各位和工具头上的热端，空位也报；
- `filamentSwitch`：耗材变轨器是否安装、是否就绪；
- `printOptions`：打印机支持的开打前校准项和各自的可选值（auto / on / off）；
- `amsUnits[].extruders`、`trays[].presetId`、`settingId`。

模拟器（`platerelay_sim`、`adapters/sim`）同样补上，H2C 带挂架，方便前端联调。

## 3. `hotend.plan` 命令

命令 Schema 在 `command.schema.json`。daemon 收到后经 MQTT 向打印机发 `get_auto_nozzle_mapping`（**只读请求**），把打印机给的热端方案（各逻辑喷嘴分组用哪个热端）或错误原样回给面板。`job.start` 的耗材映射里每项可带 `hotend`，所选打印选项也要随开打命令发出。模拟器要能回一个方案。

## daemon 检查

- 在 `daemon/` 下：`uv run python -m pytest tests -q -p no:cacheprovider`。场景测试在 Windows 本地有异步超时，以 CI 为准。
- 改了协议 Schema 后：先在 `packages/shared` 跑 `pnpm generate` 和 `pnpm check:contract`，再跑 `daemon/scripts/generate_protocol.sh`（`datamodel-codegen` 调不起来时改用 `python -m datamodel_code_generator`）。

# 约定

- **不能**向真实打印机发打印或任何控制命令，不能通过 FTPS 写打印机存储。云端没有打印机，只用模拟器。
- 凭据不写进代码、配置、日志。
- 代码、注释、提交信息里不出现设计文档编号（R-xxx、CFG-xxx 等）。
- 提交信息结尾带 `Co-Authored-By` 和 `Claude-Session` 两行。
- 回复用户用中文。

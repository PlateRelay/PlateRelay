# 2.2a · 接口和规则对照

> 属于 [文档 2](README.md)。接口契约 [openapi.yaml](../../../packages/shared/schema/openapi.yaml) 在代码目录，不写设计编号。下表的操作 ID、方法和路径与契约一致。

| 操作 ID | 方法和路径 | 相关规则 | 可能触发的状态转换 |
| --- | --- | --- | --- |
| `getAuthMethods` | `GET /auth/methods` | R-ACC-01 |  |
| `setup` | `POST /setup` |  |  |
| `login` | `POST /auth/login` | R-ACC-04、API-RATE-01、API-AUTH-06 |  |
| `logout` | `POST /auth/logout` |  |  |
| `issueCaptcha` | `POST /auth/captcha` |  |  |
| `sendOtp` | `POST /auth/otp` | R-ACC-02、R-ACC-03、API-RATE-02 |  |
| `register` | `POST /auth/register` | R-ACC-01 |  |
| `resetPassword` | `POST /auth/password-reset` | R-ACC-10 |  |
| `oidcStart` | `GET /auth/oidc/{provider}/start` | R-ACC-06 |  |
| `oidcCallback` | `GET /auth/oidc/{provider}/callback` |  |  |
| `getMe` | `GET /me` |  |  |
| `updateMe` | `PATCH /me` |  |  |
| `changePassword` | `PUT /me/password` | R-ACC-06、R-ACC-10 |  |
| `listMyIdentities` | `GET /me/identities` | R-ACC-06、R-ACC-08 |  |
| `unlinkIdentity` | `DELETE /me/identities/{providerId}` | R-ACC-06、R-ACC-07、R-ACC-08 |  |
| `setAvatar` | `PUT /me/avatar` |  |  |
| `getNotificationPrefs` | `GET /me/notification-prefs` | R-NTF-02 |  |
| `setNotificationPrefs` | `PUT /me/notification-prefs` | R-NTF-02 |  |
| `uploadFile` | `POST /files` | R-SUB-01、R-SUB-02、R-SUB-10、R-SUB-13、API-FILE-01 |  |
| `getFileCheck` | `GET /files/{fileId}/check` |  |  |
| `submitOrders` | `POST /orders` | R-SUB-02、R-SUB-05、R-SUB-06、R-SUB-07、R-SUB-08、R-SUB-09、R-ARB-05 | S-ORD-T01 |
| `listOrders` | `GET /orders` |  |  |
| `listMyOrders` | `GET /orders/mine` |  |  |
| `getOrder` | `GET /orders/{orderId}` |  |  |
| `getOrderByNumber` | `GET /orders/by-number/{number}` |  |  |
| `listOrderRecords` | `GET /orders/{orderId}/records` | R-NTE-01、R-NTE-02、R-VIS-07 |  |
| `addDeviceStopNote` | `POST /orders/{orderId}/records` | R-NTE-01、R-NTE-03 |  |
| `addOrderNote` | `POST /orders/{orderId}/notes` | R-NTE-01、R-NTE-03、R-NTE-07 |  |
| `downloadVersionFile` | `GET /orders/{orderId}/versions/{n}/file` | R-FIL-01 |  |
| `getOrderParts` | `GET /orders/{orderId}/parts` | 仅输入版本零件；本次实际零件及跳过状态以 E-JOB 为准（`getJob`） |  |
| `approveOrder` | `POST /orders/{orderId}/approve` | R-REV-01、R-REV-04、R-REV-05 | S-ORD-T02 |
| `rejectOrder` | `POST /orders/{orderId}/reject` | R-REV-02、R-REV-03 | S-ORD-T03、S-ORD-T04 |
| `reviseOrder` | `POST /orders/{orderId}/versions` | R-VER-01、R-VER-02、R-VER-04、R-VER-07、R-VER-08、R-VER-09、R-VER-10、CFG-REV-01 | S-ORD-T06 |
| `withdrawRevision` | `POST /orders/{orderId}/versions/withdraw` | R-VER-05 | S-ORD-T05 |
| `restoreVersion` | `POST /orders/{orderId}/versions/{n}/restore` | R-VER-06、R-VER-07、R-VER-09 | S-ORD-T07 |
| `cancelOrder` | `POST /orders/{orderId}/cancel` | R-CAN-01、R-CAN-02、R-CAN-03、R-CAN-04、R-CAN-05 | S-ORD-T18 |
| `reprintOrder` | `POST /orders/{orderId}/reprint` | R-PRT-09、R-PRT-10、R-PRT-18、R-VER-11 | S-ORD-T15 |
| `declineReprint` | `POST /orders/{orderId}/decline-reprint` | R-PRT-18、F-PRT-07 |  |
| `revokeReprintDecline` | `DELETE /orders/{orderId}/decline-reprint` | R-PRT-19 |  |
| `resolveUnknownOrder` | `POST /orders/{orderId}/resolve-unknown` | R-PRT-31、R-JOB-05、API-CONC-02、API-CONC-04 | S-ORD-T24、S-ORD-T25 |
| `storeOrder` | `POST /orders/{orderId}/store` | R-PCK-01、R-PCK-08、INV-12、API-CONC-02 | S-ORD-T16；匹配时 S-PRN-T25 |
| `disposeOrder` | `POST /orders/{orderId}/dispose` | R-PCK-05 | S-ORD-T21 |
| `issuePickupCode` | `POST /orders/{orderId}/pickup-code` | R-PCK-04、API-RATE-05 |  |
| `listTimelapses` | `GET /orders/{orderId}/timelapses` | R-VIS-06 |  |
| `viewTimelapse` | `GET /orders/{orderId}/timelapses/{timelapseId}` | R-VIS-06、R-CAM-04 |  |
| `getQueue` | `GET /queue` | R-QUE-01、INV-10 |  |
| `reorderQueue` | `POST /queue/reorder` | R-QUE-02 |  |
| `getDispatchSuggestions` | `GET /queue/suggestions` | R-DSP-01 |  |
| `getDispatchOptions` | `GET /printers/{printerId}/dispatch-options` | R-DSP-03、R-DSP-04、R-DSP-05、R-DSP-06、R-DSP-07、R-DSP-09、R-DSP-10、R-DSP-12、R-DSP-15 |  |
| `dispatchOrder` | `POST /printers/{printerId}/dispatch` | R-DSP-02、R-DSP-03、R-DSP-04、R-DSP-06、R-DSP-07、R-DSP-08、R-DSP-09、R-DSP-11、R-DSP-13、R-DSP-15、R-ARB-10、R-JOB-01、R-JOB-02、R-PRT-30；普通打印请求关联订单的分支（Q515） | S-ORD-T08、S-PRN-T20 |
| `printFile` | `POST /printers/{printerId}/print-file` | R-JOB-01、R-JOB-02、R-PRT-30、R-SUB-10、R-FIL-01；普通打印请求无订单的分支 | S-PRN-T20 |
| `listPrinters` | `GET /printers` |  |  |
| `createPrinter` | `POST /printers` | INV-08、INV-09、F-PRT-12 |  |
| `getPrinter` | `GET /printers/{printerId}` | R-VIS-04 |  |
| `updatePrinter` | `PATCH /printers/{printerId}` | INV-09、F-PRT-12、R-PRT-20 |  |
| `deletePrinter` | `DELETE /printers/{printerId}` |  |  |
| `setPrinterOpen` | `PUT /printers/{printerId}/open` |  |  |
| `setTrayGrams` | `PUT /printers/{printerId}/trays/{unit}/{slot}/grams` |  |  |
| `setTrayFilament` | `PUT /printers/{printerId}/trays/{unit}/{slot}/filament` | R-DSP-14、IF-ADP-09 |  |
| `listFilamentTypes` | `GET /filament-types` | E-FTYPE |  |
| `createFilamentType` | `POST /filament-types` | E-FTYPE |  |
| `importFilamentColours` | `POST /filament-types/import` | E-FTYPE |  |
| `updateFilamentType` | `PATCH /filament-types/{typeId}` | E-FTYPE |  |
| `deleteFilamentType` | `DELETE /filament-types/{typeId}` | E-FTYPE |  |
| `setPrinterStar` | `PUT /printers/{printerId}/star` |  |  |
| `setMaintenance` | `PUT /printers/{printerId}/maintenance` | R-PRT-30 |  |
| `clearMaintenance` | `DELETE /printers/{printerId}/maintenance` | R-PRT-30、INV-01 | 无运行任务时 S-PRN-T24 |
| `setPrinterAccessCode` | `PUT /printers/{printerId}/access-code` | MSG-ACCESS |  |
| `stopPrint` | `POST /printers/{printerId}/stop` | R-PRT-04、R-PRT-05、R-CMD-04、R-CMD-05、P-01、API-CONC-02 | 固件事实到达后按 S-ORD-T09 / T13 |
| `resolveError` | `POST /printers/{printerId}/errors/{errorId}/resolve` | R-PRT-14 |  |
| `controlPrinter` | `POST /printers/{printerId}/control` | R-PRT-15、IF-ADP-05、INV-14、R-ARB-07、R-ARB-08、R-DSP-14 |  |
| `refreshPrinter` | `POST /printers/{printerId}/refresh` | R-PRT-12、API-RATE-03 |  |
| `getPrinterStorage` | `GET /printers/{printerId}/storage` | R-PRT-22、F-PRT-11 |  |
| `listPrinterEvents` | `GET /printers/{printerId}/events` | R-PRT-26 |  |
| `releasePrinter` | `POST /printers/{printerId}/release` | R-PRT-27 | 原因全部去掉且无执行时 S-PRN-T24 |
| `confirmBedCleared` | `POST /printers/{printerId}/clear-bed` | R-PCK-02、INV-01、API-CONC-02 | S-PRN-T25 |
| `listPrinterErrors` | `GET /printers/{printerId}/errors` |  |  |
| `putPrinterPresence` | `PUT /printers/{printerId}/presence` | R-VIS-10、API-RT-07 |  |
| `deletePrinterPresence` | `DELETE /printers/{printerId}/presence` | R-VIS-10、API-RT-07 |  |
| `listPrinterJobs` | `GET /printers/{printerId}/jobs` | R-VIS-04、R-CAM-11、R-JOB-01 |  |
| `getJob` | `GET /jobs/{jobId}` | R-JOB-01、R-JOB-06 |  |
| `linkJobOrder` | `POST /jobs/{jobId}/link` | R-JOB-03、R-JOB-04、API-CONC-04 | 按任务已有阶段映射订单 |
| `skipJobParts` | `POST /jobs/{jobId}/skip-parts` | F-SUB-07、R-SKP-01、R-SKP-02、R-SKP-03、R-SKP-06、R-JOB-06、API-CONC-02 |  |
| `closeUnknownJob` | `POST /jobs/{jobId}/close` | R-JOB-05、R-PRT-31 |  |
| `openCameraSession` | `POST /printers/{printerId}/camera/session` | R-CAM-01、R-CAM-02、R-CAM-06、R-CAM-07、API-CAM-01、API-CAM-02 |  |
| `cameraSnapshot` | `GET /printers/{printerId}/camera/snapshot` | R-CAM-02、R-CAM-03、API-CAM-03 |  |
| `listRedemptions` | `GET /pickup/redemptions` |  |  |
| `listStorageSlots` | `GET /pickup/slots` | R-PCK-08、CFG-PCK-03 |  |
| `lookupPickup` | `GET /pickup/{code}` | R-PCK-03 |  |
| `redeemPickup` | `POST /pickup/{code}/redeem` | R-PCK-03、INV-05 | S-ORD-T17 |
| `getOverview` | `GET /overview` | F-UI-01、R-VIS-02、R-VIS-03、R-VIS-04 |  |
| `getResources` | `GET /resources` | R-SUB-11、R-QUE-04、CFG-SUB-04、CFG-SUB-05 |  |
| `getTodo` | `GET /todo` | R-TODO-01、R-TODO-02、R-TODO-03 |  |
| `getCatalog` | `GET /catalog` |  |  |
| `createCatalogRow` | `POST /catalog` | R-SUB-12 |  |
| `updateCatalogRow` | `PATCH /catalog/{rowId}` |  |  |
| `deleteCatalogRow` | `DELETE /catalog/{rowId}` |  |  |
| `listPrinterModels` | `GET /printer-models` | R-SUB-11、IF-ADP-02 |  |
| `updatePrinterModel` | `PATCH /printer-models/{modelId}` | R-SUB-11、E-MODEL |  |
| `listUsers` | `GET /users` |  |  |
| `updateUser` | `PATCH /users/{userId}` | INV-13、API-AUTH-04、R-ACC-05 |  |
| `listInvites` | `GET /invites` |  |  |
| `createInvite` | `POST /invites` |  |  |
| `revokeInvite` | `DELETE /invites/{inviteId}` |  |  |
| `listDaemons` | `GET /daemons` |  |  |
| `createEnrollment` | `POST /daemons/enrollments` | F-DMN-01 |  |
| `updateDaemon` | `PATCH /daemons/{daemonId}` |  |  |
| `deleteDaemon` | `DELETE /daemons/{daemonId}` | R-OPS-04 |  |
| `rekeyDaemon` | `POST /daemons/{daemonId}/rekey` | R-OPS-04 |  |
| `listDiscovered` | `GET /daemons/{daemonId}/discovered` | F-PRT-12 |  |
| `getForm` | `GET /form` |  |  |
| `saveForm` | `PUT /form` |  |  |
| `getPublicSettings` | `GET /settings/public` |  |  |
| `getSettings` | `GET /settings` |  |  |
| `saveSettingsSection` | `PUT /settings/{section}` | F-OPS-06、P-04、R-QUE-06 |  |
| `getStorageUsage` | `GET /settings/data/storage` | IF-STO |  |
| `testNotificationEvent` | `POST /settings/notifications/events/{event}/test` | IF-NTF、F-NTF-01 |  |
| `uploadSettingsImage` | `POST /settings/images` | F-OPS-06 |  |
| `listBackups` | `GET /backups` | R-OPS-05 |  |
| `createBackup` | `POST /backups` | R-OPS-05、F-OPS-03 |  |
| `downloadBackup` | `GET /backups/{backupId}/file` | R-OPS-05 |  |
| `listAudit` | `GET /audit` |  |  |
| `listSystemLogs` | `GET /system-logs` | LOG-20、LOG-21、LOG-22 |  |
| `listServiceStatus` | `GET /settings/services` | LOG-23 |  |
| `testService` | `POST /settings/services/{service}/test` | LOG-23 |  |
| `healthCheck` | `GET /healthz` | API-DEPLOY-06 |  |
| `listNotifications` | `GET /notifications` |  |  |
| `markNotificationsRead` | `POST /notifications/read` |  |  |
| `getAnnouncement` | `GET /announcement` | R-ANN-02、R-TXT-01 |  |
| `publishAnnouncement` | `POST /announcement` | R-ANN-01、R-ANN-03、R-ANN-05 |  |
| `updateAnnouncement` | `PATCH /announcement/{announcementId}` | R-ANN-04、R-ANN-05 |  |
| `withdrawAnnouncement` | `DELETE /announcement/{announcementId}` | R-ANN-01、R-ANN-04 |  |
| `dismissAnnouncement` | `PUT /announcement/{announcementId}/dismiss` | R-ANN-04 |  |
| `stream` | `GET /stream` | API-RT-01、API-RT-04、API-RT-06 |  |

## 本轮变更

- 已删除：`reconcileOrder`、`printOrderOffline`、`failOrderOnStore`、`takeOverPrinter`、`endTakeover`、`enterMaintenance`、`exitMaintenance`、订单级 `skipParts`、`archivePeriod`。新操作不是它们的兼容别名；旧 `reconcileOrder.outcome` 的人工任务结局语义不得以任何操作重新引入（Q516、Q517）。
- `releasePrinter` 不再接受人工 `outcome`，仅按真实异常与运行事实处理（R-PRT-27、R-JOB-05）。
- 维护为独立标记（`setMaintenance`、`clearMaintenance`），不产生 `ATTENTION` 或 `OFFLINE`（R-PRT-30）。
- `resolveUnknownOrder`：`order:dispatch`。按 R-PRT-31 确认旧执行不会继续、仍可能开打的旧待执行请求及流水线已持久作废、已发送开打不重放后，“确认已打印”（S-ORD-T24）或“重新排队”（S-ORD-T25）。无待执行请求时核实台账即可，不再发停止。只变更订单，记录处理人、时间、动作；原任务 `outcome` 为空；不要求额外原因；不发停止、开打或清板命令。晚到的同次固件结果只补原任务历史，不推动已处置订单、当前打印机或新任务（Q517）。
- `closeUnknownJob`：`printer:operate`。按 R-JOB-05 收束未知跟踪，条件同 R-PRT-31，不变更订单。
- 统一打印请求（`dispatchOrder`、`printFile`）、任务视图与补关联（`getJob`、`linkJobOrder`）、任务级跳过零件（`skipJobParts`）、排序政策切换（`saveSettingsSection` 的 `queue_not_empty`）、备份快照与导出（`listBackups`、`createBackup`、`downloadBackup`）已编码；恢复仅经命令行，不设接口。
- `reprintOrder`、`dispatchOrder`、`storeOrder`、`confirmBedCleared`、`stopPrint` 已按本轮状态范围、任务与运行身份、维护例外、结果来源和安全校验更新。
- R-ARC-01、R-ARC-02、R-ARB-01、R-ARB-02 保留为后续归档设计，不作为任何 v1 流转、重打、验收或备份恢复前提（Q531）。
- SSE 保留详情在场提示，`command.updated` 仅推送发起会话；访问码转交与短期媒体令牌不持久化为普通命令或幂等响应（Q525、Q534）。幂等内容指纹按 API-IDEM-04；邮件验证码配置按 CFG-ACC-03，属设置定义，不在 OpenAPI 中逐项列出。

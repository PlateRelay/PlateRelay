// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

export interface paths {
    "/auth/methods": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 可用的注册和登录方式 */
        get: operations["getAuthMethods"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 初始化向导：创建第一个管理员
         * @description 只在系统里还没有用户时可用，之后返回 404。
         */
        post: operations["setup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 用户名密码登录
         * @description 成功时设置会话 Cookie。
         */
        post: operations["login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 退出登录 */
        post: operations["logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/captcha": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 领一个人机验证挑战
         * @description 默认是内置的工作量证明；管理员选了外部提供商而它连不上时，这次改发内置挑战。一个挑战只能验一次，5 分钟过期。
         */
        post: operations["issueCaptcha"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/otp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 发送短信或邮件验证码
         * @description 短信一律要 captcha；邮件按「发邮件验证码前的人机验证」设置，需要而没带时返回 422 CAPTCHA_REQUIRED。
         */
        post: operations["sendOtp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 注册 */
        post: operations["register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/password-reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 用邮箱验证码重置密码
         * @description 先用 sendOtp（purpose = RESET_PASSWORD，channel = EMAIL）发码。验证码对了就设新密码并直接登录，这个用户其他的会话全部作废。邮箱不存在和验证码不对一样返回 422 OTP_INVALID，不暴露邮箱是否注册过。
         */
        post: operations["resetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/oidc/{provider}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 跳转到外部登录
         * @description mode = LINK 时是给已登录的账户绑定这个提供方，要有会话；同一个外部账户已经绑在别的账户上时回调跳回界面并带上错误 IDENTITY_TAKEN。
         */
        get: operations["oidcStart"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/oidc/{provider}/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 外部登录回调 */
        get: operations["oidcCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 当前用户和权限 */
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** 改显示名、界面语言 */
        patch: operations["updateMe"];
        trace?: never;
    };
    "/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 改密码或设置密码
         * @description 已有密码的要带 current 并核对；只用外部登录、还没设过密码的不带 current，直接设置。成功后这个账户在其他设备上的登录全部失效，当前设备保持登录。连续输错 current 会要求等待，返回 429 RATE_LIMITED。
         */
        put: operations["changePassword"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** 换头像 */
        put: operations["setAvatar"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/identities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 登录方式：密码和已绑定的外部账户
         * @description 列出所有启用的提供方，没绑的 identity 为 null。绑定走 oidcStart（mode = link）。
         */
        get: operations["listMyIdentities"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/identities/{providerId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 解绑外部账户
         * @description 这是账户剩下的唯一登录方式（没设密码、也没绑别的提供方）时返回 409 LAST_LOGIN_METHOD；管理员要求必须绑定这个提供方时返回 409 BINDING_REQUIRED。记审计。
         */
        delete: operations["unlinkIdentity"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/notification-prefs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 个人通知设置 */
        get: operations["getNotificationPrefs"];
        /** 保存个人通知设置 */
        put: operations["setNotificationPrefs"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/files": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 上传 .gcode.3mf
         * @description 返回时校验通常还没完成，等 file.checked 推送或轮询。大小上限见 getPublicSettings 的 uploadLimits.modelFileBytes，超限返回 413 PAYLOAD_TOO_LARGE。这个人手上没提交的文件达到设置的个数（默认从第 3 个起；校验被拒的和已提交的不算）时要带 captcha（先调 issueCaptcha），没带返回 422 CAPTCHA_REQUIRED，和登录一样。没提交的文件过了设置的保留时间（默认 2 小时）自动删除，没有删除接口。
         */
        post: operations["uploadFile"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/files/{fileId}/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 解析和校验结果
         * @description 只能查自己上传的。
         */
        get: operations["getFileCheck"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 全部订单（订单管理）
         * @description 按提交时间倒序，按页码分页。counts 是各进行中状态的订单数，不受筛选影响。
         */
        get: operations["listOrders"];
        put?: never;
        /**
         * 提交：每盘一个订单
         * @description 多盘一次提交，超过排队上限整次拒绝。表单版本不是最新时返回 409 VERSION_CONFLICT。
         */
        post: operations["submitOrders"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 我的订单
         * @description 按提交时间倒序。
         */
        get: operations["listMyOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 订单详情
         * @description 本人或 order:view:any；看不到返回 404。
         */
        get: operations["getOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/by-number/{number}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 按编号取订单详情
         * @description 编号是给人看的订单号。本人或 order:view:any；看不到返回 404。
         */
        get: operations["getOrderByNumber"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 添加备注
         * @description 记一条 note.added，归到订单当前所在的流程节点。noteVisible = false 的备注申请者看不到。
         */
        post: operations["addOrderNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 订单时间线记录
         * @description 按时间正序。申请者只收到申请者可见的备注。
         */
        get: operations["listOrderRecords"];
        put?: never;
        /**
         * 给"在设备端停止"补一条备注
         * @description 只能指向 kind=print.stopped_on_device 的记录。记录只追加，所以备注是一条新记录 note.added，data.refRecordId 指向原记录，归在"打印"节点下。
         */
        post: operations["addDeviceStopNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/versions/{n}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 下载某个版本的文件 */
        get: operations["downloadVersionFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/parts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 零件列表和图（跳过零件用） */
        get: operations["getOrderParts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 审核通过
         * @description versionId 是审核人看到的那个待审版本，防止审了一个版本却通过了另一个。
         */
        post: operations["approveOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 驳回（新提交或修改） */
        post: operations["rejectOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 修改文件（上传新版本）
         * @description 只限本人。第一次审核前是替换；已派单返回 422 ORDER_DISPATCHED，开始打印及之后返回 422 ORDER_STARTED；次数用完返回 422 REVISION_LIMIT_REACHED。
         */
        post: operations["reviseOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/versions/withdraw": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 撤回修改
         * @description 只限本人。
         */
        post: operations["withdrawRevision"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/versions/{n}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 恢复旧版本
         * @description 只限本人。
         */
        post: operations["restoreVersion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 取消订单
         * @description 只有待审核、排队中能取消。已派单返回 422 ORDER_DISPATCHED（请操作员先停止）；打印中、失败、打印完成的单返回 422 ORDER_STARTED。
         */
        post: operations["cancelOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/reprint": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 重打
         * @description 订单 FAILED / PRINTED → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间。下次打印建立新任务；原任务不变。不检查提交上限；不变更打印机清板状态。
         *     前置条件：订单最近一个任务为 ENDED；PRINTED 订单未入库；文件未过期；订单未标记不重打。
         *     错误：409 STATE_CONFLICT（任务未 ENDED）；410 FILE_EXPIRED；422 REPRINT_NOT_ALLOWED（params.reason = DECLINED，与申请者账户状态无关）。
         */
        post: operations["reprintOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/decline-reprint": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 不重打，请申请者重新提交
         * @description 只用于申请者模型本身的问题。订单仍是失败，记下不重打，重打按钮隐藏，移出操作员待办，通知申请者并带原因。时间线记 reprint.declined，挂在打印节点下，原因默认申请者可见。已经标过返回 409 STATE_CONFLICT。
         */
        post: operations["declineReprint"];
        /**
         * 撤销不重打
         * @description 只有管理员。清掉不重打标记，重打按钮恢复，订单回操作员待办；时间线记 reprint.decline_revoked，记审计。没标过返回 409 STATE_CONFLICT。
         */
        delete: operations["revokeReprintDecline"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/resolve-unknown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 处置结局未知的订单
         * @description 处置关联任务结局未知的订单。仅变更订单状态；任务 outcome 保持 null；不下发设备命令。
         *     动作：
         *     - CONFIRM_PRINTED：订单 DISPATCHED / PRINTING → PRINTED。
         *     - REQUEUE：订单 DISPATCHED / PRINTING → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间；下次打印建立新任务。
         *     不变更：打印机清板状态、其他运行；派单安全要求不变。
         *     前置条件（同一事务内核对订单、任务、打印机）：
         *     - 打印机有新鲜报告，且报告另一运行；或报告空闲且 siteConfirmed = true。
         *     - 该任务的待执行开打请求均已作废；已发送的开打不重放。
         *     - 订单未经处置。
         *     错误（409）：
         *     - JOB_MISMATCH：关联任务不是 expectedJobId，或该任务已有 outcome。
         *     - STILL_RUNNING：固件报告该运行处于 PREPARING / PRINTING / PAUSED。
         *     - STATUS_UNCLEAR：无新鲜报告。
         *     - SITE_CONFIRMATION_REQUIRED：报告空闲且 siteConfirmed ≠ true。
         *     - PENDING_START_NOT_VOIDED：存在未作废的待执行开打请求。
         *     - STATE_CONFLICT：订单已处置。
         *     副作用：任务未收束时收束为 ENDED（closure.reason = NO_LONGER_CURRENT），outcome、endedAt 保持 null；订单时间线与审计记录处置人、时间、动作、任务。此后到达的同一运行固件结局仅写入任务，不变更订单、打印机状态，不重放开打、扣料、拍照。
         */
        post: operations["resolveUnknownOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/store": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 铲件入库
         * @description 订单 PRINTED → READY。登记格位、入库照片、清板确认；不评判成品质量；不变更任务结果。
         *     打印机联动：expectedJobId 为打印机当前 CLEARING_REQUIRED 对象时，同一事务内打印机 → AVAILABLE；否则打印机状态、异常原因、维护标记均不变。
         *     错误：422 SLOT_UNKNOWN（格位不在布局内）；409 SLOT_OCCUPIED（格位已有 READY 订单）。
         */
        post: operations["storeOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/dispose": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 标为已处置
         * @description 超期未取的待取件订单由管理员标为已处置，必须填原因。
         */
        post: operations["disposeOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/pickup-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 签发取件码
         * @description 只限本人。新码作废旧码。
         */
        post: operations["issuePickupCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/timelapses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 延时摄影列表
         * @description 本人、操作员、管理员。
         */
        get: operations["listTimelapses"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{orderId}/timelapses/{timelapseId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 看延时摄影 */
        get: operations["viewTimelapse"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/queue": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 完整队列（含冻结的）
         * @description 按排序值升序，不分页。申请者看自己的排位用 /orders/mine。
         */
        get: operations["getQueue"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/queue/reorder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 拖拽调整顺序
         * @description afterOrderId 为 null 表示放到队首。不填备注，只记审计。
         */
        post: operations["reorderQueue"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/queue/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 派单建议 */
        get: operations["getDispatchSuggestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/dispatch-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 某单或某个文件派到某台的可行性和映射建议
         * @description orderId 与 fileId 二选一。orderId：使用订单当前通过版本及其盘。fileId：已完成校验的上传文件，plate 指定盘，用于不关联订单的打印。
         *     维护中的打印机正常返回，maintenance = true。
         *     错误：409 PRINTER_NOT_AVAILABLE（打印机非 AVAILABLE 或已停用；params.state、params.reasons）。
         */
        get: operations["getDispatchOptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/dispatch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 派单（关联订单的打印请求）
         * @description 以订单当前通过版本及其盘发起打印请求。受理时建立任务（source = PANEL）并关联订单；任务包含本次文件传输。订单 QUEUED → DISPATCHED。
         *     校验：映射、安全限值、当前占用、清板。maintenanceConfirmed 仅豁免维护标记，不豁免异常原因、占用、清板、安全校验。
         *     printOptions 只对这一次生效；带了打印机不支持的项返回 422 VALIDATION_FAILED。延时摄影不在请求里，按系统设置开打。
         *     错误：422（映射有 BLOCK 项；有 WARN 项未填原因）；409 PRINTER_NOT_AVAILABLE（params.state、params.reasons）；409 PRINTER_IN_MAINTENANCE（打印机在维护中且 maintenanceConfirmed ≠ true）。
         *     响应 jobId 为新任务。
         */
        post: operations["dispatchOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/print-file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 不关联订单直接打印上传的文件
         * @description 以上传文件（uploadFile）的指定盘发起打印请求，不关联订单。受理时建立任务（source = PANEL，order = null）；任务包含本次文件传输。
         *     校验与维护豁免同 dispatchOrder。
         *     任务结束后打印机仅需清板（confirmBedCleared），不经入库。任务可经 linkJobOrder 关联订单。文件按任务保留期保留，不按临时上传期清理。
         *     错误：409 FILE_NOT_READY（校验未完成）；422 FILE_REJECTED（校验拒收）；其余同 dispatchOrder。
         */
        post: operations["printFile"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 打印机列表（带详情） */
        get: operations["listPrinters"];
        put?: never;
        /**
         * 添加打印机
         * @description 新加的默认不开放给申请者。序列号对上一台原守护进程已删除的打印机时，重新绑定到这个 daemon，保留原来的 ID 和记录。访问码交给 daemon 并确认后才返回；daemon 不在线返回 409 PRINTER_UNREACHABLE。发现列表里标了不支持的机型（supported=false）返回 422 MODEL_NOT_SUPPORTED；手动填 IP 添加的，连上后才知道机型，不支持时打印机离线，原因是 UNSUPPORTED_MODEL。
         */
        post: operations["createPrinter"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 打印机详情 */
        get: operations["getPrinter"];
        put?: never;
        post?: never;
        /**
         * 删除打印机
         * @description 只能删从没派过单的；派过单的返回 422。
         */
        delete: operations["deletePrinter"];
        options?: never;
        head?: never;
        /**
         * 编辑打印机
         * @description 不能在这里换 daemon：打印机归属只由面板记录，只有原 daemon 删除后，才能在另一个 daemon 上用 createPrinter 重新绑定，daemon 之间不交互。disabled=true 停用、false 重新启用：只在可用或异常且没有当前任务时能停用，否则 409 STATE_CONFLICT；停用时挂 OFFLINE，重新启用后按对账走，必经待清板；停用后概况页和派单都不显示，记录保留。
         */
        patch: operations["updatePrinter"];
        trace?: never;
    };
    "/printers/{printerId}/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** 开放给申请者 */
        put: operations["setPrinterOpen"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/trays/{unit}/{slot}/grams": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 改料位剩余克数
         * @description 人改过即去掉"待确认"；记审计，不写回打印机。RFID 卷也可以改
         */
        put: operations["setTrayGrams"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/trays/{unit}/{slot}/filament": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 设置料位耗材
         * @description 把料位设成一个耗材型号和一个颜色。面板把型号展开为品牌、材料、子类型和喷嘴温度范围，连同颜色经 daemon 写给打印机；由打印机驱动换成本品牌的耗材编号，对不上时用该材料的通用预设。颜色原样下发，格式由驱动转换。
         *     是设定值命令：只追踪送达和发送，料位显示以打印机之后的上报为准。不改面板记的克数。
         *     错误：409 STATE_CONFLICT（RFID 料位、空料位，或打印中正在使用的料位）；404 NOT_FOUND（料位或型号不存在）；409 PRINTER_UNREACHABLE。
         */
        put: operations["setTrayFilament"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/star": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** 概况页置顶 */
        put: operations["setPrinterStar"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/maintenance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 挂上维护标记
         * @description 设置维护标记。维护标记独立于打印机状态和异常原因。
         *     不影响：设备连接、状态上报、摄像头、控制、当前任务；不产生告警。
         *     影响：打印机不进入公共推荐和派单建议；派单与 printFile 须 maintenanceConfirmed = true。
         *     已设置时更新 reason。写审计。
         */
        put: operations["setMaintenance"];
        post?: never;
        /**
         * 去掉维护标记
         * @description 清除维护标记。仅由本接口清除；任务结束与入库不清除。
         *     结果：打印机无运行中任务且无异常原因时 → CLEARING_REQUIRED；其他情况状态不变。写审计。
         *     错误：409 STATE_CONFLICT（未设置维护标记）。
         */
        delete: operations["clearMaintenance"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/access-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 重填访问码
         * @description 面板经 daemon 的已认证连接转交访问码，daemon 加密存在本机并确认后返回；面板不落库、不进日志，审计只记「访问码已更新」。daemon 不在线返回 409 PRINTER_UNREACHABLE。
         */
        put: operations["setPrinterAccessCode"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 停止打印
         * @description 停止指定任务。须带 reason；客户端须二次确认。适用阶段：TRANSFERRING、PREPARING、PRINTING、PAUSED；适用所有 source；不受维护标记限制。不排在其他命令之后。
         *     目标核对：面板锁行后核对 expectedJobId、expectedRunIdentity；daemon 发送前再次核对。不一致时返回 409 JOB_MISMATCH（或命令结果 REJECTED / RUN_MISMATCH）。不发送无目标停止。
         *     结果：
         *     - 未发送开打：daemon 中止传输并持久化不再开打；任务 outcome = STOPPED_BEFORE_START；关联订单 → QUEUED（原排序值）。
         *     - 已发送开打：以固件取消事实为准；关联订单 → FAILED。
         *     命令发送成功不表示设备已停止；同一运行仍被报告时可再次请求。固件仅支持无条件停止时，核对与执行之间不保证原子。
         */
        post: operations["stopPrint"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/errors/{errorId}/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 处理报错
         * @description 对报错执行一个标准动作。每条报错仅受理第一个动作，其后返回 409 STATE_CONFLICT。
         *     requiresOnSite = true 的动作须 onSiteConfirmed = true。
         *     destructive = true 的动作须带 expectedJobId、expectedRunIdentity，核对规则同 stopPrint；不一致返回 409 JOB_MISMATCH。
         */
        post: operations["resolveError"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/control": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 设备控制 */
        post: operations["controlPrinter"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 刷新机器状态（只读） */
        post: operations["refreshPrinter"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/storage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 打印机存储（只读）
         * @description 面板向 daemon 发一次 storage.list，等结果（最多 10 秒）再返回。daemon 不在线或超时返回 503。只读，没有删除和下载。
         */
        get: operations["getPrinterStorage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/release": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 解除异常
         * @description 解除可人工解除的异常原因：SEND_FAILED；无待处理暂停类报错时的 ERROR。
         *     不可解除：OFFLINE、固件仍在报告的报错、JUDGE（经 closeUnknownJob / resolveUnknownOrder 处理）。
         *     不变更：任务阶段与结果、维护标记。
         *     结果：无剩余异常原因且无运行中任务时 → CLEARING_REQUIRED。写审计。
         *     错误：409 STATE_CONFLICT（打印机在线且最新报告为运行中）。打印机 OFFLINE 时不依据离线前报告判断。
         */
        post: operations["releasePrinter"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 打印机事件日志
         * @description 最新的在前，游标分页。只读。
         */
        get: operations["listPrinterEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/clear-bed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 确认清板
         * @description 打印机 CLEARING_REQUIRED → AVAILABLE。expectedJobId 为打印机当前待清板任务；无对应任务（清除维护、重连后）时为 null。维护标记不变。
         *     错误：409 JOB_MISMATCH（expectedJobId 不是当前待清板对象）；422 ORDER_NOT_STORED（该任务的关联订单为 PRINTED，须经 storeOrder）。
         */
        post: operations["confirmBedCleared"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/errors": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 报错历史 */
        get: operations["listPrinterErrors"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/presence": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 打印机详情页在场心跳
         * @description 详情页打开时每 20 秒调一次，45 秒没续上就算离开。只在内存里记，不进数据库。只是提示，不挡任何操作。
         */
        put: operations["putPrinterPresence"];
        post?: never;
        /** 离开打印机详情页 */
        delete: operations["deletePrinterPresence"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 打印机的打印记录
         * @description 打印机详情里的"打印记录"：这台打印机的全部任务（面板发起的、外部来源的、有没有关联订单都算），最新观察到的在前（按 observedAt 倒序），游标翻页。跨打印机的列表见 listJobs。不伪造订单号和申请者。
         */
        get: operations["listPrinterJobs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/camera/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 申请看实况
         * @description 没登录的访客要「概况页公开」和「访客可看实况」两个设置都开，否则 401。拿不到返回 409 STREAM_UNAVAILABLE，到上限返回 409 CAMERA_LIMIT，前端改看抓拍。
         */
        post: operations["openCameraSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printers/{printerId}/camera/snapshot": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 最新一张抓拍 */
        get: operations["cameraSnapshot"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 全部打印记录
         * @description 控制台「打印记录」：所有打印机的全部任务（面板发起的、外部来源的、有没有关联订单都算），按 observedAt 倒序，按页码分页。
         */
        get: operations["listJobs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{jobId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 任务详情
         * @description 任务完整记录。所有 source 共用；未知的订单、版本、文件、物理时间为 null。
         */
        get: operations["getJob"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{jobId}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 下载任务用的文件
         * @description 本次任务实际下发的文件。外部任务没有文件时 404；按文件保留天数清理后 410 FILE_EXPIRED。
         */
        get: operations["downloadJobFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{jobId}/link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 把任务补关联到订单
         * @description 将未关联订单的任务关联到订单。任务阶段为执行中或 ENDED 均可。
         *     前置条件（同一事务内锁定订单、任务、打印机，取排队锁）：订单已通过审核、状态 QUEUED、无其他活跃任务；任务实际文件对应订单当前通过版本。
         *     文件核对：可核对时由系统核对（link.basis = VERIFIED）；内容未知时须 confirmMatch = true（link.basis = OPERATOR_CONFIRMED，记录确认人、时间），不视为已完成系统安全复核。
         *     结果：分配 attempt；按任务已有阶段与固件结局推进订单。不下发开打；不重复扣料、拍照；不变更外部文件所有权。
         *     错误：422 FILE_MISMATCH（系统核对不一致）；422 MATCH_UNCONFIRMED（无法核对且 confirmMatch ≠ true）；409 STATE_CONFLICT（订单非 QUEUED 或已有活跃任务）；409 JOB_ALREADY_LINKED。
         */
        post: operations["linkJobOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{jobId}/skip-parts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 跳过零件
         * @description 跳过当前运行中的零件。不可撤回；客户端须二次确认。
         *     前置条件：固件报告该运行为 PRINTING，或由 PRINTING 进入的 PAUSED；机型支持跳过零件；零件清单已知。order:skip-parts:own 仅限本人订单关联的任务；无订单任务需要 order:skip-parts:any。外部来源的任务在系统里没有文件，零件清单未知，返回 422 PARTS_UNKNOWN。
         *     受理（同一事务）：合计固件已确认跳过、已受理未确认、本次目标；持久化本次意图。
         *     结果：发送控制命令，不等待完成。任务 skippedParts 仅按固件确认写入；未确认意图只存命令记录。订单时间线打印节点记 parts.skipped，默认申请者可见。
         *     错误：409 STATE_CONFLICT（阶段不符，如 PREPARING）；409 JOB_MISMATCH（expectedRunIdentity 不一致）；422 PARTS_UNKNOWN（零件清单未知）；422 SKIP_ALL_PARTS（调用者无 printer:stop 且合计将跳过全部零件）。
         */
        post: operations["skipJobParts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/jobs/{jobId}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 收束结局未知的任务记录
         * @description 收束结局未知的任务：phase → ENDED，closure.reason = NO_LONGER_CURRENT；outcome、endedAt 保持 null。解除该任务对打印机的占用。
         *     前置条件与错误码同 resolveUnknownOrder（新鲜报告为另一运行，或报告空闲且 siteConfirmed = true；待执行开打请求均已作废，已发送的开打不重放）。
         *     不变更：关联订单（经 resolveUnknownOrder 处置）、其他运行、打印机清板状态。
         *     此后到达的同一运行固件结局写入任务。
         */
        post: operations["closeUnknownJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/pickup/redemptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 最近核销记录 */
        get: operations["listRedemptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/pickup/slots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 暂存位布局和占用
         * @description 按设置里的布局列出每个区；occupied 只列有待取件订单占着的格子，其余都空着。布局改小后，被删格子里的订单仍在 orphaned 里列出。
         */
        get: operations["listStorageSlots"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/pickup/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 扫码查单
         * @description 码无效、过期、已作废都返回 404。
         */
        get: operations["lookupPickup"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/pickup/{code}/redeem": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 核销 */
        post: operations["redeemPickup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 概况页 */
        get: operations["getOverview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/resources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 提交页可用资源 */
        get: operations["getResources"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/todo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 待办
         * @description 操作员和管理员唯一的收件箱。从状态实时算，事情做完就离开列表；待审核不在这里，审核页有自己的计数。处理时别人已经先处理了，返回 409 STATE_CONFLICT。
         */
        get: operations["getTodo"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 耗材目录（含隐藏的） */
        get: operations["getCatalog"];
        put?: never;
        /**
         * 手动加一行
         * @description 型号和颜色与已有行重复时返回 409，改已有行的适用机型即可。
         */
        post: operations["createCatalogRow"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/filament-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 耗材型号
         * @description 品牌、材料、子类型、喷嘴温度范围和色卡。设置料位耗材时从这里选型号，颜色从色卡选或自定义。
         */
        get: operations["listFilamentTypes"];
        put?: never;
        /**
         * 加一个耗材型号
         * @description 品牌、材料、子类型、支撑及适配材料都和已有型号相同时返回 409 STATE_CONFLICT。
         */
        post: operations["createFilamentType"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/filament-types/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 导入色卡
         * @description 从文件导入型号和色卡。支持 Bambu Studio 的 filaments_color_codes.json，和 CSV（列：brand、material、subType、colour、code，以及每种语言一列 name.<语言>，如 name.zh-CN）。
         *     按品牌、材料、子类型找型号，没有就新建；同一型号内按颜色值合并，新的覆盖旧的色名和色号。内置型号跳过。
         */
        post: operations["importFilamentColours"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/filament-types/{typeId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 删一个耗材型号
         * @description 还有目录行引用它时返回 409 STATE_CONFLICT，先删或改这些行。
         */
        delete: operations["deleteFilamentType"];
        options?: never;
        head?: never;
        /**
         * 改一个耗材型号
         * @description 引用它的目录行一起改变；之后设置料位按新的温度范围下发，已写入打印机的料位不变。内置型号改色卡返回 409 STATE_CONFLICT。
         */
        patch: operations["updateFilamentType"];
        trace?: never;
    };
    "/catalog/{rowId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** 删一行。打印机录入的行删掉后，下次有打印机换上这种料时会再加回来 */
        delete: operations["deleteCatalogRow"];
        options?: never;
        head?: never;
        /** 改一行（手动添加和打印机录入的行一样改） */
        patch: operations["updateCatalogRow"];
        trace?: never;
    };
    "/printer-models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 机型列表
         * @description 至少有一台打印机（含停用的）的机型，按名称排序。
         */
        get: operations["listPrinterModels"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/printer-models/{modelId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * 编辑机型：本场能用的板型（整组替换）和备注
         * @description bedTypes 只能取 bedTypeOptions 里的，否则 422 VALIDATION_FAILED。
         */
        patch: operations["updatePrinterModel"];
        trace?: never;
    };
    "/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 用户列表 */
        get: operations["listUsers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/users/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * 改角色、停用
         * @description disabled=true 时前端先在确认框列出他还没打完的订单。停用只管登录和提交，不连带取消订单，要取消的由管理员另外取消。
         */
        patch: operations["updateUser"];
        trace?: never;
    };
    "/invites": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 邀请码 */
        get: operations["listInvites"];
        put?: never;
        /** 新建邀请码 */
        post: operations["createInvite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invites/{inviteId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** 作废邀请码 */
        delete: operations["revokeInvite"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/daemons": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * daemon 列表
         * @description 不含已删除的。
         */
        get: operations["listDaemons"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/daemons/enrollments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 生成安装命令 */
        post: operations["createEnrollment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/daemons/{daemonId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 删除守护进程
         * @description 之后拒绝它的连接，记录保留。名下的打印机解除绑定，可由别的守护进程重新绑定（保留 ID 和记录，只需重填访问码）。必须填原因，写审计。
         */
        delete: operations["deleteDaemon"];
        options?: never;
        head?: never;
        /** 改名字 */
        patch: operations["updateDaemon"];
        trace?: never;
    };
    "/daemons/{daemonId}/rekey": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 更换密钥
         * @description 旧公钥立刻作废、现有连接断开，返回和添加时同一条安装命令（令牌绑在这个守护进程上）。在原机或新机器上运行后，新公钥替换旧公钥，守护进程、打印机、任务和记录都不变；换到新机器时本地没有访问码，要重填。必须填原因，写审计。
         */
        post: operations["rekeyDaemon"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/daemons/{daemonId}/discovered": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 这个 daemon 听到的打印机 */
        get: operations["listDiscovered"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/form": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 当前申请表单 */
        get: operations["getForm"];
        /**
         * 保存申请表单（新版本）
         * @description basedOnVersionId 不是最新版本时返回 409 VERSION_CONFLICT。
         */
        put: operations["saveForm"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/public": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 界面需要的公开设置 */
        get: operations["getPublicSettings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 系统设置（全部分区）
         * @description 只有 resource:configure 的人只收到 filament 分区。
         */
        get: operations["getSettings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/{section}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 按分区保存
         * @description filament 分区要 resource:configure，其他要 settings:manage。范围和关联校验失败返回 422。按分区保存，同一分区的参数一起提交。orders 分区变更排序政策（首次提交 / 首次通过）须无 PENDING_REVIEW 与 QUEUED 订单，否则 409 QUEUE_NOT_EMPTY；变更不影响已派任务。
         */
        put: operations["saveSettingsSection"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 各外部服务最近一次成功和失败 */
        get: operations["listServiceStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/services/{service}/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 测试一个外部服务的连接
         * @description 用当前保存的配置连一次，结果同时更新这个服务的最近一次成功或失败。邮件会发一封测试邮件给当前管理员。
         */
        post: operations["testService"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/notifications/events/{event}/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 发送一条事件测试通知
         * @description 用该事件的模板渲染一条通知，变量取示例值，经每个已启用的通知渠道发给当前用户。不写站内通知，不记发送历史。
         *     模板：带 template 时用请求中的内容（可为未保存的编辑内容），否则用已保存的模板；不保存。
         *     结果：逐渠道返回投递结果；当前用户在某渠道没有收件方（没有邮箱、没绑飞书）时该渠道 ok = false。渠道连接本身的测试用 testService。
         */
        post: operations["testNotificationEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 上传设置用图片
         * @description 上传站点图标或登录提供方图标。接受 PNG、JPEG、WebP，不接受 SVG；服务端重新编码，去除元数据。
         *     结果：返回 imageId；在 site 分区（站点图标）或 accounts 分区（登录提供方图标）的 values 中引用后随该分区保存生效。未被任何已保存设置引用的图片按未提交文件保留时长删除。
         *     错误：413 PAYLOAD_TOO_LARGE；415 UNSUPPORTED_FILE；422 VALIDATION_FAILED（无法解码）。
         */
        post: operations["uploadSettingsImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settings/data/storage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 存储用量
         * @description 只读。目前只有本地目录一种存储，部署时自动登记，界面上不能添加或切换。普通用户看不到这些信息。连接测试用 testService（service 填 storage:{后端 ID}）。
         */
        get: operations["getStorageUsage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 审计日志
         * @description 按时间倒序。
         */
        get: operations["listAudit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/system-logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 系统日志
         * @description 面板的警告和错误，按最近一次出现倒序。只读，没有“标记已处理”；最后出现 30 天后自动删除。
         */
        get: operations["listSystemLogs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/healthz": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 健康检查
         * @description 给容器编排和反向代理用。数据库可用回 200，否则 503；响应不带任何细节。
         */
        get: operations["healthCheck"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 备份快照列表
         * @description 本机备份库中的快照（手动、定时、迁移前），按 startedAt 倒序；含失败的尝试。无远端目的地。保留份数按定时备份设置，删旧快照只删不再被任何保留快照引用的对象。
         */
        get: operations["listBackups"];
        put?: never;
        /**
         * 立即备份
         * @description 异步往本机备份库加一份快照（kind = MANUAL），与定时备份相同。
         *     内容：一致性数据库快照与必要部署配置（不含密钥），每次全量；仍需保留的对象（模型、预览、照片、未过期延时摄影）按 ID 原样复制，库中已有的跳过；最后写快照清单（版本、引用对象及其大小和哈希、主密钥指纹）。
         *     不含：主密钥、daemon 程序、私钥、访问码、临时文件；不访问打印机存储。备份库不加密。
         *     失败判定：任一必需对象缺失、读取失败或哈希不符 → status = FAILED，不写清单，该快照不可用于恢复。
         *     恢复仅经命令行。写审计。
         *     错误：409 BACKUP_IN_PROGRESS。
         */
        post: operations["createBackup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/{backupId}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 导出备份快照
         * @description 把一份快照及其引用的对象打包成单个文件下载，可用于命令行恢复。不加密、不含主密钥，由管理员保管。仅 status = SUCCEEDED 可导出，否则 409 STATE_CONFLICT。每次导出写审计。
         */
        get: operations["downloadBackup"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/announcement": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 当前有效公告
         * @description 同一时间最多一条有效公告（没撤下、没过期）；没有时返回 null。正文里的变量已经替换好。访客关掉公告只记在浏览器里，服务端不记。
         */
        get: operations["getAnnouncement"];
        put?: never;
        /**
         * 发布新公告
         * @description 发布新的就在同一个事务里撤下旧的，所有人（包括关掉过旧公告的）都会重新看到。不发站内通知、邮件和飞书，不计入未读数。记审计。
         */
        post: operations["publishAnnouncement"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/announcement/{announcementId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 撤下公告
         * @description 撤下后不再返回，不留历史。记审计。
         */
        delete: operations["withdrawAnnouncement"];
        options?: never;
        head?: never;
        /**
         * 修改当前公告
         * @description 改正文或过期时间不算新公告，关掉过的人不会重新看到；要让所有人重新看到就发布新的。已撤下或已过期返回 409 STATE_CONFLICT。记审计。
         */
        patch: operations["updateAnnouncement"];
        trace?: never;
    };
    "/announcement/{announcementId}/dismiss": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 关掉公告
         * @description 按人记住，之后这条不再主动展示，在通知页仍能打开。重复调用无副作用。
         */
        put: operations["dismissAnnouncement"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 我的通知
         * @description 站内通知只有申请者的事件；操作员和管理员的事进待办，没有站内通知。
         */
        get: operations["listNotifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** 标为已读 */
        post: operations["markNotificationsRead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/stream": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 实时推送（SSE）
         * @description 事件：printer.updated、order.updated、queue.changed、todo.changed、notification.created、command.updated、printer.presence、stream.opened、file.checked、snapshot.updated、resync。内容按连接权限裁剪。
         *     command.updated 仅推送给发起该命令的会话；不广播他人操作。printer.presence 仅推送给对该打印机有 printer:operate 且已登记在场的连接。
         */
        get: operations["stream"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        Problem: {
            /** @constant */
            type: "about:blank";
            /** @description 等于 code */
            title: string;
            status: number;
            code: components["schemas"]["ProblemCode"];
            /** @description 英文说明：哪条业务限制、当前是什么状态。只写业务层原因，不写文件路径、主机、异常或堆栈。申请者界面不显示，控制台折叠显示 */
            detail?: string;
            params?: {
                [key: string]: unknown;
            };
            /** @description 同响应头 X-Request-Id。请求带的值只有 20–200 个字符、只含字母数字和 + / = - _ 时才沿用，否则由服务端生成 UUIDv7 */
            requestId: string;
            errors?: {
                /** @description JSON Pointer，如 /plates/0/filaments/1 */
                path: string;
                code: string;
                params?: {
                    [key: string]: unknown;
                };
            }[];
        };
        /**
         * @description 错误码，括号里是 HTTP 状态。类型决定运行日志级别和谁看到什么。
         *     每个接口在 x-error-codes 里列出自己可能返回的码；BAD_REQUEST、MAINTENANCE、INTERNAL 任何接口都可能返回，不逐个列出。
         *     客户端遇到不认识的值按 INTERNAL 处理。
         *
         *     输入错误（只在请求摘要里）：
         *     - BAD_REQUEST（400）：请求格式不对、JSON 解析失败
         *     - VALIDATION_FAILED（422）：参数校验失败，带 errors，path 是 JSON Pointer
         *     - UNSUPPORTED_FILE（415）：文件类型不支持，比如不是 .gcode.3mf
         *     - PAYLOAD_TOO_LARGE（413）：上传超过上限，params.maxBytes 是该类上传的上限
         *     - CAPTCHA_REQUIRED（422）：这次请求要先过人机验证
         *     - IDEMPOTENCY_KEY_REQUIRED（428）：写请求没带幂等键
         *     - BAD_CREDENTIALS（401；改密码时 422）：用户名或密码不对
         *     - USERNAME_TAKEN（422）：用户名已被使用
         *     - BAD_PUBLIC_KEY（422）：守护进程公钥格式不对
         *     - PICKUP_CODE_INVALID（404）：没有这个有效的取件码
         *     - OTP_INVALID（422）：验证码不对或已过期；邮箱不存在也返回它，不暴露是否注册过
         *     - SLOT_UNKNOWN（422）：暂存格位不在布局内
         *     - NOT_FOUND（404）：对象不存在，或者当前用户看不到
         *
         *     业务冲突（info）：
         *     - STATE_CONFLICT（409）：对象当前状态不允许这个操作，params.current 是当前状态
         *     - JOB_MISMATCH（409）：请求带的打印任务或运行身份和打印机当前运行的对不上
         *     - VERSION_CONFLICT（409）：版本号对不上，别人刚改过，params.currentVersion
         *     - IDEMPOTENCY_KEY_REUSED（409）：同一个幂等键带了不同的请求内容
         *     - IDEMPOTENCY_IN_PROGRESS（409）：同一个幂等键的上一个请求还没处理完
         *     - PRINTER_NOT_AVAILABLE（409）：打印机不是可用状态或已停用，不能派单，params.state、params.reasons
         *     - FILE_EXPIRED（410）：文件过了保留期已删除
         *     - MODEL_NOT_SUPPORTED（422）：提交时机型或喷嘴和开放的打印机都对不上；添加打印机时机型不受支持
         *     - QUEUE_LIMIT_REACHED（422）：超过排队上限，整次拒绝
         *     - REVISION_LIMIT_REACHED（422）：修改次数用完
         *     - ORDER_DISPATCHED（422）：订单已派单，不能修改或取消，要先停止
         *     - ORDER_STARTED（422）：订单已开始打印，不能修改或取消，params.current
         *     - REPRINT_NOT_ALLOWED（422）：订单不符合重打条件，比如文件已过期、已标不重打
         *     - SKIP_ALL_PARTS（422）：跳过后一个零件都不剩
         *     - RULE_VIOLATION（422）：其他违反业务规则、前端不需要单独文案的情况，detail 写明是哪条限制
         *     - CAMERA_LIMIT（409）：观看人数到了上限
         *     - ALREADY_ENROLLED（409）：守护进程已经注册过
         *     - KEY_CHANGED（409）：守护进程的密钥和登记的不一致
         *     - BED_TYPE_MISMATCH（422）：热床板类型和文件要求的不一致
         *     - MAPPING_BLOCKED（422）：耗材映射有拦截级的问题
         *     - MAPPING_REASON_REQUIRED（422）：耗材映射有警告，需要填写原因才能继续
         *     - PRINTER_IN_MAINTENANCE（409）：打印机有维护标记，请求没有确认维护
         *     - STILL_RUNNING（409）：打印机仍报告同一次运行在准备、打印或暂停，不能处置或收束
         *     - STATUS_UNCLEAR（409）：没有打印机当前的新鲜报告，无法判断旧运行是否结束
         *     - SITE_CONFIRMATION_REQUIRED（409）：打印机报告空闲，需要现场确认旧运行不会继续
         *     - PENDING_START_NOT_VOIDED（409）：仍有未作废的待执行开打请求
         *     - JOB_ALREADY_LINKED（409）：任务已经关联了订单
         *     - FILE_NOT_READY（409）：上传的文件还没完成解析和校验
         *     - QUEUE_NOT_EMPTY（409）：还有待审核或排队中的订单，不能切换排序政策
         *     - BACKUP_IN_PROGRESS（409）：已有备份在进行
         *     - FILE_REJECTED（422）：上传的文件校验没通过
         *     - FILE_MISMATCH（422）：任务的文件和订单当前通过的版本不一致
         *     - MATCH_UNCONFIRMED（422）：系统无法核对任务文件，需要确认与订单一致
         *     - PARTS_UNKNOWN（422）：任务的零件清单未知，不能跳过零件
         *     - ORDER_NOT_STORED（422）：该任务的订单还没入库，要先入库
         *     - SLOT_OCCUPIED（409）：暂存格位已有待取件的订单
         *     - LAST_LOGIN_METHOD（409）：这是账户剩下的唯一登录方式，不能解绑
         *     - BINDING_REQUIRED（409）：管理员要求必须绑定这个登录方式，不能解绑
         *
         *     认证与权限：
         *     - UNAUTHENTICATED（401）：需要登录
         *     - FORBIDDEN（403）：没有权限
         *     - ORIGIN_REJECTED（403，warn）：来源检查没通过，可能是跨站请求
         *     - RATE_LIMITED（429）：请求太频繁，带 Retry-After
         *     - BAD_ENROLLMENT_TOKEN（401）：守护进程安装令牌无效或已用过
         *
         *     依赖不可用（warn；申请者只看到通用提示和请求 ID）：
         *     - PRINTER_UNREACHABLE（409）：打印机所在的守护进程不在线，命令发不出去
         *     - STREAM_UNAVAILABLE（409）：拿不到实时画面，机型不支持或断流，改看抓拍
         *     - STORAGE_FULL（507）：存储空间不足，写不进去；响应不带路径、剩余空间等服务器细节
         *     - MAINTENANCE（503）：正在升级或迁移
         *     - PARSE_BUSY（503）：文件解析排队已满，稍后再试
         *     - UPSTREAM_UNAVAILABLE（502）：外部服务（短信、邮件、登录提供方）调用失败
         *
         *     内部缺陷（error，带堆栈）：
         *     - INTERNAL（500）：服务端错误，只带 requestId
         * @enum {string}
         */
        ProblemCode: "BAD_REQUEST" | "VALIDATION_FAILED" | "UNSUPPORTED_FILE" | "PAYLOAD_TOO_LARGE" | "CAPTCHA_REQUIRED" | "IDEMPOTENCY_KEY_REQUIRED" | "BAD_CREDENTIALS" | "USERNAME_TAKEN" | "BAD_PUBLIC_KEY" | "PICKUP_CODE_INVALID" | "OTP_INVALID" | "SLOT_UNKNOWN" | "NOT_FOUND" | "STATE_CONFLICT" | "JOB_MISMATCH" | "VERSION_CONFLICT" | "IDEMPOTENCY_KEY_REUSED" | "IDEMPOTENCY_IN_PROGRESS" | "PRINTER_NOT_AVAILABLE" | "FILE_EXPIRED" | "MODEL_NOT_SUPPORTED" | "QUEUE_LIMIT_REACHED" | "REVISION_LIMIT_REACHED" | "ORDER_DISPATCHED" | "ORDER_STARTED" | "REPRINT_NOT_ALLOWED" | "SKIP_ALL_PARTS" | "RULE_VIOLATION" | "CAMERA_LIMIT" | "ALREADY_ENROLLED" | "KEY_CHANGED" | "BED_TYPE_MISMATCH" | "MAPPING_BLOCKED" | "MAPPING_REASON_REQUIRED" | "PRINTER_IN_MAINTENANCE" | "STILL_RUNNING" | "STATUS_UNCLEAR" | "SITE_CONFIRMATION_REQUIRED" | "PENDING_START_NOT_VOIDED" | "JOB_ALREADY_LINKED" | "FILE_NOT_READY" | "QUEUE_NOT_EMPTY" | "BACKUP_IN_PROGRESS" | "FILE_REJECTED" | "FILE_MISMATCH" | "MATCH_UNCONFIRMED" | "PARTS_UNKNOWN" | "ORDER_NOT_STORED" | "SLOT_OCCUPIED" | "LAST_LOGIN_METHOD" | "BINDING_REQUIRED" | "UNAUTHENTICATED" | "FORBIDDEN" | "ORIGIN_REJECTED" | "RATE_LIMITED" | "BAD_ENROLLMENT_TOKEN" | "PRINTER_UNREACHABLE" | "STREAM_UNAVAILABLE" | "STORAGE_FULL" | "MAINTENANCE" | "PARSE_BUSY" | "UPSTREAM_UNAVAILABLE" | "INTERNAL";
        /** @description 系统日志的一行：同一个问题（来源 + 错误码或异常类型 + 出错位置）只占一行，累计次数。 */
        SystemLogEntry: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            level: "WARN" | "ERROR";
            /** @description panel，或外部服务键（同 ServiceStatus.service） */
            source: string;
            code: string | null;
            message: string;
            /** Format: date-time */
            firstSeenAt: string;
            /** Format: date-time */
            lastSeenAt: string;
            count: number;
            /** @description 最近一次的上下文：requestId、userId、printerId、daemonId、commandId、jobId、version、err（type、message、stack）。写入前已打码，不含任何秘密。 */
            lastContext: {
                [key: string]: unknown;
            };
        };
        /** @description 一个外部服务最近一次成功和失败。失败说明是完整诊断，不含秘密。 */
        ServiceStatus: {
            /** @description storage:{后端 ID}、smtp、sms、feishu、oidc:{提供方 ID}、captcha */
            service: string;
            /** Format: date-time */
            lastSuccessAt: string | null;
            /** Format: date-time */
            lastFailureAt: string | null;
            lastFailureCode: string | null;
            lastFailureMessage: string | null;
        };
        /** @description 命令已受理并交付 daemon；不表示设备已执行。发送结果经 command.updated 仅推送给发起会话；任务进展以固件事件为准。 */
        CommandAccepted: {
            /** Format: uuid */
            commandId: string;
            /** Format: uuid */
            printerId: string;
            /**
             * Format: uuid
             * @description 打印请求（dispatchOrder、printFile）建立的任务；其他命令无此字段
             */
            jobId?: string;
        };
        /** @description 显示名和头像（order:submitter-name:view-others）。系统动作时 id 为 null。 */
        Person: {
            /** Format: uuid */
            id: string | null;
            name: string;
            /** Format: uri */
            avatarUrl: string | null;
        };
        /** @enum {string} */
        Role: "APPLICANT" | "STAFF" | "ADMIN";
        /**
         * @description 订单状态。DISPATCHED = 订单有当前任务且固件未报告开始打印，含 TRANSFERRING、PREPARING。PRINTED = 待入库：固件确认完成，或结局未知时经处置确认已打印
         * @enum {string}
         */
        OrderStatus: "PENDING_REVIEW" | "REJECTED" | "QUEUED" | "DISPATCHED" | "PRINTING" | "FAILED" | "PRINTED" | "READY" | "COMPLETED" | "CANCELLED" | "DISPOSED";
        /**
         * @description 打印机的四个状态。准备中、打印中、暂停中看 job.phase
         * @enum {string}
         */
        PrinterState: "AVAILABLE" | "WORKING" | "ATTENTION" | "CLEARING_REQUIRED";
        /**
         * @description 打印机处于异常的原因，可以同时有多个。维护不是异常原因，见 maintenance 字段。守护进程版本太老被拒绝连接时，名下打印机只是 OFFLINE，需要升级看守护进程的 needsUpgrade
         * @enum {string}
         */
        AttentionReason: "OFFLINE" | "ERROR" | "JUDGE" | "SEND_FAILED";
        /**
         * @description PANEL：面板受理的打印请求；EXTERNAL：设备屏幕或其他软件发起、经 daemon 观察到的运行。两者生命周期相同
         * @enum {string}
         */
        JobSource: "PANEL" | "EXTERNAL";
        /**
         * @description 任务阶段。ENDED 仅表示记录已收束；物理结束与结局以 outcome、endedAt 为准
         * @enum {string}
         */
        JobPhase: "TRANSFERRING" | "PREPARING" | "PRINTING" | "PAUSED" | "ENDED";
        /**
         * @description FINISHED、FAILED 仅来自固件。SEND_FAILED、STOPPED_BEFORE_START 为 daemon 可证明的技术结束，不属打印失败
         * @enum {string}
         */
        JobOutcome: "SEND_FAILED" | "START_FAILED" | "STOPPED_BEFORE_START" | "FAILED" | "FINISHED";
        /** @enum {string} */
        PauseReason: "USER" | "ERROR" | "RUNOUT";
        /** @enum {string} */
        ColourPref: "EXACT" | "SIMILAR" | "ANY";
        /** @enum {string} */
        ProcessNode: "SUBMIT" | "REVIEW" | "QUEUE" | "PRINT" | "STORE" | "PICKUP";
        /** @enum {string} */
        NodeState: "NOT_REACHED" | "ACTIVE" | "DONE" | "PROBLEM";
        /** @enum {string} */
        VersionKind: "SUBMIT" | "REPLACE" | "REVISION" | "RESTORE";
        /** @enum {string} */
        VersionState: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN" | "REPLACED";
        /** @description 权限节点，如 order:view:any */
        Permission: string;
        Nozzle: {
            extruder: number;
            /** @enum {string|null} */
            side: "LEFT" | "RIGHT" | null;
            diameterMm: number;
            flow: components["schemas"]["NozzleFlow"];
            /**
             * @description 喷嘴材质；读不到或切片不指定为 null
             * @enum {string|null}
             */
            material: "STAINLESS" | "HARDENED" | "TUNGSTEN_CARBIDE" | null;
        };
        /**
         * @description 自动 / 打开 / 关闭；自动由打印机判断是否需要
         * @enum {string}
         */
        PrintOption: "AUTO" | "ON" | "OFF";
        /** @description 开打前的校准选项。打印机不支持的项不能带；不带的项取系统设置里的默认值，打印机对该项没有「自动」时默认的自动按打开处理 */
        PrintOptions: {
            bedLeveling?: components["schemas"]["PrintOption"];
            flowCalibration?: components["schemas"]["PrintOption"];
            nozzleOffsetCalibration?: components["schemas"]["PrintOption"];
        };
        /** @description 打印机支持该项时给出可选值和预选值；不支持为 null，界面不显示该项 */
        PrintOptionChoice: {
            choices: components["schemas"]["PrintOption"][];
            default: components["schemas"]["PrintOption"];
        } | null;
        /**
         * @description 标准 / 高流量 / TPU 高流量 / E3D 高流量；不指定为 null
         * @enum {string|null}
         */
        NozzleFlow: "STANDARD" | "HIGH" | "TPU_HIGH" | "E3D_HIGH" | null;
        SliceFilament: {
            slot: number;
            extruder: number | null;
            material: string;
            subType: string | null;
            colour: string;
            usedGrams: number;
            /** @description 切片用的耗材预设 ID（拓竹 tray_info_idx，如 GFG02） */
            presetId: string | null;
            /** @description 切片给这个耗材分的逻辑喷嘴分组；同组耗材共用一个热端。没分组为空数组 */
            nozzleGroups: number[];
            /** @description 耗材要求的喷嘴最低硬度（HRC）；不要求为 null */
            requiredHrc: number | null;
        };
        Part: {
            id: number;
            name: string;
        };
        Plate: {
            index: number;
            name: string;
            modelId: string;
            modelName: string | null;
            nozzles: components["schemas"]["Nozzle"][];
            filaments: components["schemas"]["SliceFilament"][];
            printSeconds: number;
            weightGrams: number;
            /** Format: uri */
            thumbnailUrl: string | null;
            parts: components["schemas"]["Part"][];
            /** @description 机型、喷嘴能对上开放的打印机 */
            submittable: boolean;
            /** @description 提交页提示：耗材不在目录、颜色缺失、双喷头只用一个…… */
            hints: {
                code: string;
                params: {
                    [key: string]: unknown;
                };
            }[];
        };
        Finding: {
            /** @enum {string} */
            check: "STRUCTURE" | "CONSISTENCY" | "BOUNDS" | "DANGEROUS";
            code: string;
            /** @enum {string} */
            severity: "REJECT" | "WARN";
            plate: number | null;
            detail: {
                [key: string]: unknown;
            };
        };
        FileCheck: {
            /** Format: uuid */
            fileId: string;
            fileName: string;
            sizeBytes: number;
            /** @enum {string} */
            status: "QUEUED" | "RUNNING" | "DONE" | "ERROR";
            /** @enum {string|null} */
            verdict: "PASS" | "WARN" | "REJECT" | null;
            plates: components["schemas"]["Plate"][];
            /** @description 申请者只看到拒收项；警告项只给审核人 */
            findings: components["schemas"]["Finding"][];
        };
        Answer: {
            fieldId: string;
            label: string;
            type: components["schemas"]["FormFieldType"];
            value: string | string[] | number | null;
        };
        OrderVersion: {
            /** Format: uuid */
            id: string;
            n: number;
            kind: components["schemas"]["VersionKind"];
            state: components["schemas"]["VersionState"];
            restoredFromN?: number | null;
            plate: components["schemas"]["Plate"];
            fileName?: string;
            deltaSeconds?: number | null;
            /** @description -1 = 队尾 */
            placesBack?: number | null;
            counted: boolean;
            modelSwitch: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            decidedAt?: string | null;
            /** @description 审核人；还没审核、或由系统处理时为 null */
            decidedBy?: components["schemas"]["Person"] | null;
            reason?: string | null;
            /** @description 文件没过保留期 */
            fileAvailable: boolean;
        };
        /** @description OrderSummary 和 OrderDetail 共用的字段，本身不封闭；封闭在组合外层用 unevaluatedProperties */
        OrderSummaryFields: {
            /** Format: uuid */
            id: string;
            number: number;
            status: components["schemas"]["OrderStatus"];
            frozen: boolean;
            owner: components["schemas"]["Person"];
            isMine: boolean;
            /** @description x-requires: order:view:any，本人也能看 */
            fileName?: string;
            plate: components["schemas"]["Plate"];
            colourPref: components["schemas"]["ColourPref"];
            bedType?: string | null;
            /** Format: date-time */
            submittedAt: string;
            /** @description 申请者只看到自己的排位和前面几单；wait 受 queue:wait:view */
            queue?: {
                position: number;
                ahead: number;
                wait: {
                    minSeconds: number;
                    maxSeconds: number;
                } | null;
                /** @description 自上次派单以来被后面的单越过的次数；无 order:dispatch 时为 null */
                bypassCount: number | null;
            } | null;
            printer?: {
                /** Format: uuid */
                id: string;
                name: string;
                state: components["schemas"]["PrinterState"];
                reasons: components["schemas"]["AttentionReason"][];
            } | null;
            progress?: {
                percent: number;
                remainingSeconds: number | null;
            } | null;
            /** @description 待取件时存放的格位，如 A-2-3；其他状态为 null */
            storageSlot?: string | null;
        };
        OrderSummary: components["schemas"]["OrderSummaryFields"];
        TimelineNode: {
            node: components["schemas"]["ProcessNode"];
            state: components["schemas"]["NodeState"];
            /** @description 审核节点：第 N 版 · 状态 */
            label: string | null;
            note: string | null;
        };
        OrderDetail: components["schemas"]["OrderSummaryFields"] & {
            activeVersion: components["schemas"]["OrderVersion"];
            pendingVersion?: components["schemas"]["OrderVersion"] | null;
            versions: components["schemas"]["OrderVersion"][];
            /** @description 本人、审核人、管理员可见 */
            answers?: components["schemas"]["Answer"][];
            revisions: {
                used: number;
                max: number;
                modelSwitches: number;
                maxModelSwitches: number;
            };
            /** @description 6 个流程节点 */
            nodes: components["schemas"]["TimelineNode"][];
            /** @description x-requires: order:review */
            findings?: components["schemas"]["Finding"][];
            /** @description 入库信息。入库照片订单本人也能看，前端放在入库节点下 */
            storage?: {
                slot: string;
                /**
                 * Format: uri
                 * @description 短期签名链接，本人、操作员、管理员可见
                 */
                photoUrl: string | null;
            } | null;
            /** @description 当前任务的零件清单与固件确认的跳过情况；无当前任务或清单未知时为 null */
            parts?: {
                /** Format: uuid */
                jobId: string;
                total: number;
                skipped: number[];
                canSkip: boolean;
            } | null;
            /** @description 仅当订单为 DISPATCHED / PRINTING 且关联任务对账后无可靠结局时存在；供 resolveUnknownOrder 使用 */
            unknownOutcome?: {
                /** Format: uuid */
                jobId: string;
                /** @description 当前是否满足处置前置条件 */
                resolvable: boolean;
                /**
                 * @description 不满足的条件；resolvable = true 时为 null
                 * @enum {string|null}
                 */
                blockedReason: "STILL_RUNNING" | "STATUS_UNCLEAR" | "PENDING_START_NOT_VOIDED" | null;
                /** @description 打印机报告空闲；处置须 siteConfirmed = true */
                needsSiteConfirmation: boolean;
            } | null;
            /** @description 当前用户此刻能做的操作的 operationId，前端据此显示按钮 */
            actions: string[];
            /** @description 关联本订单的全部任务（含事后关联），按 observedAt 倒序。endPhoto 订单本人可见，显示于打印节点；默认仅展开最新一项 */
            printJobs?: components["schemas"]["Job"][];
            /**
             * @description 不能重打的原因；JOB_ACTIVE = 最近任务未 ENDED
             * @enum {string|null}
             */
            reprintBlockedReason?: "FILE_EXPIRED" | "DECLINED" | "JOB_ACTIVE" | null;
            /** @description 操作员点了不重打。reason 按 reasonVisible 对申请者裁剪 */
            reprintDeclined?: {
                /** Format: date-time */
                at: string;
                by: components["schemas"]["Person"] | null;
                reason: string | null;
            } | null;
        };
        OrderRecord: {
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            at: string;
            node: components["schemas"]["ProcessNode"];
            /** @description 记录类型，如 order.approved */
            kind: string;
            actor?: components["schemas"]["Person"] | null;
            fromStatus?: components["schemas"]["OrderStatus"] | null;
            toStatus?: components["schemas"]["OrderStatus"] | null;
            versionN?: number | null;
            note?: string | null;
            /** @description 申请者只收到 noteVisible=true 的备注 */
            noteVisible: boolean;
            data: {
                [key: string]: unknown;
            };
        };
        Timelapse: {
            /** Format: uuid */
            id: string;
            part: number;
            sizeBytes: number;
            /** Format: date-time */
            createdAt: string;
        };
        QueueEntry: {
            order: components["schemas"]["OrderSummary"];
            sortKey: string;
            frozen: boolean;
            /** Format: date-time */
            bypassedSince: string | null;
        };
        Suggestion: {
            /** Format: uuid */
            printerId: string;
            /** Format: uuid */
            orderId: string;
        };
        TrayRef: {
            /** @description AMS 编号；外挂料 = -1 */
            unit: number;
            slot: number;
        };
        /**
         * @description 单色 / 渐变 / 多拼色
         * @enum {string}
         */
        ColourPattern: "SOLID" | "GRADIENT" | "MULTI";
        /**
         * @description 不透明 / 半透明 / 完全透明
         * @enum {string}
         */
        Transparency: "NONE" | "TRANSLUCENT" | "TRANSPARENT";
        Tray: {
            unit: number;
            slot: number;
            label: string;
            material?: string | null;
            subType?: string | null;
            /** @description #RRGGBB；多色料卷为第一个颜色 */
            colour?: string | null;
            /** @description 全部颜色（#RRGGBB，按顺序）；空料位为空数组 */
            colours: string[];
            pattern: components["schemas"]["ColourPattern"] | null;
            transparency: components["schemas"]["Transparency"] | null;
            /** @description 面板记的料位克数，不是打印机估的余量 */
            remainingGrams: number;
            /** @description 换料后重置为默认净重、还没人确认 */
            gramsUnconfirmed: boolean;
            /** @description 料位信息是否来自 RFID 识别；RFID 料位只能查看，不能改 */
            rfid: boolean;
            /** @description RFID 耗材卷的序列号（拓竹 `tray_uuid`），只读显示；非 RFID 料位为 null */
            serial: string | null;
            /** @description 这个料位能送到的挤出机，按所在单元的挤出机绑定和耗材变轨器算；读不到绑定为空数组，映射当作够不着 */
            extruders: number[];
            /** @description 打印机报告正在从这个料位送料 */
            active: boolean;
            /**
             * Format: uuid
             * @description 按品牌、材料、子类型匹配到的耗材型号；对不上为 null
             */
            typeId: string | null;
            /** @description 按型号色卡取的色名（当前语言）：先比打印机报的厂商色号，再比颜色值；对不上为 null，显示为自定义色 */
            colourName: string | null;
            /** @description 打印机报的耗材预设 ID（拓竹 tray_info_idx） */
            presetId: string | null;
            /** @description 打印机报的具体耗材设置 ID（拓竹 setting_id） */
            settingId: string | null;
            /** @description 打印机报告这个料位断料或为空 */
            runout: boolean;
        };
        /** @description BLOCK 不能派，没有放行；WARN 要填原因，默认申请者可见；NOTICE 只提示，不用填原因 */
        MappingCheck: {
            /** @enum {string} */
            rule: "REACH" | "EMPTY" | "TYPE" | "NOZZLE" | "HARDNESS" | "BLACKLIST" | "SUB_TYPE" | "COLOUR" | "REMAINING";
            /** @enum {string} */
            result: "OK" | "NOTICE" | "WARN" | "BLOCK";
            /** @description COLOUR 的色差（ΔE2000） */
            deltaE?: number | null;
            /** @description 提示需要的数，如 REMAINING 的 leftGrams、needGrams，BLACKLIST 的 code */
            params?: {
                [key: string]: unknown;
            };
        };
        MappingEntry: {
            sliceSlot: number;
            extruder?: number | null;
            tray: components["schemas"]["TrayRef"];
            /** @description 热端（HotendSlot.label）；只在带 AB 热端挂架的机型上填，默认取打印机的热端方案，可逐个耗材改 */
            hotend?: string | null;
            /** @description 设置里「映射不符的原因列表」中的一项；有 WARN 时必选 */
            mismatchReason?: string | null;
            /** @default true */
            reasonVisibleToApplicant: boolean;
        };
        DispatchOptions: {
            /** Format: uuid */
            printerId: string;
            /**
             * Format: uuid
             * @description 按订单查询时有值
             */
            orderId: string | null;
            /**
             * Format: uuid
             * @description 按上传文件查询时有值
             */
            fileId: string | null;
            /** @description 盘序号 */
            plate: number;
            /** @description 打印机在维护中；dispatchOrder、printFile 须 maintenanceConfirmed = true */
            maintenance: boolean;
            feasible: boolean;
            /** @description 不能派的原因 */
            blockers: {
                code: string;
                rule: string;
            }[];
            /** @description 板型。打印机没报板型时由操作员确认；和订单要求不一致时要二次确认 */
            bedType: {
                reported: string | null;
                required: string | null;
                needsConfirmation: boolean;
            };
            trays: components["schemas"]["Tray"][];
            /** @description 热端挂架和工具头；只有带 AB 热端挂架的机型有，其他为空数组 */
            hotends: components["schemas"]["HotendSlot"][];
            /** @description 耗材变轨器 */
            filamentSwitch: {
                installed: boolean;
                /** @description 装了且每个单元都读到了接法 */
                ready: boolean;
            };
            /** @description AB 热端挂架的状态；没有挂架的机型为 null。读取中、移动中或出错时不能派 */
            hotendRack: {
                /** @enum {string} */
                status: "IDLE" | "READING" | "MOVING" | "ERROR";
                /** @description 读取热端信息的进度，READING 时有值 */
                reading: {
                    /** @description 正在读第几个 */
                    current: number;
                    total: number;
                } | null;
                /** @description 挂架已完成初始化 */
                calibrated: boolean;
            } | null;
            /** @description 打印机给的热端方案（经 daemon 查 get_auto_nozzle_mapping）；没有 AB 热端挂架的机型为 null。PENDING 时稍后再取 */
            hotendPlan: {
                /** @enum {string} */
                status: "PENDING" | "READY" | "FAILED";
                /** @description FAILED 时打印机返回的原因，原样 */
                error: string | null;
                groups: {
                    /** @description 切片的逻辑喷嘴分组 */
                    group: number;
                    extruder: number;
                    diameterMm: number;
                    flow: components["schemas"]["NozzleFlow"];
                    sliceSlots: number[];
                    /** @description 打印机给的热端（HotendSlot.label） */
                    hotend: string | null;
                }[];
                /** @description 估算废料用：切片的换料顺序（耗材槽）和各挤出机的冲刷量矩阵（mm³，已乘冲刷倍率，volumes[挤出机][从槽][到槽]） */
                flush: {
                    sequence: number[];
                    volumes: number[][][];
                } | null;
                /** @description 打印机方案的估算废料克数 */
                baseGrams: number | null;
            } | null;
            /** @description 不针对某个耗材的提醒，只提示，如热端方案多出的废料 */
            notices: {
                code: string;
                params: {
                    [key: string]: unknown;
                };
            }[];
            /** @description 这台打印机支持的校准选项；预选值取系统设置里的默认值 */
            printOptions: {
                bedLeveling: components["schemas"]["PrintOptionChoice"];
                flowCalibration: components["schemas"]["PrintOptionChoice"];
                nozzleOffsetCalibration: components["schemas"]["PrintOptionChoice"];
            };
            /** @description 当前映射设置，供人工改映射后在前端重新校验；以受理时服务端校验为准 */
            mappingRules: {
                /** @enum {string} */
                subTypeMismatch: "BLOCK" | "WARN" | "IGNORE";
                /** @description 色差不超过它算一致（ΔE2000） */
                sameColourDeltaE: number;
                /** @description 色差不超过它算相近（ΔE2000） */
                similarColourDeltaE: number;
                /** @description 有警告时可选的原因 */
                mismatchReasons: string[];
            };
            proposal: {
                entry: components["schemas"]["MappingEntry"];
                checks: components["schemas"]["MappingCheck"][];
            }[];
            /** @description 按当前限值复核 */
            safety: {
                /** @enum {string} */
                verdict: "PASS" | "WARN" | "REJECT";
                findings: components["schemas"]["Finding"][];
            };
            /** @description 派这一单会越过的排队中订单 */
            bypasses: string[];
        };
        HotendSlot: {
            /** @description 挂架位号（如 1–6）或工具头（如 L、R） */
            label: string;
            /** @enum {string} */
            place: "RACK" | "TOOLHEAD";
            /** @description 能装到哪个挤出机 */
            extruder: number;
            /** @description 空位为 null */
            hotend: {
                diameterMm: number;
                flow: components["schemas"]["NozzleFlow"];
                /** @enum {string|null} */
                material: "STAINLESS" | "HARDENED" | "TUNGSTEN_CARBIDE" | null;
                /** @description 磨损程度，打印机原样上报 */
                wear: number | null;
                /** @description 打印机报这个热端的信息可靠 */
                reliable: boolean;
                /** @description 热端里残留的耗材（工具头上没退料的也按残留算）；没有或读不到为 null。不关联料位 */
                residue: {
                    /** @description 耗材预设 ID */
                    presetId: string | null;
                    /** @description #RRGGBB */
                    colour: string | null;
                } | null;
            } | null;
        };
        ActiveError: {
            errorId: string;
            vendorCode: string;
            channel: string;
            /** @enum {string} */
            severity: "FATAL" | "ERROR" | "WARNING" | "INFO";
            module?: string | null;
            message?: string | null;
            helpUrl?: string | null;
            actions: {
                action: string;
                label: string;
                requiresOnSite: boolean;
                destructive: boolean;
            }[];
            /** Format: date-time */
            raisedAt: string;
        };
        /** @description 设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的为 null */
        ControlState: {
            /** @description 腔体灯是否开着 */
            light: boolean | null;
            /**
             * @description 打印速度档位
             * @enum {string|null}
             */
            speed: "SILENT" | "STANDARD" | "SPORT" | "LUDICROUS" | null;
            /** @description 风扇转速，百分比 */
            fans: {
                /** @description 部件冷却风扇 */
                part: number | null;
                /** @description 辅助风扇 */
                aux: number | null;
                /** @description 机箱风扇 */
                chamber: number | null;
            };
        };
        AmsUnit: {
            /** @description AMS 编号，和料位的 unit 一致 */
            unit: number;
            /** @description 单元型号，如 AMS、AMS_2_PRO、AMS_HT、AMS_LITE；原样透传 */
            kind: string;
            /** @description 这个单元能送到的挤出机（按 info 和耗材变轨器）；读不到为空数组 */
            extruders: number[];
            humidityPercent: number | null;
            temperatureC: number | null;
            /** @description 正在烘干时存在 */
            drying: {
                targetC: number;
                remainingSeconds: number | null;
            } | null;
        };
        ControlSpec: {
            action: string;
            /** @enum {string} */
            category: "LIGHT" | "TEMPERATURE" | "FAN" | "SPEED" | "PAUSE" | "RESUME" | "DRY" | "TRAY";
            /** @description 参数的 JSON Schema */
            args: {
                [key: string]: unknown;
            };
            destructive: boolean;
            /** @description 按控制的类别和打印机上报的状态算出的此刻能不能点 */
            enabled: boolean;
        };
        /** @description PrinterCard 和 PrinterDetail 共用的字段，本身不封闭 */
        PrinterCardFields: {
            /** Format: uuid */
            id: string;
            name: string;
            modelName?: string | null;
            state: components["schemas"]["PrinterState"];
            /** Format: date-time */
            stateSince: string;
            pauseReason?: components["schemas"]["PauseReason"] | null;
            /** @description 异常原因；空 = 不在异常 */
            reasons?: components["schemas"]["AttentionReason"][];
            /** @description 维护标记，独立于状态与异常原因；null = 未设置 */
            maintenance: {
                /** Format: date-time */
                since: string;
                by?: components["schemas"]["Person"] | null;
                reason?: string;
            } | null;
            starred: boolean;
            openToApplicants: boolean;
            /** @description 当前任务；CLEARING_REQUIRED 时为待清板任务 */
            job?: {
                /**
                 * Format: uuid
                 * @description 停止、清板时用作 expectedJobId
                 */
                jobId: string;
                source: components["schemas"]["JobSource"];
                /** @description 运行标识，停止时用作 expectedRunIdentity；尚未观察到运行时为 null */
                runIdentity?: string | null;
                /**
                 * Format: uuid
                 * @description 未关联订单时为 null
                 */
                orderId: string | null;
                orderNumber: number | null;
                owner: components["schemas"]["Person"] | null;
                /** @description x-requires: overview:filename:view（访客按「访客可看打印中的文件名」设置）。已关联订单：申请者上传时的原文件名，不是打印机上的 pr-<jobRef 后 12 位> 文件名。未关联订单（含 EXTERNAL）：仅 order:view:any 可见 */
                fileName?: string;
                percent: number | null;
                remainingSeconds: number | null;
                layer?: number | null;
                totalLayers?: number | null;
                phase: components["schemas"]["JobPhase"];
                /**
                 * @description 暂停前所在的阶段，只在 phase 为 PAUSED 时有值
                 * @enum {string|null}
                 */
                pausedFrom?: "PREPARING" | "PRINTING" | null;
                /** @description 打印机上报的准备子阶段（如加热、调平），原样透传 */
                substage?: string | null;
                outcome: components["schemas"]["JobOutcome"] | null;
            } | null;
            temps?: {
                [key: string]: {
                    current: number;
                    target?: number | null;
                };
            };
            /** @description 卡片平时显示抓拍，点播放才申请实况 */
            camera: {
                /** @enum {string} */
                stream: "VIDEO" | "JPEG_FRAMES" | "NONE";
                /** Format: date-time */
                snapshotAt: string | null;
            };
            /** @description 能不能点开详情 */
            openable: boolean;
            nozzles: components["schemas"]["Nozzle"][];
            trays: components["schemas"]["Tray"][];
            /** @description 打印机当前报告的待处理报错，原样透传 */
            activeErrors: components["schemas"]["ActiveError"][];
            /**
             * Format: date-time
             * @description 最近一次收到打印机报告的时间；离线时显示，也用于判断报告新鲜度
             */
            lastReportAt: string | null;
            /** @description 打印机连着但暂时不能接单（如固件升级中）；不改变 state，只用于显示，派单时这台打印机不可选。null = 不忙 */
            busy: {
                /**
                 * @description 具体原因；打印机没报具体原因时为 null，界面显示「打印机忙」
                 * @enum {string|null}
                 */
                reason: "FIRMWARE_UPGRADING" | null;
            } | null;
        };
        PrinterCard: components["schemas"]["PrinterCardFields"];
        PrinterDetail: components["schemas"]["PrinterCardFields"] & {
            brand: string;
            serial: string;
            host: string;
            daemon: {
                /** Format: uuid */
                id: string;
                name: string;
                online: boolean;
                /** @description 守护进程已删除；打印机等别的守护进程重新绑定 */
                deleted: boolean;
            };
            /**
             * Format: date-time
             * @description 停用时间
             */
            disabledAt?: string | null;
            modelId?: string | null;
            /** @description 打印机上报的固件版本；没报过时为 null */
            firmware: string | null;
            /** @description 工作人员写的备注 */
            note: string | null;
            /**
             * Format: date-time
             * @description 添加时间
             */
            createdAt: string;
            bedType?: string | null;
            storage: {
                /** @enum {string} */
                medium: "INTERNAL" | "SD" | "USB";
                present: boolean;
                writable: boolean;
                freeBytes: number | null;
                /** @description 下发的打印文件写到这个介质；这些介质都不在位时不能派单给这台打印机 */
                jobTarget: boolean;
            }[];
            /** @description 异常的全部原因，每个原因一条；界面合成一个异常，点开列出 */
            attention: {
                reason: components["schemas"]["AttentionReason"];
                /** Format: date-time */
                since: string;
                /** Format: uuid */
                jobId: string | null;
                /** @description 解除时填写的原因 */
                note: string | null;
            }[];
            controls: components["schemas"]["ControlSpec"][];
            controlState: components["schemas"]["ControlState"];
            /** @description 接着的 AMS 单元；外挂料不在其中 */
            amsUnits: components["schemas"]["AmsUnit"][];
            /**
             * Format: date-time
             * @description 访问码最近一次交给 daemon 并确认的时间；访问码本身面板不存、永远不返回
             */
            accessCodeSetAt: string | null;
            version: number;
        };
        DiscoveredPrinter: {
            brand: string;
            serial: string;
            host: string;
            modelId: string | null;
            modelName?: string | null;
            /** @description 打印机广播的名字 */
            name: string | null;
            /** @description 机型在适配器数据文件和守护进程本地覆盖文件里都找不到时为 false；界面置灰，标「不支持的机型」，createPrinter 返回 422 MODEL_NOT_SUPPORTED */
            supported?: boolean;
            /** Format: date-time */
            lastSeenAt: string;
            /** @description 已被一个在用的守护进程绑定 */
            claimedBy: {
                /** Format: uuid */
                daemonId: string;
                daemonName: string;
                /** Format: uuid */
                printerId: string;
                printerName: string;
            } | null;
            /** @description 原守护进程已删除的打印机；用 createPrinter 重新绑定，只需重填访问码，保留 ID 和记录 */
            rebind: {
                /** Format: uuid */
                printerId: string;
                name: string;
                /** @description 原守护进程的名字 */
                daemonName: string;
                note: string | null;
            } | null;
        };
        /** @description 任务：一次单盘执行，所有 source 共用。受理打印请求或观察到外部运行时建立；包含本次文件传输；重打建立新任务。未知的订单、版本、文件、操作者、物理时间为 null */
        Job: {
            /** Format: uuid */
            id: string;
            source: components["schemas"]["JobSource"];
            printer: {
                /** Format: uuid */
                id: string;
                name: string;
            };
            /** @description 运行标识；尚未观察到运行时为 null */
            runIdentity?: string | null;
            /** @description 关联订单；未关联时为 null */
            order: {
                /** Format: uuid */
                id: string;
                number: number;
                owner: components["schemas"]["Person"];
                versionN: number;
            } | null;
            /** @description 关联订单的第 N 次执行；未关联时为 null */
            attempt: number | null;
            /** @description 已关联订单：申请者原文件名。未关联订单：仅 printer:operate 可见。未知时为 null */
            fileName: string | null;
            plateIndex: number | null;
            phase: components["schemas"]["JobPhase"];
            /** @enum {string|null} */
            pausedFrom: "PREPARING" | "PRINTING" | null;
            pauseReason: components["schemas"]["PauseReason"] | null;
            outcome: components["schemas"]["JobOutcome"] | null;
            /** @description 固件或技术失败原因原文、停止原因；不含人工判定 */
            failReason: string | null;
            /**
             * Format: date-time
             * @description 任务建立时间（面板受理，或首次观察到外部运行）
             */
            observedAt: string;
            /**
             * Format: date-time
             * @description 面板受理时间；EXTERNAL 为 null
             */
            dispatchedAt: string | null;
            dispatchedBy?: components["schemas"]["Person"] | null;
            /** @description 面板开打时发给打印机的校准选项（含按默认值补上的项）；外部任务为 null */
            printOptions?: components["schemas"]["PrintOptions"] | null;
            /** @description 面板开打时是否开启延时摄影；外部任务为 null */
            timelapse?: boolean | null;
            /**
             * Format: date-time
             * @description 固件确认的开打时间；未知为 null
             */
            startedAt: string | null;
            /**
             * Format: date-time
             * @description 固件确认的结束时间；未知为 null（含经收束的未知任务）
             */
            endedAt: string | null;
            /** @description 打印机最近一次上报的本任务进度；固件确认结束后保留结束前最后一次。未收到进度时为 null。不表示任务仍在运行 */
            lastProgress: {
                percent: number;
                layer: number | null;
                totalLayers: number | null;
                /** Format: date-time */
                reportedAt: string;
            } | null;
            /** @description 收束记录。技术结束或确认运行不会继续时存在；不表示打印成功或失败 */
            closure?: {
                /** Format: date-time */
                at: string;
                /** @enum {string} */
                reason: "TECHNICAL_END" | "NO_LONGER_CURRENT";
            } | null;
            /** @description 事后关联记录；受理时已关联订单的任务为 null */
            link?: {
                /** Format: date-time */
                at: string;
                by: components["schemas"]["Person"] | null;
                /**
                 * @description VERIFIED：系统核对文件一致；OPERATOR_CONFIRMED：内容未知，经操作员确认
                 * @enum {string}
                 */
                basis: "VERIFIED" | "OPERATOR_CONFIRMED";
            } | null;
            /** @description 本次输入的零件清单；未知为 null */
            parts: components["schemas"]["Part"][] | null;
            /** @description 固件确认已跳过的零件。未知为 null；已知且无跳过为空数组。与任务结果无关 */
            skippedParts: number[] | null;
            endPhoto: {
                /** Format: date-time */
                capturedAt: string;
                /**
                 * Format: uri
                 * @description 短期签名链接
                 */
                url: string;
            } | null;
            /** @description 本次输入的切片信息快照，不随订单当前版本变化。外部任务等未知时为 null；旧服务端可能不返回 */
            input?: {
                /**
                 * Format: uri
                 * @description 盘预览图
                 */
                thumbnailUrl: string | null;
                /** @description 切片预计用时 */
                printSeconds: number | null;
                /** @description 切片预估总克数 */
                weightGrams: number | null;
                /** @description 切片里本盘用到的耗材和预估克数 */
                filaments: components["schemas"]["SliceFilament"][];
                /** @description 文件已按保留天数清理，不能再下载 */
                fileExpired: boolean;
            } | null;
            /** @description 面板开打时的切片耗材到料位映射；外部任务为 null；旧服务端可能不返回 */
            mapping?: components["schemas"]["MappingEntry"][] | null;
        };
        /** @description 外部服务测试结果 */
        TestResult: {
            ok: boolean;
            /** @description 失败时的原因 */
            detail: string | null;
        };
        /** @description 本机备份库中的一份快照 */
        Backup: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MANUAL" | "SCHEDULED" | "PRE_MIGRATION";
            /** @enum {string} */
            status: "RUNNING" | "SUCCEEDED" | "FAILED";
            /** Format: date-time */
            startedAt: string;
            /** Format: date-time */
            finishedAt: string | null;
            /**
             * Format: date-time
             * @description 数据库快照时刻；恢复后数据截至此刻
             */
            snapshotAt: string | null;
            /** @description 本次写入备份库的新增大小（数据库快照、配置与库中原先没有的对象）；未完成时为 null */
            addedBytes: number | null;
            /** @description 读取失败或哈希不符的对象数；未失败或非对象原因失败时为 null */
            failedObjects: number | null;
            /**
             * @description 失败原因分类；STORAGE_FULL 备份目录写不进去，OBJECTS_UNREADABLE 有对象缺失、读取失败或哈希不符
             * @enum {string|null}
             */
            errorCode: "STORAGE_FULL" | "OBJECTS_UNREADABLE" | "INTERNAL" | null;
            /** @description 失败时的完整原因，只给管理员 */
            error: string | null;
            createdBy: components["schemas"]["Person"] | null;
        };
        PickupCode: {
            /** @description 只在签发时返回一次 */
            code: string;
            /** Format: date-time */
            expiresAt: string;
        };
        PickupLookup: {
            order: components["schemas"]["OrderSummary"];
            storageSlot: string;
            /** Format: uri */
            photoUrl: string | null;
            /** Format: date-time */
            codeExpiresAt: string;
        };
        Overview: {
            printers: components["schemas"]["PrinterCard"][];
            queue: {
                waiting: number;
                /** @description 新提交订单的预计等待区间；关闭「向用户显示预计等待时间」或资料不足无法估计时为 null */
                wait: {
                    minSeconds: number;
                    maxSeconds: number;
                } | null;
                /** @description x-requires: order:review */
                pendingReview?: number;
                /**
                 * Format: date-time
                 * @description x-requires: order:review。等得最久的一单进入待审核的时间；没有待审核时为 null
                 */
                pendingReviewSince?: string | null;
                /** @description x-requires: order:review。待审核里属于修改文件的单数 */
                pendingRevisions?: number;
                /**
                 * Format: date-time
                 * @description x-requires: settings:manage。数据恢复到的时间，有值时管理员看到横幅"数据已恢复到 <时间>，之后提交的订单需要申请者重新提交"
                 */
                restoredTo?: string | null;
            };
        };
        /** @description 耗材型号：品牌、材料、子类型、喷嘴温度范围和色卡。颜色是目录行和料位各自的属性，色卡只给颜色起名 */
        FilamentType: {
            /** Format: uuid */
            id: string;
            /** @description 品牌，如 Bambu；null = 通用 */
            brand: string | null;
            material: string;
            subType: string | null;
            /** @description 喷嘴温度下限，℃；未知为 null */
            nozzleTempMin: number | null;
            /** @description 喷嘴温度上限，℃；未知为 null */
            nozzleTempMax: number | null;
            /** @description 支撑专用耗材。派单映射不检查（用哪卷料由切片决定） */
            support: boolean;
            /** @description 支撑耗材适配的主体材料，如 [PLA, PETG]；非支撑耗材为空。派单映射不检查 */
            pairsWith: string[];
            /** @description 色卡：这个系列出的颜色；通用型号一般为空 */
            colours: components["schemas"]["FilamentColour"][];
            /**
             * @description 手动添加 / 打印机换料时自动加入 / 随版本内置。内置型号的色卡随版本更新，不能手动改
             * @enum {string}
             */
            origin: "MANUAL" | "PRINTER" | "BUILTIN";
            version: number;
        };
        FilamentColour: {
            /** @description 主色，多色为第一个颜色；按它匹配颜色值 */
            colour: string;
            /** @description 全部颜色，单色就一个；渐变、多拼色按顺序 */
            colours: string[];
            pattern: components["schemas"]["ColourPattern"];
            transparency: components["schemas"]["Transparency"];
            /** @description 按语言的色名，如 {"zh-CN": "湖蓝", "en": "Lake Blue"}；当前语言没有时取任一 */
            names: {
                [key: string]: string;
            };
            /** @description 厂商色号，与打印机上报的料位色号同格式（如拓竹「A01-K1」） */
            code: string | null;
        };
        CatalogRow: {
            /** Format: uuid */
            id: string;
            /**
             * @description 手动添加 / 打印机换料时自动加入。只说明来源
             * @enum {string}
             */
            origin: "MANUAL" | "PRINTER";
            modelIds: string[];
            type: components["schemas"]["FilamentType"];
            /** @description #RRGGBB */
            colour: string;
            /** @description 色名，只用于显示；没填时按型号色卡取（当前语言） */
            colourName: string | null;
            /** @description 已装上 / 需要换料。按开放给选手的打印机当前料位现算，只用于显示 */
            loaded: boolean;
            hidden: boolean;
            sort: number;
            note: string | null;
            version: number;
        };
        Resources: {
            printers: {
                modelId: string;
                modelName: string;
                nozzles: components["schemas"]["Nozzle"][];
                count: number;
                available: number;
                /** @description 这个机型本场能用的板型 */
                bedTypes: string[];
            }[];
            catalog: components["schemas"]["CatalogRow"][];
            wait: {
                minSeconds: number;
                maxSeconds: number;
            } | null;
            /** @description 自选板打开时为各机型板型的并集；提交页按选中各盘的机型取交集 */
            bedTypes: string[] | null;
        };
        PrinterModel: {
            /** @description 适配器报的机型 ID */
            id: string;
            name: string;
            brand: string;
            /** @description 这个机型的打印机台数，含停用的 */
            printers: number;
            /** @description 这些打印机装着的喷嘴口径，去重升序 */
            nozzleDiameters: number[];
            /** @description 适配器声明这个机型能装的板型，取切片里的板型名 */
            bedTypeOptions: string[];
            /** @description 本场能用的板型，是 bedTypeOptions 的子集 */
            bedTypes: string[];
            note: string | null;
            version: number;
        };
        /** @description 内置工作量证明。浏览器在 0 到 maxNumber 之间找出让 SHA-256(salt + 数) 等于 challenge 的数，答案连同签名原样带回 */
        PowChallenge: {
            /** @enum {string} */
            algorithm: "SHA-256";
            /** @description 十六进制 */
            challenge: string;
            salt: string;
            maxNumber: number;
            signature: string;
        };
        /** @description 外部提供商；前端按 provider 加载对应脚本 */
        ExternalCaptcha: {
            siteKey: string;
            /**
             * Format: uri
             * @description 只在自定义提供商时有值
             */
            scriptUrl: string | null;
            /** @description 只在自定义提供商时有值 */
            tokenField: string | null;
        };
        TodoItem: {
            /** @enum {string} */
            kind: "STORE" | "ATTENTION" | "PAUSED_TOO_LONG" | "START_UNCONFIRMED" | "UNKNOWN_OUTCOME" | "UNCLAIMED" | "CLEAR_BED" | "LOW_FILAMENT";
            /** Format: date-time */
            since: string;
            /** Format: uuid */
            orderId: string | null;
            /** @description 订单号，界面上显示成 #0027；与订单无关时为 null */
            orderNumber: number | null;
            /** Format: uuid */
            printerId: string | null;
            /** @description 与打印机无关时为 null */
            printerName: string | null;
            data: {
                [key: string]: unknown;
            };
        };
        User: {
            /** Format: uuid */
            id: string;
            username: string;
            displayName: string;
            email: string | null;
            phone: string | null;
            role: components["schemas"]["Role"];
            /** Format: uri */
            avatarUrl: string | null;
            disabled: boolean;
            /** Format: date-time */
            createdAt: string;
            version: number;
        };
        Me: {
            user: components["schemas"]["User"];
            locale: string;
            /** @description 按角色和设置开关算好的权限节点 */
            permissions: components["schemas"]["Permission"][];
        };
        AuthMethods: {
            register: ("OIDC" | "OPEN" | "INVITE" | "PHONE")[];
            oidc: {
                id: string;
                displayName: string;
                /**
                 * Format: uri
                 * @description 提供方图标；未设置时为 null
                 */
                iconUrl: string | null;
            }[];
            emailDomains: string[] | null;
            setupRequired: boolean;
        };
        Invite: {
            /** Format: uuid */
            id: string;
            label: string;
            maxUses: number;
            usedCount: number;
            /** Format: date-time */
            expiresAt: string | null;
            /** Format: date-time */
            revokedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            /** @description 明文，大写；邀请码不是凭据，随时可以再复制 */
            code: string;
        };
        Daemon: {
            /** Format: uuid */
            id: string;
            name: string;
            online: boolean;
            daemonVersion: string | null;
            protocolVersion: string | null;
            platform: string | null;
            /** Format: date-time */
            lastSeenAt: string | null;
            /** @description 当前连接的 IP；不在线为 null */
            connectedIp: string | null;
            /** @description 面板到守护进程最近一次心跳的往返延迟（毫秒），只在内存里，不存历史；不在线或还没测到为 null */
            latencyMs: number | null;
            /** @description 公钥（SPKI DER）的 SHA-256，64 位小写十六进制，和守护进程注册时打印的一致；更换密钥后、新安装命令跑完前为 null */
            keyFingerprint: string | null;
            /**
             * Format: date-time
             * @description 最近一次更换密钥的时间
             */
            keyReplacedAt: string | null;
            printerCount: number;
            /** @description 名下打印机按状态计数；离线单独计，不再算进 attention */
            printerCounts: {
                available: number;
                working: number;
                attention: number;
                clearingRequired: number;
                offline: number;
            };
            /** @description 最近一次主机状态，只在内存里，不存历史；不在线或还没报过为 null。只给管理员 */
            hostStats: null | components["schemas"]["DaemonHostStats"];
            /** @description 最近一次连接因协议版本太老被拒绝；名下打印机只算离线，不另挂异常原因。升级后重新连上即为 false */
            needsUpgrade: boolean;
            /** @description 最近一次连上时报的适配器；从没连上过为空 */
            adapters: {
                brand: string;
                version: string;
            }[];
            version: number;
        };
        /** @description daemon 所在主机的状态，拿不到的字段为 null；磁盘指 daemon 临时目录所在的盘 */
        DaemonHostStats: {
            /** Format: date-time */
            reportedAt: string;
            cpuPercent: number | null;
            load1: number | null;
            load5: number | null;
            load15: number | null;
            memUsedBytes: number | null;
            memTotalBytes: number | null;
            diskFreeBytes: number | null;
            diskTotalBytes: number | null;
            uptimeSeconds: number | null;
            os: string | null;
            arch: string | null;
        };
        StorageUsage: {
            /** @enum {string} */
            kind: "LOCAL";
            /** @description 存放文件的目录 */
            directory: string;
            /** @description 登记在这个存储里的文件总大小 */
            usedBytes: number;
            fileCount: number;
            /** @description 所在磁盘已用；读不到为 null */
            diskUsedBytes: number | null;
            /** @description 所在磁盘总量；读不到为 null */
            diskTotalBytes: number | null;
        };
        Enrollment: {
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            expiresAt: string;
            /** @description 在守护进程所在电脑上执行的安装命令，内含一次性令牌；只在创建时返回。令牌以 pre_ 开头，便于在日志、聊天记录里扫描泄漏 */
            commands: {
                linux: string;
                windows: string;
                docker: string;
            };
        };
        /** @enum {string} */
        FormFieldType: "TEXT" | "TEXTAREA" | "SINGLE" | "MULTI" | "NUMBER";
        FormField: {
            id: string;
            label: string;
            type: components["schemas"]["FormFieldType"];
            required: boolean;
            options?: string[];
            /** @description 显示在标题下方的说明，Markdown 格式 */
            description?: string;
            placeholder?: string;
            /** @description 文本字段的最少字数（去掉首尾空白后） */
            minLength?: number;
            /** @description 文本字段的最多字数 */
            maxLength?: number;
            /** @description 数字字段的最小值（含） */
            min?: number;
            /** @description 数字字段的最大值（含） */
            max?: number;
        };
        Form: {
            /** Format: uuid */
            versionId: string;
            fields: components["schemas"]["FormField"][];
            /** Format: date-time */
            createdAt: string;
        };
        SettingsSection: {
            /** @enum {string} */
            section: "site" | "accounts" | "orders" | "filament" | "devices" | "notifications" | "data";
            /** @description 键是参数的英文名，定义表见代码；不含密钥 */
            values: {
                [key: string]: unknown;
            };
            defaults: {
                [key: string]: unknown;
            };
            /** @description 这个分区的密钥字段（SMTP 密码、Client Secret 等）。只写不读，永远不返回明文 */
            secrets: {
                [key: string]: {
                    set: boolean;
                    /** @description 由同名环境变量提供，以环境变量为准，不能通过接口替换 */
                    fromEnv: boolean;
                    /**
                     * Format: date-time
                     * @description 经接口最近一次替换的时间；未设置或 fromEnv = true 时为 null
                     */
                    updatedAt: string | null;
                    /** @description 密钥末 4 位，用于辨认；未设置、fromEnv = true 或密钥短于 12 位时为 null */
                    hint: string | null;
                };
            };
            /** @description 只读信息，不能通过接口修改，如存储后端的提供商、Endpoint、Bucket，外部登录的回调地址 */
            info: {
                [key: string]: unknown;
            };
            version: number;
            /** Format: date-time */
            updatedAt: string | null;
            updatedBy: components["schemas"]["Person"] | null;
        };
        PublicSettings: {
            orgName: string;
            /**
             * Format: uri
             * @description 站点图标；未设置时为 null，界面用默认图标
             */
            siteIconUrl: string | null;
            timezone: string;
            defaultLocale: string;
            overviewPublic: boolean;
            guestStream: boolean;
            /** @description 上传大小上限，由部署配置提供。前端按此值在上传前拦截；服务端超限返回 413 PAYLOAD_TOO_LARGE，params.maxBytes 为对应上限 */
            uploadLimits: {
                /** @description .gcode.3mf 文件（uploadFile） */
                modelFileBytes: number;
                /** @description 图片（头像、入库照片、设置用图片） */
                imageBytes: number;
            };
        };
        AuditEntry: {
            id: number;
            /** Format: date-time */
            at: string;
            /** @enum {string} */
            actorType: "USER" | "SYSTEM" | "DAEMON" | "PRINTER";
            actor: components["schemas"]["Person"] | null;
            action: string;
            targetType: string | null;
            targetId: string | null;
            before: unknown;
            after: unknown;
            reason: string | null;
            /** @enum {string} */
            result: "OK" | "FAILED" | "DENIED";
            requestId: string | null;
            ip: string | null;
        };
        Notification: {
            /** Format: uuid */
            id: string;
            event: string;
            /** Format: uuid */
            orderId: string | null;
            /** Format: uuid */
            printerId: string | null;
            data: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            readAt: string | null;
        };
        Announcement: {
            /** Format: uuid */
            id: string;
            /** @description 变量已替换的 Markdown，前端按允许的子集渲染 */
            body: string;
            /** @description 原文，带 {{变量名}}，编辑用 */
            bodyMd?: string;
            /** Format: date-time */
            expiresAt: string | null;
            /** @description 本人是否关掉过；访客恒为 false */
            dismissed: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        StorageSlots: {
            zones: {
                zone: string;
                rows: number;
                /** @description 每排格数 */
                cells: number;
            }[];
            occupied: components["schemas"]["OccupiedSlot"][];
            /** @description 编号已不在布局里、但还有待取件订单放着的格子 */
            orphaned: components["schemas"]["OccupiedSlot"][];
        };
        OccupiedSlot: {
            /** @description 区-排-格，如 A-2-3 */
            slot: string;
            /** Format: uuid */
            orderId: string;
            /** @description 订单号，界面上显示成 #0027 */
            orderNumber: number;
        };
        LoginMethods: {
            hasPassword: boolean;
            providers: {
                providerId: string;
                displayName: string;
                /**
                 * Format: uri
                 * @description 提供方图标；未设置时为 null
                 */
                iconUrl: string | null;
                /** @description 管理员要求必须绑定；没绑的不能提交订单，绑了的不能解绑 */
                required: boolean;
                identity: {
                    /** @description 外部账户的显示名或邮箱 */
                    accountLabel: string | null;
                    /** Format: date-time */
                    linkedAt: string;
                } | null;
            }[];
        };
        NotificationPref: {
            event: string;
            /** @enum {string} */
            channel: "IN_APP" | "EMAIL" | "FEISHU";
            enabled: boolean;
            /** @description 驳回、可取件的站内通知关不掉 */
            locked?: boolean;
        };
    };
    responses: {
        /** @description 错误 */
        Problem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description 命令已发出 */
        Accepted: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["CommandAccepted"];
            };
        };
        /** @description 成功 */
        NoContent: {
            headers: {
                [name: string]: unknown;
            };
            content?: never;
        };
    };
    parameters: {
        OrderId: string;
        PrinterId: string;
        JobId: string;
        VersionN: number;
        AnnouncementId: string;
        Limit: number;
        Cursor: string;
        /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
        IdempotencyKey: string;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getAuthMethods: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthMethods"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setup: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    username: string;
                    password: string;
                    displayName: string;
                    orgName: string;
                    timezone: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    username: string;
                    password: string;
                    captcha?: {
                        challengeId: string;
                        answer: string;
                    };
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    issueCaptcha: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        challengeId: string;
                        /** @enum {string} */
                        provider: "BUILTIN_POW" | "TURNSTILE" | "RECAPTCHA" | "HCAPTCHA" | "CUSTOM";
                        payload: components["schemas"]["PowChallenge"] | components["schemas"]["ExternalCaptcha"];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    sendOtp: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    channel: "SMS" | "EMAIL";
                    target: string;
                    /** @enum {string} */
                    purpose: "REGISTER" | "VERIFY_EMAIL" | "RESET_PASSWORD";
                    captcha?: {
                        challengeId: string;
                        answer: string;
                    };
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    register: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    method: "OPEN" | "INVITE" | "PHONE";
                    username: string;
                    password?: string;
                    displayName: string;
                    email?: string;
                    inviteCode?: string;
                    phone?: string;
                    otp?: string;
                    captcha?: {
                        challengeId: string;
                        answer: string;
                    };
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    resetPassword: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    email: string;
                    otp: string;
                    password: string;
                    captcha?: {
                        challengeId: string;
                        answer: string;
                    };
                };
            };
        };
        responses: {
            /** @description 成功，已登录 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    oidcStart: {
        parameters: {
            query?: {
                mode?: "LOGIN" | "LINK";
            };
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 跳到提供方 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    oidcCallback: {
        parameters: {
            query?: {
                code?: string;
                state?: string;
            };
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 登录完成，跳回界面 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    updateMe: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    displayName?: string;
                    /** @enum {string} */
                    locale?: "zh-CN" | "en";
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    changePassword: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    current?: string;
                    next: string;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    setAvatar: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listMyIdentities: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginMethods"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    unlinkIdentity: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                providerId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginMethods"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getNotificationPrefs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["NotificationPref"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setNotificationPrefs: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    prefs: components["schemas"]["NotificationPref"][];
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["NotificationPref"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    uploadFile: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                    captchaChallengeId?: string;
                    captchaAnswer?: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileCheck"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getFileCheck: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                fileId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileCheck"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listOrders: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                page?: number;
                /** @description 逗号分隔的状态 */
                status?: string;
                ownerId?: string;
                printerId?: string;
                number?: number;
                /** @description 搜文件名、订单号、申请者 */
                q?: string;
                submittedFrom?: string;
                submittedTo?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["OrderSummary"][];
                        /** @description 符合筛选的订单数 */
                        total: number;
                        counts: {
                            PENDING_REVIEW: number;
                            QUEUED: number;
                            DISPATCHED: number;
                            PRINTING: number;
                            FAILED: number;
                            PRINTED: number;
                            READY: number;
                        };
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    submitOrders: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    fileId: string;
                    plates: number[];
                    colourPref: components["schemas"]["ColourPref"];
                    bedType?: string | null;
                    /** Format: uuid */
                    formVersionId: string;
                    answers: {
                        fieldId: string;
                        value: unknown;
                    }[];
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        orders: components["schemas"]["OrderSummary"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listMyOrders: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description 逗号分隔的状态 */
                status?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["OrderSummary"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getOrderByNumber: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                number: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    addOrderNote: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    note: string;
                    /** @default false */
                    noteVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderRecord"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listOrderRecords: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["OrderRecord"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    addDeviceStopNote: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    refRecordId: string;
                    note: string;
                    /** @default false */
                    noteVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderRecord"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    downloadVersionFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
                n: components["parameters"]["VersionN"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 跳到签名链接 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    getOrderParts: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        parts: components["schemas"]["Part"][];
                        /** Format: uri */
                        topUrl: string | null;
                        /** Format: uri */
                        pickUrl: string | null;
                        skipped: number[];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    approveOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    /** Format: uuid */
                    versionId: string;
                    /** @description 备注 */
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    rejectOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    /** Format: uuid */
                    versionId: string;
                    reason: string;
                    /** @default true */
                    reasonVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    reviseOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    /** Format: uuid */
                    fileId: string;
                    plate: number;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    withdrawRevision: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    /** Format: uuid */
                    versionId: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    restoreVersion: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
                n: components["parameters"]["VersionN"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    cancelOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    reason: string;
                    /** @default true */
                    reasonVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    reprintOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedStatus: "FAILED" | "PRINTED";
                    /** @description 备注 */
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    declineReprint: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedStatus: "FAILED";
                    reason: string;
                    /** @default true */
                    reasonVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    revokeReprintDecline: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    resolveUnknownOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedStatus: "DISPATCHED" | "PRINTING";
                    /**
                     * Format: uuid
                     * @description 结局未知的关联任务
                     */
                    expectedJobId: string;
                    /** @enum {string} */
                    action: "CONFIRM_PRINTED" | "REQUEUE";
                    /**
                     * @description 现场确认该任务的运行不会继续。打印机报告空闲时必须为 true
                     * @default false
                     */
                    siteConfirmed?: boolean;
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    storeOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** @enum {string} */
                    expectedStatus: "PRINTED";
                    /**
                     * Format: uuid
                     * @description 订单最近一个 ENDED 任务
                     */
                    expectedJobId: string;
                    /** @description 区-排-格，如 A-2-3 */
                    slot: string;
                    /** @enum {string} */
                    bedCleared: "true";
                    photo: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    disposeOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedStatus: components["schemas"]["OrderStatus"];
                    reason: string;
                    /** @default false */
                    reasonVisible?: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    issuePickupCode: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedStatus: "READY";
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PickupCode"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listTimelapses: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Timelapse"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    viewTimelapse: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: components["parameters"]["OrderId"];
                timelapseId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 跳到签名链接；每次记审计 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    getQueue: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["QueueEntry"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    reorderQueue: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    orderId: string;
                    /** Format: uuid */
                    afterOrderId: string | null;
                    expectedStatus: components["schemas"]["OrderStatus"];
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["QueueEntry"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getDispatchSuggestions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Suggestion"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getDispatchOptions: {
        parameters: {
            query?: {
                orderId?: string;
                fileId?: string;
                /** @description 盘序号，与 fileId 同用 */
                plate?: number;
                /** @description 动态流量校准的当前选择。带 AB 热端挂架的机型按它向打印机请求热端方案，改了要重新取；省略按系统设置里的默认值 */
                flowCalibration?: components["schemas"]["PrintOption"];
            };
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DispatchOptions"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    dispatchOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    orderId: string;
                    /** @enum {string} */
                    expectedStatus: "QUEUED";
                    /** @enum {string} */
                    expectedState: "AVAILABLE";
                    bedType?: string | null;
                    /** @default false */
                    bedTypeMismatchConfirmed?: boolean;
                    /**
                     * @description 豁免维护标记
                     * @default false
                     */
                    maintenanceConfirmed?: boolean;
                    mapping: components["schemas"]["MappingEntry"][];
                    printOptions?: components["schemas"]["PrintOptions"];
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    printFile: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    fileId: string;
                    plate: number;
                    /** @enum {string} */
                    expectedState: "AVAILABLE";
                    bedType?: string | null;
                    /** @default false */
                    bedTypeMismatchConfirmed?: boolean;
                    /**
                     * @description 豁免维护标记
                     * @default false
                     */
                    maintenanceConfirmed?: boolean;
                    mapping: components["schemas"]["MappingEntry"][];
                    printOptions?: components["schemas"]["PrintOptions"];
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    listPrinters: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["PrinterDetail"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createPrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    daemonId: string;
                    brand: string;
                    serial: string;
                    host: string;
                    name: string;
                    /** @description 面板经 daemon 的已认证连接转交，不落库、不进日志 */
                    accessCode: string;
                    /** @description 备注，给工作人员看；重新绑定时不传则保留原来的 */
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getPrinter: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    deletePrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    updatePrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    name?: string;
                    host?: string;
                    disabled?: boolean;
                    /** @description 备注，给工作人员看；null 或空串清空 */
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setPrinterOpen: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    open: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setTrayGrams: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
                /** @description AMS 编号；外挂料 = -1 */
                unit: number;
                slot: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    grams: number;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Tray"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setTrayFilament: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
                /** @description AMS 编号；外挂料 = -1 */
                unit: number;
                slot: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * Format: uuid
                     * @description 耗材型号
                     */
                    typeId: string;
                    colour: string;
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    setPrinterStar: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    starred: boolean;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterCard"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setMaintenance: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    reason: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    clearMaintenance: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    setPrinterAccessCode: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    accessCode: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    stopPrint: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    expectedState: components["schemas"]["PrinterState"];
                    /**
                     * Format: uuid
                     * @description 目标任务
                     */
                    expectedJobId: string;
                    /** @description 目标运行（job.runIdentity）；任务尚无运行标识时为 null */
                    expectedRunIdentity: string | null;
                    reason: string;
                    /** @default true */
                    reasonVisible?: boolean;
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    resolveError: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
                errorId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description 必须是这条报错的 actions 之一 */
                    action: string;
                    /** @default false */
                    onSiteConfirmed?: boolean;
                    /**
                     * Format: uuid
                     * @description destructive 动作必填
                     */
                    expectedJobId?: string | null;
                    /** @description destructive 动作且任务有运行标识时必填 */
                    expectedRunIdentity?: string | null;
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    controlPrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    action: string;
                    args: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    refreshPrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    getPrinterStorage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 用量和文件列表 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        media: {
                            /**
                             * @example INTERNAL
                             * @example SD
                             */
                            medium: string;
                            present: boolean;
                            freeBytes?: number;
                            totalBytes?: number;
                        }[];
                        files: {
                            medium?: string;
                            /** @description 打印机上的路径 */
                            name: string;
                            sizeBytes?: number;
                            /** Format: date-time */
                            modifiedAt?: string;
                            /** @description 是否系统文件 */
                            system: boolean;
                        }[];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    releasePrinter: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedState: "ATTENTION";
                    /** @description 必填，写进审计 */
                    reason: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listPrinterEvents: {
        parameters: {
            query?: {
                cursor?: string;
            };
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            /** Format: uuid */
                            id: string;
                            /**
                             * @description data 按种类带：
                             *     JOB_STARTED、JOB_ENDED：fileName、orderNumber（无订单为 null）；JOB_ENDED 另带 outcome（FINISHED、FAILED，未知为 null）。
                             *     PAUSED：reason（USER、ERROR、RUNOUT）；ERROR、HMS、ERROR_CLEARED：vendorCode、message。
                             *     CONNECTION_UP：downSeconds（断开了多久）；REFILL：tray（料位标签）。
                             *     SETTING_CHANGED：setting（如 nozzle1、bed、speed、light、fan.part）、from、to。
                             *     MAINTENANCE_SET：reason；ATTENTION_RELEASED：reason（解除时填写的原因）。
                             * @enum {string}
                             */
                            kind: "JOB_STARTED" | "JOB_ENDED" | "PAUSED" | "RESUMED" | "ERROR" | "HMS" | "ERROR_CLEARED" | "CONNECTION_DOWN" | "CONNECTION_UP" | "REFILL" | "SETTING_CHANGED" | "BED_CLEARED" | "MAINTENANCE_SET" | "MAINTENANCE_CLEARED" | "ATTENTION_RELEASED";
                            /** Format: date-time */
                            at: string;
                            /** Format: uuid */
                            jobId: string | null;
                            /** @description 谁做的；设备上报和系统动作为 null */
                            actor: components["schemas"]["Person"] | null;
                            data: Record<string, never>;
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    confirmBedCleared: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedState: "CLEARING_REQUIRED";
                    /** Format: uuid */
                    expectedJobId: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterDetail"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listPrinterErrors: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            error: components["schemas"]["ActiveError"];
                            /** Format: date-time */
                            clearedAt: string | null;
                            /** @enum {string|null} */
                            clearedBy: "PANEL" | "DEVICE" | "UNKNOWN" | null;
                            resolvedAction: string | null;
                            resolvedBy: components["schemas"]["Person"] | null;
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    putPrinterPresence: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description 这个浏览器 SSE 连接的 ID，用来区分同一个人开的多个页面 */
                    streamId: string;
                };
            };
        };
        responses: {
            /** @description 已记下 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    deletePrinterPresence: {
        parameters: {
            query: {
                streamId: string;
            };
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 已去掉 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    listPrinterJobs: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Job"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    openCameraSession: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        kind: "VIDEO";
                        /** Format: uri */
                        whepUrl: string | null;
                        /** Format: uri */
                        hlsUrl: string | null;
                        /** @enum {string} */
                        prefer: "WEBRTC" | "LLHLS";
                        token: string;
                        /** Format: date-time */
                        expiresAt: string;
                        /** @enum {string|null} */
                        transport: "SRT" | "RTSPS" | null;
                    } | {
                        /** @enum {string} */
                        kind: "JPEG_FRAMES";
                        /** Format: uri */
                        wsUrl: string;
                        /** Format: date-time */
                        expiresAt: string;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    cameraSnapshot: {
        parameters: {
            query?: never;
            header?: {
                "If-None-Match"?: string;
            };
            path: {
                printerId: components["parameters"]["PrinterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 内存里最新一张 JPEG */
            200: {
                headers: {
                    "X-Captured-At"?: string;
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "image/jpeg": string;
                };
            };
            /** @description 没变 */
            304: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    listJobs: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                page?: number;
                printerId?: string;
                /** @description 逗号分隔。ORDER：已关联订单；UPLOAD：面板发起、未关联订单；EXTERNAL：从打印机发起、未关联订单 */
                origin?: string;
                /** @description 逗号分隔。ACTIVE：未结束；FINISHED：打印完成；FAILED：打印失败；NOT_STARTED：文件下发失败、开打前报错或开打前停止；UNKNOWN：已收束但结果未知 */
                result?: string;
                /** @description 搜文件名、订单号 */
                q?: string;
                observedFrom?: string;
                observedTo?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Job"][];
                        /** @description 符合筛选的任务数 */
                        total: number;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                jobId: components["parameters"]["JobId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Job"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    downloadJobFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                jobId: components["parameters"]["JobId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 跳到签名链接 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    linkJobOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                jobId: components["parameters"]["JobId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    orderId: string;
                    /** @enum {string} */
                    expectedOrderStatus: "QUEUED";
                    /**
                     * @description 确认任务内容与订单当前通过版本一致；系统无法核对时必须为 true
                     * @default false
                     */
                    confirmMatch?: boolean;
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Job"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    skipJobParts: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                jobId: components["parameters"]["JobId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description 目标运行 */
                    expectedRunIdentity: string;
                    partIds: number[];
                };
            };
        };
        responses: {
            202: components["responses"]["Accepted"];
            default: components["responses"]["Problem"];
        };
    };
    closeUnknownJob: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                jobId: components["parameters"]["JobId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @default false */
                    siteConfirmed?: boolean;
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Job"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listRedemptions: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            order: components["schemas"]["OrderSummary"];
                            /** Format: date-time */
                            redeemedAt: string;
                            redeemedBy: components["schemas"]["Person"];
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listStorageSlots: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageSlots"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    lookupPickup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PickupLookup"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    redeemPickup: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    expectedStatus: "READY";
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderSummary"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getOverview: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Overview"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getResources: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Resources"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getTodo: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["TodoItem"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getCatalog: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["CatalogRow"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createCatalogRow: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    modelIds: string[];
                    /**
                     * Format: uuid
                     * @description 耗材型号
                     */
                    typeId: string;
                    colour: string;
                    /** @description 色名，只用于显示；不填按型号色卡取 */
                    colourName?: string | null;
                    note?: string | null;
                    sort?: number;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogRow"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listFilamentTypes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["FilamentType"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createFilamentType: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description 品牌，如 Bambu；null = 通用 */
                    brand: string | null;
                    /** @description 如 PLA、PETG */
                    material: string;
                    /** @description 如 Basic、Matte、Metal、HF */
                    subType: string | null;
                    /** @description 喷嘴温度下限，℃ */
                    nozzleTempMin?: number | null;
                    /** @description 喷嘴温度上限，℃；不小于下限 */
                    nozzleTempMax?: number | null;
                    /** @description 支撑专用耗材 */
                    support?: boolean;
                    /** @description 支撑耗材适配的主体材料；非支撑耗材为空 */
                    pairsWith?: string[];
                    /** @description 整张色卡，颜色值不重复 */
                    colours?: components["schemas"]["FilamentColour"][];
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FilamentType"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    importFilamentColours: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        typesCreated: number;
                        coloursAdded: number;
                        coloursUpdated: number;
                        /** @description 属于内置型号而跳过的颜色数 */
                        skippedBuiltin: number;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    deleteFilamentType: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                typeId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    updateFilamentType: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                typeId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    /** @description 品牌，如 Bambu；null = 通用 */
                    brand?: string | null;
                    /** @description 如 PLA、PETG */
                    material?: string;
                    /** @description 如 Basic、Matte、Metal、HF */
                    subType?: string | null;
                    /** @description 喷嘴温度下限，℃ */
                    nozzleTempMin?: number | null;
                    /** @description 喷嘴温度上限，℃；不小于下限 */
                    nozzleTempMax?: number | null;
                    /** @description 支撑专用耗材 */
                    support?: boolean;
                    /** @description 支撑耗材适配的主体材料；非支撑耗材为空 */
                    pairsWith?: string[];
                    /** @description 整张色卡，颜色值不重复 */
                    colours?: components["schemas"]["FilamentColour"][];
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FilamentType"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    deleteCatalogRow: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                rowId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    updateCatalogRow: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                rowId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    modelIds?: string[];
                    /** Format: uuid */
                    typeId?: string;
                    colour?: string;
                    colourName?: string | null;
                    hidden?: boolean;
                    sort?: number;
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogRow"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listPrinterModels: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["PrinterModel"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    updatePrinterModel: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                modelId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    bedTypes?: string[];
                    /** @description null 或空串清空 */
                    note?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinterModel"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listUsers: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                q?: string;
                role?: components["schemas"]["Role"];
                disabled?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["User"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    updateUser: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    role?: components["schemas"]["Role"];
                    disabled?: boolean;
                    reason?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["User"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listInvites: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Invite"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createInvite: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    label: string;
                    /** @description 自定义邀请码；不填则随机 6 位，去掉易混字符。不分大小写，存大写；和有效的邀请码重复返回 409 STATE_CONFLICT */
                    code?: string;
                    maxUses: number;
                    /** Format: date-time */
                    expiresAt: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Invite"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    revokeInvite: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                inviteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    listDaemons: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Daemon"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createEnrollment: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Enrollment"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    deleteDaemon: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                daemonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    reason: string;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    updateDaemon: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                daemonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    name: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Daemon"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    rekeyDaemon: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                daemonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Enrollment"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listDiscovered: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                daemonId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["DiscoveredPrinter"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getForm: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Form"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    saveForm: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    basedOnVersionId: string;
                    fields: components["schemas"]["FormField"][];
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Form"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getPublicSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicSettings"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["SettingsSection"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    saveSettingsSection: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                section: "site" | "accounts" | "orders" | "filament" | "devices" | "notifications" | "data";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    values: {
                        [key: string]: unknown;
                    };
                    /** @description 要替换的密钥，整体替换；不带的保持不变。由环境变量提供的不能替换，返回 422 */
                    secrets?: {
                        [key: string]: string;
                    };
                    /**
                     * @description 前端已显示改前改后并经确认
                     * @enum {string}
                     */
                    confirm: "true";
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SettingsSection"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listServiceStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["ServiceStatus"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    testService: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                service: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 测试结果 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TestResult"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    testNotificationEvent: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                event: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description 该事件的模板内容，键同 notifications 分区中的事件模板 */
                    template?: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            /** @description 逐渠道投递结果 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            /** @description 通知渠道标识 */
                            channel: string;
                            ok: boolean;
                            /** @description 失败时的原因 */
                            detail: string | null;
                        }[];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    uploadSettingsImage: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description 已上传 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: uuid */
                        imageId: string;
                        /**
                         * Format: uri
                         * @description 预览链接
                         */
                        url: string;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getStorageUsage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageUsage"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listAudit: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                action?: string;
                actorId?: string;
                targetType?: string;
                targetId?: string;
                from?: string;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["AuditEntry"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listSystemLogs: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                level?: "WARN" | "ERROR";
                source?: string;
                /** @description 只返回最近一次上下文里带这个请求 ID 的条目 */
                requestId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["SystemLogEntry"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    healthCheck: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 正常 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 不可用 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listBackups: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Backup"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createBackup: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 已开始；状态见 listBackups */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Backup"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    downloadBackup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                backupId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 快照导出文件（ZIP，不加密） */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/zip": string;
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getAnnouncement: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Announcement"] | null;
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    publishAnnouncement: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description Markdown 子集：加粗、斜体、链接、有序和无序列表、换行；不支持标题、图片、表格、代码块，原始 HTML 一律过滤。可以写 {{变量名}} */
                    bodyMd: string;
                    /** Format: date-time */
                    expiresAt: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Announcement"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    withdrawAnnouncement: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                announcementId: components["parameters"]["AnnouncementId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    updateAnnouncement: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                announcementId: components["parameters"]["AnnouncementId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    bodyMd?: string;
                    /** Format: date-time */
                    expiresAt?: string | null;
                };
            };
        };
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Announcement"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    dismissAnnouncement: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                announcementId: components["parameters"]["AnnouncementId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    listNotifications: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                unread?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 成功 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Notification"][];
                        nextCursor: string | null;
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    markNotificationsRead: {
        parameters: {
            query?: never;
            header: {
                /** @description 幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个 */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    ids?: string[];
                    all?: boolean;
                };
            };
        };
        responses: {
            204: components["responses"]["NoContent"];
            default: components["responses"]["Problem"];
        };
    };
    stream: {
        parameters: {
            query?: never;
            header?: {
                /** @description 事件 ID 格式是「面板本次启动标识-递增序号」。启动标识和当前不同（面板重启过）或超出补发窗口时，服务端直接发 resync，前端重新拉全部数据。 */
                "Last-Event-ID"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description text/event-stream */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": string;
                };
            };
            default: components["responses"]["Problem"];
        };
    };
}

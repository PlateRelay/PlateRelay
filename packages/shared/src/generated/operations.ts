// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/** 每个接口的方法、路径、需要的权限（满足任意一个即可）和可能返回的错误码（bad_request、maintenance、internal 除外）。 */
export const operations = {
  "getAuthMethods": {
    "method": "GET",
    "path": "/auth/methods",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": false,
    "errorCodes": []
  },
  "setup": {
    "method": "POST",
    "path": "/setup",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED"
    ]
  },
  "login": {
    "method": "POST",
    "path": "/auth/login",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "CAPTCHA_REQUIRED",
      "BAD_CREDENTIALS",
      "ORIGIN_REJECTED",
      "RATE_LIMITED"
    ]
  },
  "logout": {
    "method": "POST",
    "path": "/auth/logout",
    "tag": "auth",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED"
    ]
  },
  "issueCaptcha": {
    "method": "POST",
    "path": "/auth/captcha",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "RATE_LIMITED"
    ]
  },
  "sendOtp": {
    "method": "POST",
    "path": "/auth/otp",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "CAPTCHA_REQUIRED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "RATE_LIMITED",
      "UPSTREAM_UNAVAILABLE"
    ]
  },
  "register": {
    "method": "POST",
    "path": "/auth/register",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "CAPTCHA_REQUIRED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "USERNAME_TAKEN",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "RULE_VIOLATION",
      "ORIGIN_REJECTED",
      "RATE_LIMITED"
    ]
  },
  "resetPassword": {
    "method": "POST",
    "path": "/auth/password-reset",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "CAPTCHA_REQUIRED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "RATE_LIMITED",
      "OTP_INVALID"
    ]
  },
  "oidcStart": {
    "method": "GET",
    "path": "/auth/oidc/{provider}/start",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UPSTREAM_UNAVAILABLE"
    ]
  },
  "oidcCallback": {
    "method": "GET",
    "path": "/auth/oidc/{provider}/callback",
    "tag": "auth",
    "permissions": [
      "public"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UPSTREAM_UNAVAILABLE"
    ]
  },
  "getMe": {
    "method": "GET",
    "path": "/me",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED"
    ]
  },
  "updateMe": {
    "method": "PATCH",
    "path": "/me",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED"
    ]
  },
  "changePassword": {
    "method": "PUT",
    "path": "/me/password",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "BAD_CREDENTIALS",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED",
      "RATE_LIMITED"
    ]
  },
  "setAvatar": {
    "method": "PUT",
    "path": "/me/avatar",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "VALIDATION_FAILED",
      "UNSUPPORTED_FILE",
      "PAYLOAD_TOO_LARGE",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED",
      "STORAGE_FULL"
    ]
  },
  "listMyIdentities": {
    "method": "GET",
    "path": "/me/identities",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED"
    ]
  },
  "unlinkIdentity": {
    "method": "DELETE",
    "path": "/me/identities/{providerId}",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "RULE_VIOLATION",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED",
      "LAST_LOGIN_METHOD",
      "BINDING_REQUIRED"
    ]
  },
  "getNotificationPrefs": {
    "method": "GET",
    "path": "/me/notification-prefs",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED"
    ]
  },
  "setNotificationPrefs": {
    "method": "PUT",
    "path": "/me/notification-prefs",
    "tag": "me",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED"
    ]
  },
  "uploadFile": {
    "method": "POST",
    "path": "/files",
    "tag": "files",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "VALIDATION_FAILED",
      "UNSUPPORTED_FILE",
      "PAYLOAD_TOO_LARGE",
      "CAPTCHA_REQUIRED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "RATE_LIMITED",
      "STORAGE_FULL",
      "PARSE_BUSY"
    ]
  },
  "getFileCheck": {
    "method": "GET",
    "path": "/files/{fileId}/check",
    "tag": "files",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "FILE_EXPIRED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listOrders": {
    "method": "GET",
    "path": "/orders",
    "tag": "orders",
    "permissions": [
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "submitOrders": {
    "method": "POST",
    "path": "/orders",
    "tag": "orders",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "FILE_EXPIRED",
      "MODEL_NOT_SUPPORTED",
      "QUEUE_LIMIT_REACHED",
      "RULE_VIOLATION",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listMyOrders": {
    "method": "GET",
    "path": "/orders/mine",
    "tag": "orders",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getOrder": {
    "method": "GET",
    "path": "/orders/{orderId}",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getOrderByNumber": {
    "method": "GET",
    "path": "/orders/by-number/{number}",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "addOrderNote": {
    "method": "POST",
    "path": "/orders/{orderId}/notes",
    "tag": "orders",
    "permissions": [
      "order:view:any"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listOrderRecords": {
    "method": "GET",
    "path": "/orders/{orderId}/records",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "addDeviceStopNote": {
    "method": "POST",
    "path": "/orders/{orderId}/records",
    "tag": "orders",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "downloadVersionFile": {
    "method": "GET",
    "path": "/orders/{orderId}/versions/{n}/file",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "FILE_EXPIRED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getOrderParts": {
    "method": "GET",
    "path": "/orders/{orderId}/parts",
    "tag": "orders",
    "permissions": [
      "order:skip-parts:own",
      "order:skip-parts:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "approveOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/approve",
    "tag": "orders",
    "permissions": [
      "order:review"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "rejectOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/reject",
    "tag": "orders",
    "permissions": [
      "order:review"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "reviseOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/versions",
    "tag": "orders",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "FILE_EXPIRED",
      "MODEL_NOT_SUPPORTED",
      "REVISION_LIMIT_REACHED",
      "ORDER_DISPATCHED",
      "ORDER_STARTED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "withdrawRevision": {
    "method": "POST",
    "path": "/orders/{orderId}/versions/withdraw",
    "tag": "orders",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "restoreVersion": {
    "method": "POST",
    "path": "/orders/{orderId}/versions/{n}/restore",
    "tag": "orders",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "FILE_EXPIRED",
      "REVISION_LIMIT_REACHED",
      "ORDER_DISPATCHED",
      "ORDER_STARTED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "cancelOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/cancel",
    "tag": "orders",
    "permissions": [
      "order:cancel:own",
      "order:cancel:any"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORDER_DISPATCHED",
      "ORDER_STARTED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "reprintOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/reprint",
    "tag": "orders",
    "permissions": [
      "order:reprint"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "FILE_EXPIRED",
      "REPRINT_NOT_ALLOWED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "declineReprint": {
    "method": "POST",
    "path": "/orders/{orderId}/decline-reprint",
    "tag": "orders",
    "permissions": [
      "order:reprint"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "revokeReprintDecline": {
    "method": "DELETE",
    "path": "/orders/{orderId}/decline-reprint",
    "tag": "orders",
    "permissions": [
      "order:reprint:restore"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "resolveUnknownOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/resolve-unknown",
    "tag": "orders",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "STILL_RUNNING",
      "STATUS_UNCLEAR",
      "SITE_CONFIRMATION_REQUIRED",
      "PENDING_START_NOT_VOIDED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "storeOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/store",
    "tag": "orders",
    "permissions": [
      "order:store"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "SLOT_UNKNOWN",
      "SLOT_OCCUPIED"
    ]
  },
  "disposeOrder": {
    "method": "POST",
    "path": "/orders/{orderId}/dispose",
    "tag": "orders",
    "permissions": [
      "order:dispose"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "issuePickupCode": {
    "method": "POST",
    "path": "/orders/{orderId}/pickup-code",
    "tag": "pickup",
    "permissions": [
      "order:submit"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "RATE_LIMITED"
    ]
  },
  "listTimelapses": {
    "method": "GET",
    "path": "/orders/{orderId}/timelapses",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "viewTimelapse": {
    "method": "GET",
    "path": "/orders/{orderId}/timelapses/{timelapseId}",
    "tag": "orders",
    "permissions": [
      "order:submit",
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "FILE_EXPIRED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getQueue": {
    "method": "GET",
    "path": "/queue",
    "tag": "queue",
    "permissions": [
      "order:view:any"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "reorderQueue": {
    "method": "POST",
    "path": "/queue/reorder",
    "tag": "queue",
    "permissions": [
      "order:reorder"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "getDispatchSuggestions": {
    "method": "GET",
    "path": "/queue/suggestions",
    "tag": "queue",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getDispatchOptions": {
    "method": "GET",
    "path": "/printers/{printerId}/dispatch-options",
    "tag": "queue",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "STATE_CONFLICT",
      "PRINTER_NOT_AVAILABLE",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "dispatchOrder": {
    "method": "POST",
    "path": "/printers/{printerId}/dispatch",
    "tag": "queue",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "PRINTER_NOT_AVAILABLE",
      "FILE_EXPIRED",
      "MODEL_NOT_SUPPORTED",
      "BED_TYPE_MISMATCH",
      "MAPPING_BLOCKED",
      "MAPPING_REASON_REQUIRED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE",
      "PRINTER_IN_MAINTENANCE"
    ]
  },
  "printFile": {
    "method": "POST",
    "path": "/printers/{printerId}/print-file",
    "tag": "queue",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "PRINTER_NOT_AVAILABLE",
      "PRINTER_IN_MAINTENANCE",
      "FILE_NOT_READY",
      "FILE_REJECTED",
      "FILE_EXPIRED",
      "MODEL_NOT_SUPPORTED",
      "BED_TYPE_MISMATCH",
      "MAPPING_BLOCKED",
      "MAPPING_REASON_REQUIRED",
      "PRINTER_UNREACHABLE",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listPrinters": {
    "method": "GET",
    "path": "/printers",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createPrinter": {
    "method": "POST",
    "path": "/printers",
    "tag": "printers",
    "permissions": [
      "printer:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "RULE_VIOLATION",
      "MODEL_NOT_SUPPORTED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "getPrinter": {
    "method": "GET",
    "path": "/printers/{printerId}",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "updatePrinter": {
    "method": "PATCH",
    "path": "/printers/{printerId}",
    "tag": "printers",
    "permissions": [
      "printer:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "deletePrinter": {
    "method": "DELETE",
    "path": "/printers/{printerId}",
    "tag": "printers",
    "permissions": [
      "printer:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "setPrinterOpen": {
    "method": "PUT",
    "path": "/printers/{printerId}/open",
    "tag": "printers",
    "permissions": [
      "resource:configure"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "setTrayGrams": {
    "method": "PUT",
    "path": "/printers/{printerId}/trays/{unit}/{slot}/grams",
    "tag": "printers",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "setTrayFilament": {
    "method": "PUT",
    "path": "/printers/{printerId}/trays/{unit}/{slot}/filament",
    "tag": "printers",
    "permissions": [
      "printer:control"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "setPrinterStar": {
    "method": "PUT",
    "path": "/printers/{printerId}/star",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "setMaintenance": {
    "method": "PUT",
    "path": "/printers/{printerId}/maintenance",
    "tag": "printers",
    "permissions": [
      "printer:maintenance"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "clearMaintenance": {
    "method": "DELETE",
    "path": "/printers/{printerId}/maintenance",
    "tag": "printers",
    "permissions": [
      "printer:maintenance"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "setPrinterAccessCode": {
    "method": "PUT",
    "path": "/printers/{printerId}/access-code",
    "tag": "printers",
    "permissions": [
      "printer:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "stopPrint": {
    "method": "POST",
    "path": "/printers/{printerId}/stop",
    "tag": "printers",
    "permissions": [
      "printer:stop"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "resolveError": {
    "method": "POST",
    "path": "/printers/{printerId}/errors/{errorId}/resolve",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "controlPrinter": {
    "method": "POST",
    "path": "/printers/{printerId}/control",
    "tag": "printers",
    "permissions": [
      "printer:control"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "refreshPrinter": {
    "method": "POST",
    "path": "/printers/{printerId}/refresh",
    "tag": "printers",
    "permissions": [
      "printer:refresh"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE"
    ]
  },
  "getPrinterStorage": {
    "method": "GET",
    "path": "/printers/{printerId}/storage",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "PRINTER_UNREACHABLE"
    ]
  },
  "releasePrinter": {
    "method": "POST",
    "path": "/printers/{printerId}/release",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listPrinterEvents": {
    "method": "GET",
    "path": "/printers/{printerId}/events",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "confirmBedCleared": {
    "method": "POST",
    "path": "/printers/{printerId}/clear-bed",
    "tag": "printers",
    "permissions": [
      "order:store"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "ORDER_NOT_STORED"
    ]
  },
  "listPrinterErrors": {
    "method": "GET",
    "path": "/printers/{printerId}/errors",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "putPrinterPresence": {
    "method": "PUT",
    "path": "/printers/{printerId}/presence",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "deletePrinterPresence": {
    "method": "DELETE",
    "path": "/printers/{printerId}/presence",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listPrinterJobs": {
    "method": "GET",
    "path": "/printers/{printerId}/jobs",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "openCameraSession": {
    "method": "POST",
    "path": "/printers/{printerId}/camera/session",
    "tag": "printers",
    "permissions": [
      "guest",
      "printer:camera:stream"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "CAMERA_LIMIT",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "PRINTER_UNREACHABLE",
      "STREAM_UNAVAILABLE"
    ]
  },
  "cameraSnapshot": {
    "method": "GET",
    "path": "/printers/{printerId}/camera/snapshot",
    "tag": "printers",
    "permissions": [
      "guest",
      "printer:camera:snapshot"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "STREAM_UNAVAILABLE"
    ]
  },
  "listJobs": {
    "method": "GET",
    "path": "/jobs",
    "tag": "jobs",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getJob": {
    "method": "GET",
    "path": "/jobs/{jobId}",
    "tag": "jobs",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "downloadJobFile": {
    "method": "GET",
    "path": "/jobs/{jobId}/file",
    "tag": "jobs",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "FILE_EXPIRED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "linkJobOrder": {
    "method": "POST",
    "path": "/jobs/{jobId}/link",
    "tag": "jobs",
    "permissions": [
      "order:dispatch"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_ALREADY_LINKED",
      "FILE_MISMATCH",
      "MATCH_UNCONFIRMED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "skipJobParts": {
    "method": "POST",
    "path": "/jobs/{jobId}/skip-parts",
    "tag": "jobs",
    "permissions": [
      "order:skip-parts:own",
      "order:skip-parts:any"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "JOB_MISMATCH",
      "PARTS_UNKNOWN",
      "SKIP_ALL_PARTS",
      "PRINTER_UNREACHABLE",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "closeUnknownJob": {
    "method": "POST",
    "path": "/jobs/{jobId}/close",
    "tag": "jobs",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "STILL_RUNNING",
      "STATUS_UNCLEAR",
      "SITE_CONFIRMATION_REQUIRED",
      "PENDING_START_NOT_VOIDED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listRedemptions": {
    "method": "GET",
    "path": "/pickup/redemptions",
    "tag": "pickup",
    "permissions": [
      "order:redeem"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listStorageSlots": {
    "method": "GET",
    "path": "/pickup/slots",
    "tag": "pickup",
    "permissions": [
      "order:store"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "lookupPickup": {
    "method": "GET",
    "path": "/pickup/{code}",
    "tag": "pickup",
    "permissions": [
      "order:redeem"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "PICKUP_CODE_INVALID",
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "redeemPickup": {
    "method": "POST",
    "path": "/pickup/{code}/redeem",
    "tag": "pickup",
    "permissions": [
      "order:redeem"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "PICKUP_CODE_INVALID",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "getOverview": {
    "method": "GET",
    "path": "/overview",
    "tag": "overview",
    "permissions": [
      "guest",
      "overview:view"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getResources": {
    "method": "GET",
    "path": "/resources",
    "tag": "overview",
    "permissions": [
      "resource:view"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getTodo": {
    "method": "GET",
    "path": "/todo",
    "tag": "overview",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getCatalog": {
    "method": "GET",
    "path": "/catalog",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createCatalogRow": {
    "method": "POST",
    "path": "/catalog",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listFilamentTypes": {
    "method": "GET",
    "path": "/filament-types",
    "tag": "catalog",
    "permissions": [
      "filament:catalog",
      "printer:control"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createFilamentType": {
    "method": "POST",
    "path": "/filament-types",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "importFilamentColours": {
    "method": "POST",
    "path": "/filament-types/import",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "VALIDATION_FAILED",
      "UNSUPPORTED_FILE",
      "PAYLOAD_TOO_LARGE",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "updateFilamentType": {
    "method": "PATCH",
    "path": "/filament-types/{typeId}",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "deleteFilamentType": {
    "method": "DELETE",
    "path": "/filament-types/{typeId}",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "updateCatalogRow": {
    "method": "PATCH",
    "path": "/catalog/{rowId}",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "deleteCatalogRow": {
    "method": "DELETE",
    "path": "/catalog/{rowId}",
    "tag": "catalog",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listPrinterModels": {
    "method": "GET",
    "path": "/printer-models",
    "tag": "printers",
    "permissions": [
      "printer:operate"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "updatePrinterModel": {
    "method": "PATCH",
    "path": "/printer-models/{modelId}",
    "tag": "printers",
    "permissions": [
      "filament:catalog"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listUsers": {
    "method": "GET",
    "path": "/users",
    "tag": "admin",
    "permissions": [
      "user:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "updateUser": {
    "method": "PATCH",
    "path": "/users/{userId}",
    "tag": "admin",
    "permissions": [
      "user:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "RULE_VIOLATION",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listInvites": {
    "method": "GET",
    "path": "/invites",
    "tag": "admin",
    "permissions": [
      "user:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createInvite": {
    "method": "POST",
    "path": "/invites",
    "tag": "admin",
    "permissions": [
      "user:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "revokeInvite": {
    "method": "DELETE",
    "path": "/invites/{inviteId}",
    "tag": "admin",
    "permissions": [
      "user:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listDaemons": {
    "method": "GET",
    "path": "/daemons",
    "tag": "admin",
    "permissions": [
      "daemon:manage",
      "printer:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createEnrollment": {
    "method": "POST",
    "path": "/daemons/enrollments",
    "tag": "admin",
    "permissions": [
      "daemon:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "updateDaemon": {
    "method": "PATCH",
    "path": "/daemons/{daemonId}",
    "tag": "admin",
    "permissions": [
      "daemon:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "deleteDaemon": {
    "method": "DELETE",
    "path": "/daemons/{daemonId}",
    "tag": "admin",
    "permissions": [
      "daemon:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "rekeyDaemon": {
    "method": "POST",
    "path": "/daemons/{daemonId}/rekey",
    "tag": "admin",
    "permissions": [
      "daemon:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "listDiscovered": {
    "method": "GET",
    "path": "/daemons/{daemonId}/discovered",
    "tag": "admin",
    "permissions": [
      "printer:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "PRINTER_UNREACHABLE"
    ]
  },
  "getForm": {
    "method": "GET",
    "path": "/form",
    "tag": "admin",
    "permissions": [
      "order:submit",
      "form:configure"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "saveForm": {
    "method": "PUT",
    "path": "/form",
    "tag": "admin",
    "permissions": [
      "form:configure"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "getPublicSettings": {
    "method": "GET",
    "path": "/settings/public",
    "tag": "admin",
    "permissions": [
      "public"
    ],
    "hasJsonBody": false,
    "errorCodes": []
  },
  "getSettings": {
    "method": "GET",
    "path": "/settings",
    "tag": "admin",
    "permissions": [
      "settings:manage",
      "resource:configure"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "saveSettingsSection": {
    "method": "PUT",
    "path": "/settings/{section}",
    "tag": "admin",
    "permissions": [
      "settings:manage",
      "resource:configure"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "RULE_VIOLATION",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED",
      "QUEUE_NOT_EMPTY",
      "VERSION_CONFLICT"
    ]
  },
  "listServiceStatus": {
    "method": "GET",
    "path": "/settings/services",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "testService": {
    "method": "POST",
    "path": "/settings/services/{service}/test",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "testNotificationEvent": {
    "method": "POST",
    "path": "/settings/notifications/events/{event}/test",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "NOT_FOUND",
      "RATE_LIMITED",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "uploadSettingsImage": {
    "method": "POST",
    "path": "/settings/images",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "UNSUPPORTED_FILE",
      "PAYLOAD_TOO_LARGE",
      "STORAGE_FULL",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getStorageUsage": {
    "method": "GET",
    "path": "/settings/data/storage",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listAudit": {
    "method": "GET",
    "path": "/audit",
    "tag": "admin",
    "permissions": [
      "audit:view"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "listSystemLogs": {
    "method": "GET",
    "path": "/system-logs",
    "tag": "admin",
    "permissions": [
      "system:logs"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "healthCheck": {
    "method": "GET",
    "path": "/healthz",
    "tag": "admin",
    "permissions": [
      "public"
    ],
    "hasJsonBody": false,
    "errorCodes": []
  },
  "listBackups": {
    "method": "GET",
    "path": "/backups",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "createBackup": {
    "method": "POST",
    "path": "/backups",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "ORIGIN_REJECTED",
      "BACKUP_IN_PROGRESS",
      "STORAGE_FULL",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "downloadBackup": {
    "method": "GET",
    "path": "/backups/{backupId}/file",
    "tag": "admin",
    "permissions": [
      "settings:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "STATE_CONFLICT",
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "getAnnouncement": {
    "method": "GET",
    "path": "/announcement",
    "tag": "announcements",
    "permissions": [
      "guest",
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  },
  "publishAnnouncement": {
    "method": "POST",
    "path": "/announcement",
    "tag": "announcements",
    "permissions": [
      "announcement:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "updateAnnouncement": {
    "method": "PATCH",
    "path": "/announcement/{announcementId}",
    "tag": "announcements",
    "permissions": [
      "announcement:manage"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "withdrawAnnouncement": {
    "method": "DELETE",
    "path": "/announcement/{announcementId}",
    "tag": "announcements",
    "permissions": [
      "announcement:manage"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "IDEMPOTENCY_KEY_REQUIRED",
      "NOT_FOUND",
      "STATE_CONFLICT",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "ORIGIN_REJECTED"
    ]
  },
  "dismissAnnouncement": {
    "method": "PUT",
    "path": "/announcement/{announcementId}/dismiss",
    "tag": "announcements",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "NOT_FOUND",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED"
    ]
  },
  "listNotifications": {
    "method": "GET",
    "path": "/notifications",
    "tag": "notifications",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED"
    ]
  },
  "markNotificationsRead": {
    "method": "POST",
    "path": "/notifications/read",
    "tag": "notifications",
    "permissions": [
      "authenticated"
    ],
    "hasJsonBody": true,
    "errorCodes": [
      "VALIDATION_FAILED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "IDEMPOTENCY_KEY_REUSED",
      "IDEMPOTENCY_IN_PROGRESS",
      "UNAUTHENTICATED",
      "ORIGIN_REJECTED"
    ]
  },
  "stream": {
    "method": "GET",
    "path": "/stream",
    "tag": "stream",
    "permissions": [
      "guest",
      "authenticated"
    ],
    "hasJsonBody": false,
    "errorCodes": [
      "UNAUTHENTICATED",
      "FORBIDDEN"
    ]
  }
} as const;

export type OperationId = keyof typeof operations;

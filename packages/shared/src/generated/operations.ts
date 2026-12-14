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
      "validation_failed",
      "idempotency_key_required",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected"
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
      "validation_failed",
      "captcha_required",
      "bad_credentials",
      "origin_rejected",
      "rate_limited"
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
      "unauthenticated",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "rate_limited"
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
      "validation_failed",
      "captcha_required",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "rate_limited",
      "upstream_unavailable"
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
      "validation_failed",
      "captcha_required",
      "idempotency_key_required",
      "username_taken",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "rule_violation",
      "origin_rejected",
      "rate_limited"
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
      "validation_failed",
      "captcha_required",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "rate_limited"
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
      "not_found",
      "upstream_unavailable"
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
      "not_found",
      "upstream_unavailable"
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
      "unauthenticated"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "bad_credentials",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "origin_rejected"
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
      "validation_failed",
      "unsupported_file",
      "payload_too_large",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "origin_rejected",
      "storage_full"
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
      "unauthenticated"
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
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "rule_violation",
      "unauthenticated",
      "origin_rejected"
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
      "unauthenticated"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "origin_rejected"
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
      "validation_failed",
      "unsupported_file",
      "payload_too_large",
      "captcha_required",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "rate_limited",
      "storage_full",
      "parse_busy"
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
      "not_found",
      "file_expired",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "file_expired",
      "model_not_supported",
      "queue_limit_reached",
      "rule_violation",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "file_expired",
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "file_expired",
      "model_not_supported",
      "revision_limit_reached",
      "order_dispatched",
      "order_started",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "file_expired",
      "revision_limit_reached",
      "order_dispatched",
      "order_started",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "order_dispatched",
      "order_started",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "file_expired",
      "reprint_not_allowed",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "still_running",
      "status_unclear",
      "site_confirmation_required",
      "pending_start_not_voided",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "rate_limited"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "file_expired",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "state_conflict",
      "printer_not_available",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "printer_not_available",
      "file_expired",
      "model_not_supported",
      "bed_type_mismatch",
      "mapping_blocked",
      "mapping_reason_required",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable",
      "printer_in_maintenance"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "printer_not_available",
      "printer_in_maintenance",
      "file_not_ready",
      "file_rejected",
      "file_expired",
      "model_not_supported",
      "bed_type_mismatch",
      "mapping_blocked",
      "mapping_reason_required",
      "printer_unreachable",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "rule_violation",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "unauthenticated",
      "forbidden"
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
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable"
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
      "not_found",
      "unauthenticated",
      "forbidden",
      "printer_unreachable"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "order_not_stored"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "not_found",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "camera_limit",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "printer_unreachable",
      "stream_unavailable"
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
      "not_found",
      "unauthenticated",
      "forbidden",
      "stream_unavailable"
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
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "job_already_linked",
      "file_mismatch",
      "match_unconfirmed",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "job_mismatch",
      "parts_unknown",
      "skip_all_parts",
      "printer_unreachable",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "state_conflict",
      "still_running",
      "status_unclear",
      "site_confirmation_required",
      "pending_start_not_voided",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "pickup_code_invalid",
      "not_found",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "pickup_code_invalid",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "unsupported_file",
      "payload_too_large",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "rule_violation",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "forbidden",
      "printer_unreachable"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "version_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "rule_violation",
      "unauthenticated",
      "forbidden",
      "origin_rejected",
      "queue_not_empty",
      "version_conflict"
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
      "unauthenticated",
      "forbidden"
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
      "idempotency_key_required",
      "not_found",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "not_found",
      "rate_limited",
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "unsupported_file",
      "payload_too_large",
      "storage_full",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "origin_rejected",
      "backup_in_progress",
      "storage_full",
      "unauthenticated",
      "forbidden"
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
      "not_found",
      "state_conflict",
      "unauthenticated",
      "forbidden"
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
      "unauthenticated",
      "forbidden"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "validation_failed",
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "idempotency_key_required",
      "not_found",
      "state_conflict",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "forbidden",
      "origin_rejected"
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
      "not_found",
      "unauthenticated",
      "origin_rejected"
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
      "unauthenticated"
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
      "validation_failed",
      "idempotency_key_required",
      "idempotency_key_reused",
      "idempotency_in_progress",
      "unauthenticated",
      "origin_rejected"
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
      "unauthenticated",
      "forbidden"
    ]
  }
} as const;

export type OperationId = keyof typeof operations;

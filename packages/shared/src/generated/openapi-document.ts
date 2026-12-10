// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/** 整份接口契约，运行时校验请求用。体积大，只给服务端引用。 */
export const openapiDocument: Record<string, unknown> = {
  "openapi": "3.1.0",
  "info": {
    "title": "PlateRelay API",
    "version": "1.0.0-draft",
    "description": "接口契约，设计先行、手写，是接口的唯一来源。服务端的请求校验和前端客户端都从这里生成。\n\n- `x-permission`：调用这个接口需要的权限节点，或 public / guest / authenticated。数组表示满足任意一个；`order:submit` 出现在需要\"本人\"的操作上时，服务端还会检查订单所有者。\n- `x-requires`：字段级权限裁剪，没权限时字段不出现。\n- 错误一律是 `application/problem+json`，`code` 取自 `ProblemCode`，前端按它查文案；每个接口在 `x-error-codes` 里列出自己可能返回的码；`type` 固定为 `about:blank`。500 只带 `requestId`，完整诊断按请求 ID 在系统日志里查。\n- 每个响应带 `X-Request-Id` 和 `X-PlateRelay-Version`（面板的构建版本）。前端发现版本和自己加载时不同，提示用户刷新，不自动刷新。\n- 健康检查 `GET /healthz` 不在 `/api/v1` 下，见该接口。",
    "license": {
      "name": "GPL-3.0-only",
      "identifier": "GPL-3.0-only"
    }
  },
  "servers": [
    {
      "url": "/api/v1"
    }
  ],
  "tags": [
    {
      "name": "auth"
    },
    {
      "name": "me"
    },
    {
      "name": "files"
    },
    {
      "name": "orders"
    },
    {
      "name": "queue"
    },
    {
      "name": "printers"
    },
    {
      "name": "pickup"
    },
    {
      "name": "overview"
    },
    {
      "name": "catalog"
    },
    {
      "name": "admin"
    },
    {
      "name": "notifications"
    },
    {
      "name": "announcements"
    },
    {
      "name": "stream"
    }
  ],
  "paths": {
    "/auth/methods": {
      "get": {
        "operationId": "getAuthMethods",
        "x-error-codes": [],
        "tags": [
          "auth"
        ],
        "summary": "可用的注册和登录方式",
        "x-permission": "public",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/AuthMethods"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/setup": {
      "post": {
        "operationId": "setup",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "origin_rejected"
        ],
        "tags": [
          "auth"
        ],
        "summary": "初始化向导：创建第一个管理员",
        "x-permission": "public",
        "description": "只在系统里还没有用户时可用，之后返回 404。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "username": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string",
                    "minLength": 8
                  },
                  "displayName": {
                    "type": "string"
                  },
                  "orgName": {
                    "type": "string"
                  },
                  "timezone": {
                    "type": "string"
                  }
                },
                "required": [
                  "username",
                  "password",
                  "displayName",
                  "orgName",
                  "timezone"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/login": {
      "post": {
        "operationId": "login",
        "x-error-codes": [
          "validation_failed",
          "captcha_required",
          "bad_credentials",
          "origin_rejected",
          "rate_limited"
        ],
        "tags": [
          "auth"
        ],
        "summary": "用户名密码登录",
        "x-permission": "public",
        "description": "成功时设置会话 Cookie。",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "username": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string"
                  },
                  "captcha": {
                    "type": "object",
                    "properties": {
                      "challengeId": {
                        "type": "string"
                      },
                      "answer": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "challengeId",
                      "answer"
                    ],
                    "additionalProperties": false
                  }
                },
                "required": [
                  "username",
                  "password"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/logout": {
      "post": {
        "operationId": "logout",
        "x-error-codes": [
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "auth"
        ],
        "summary": "退出登录",
        "x-permission": "authenticated",
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/captcha": {
      "post": {
        "operationId": "issueCaptcha",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "origin_rejected",
          "rate_limited"
        ],
        "tags": [
          "auth"
        ],
        "summary": "领一个人机验证挑战",
        "description": "默认是内置的工作量证明；管理员选了外部提供商而它连不上时，这次改发内置挑战。一个挑战只能验一次，5 分钟过期。",
        "x-permission": "public",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {},
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "challengeId": {
                      "type": "string"
                    },
                    "provider": {
                      "type": "string",
                      "enum": [
                        "builtin-pow",
                        "turnstile",
                        "recaptcha",
                        "hcaptcha",
                        "custom"
                      ]
                    },
                    "payload": {
                      "oneOf": [
                        {
                          "$ref": "#/components/schemas/PowChallenge"
                        },
                        {
                          "$ref": "#/components/schemas/ExternalCaptcha"
                        }
                      ]
                    }
                  },
                  "required": [
                    "challengeId",
                    "provider",
                    "payload"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/otp": {
      "post": {
        "operationId": "sendOtp",
        "x-error-codes": [
          "validation_failed",
          "captcha_required",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "origin_rejected",
          "rate_limited",
          "upstream_unavailable"
        ],
        "tags": [
          "auth"
        ],
        "summary": "发送短信或邮件验证码",
        "x-permission": "public",
        "description": "短信一律要 captcha；邮件按「发邮件验证码前的人机验证」设置，需要而没带时返回 422 captcha_required。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "channel": {
                    "type": "string",
                    "enum": [
                      "SMS",
                      "EMAIL"
                    ]
                  },
                  "target": {
                    "type": "string"
                  },
                  "purpose": {
                    "type": "string",
                    "enum": [
                      "REGISTER",
                      "VERIFY_EMAIL",
                      "RESET_PASSWORD"
                    ]
                  },
                  "captcha": {
                    "type": "object",
                    "properties": {
                      "challengeId": {
                        "type": "string"
                      },
                      "answer": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "challengeId",
                      "answer"
                    ],
                    "additionalProperties": false
                  }
                },
                "required": [
                  "channel",
                  "target",
                  "purpose"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/register": {
      "post": {
        "operationId": "register",
        "x-error-codes": [
          "validation_failed",
          "captcha_required",
          "idempotency_key_required",
          "username_taken",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "rule_violation",
          "origin_rejected",
          "rate_limited"
        ],
        "tags": [
          "auth"
        ],
        "summary": "注册",
        "x-permission": "public",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "method": {
                    "type": "string",
                    "enum": [
                      "OPEN",
                      "INVITE",
                      "PHONE"
                    ]
                  },
                  "username": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string",
                    "minLength": 8
                  },
                  "displayName": {
                    "type": "string"
                  },
                  "email": {
                    "type": "string"
                  },
                  "inviteCode": {
                    "type": "string"
                  },
                  "phone": {
                    "type": "string"
                  },
                  "otp": {
                    "type": "string"
                  }
                },
                "required": [
                  "method",
                  "username",
                  "displayName"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/password-reset": {
      "post": {
        "operationId": "resetPassword",
        "x-error-codes": [
          "validation_failed",
          "captcha_required",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "origin_rejected",
          "rate_limited"
        ],
        "tags": [
          "auth"
        ],
        "summary": "用邮箱验证码重置密码",
        "x-permission": "public",
        "description": "先用 sendOtp（purpose = RESET_PASSWORD，channel = EMAIL）发码。验证码对了就设新密码并直接登录，这个用户其他的会话全部作废。邮箱不存在和验证码不对一样返回 422 otp_invalid，不暴露邮箱是否注册过。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "email": {
                    "type": "string"
                  },
                  "otp": {
                    "type": "string"
                  },
                  "password": {
                    "type": "string",
                    "minLength": 8
                  }
                },
                "required": [
                  "email",
                  "otp",
                  "password"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功，已登录",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/oidc/{provider}/start": {
      "get": {
        "operationId": "oidcStart",
        "x-error-codes": [
          "not_found",
          "upstream_unavailable"
        ],
        "tags": [
          "auth"
        ],
        "summary": "跳转到外部登录",
        "x-permission": "public",
        "description": "mode = link 时是给已登录的账户绑定这个提供方，要有会话；同一个外部账户已经绑在别的账户上时回调跳回界面并带上错误 identity_taken。",
        "parameters": [
          {
            "name": "provider",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "mode",
            "in": "query",
            "schema": {
              "type": "string",
              "enum": [
                "login",
                "link"
              ],
              "default": "login"
            }
          }
        ],
        "responses": {
          "302": {
            "description": "跳到提供方"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/auth/oidc/{provider}/callback": {
      "get": {
        "operationId": "oidcCallback",
        "x-error-codes": [
          "not_found",
          "upstream_unavailable"
        ],
        "tags": [
          "auth"
        ],
        "summary": "外部登录回调",
        "x-permission": "public",
        "parameters": [
          {
            "name": "provider",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "code",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "state",
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "302": {
            "description": "登录完成，跳回界面"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me": {
      "get": {
        "operationId": "getMe",
        "x-error-codes": [
          "unauthenticated"
        ],
        "tags": [
          "me"
        ],
        "summary": "当前用户和权限",
        "x-permission": "authenticated",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "patch": {
        "operationId": "updateMe",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "me"
        ],
        "summary": "改显示名、界面语言",
        "x-permission": "authenticated",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "displayName": {
                    "type": "string"
                  },
                  "locale": {
                    "type": "string",
                    "enum": [
                      "zh-CN",
                      "en"
                    ]
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me/password": {
      "put": {
        "operationId": "changePassword",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "bad_credentials",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "me"
        ],
        "summary": "改密码或设置密码",
        "x-permission": "authenticated",
        "description": "已有密码的要带 current 并核对；只用外部登录、还没设过密码的不带 current，直接设置。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "current": {
                    "type": "string"
                  },
                  "next": {
                    "type": "string",
                    "minLength": 8
                  }
                },
                "required": [
                  "next"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me/avatar": {
      "put": {
        "operationId": "setAvatar",
        "x-error-codes": [
          "validation_failed",
          "unsupported_file",
          "payload_too_large",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "origin_rejected",
          "storage_full"
        ],
        "tags": [
          "me"
        ],
        "summary": "换头像",
        "x-permission": "authenticated",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "type": "object",
                "properties": {
                  "file": {
                    "type": "string",
                    "contentMediaType": "image/*"
                  }
                },
                "required": [
                  "file"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Me"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me/identities": {
      "get": {
        "operationId": "listMyIdentities",
        "x-error-codes": [
          "unauthenticated"
        ],
        "tags": [
          "me"
        ],
        "summary": "登录方式：密码和已绑定的外部账户",
        "x-permission": "authenticated",
        "description": "列出所有启用的提供方，没绑的 identity 为 null。绑定走 oidcStart（mode = link）。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/LoginMethods"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me/identities/{providerId}": {
      "delete": {
        "operationId": "unlinkIdentity",
        "x-error-codes": [
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "rule_violation",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "me"
        ],
        "summary": "解绑外部账户",
        "x-permission": "authenticated",
        "description": "这是账户剩下的唯一登录方式（没设密码、也没绑别的提供方）时返回 409 last_login_method；管理员要求必须绑定这个提供方时返回 409 binding_required。记审计。",
        "parameters": [
          {
            "name": "providerId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/LoginMethods"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/me/notification-prefs": {
      "get": {
        "operationId": "getNotificationPrefs",
        "x-error-codes": [
          "unauthenticated"
        ],
        "tags": [
          "me"
        ],
        "summary": "个人通知设置",
        "x-permission": "authenticated",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/NotificationPref"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "put": {
        "operationId": "setNotificationPrefs",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "me"
        ],
        "summary": "保存个人通知设置",
        "x-permission": "authenticated",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "prefs": {
                    "type": "array",
                    "items": {
                      "$ref": "#/components/schemas/NotificationPref"
                    }
                  }
                },
                "required": [
                  "prefs"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/NotificationPref"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/files": {
      "post": {
        "operationId": "uploadFile",
        "x-error-codes": [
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
        ],
        "tags": [
          "files"
        ],
        "summary": "上传 .gcode.3mf",
        "x-permission": "order:submit",
        "description": "返回时校验通常还没完成，等 file.checked 推送或轮询。这个人手上没提交的文件达到设置的个数（默认从第 3 个起；校验被拒的和已提交的不算）时要带 captcha（先调 issueCaptcha），没带返回 422 captcha_required，和登录一样。没提交的文件过了设置的保留时间（默认 2 小时）自动删除，没有删除接口。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "type": "object",
                "properties": {
                  "file": {
                    "type": "string",
                    "contentMediaType": "application/octet-stream"
                  },
                  "captchaChallengeId": {
                    "type": "string"
                  },
                  "captchaAnswer": {
                    "type": "string"
                  }
                },
                "required": [
                  "file"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/FileCheck"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/files/{fileId}/check": {
      "get": {
        "operationId": "getFileCheck",
        "x-error-codes": [
          "not_found",
          "file_expired",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "files"
        ],
        "summary": "解析和校验结果",
        "x-permission": "order:submit",
        "description": "只能查自己上传的。",
        "parameters": [
          {
            "name": "fileId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/FileCheck"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders": {
      "post": {
        "operationId": "submitOrders",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "提交：每盘一个订单",
        "x-permission": "order:submit",
        "description": "多盘一次提交，超过排队上限整次拒绝。表单版本不是最新时返回 409 version_conflict。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "fileId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "plates": {
                    "type": "array",
                    "items": {
                      "type": "integer",
                      "minimum": 1
                    },
                    "minItems": 1
                  },
                  "colourPref": {
                    "$ref": "#/components/schemas/ColourPref"
                  },
                  "bedType": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "formVersionId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "answers": {
                    "type": "array",
                    "items": {
                      "type": "object",
                      "properties": {
                        "fieldId": {
                          "type": "string"
                        },
                        "value": {}
                      },
                      "required": [
                        "fieldId",
                        "value"
                      ],
                      "additionalProperties": false
                    }
                  }
                },
                "required": [
                  "fileId",
                  "plates",
                  "colourPref",
                  "formVersionId",
                  "answers"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "orders": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/OrderSummary"
                      }
                    }
                  },
                  "required": [
                    "orders"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "get": {
        "operationId": "listOrders",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "全部订单（订单管理）",
        "x-permission": "order:view:any",
        "description": "按提交时间倒序。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "status",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "ownerId",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "printerId",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "number",
            "in": "query",
            "schema": {
              "type": "integer"
            }
          },
          {
            "name": "q",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "搜文件名、申请者"
          },
          {
            "name": "submittedFrom",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          },
          {
            "name": "submittedTo",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/OrderSummary"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/mine": {
      "get": {
        "operationId": "listMyOrders",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "我的订单",
        "x-permission": "order:submit",
        "description": "按提交时间倒序。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "status",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "逗号分隔的状态"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/OrderSummary"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}": {
      "get": {
        "operationId": "getOrder",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "订单详情",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "description": "本人或 order:view:any；看不到返回 404。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/records": {
      "get": {
        "operationId": "listOrderRecords",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "订单时间线记录",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "description": "按时间正序。申请者只收到申请者可见的备注。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/OrderRecord"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "post": {
        "operationId": "addDeviceStopNote",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "给\"在设备端停止\"补一条备注",
        "x-permission": "printer:operate",
        "description": "只能指向 kind=print.stopped_on_device 的记录。记录只追加，所以备注是一条新记录 note.added，data.refRecordId 指向原记录，归在\"打印\"节点下。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "refRecordId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "note": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  },
                  "noteVisible": {
                    "type": "boolean",
                    "default": false
                  }
                },
                "required": [
                  "refRecordId",
                  "note"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderRecord"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/versions/{n}/file": {
      "get": {
        "operationId": "downloadVersionFile",
        "x-error-codes": [
          "not_found",
          "file_expired",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "下载某个版本的文件",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/VersionN"
          }
        ],
        "responses": {
          "302": {
            "description": "跳到签名链接"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/parts": {
      "get": {
        "operationId": "getOrderParts",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "零件列表和图（跳过零件用）",
        "x-permission": [
          "order:skip-parts:own",
          "order:skip-parts:any"
        ],
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "parts": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Part"
                      }
                    },
                    "topUrl": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "uri"
                    },
                    "pickUrl": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "uri"
                    },
                    "skipped": {
                      "type": "array",
                      "items": {
                        "type": "integer"
                      }
                    }
                  },
                  "required": [
                    "parts",
                    "topUrl",
                    "pickUrl",
                    "skipped"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/approve": {
      "post": {
        "operationId": "approveOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "审核通过",
        "x-permission": "order:review",
        "description": "versionId 是审核人看到的那个待审版本，防止审了一个版本却通过了另一个。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "versionId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000,
                    "description": "备注"
                  }
                },
                "required": [
                  "expectedStatus",
                  "versionId"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/reject": {
      "post": {
        "operationId": "rejectOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "驳回（新提交或修改）",
        "x-permission": "order:review",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "versionId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  },
                  "reasonVisible": {
                    "type": "boolean",
                    "default": true
                  }
                },
                "required": [
                  "expectedStatus",
                  "versionId",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/versions": {
      "post": {
        "operationId": "reviseOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "修改文件（上传新版本）",
        "x-permission": "order:submit",
        "description": "只限本人。第一次审核前是替换；已派单返回 422 order_dispatched，开始打印及之后返回 422 order_started；次数用完返回 422 revision_limit_reached。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "fileId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "plate": {
                    "type": "integer",
                    "minimum": 1
                  }
                },
                "required": [
                  "expectedStatus",
                  "fileId",
                  "plate"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/versions/withdraw": {
      "post": {
        "operationId": "withdrawRevision",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "撤回修改",
        "x-permission": "order:submit",
        "description": "只限本人。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "versionId": {
                    "type": "string",
                    "format": "uuid"
                  }
                },
                "required": [
                  "expectedStatus",
                  "versionId"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/versions/{n}/restore": {
      "post": {
        "operationId": "restoreVersion",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "恢复旧版本",
        "x-permission": "order:submit",
        "description": "只限本人。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/VersionN"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  }
                },
                "required": [
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/cancel": {
      "post": {
        "operationId": "cancelOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "取消订单",
        "x-permission": [
          "order:cancel:own",
          "order:cancel:any"
        ],
        "description": "只有待审核、排队中能取消。已派单返回 422 order_dispatched（请操作员先停止）；打印中、失败、打印完成的单返回 422 order_started。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  },
                  "reasonVisible": {
                    "type": "boolean",
                    "default": true
                  }
                },
                "required": [
                  "expectedStatus",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/reprint": {
      "post": {
        "operationId": "reprintOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "重打",
        "x-permission": "order:reprint",
        "description": "文件过期返回 410 file_expired；归档过或被标为不重打的失败订单返回 422 reprint_not_allowed，params.reason 为 ARCHIVED / DECLINED（不看申请者账户是否停用）。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "FAILED"
                    ]
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000,
                    "description": "备注"
                  }
                },
                "required": [
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/decline-reprint": {
      "post": {
        "operationId": "declineReprint",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "不重打，请申请者重新提交",
        "x-permission": "order:reprint",
        "description": "只用于申请者模型本身的问题。订单仍是失败，记下不重打，重打按钮隐藏，移出操作员待办，通知申请者并带原因。时间线记 reprint.declined，挂在打印节点下，原因默认申请者可见。归档过或已经标过返回 409 state_conflict。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "FAILED"
                    ]
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  },
                  "reasonVisible": {
                    "type": "boolean",
                    "default": true
                  }
                },
                "required": [
                  "expectedStatus",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "revokeReprintDecline",
        "x-error-codes": [
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "撤销不重打",
        "x-permission": "order:reprint:restore",
        "description": "只有管理员。清掉不重打标记，重打按钮恢复，订单回操作员待办；时间线记 reprint.decline_revoked，记审计。没标过或归档过返回 409 state_conflict。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/reconcile": {
      "post": {
        "operationId": "reconcileOrder",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "rule_violation",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "标记结果：失败、打印完成或没开打",
        "x-permission": "printer:operate",
        "description": "以下情况可用，否则 409 state_conflict：打印机挂着 JUDGE 原因（对账分不清任务结局，或开打指令可能没到）；任务所在的打印机离线（包括手动接管）；这是线下打印的任务。打印机报过开打的任务不能标记为没开打，返回 422 rule_violation。解除异常时的结果标记走 releasePrinter。打印机上报这个任务正在运行时不能判，返回 409 state_conflict。标记为没开打（NOT_STARTED）：任务以 STOPPED_BEFORE_START 结束，订单回排队原位，打印机进待清板，面板给 daemon 发 job.stop 让它记下不再开打（线下打印的任务不发，也不占打印机）。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "DISPATCHED",
                      "PRINTING"
                    ],
                    "description": "已派单也能人工对账"
                  },
                  "outcome": {
                    "type": "string",
                    "enum": [
                      "FAILED",
                      "PRINTED",
                      "NOT_STARTED"
                    ]
                  },
                  "note": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000,
                    "description": "原因，必填，写审计"
                  }
                },
                "required": [
                  "expectedStatus",
                  "outcome",
                  "note"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/offline-print": {
      "post": {
        "operationId": "printOrderOffline",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "file_expired",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "记为线下打印",
        "x-permission": "order:dispatch",
        "description": "驱动或 daemon 出问题时的人工兜底：操作员已自己下载文件、在打印机上开打，再调这个接口。订单进已派单，新建一个线下任务；不检查打印机状态、映射和板型，不给 daemon 发任何命令，打印机事件也不落到这个任务上。越过队首照样记为被越过。结束只能由人标记结果（reconcileOrder）。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "QUEUED"
                    ]
                  },
                  "printerId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uuid",
                    "description": "在哪台打印机上打的，只作记录，任何状态都能选"
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000
                  }
                },
                "required": [
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/skip-parts": {
      "post": {
        "operationId": "skipParts",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "job_mismatch",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "skip_all_parts",
          "unauthenticated",
          "forbidden",
          "origin_rejected",
          "printer_unreachable"
        ],
        "tags": [
          "orders"
        ],
        "summary": "跳过零件",
        "x-permission": [
          "order:skip-parts:own",
          "order:skip-parts:any"
        ],
        "description": "只在任务打印中或暂停中可用（准备中 409 state_conflict）；跳完至少剩一个没跳的零件，否则 422 skip_all_parts（全跳等于停止，申请者不能停止打印）。不能撤回，前端先二次确认。是控制命令，没有命令锁。已跳过列表以打印机上报为准写进打印任务的 skipped_parts；时间线打印节点记 parts.skipped，默认申请者可见，操作员只显示角色。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "PRINTING"
                    ]
                  },
                  "expectedJobId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "防止跳到重打后的新任务上；对不上 409 job_mismatch"
                  },
                  "partIds": {
                    "type": "array",
                    "items": {
                      "type": "integer"
                    },
                    "minItems": 1
                  }
                },
                "required": [
                  "expectedStatus",
                  "expectedJobId",
                  "partIds"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/store": {
      "post": {
        "operationId": "storeOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "铲件入库",
        "x-permission": "order:store",
        "description": "只要求订单是待入库。打印机在待清板时同一个事务里放行到可用；不在待清板时只入库订单，打印机状态不动。暂存位只能从布局里选，不在布局里返回 422 slot_unknown；已有待取件订单占着返回 409 slot_occupied。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "PRINTED"
                    ]
                  },
                  "slot": {
                    "type": "string",
                    "pattern": "^[A-Z]-[1-9][0-9]*-[1-9][0-9]*$",
                    "description": "区-排-格，如 A-2-3"
                  },
                  "bedCleared": {
                    "type": "string",
                    "enum": [
                      "true"
                    ]
                  },
                  "photo": {
                    "type": "string",
                    "contentMediaType": "image/jpeg"
                  }
                },
                "required": [
                  "expectedStatus",
                  "slot",
                  "bedCleared",
                  "photo"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/store-failed": {
      "post": {
        "operationId": "failOrderOnStore",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "入库时改判失败",
        "x-permission": "order:store",
        "description": "铲件时发现打坏了，或打印机报的打印完成不对。订单从待入库进失败，之后照常重打或不重打；任务结局不改，订单上另记改判的时间、人和原因，料位克数不再调整。打印机在待清板且这张单是它最近结束的任务时，同一个事务里进可用，和入库一样。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "multipart/form-data": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "PRINTED"
                    ]
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  },
                  "reasonVisible": {
                    "type": "string",
                    "enum": [
                      "true",
                      "false"
                    ],
                    "default": "true",
                    "description": "失败原因申请者是否可见"
                  },
                  "bedCleared": {
                    "type": "string",
                    "enum": [
                      "true"
                    ]
                  },
                  "photo": {
                    "type": "string",
                    "contentMediaType": "image/jpeg"
                  }
                },
                "required": [
                  "expectedStatus",
                  "reason",
                  "bedCleared",
                  "photo"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/dispose": {
      "post": {
        "operationId": "disposeOrder",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "orders"
        ],
        "summary": "标为已处置",
        "x-permission": "order:dispose",
        "description": "超期未取的待取件订单由管理员标为已处置，必须填原因。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1
                  },
                  "reasonVisible": {
                    "type": "boolean",
                    "default": false
                  }
                },
                "required": [
                  "expectedStatus",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/pickup-code": {
      "post": {
        "operationId": "issuePickupCode",
        "x-error-codes": [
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
        ],
        "tags": [
          "pickup"
        ],
        "summary": "签发取件码",
        "x-permission": "order:submit",
        "description": "只限本人。新码作废旧码。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "READY"
                    ]
                  }
                },
                "required": [
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PickupCode"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/timelapses": {
      "get": {
        "operationId": "listTimelapses",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "延时摄影列表",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "description": "本人、操作员、管理员。",
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/Timelapse"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/orders/{orderId}/timelapses/{timelapseId}": {
      "get": {
        "operationId": "viewTimelapse",
        "x-error-codes": [
          "not_found",
          "file_expired",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "orders"
        ],
        "summary": "看延时摄影",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "parameters": [
          {
            "$ref": "#/components/parameters/OrderId"
          },
          {
            "name": "timelapseId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "302": {
            "description": "跳到签名链接；每次记审计"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/queue": {
      "get": {
        "operationId": "getQueue",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "queue"
        ],
        "summary": "完整队列（含冻结的）",
        "x-permission": "order:view:any",
        "description": "按排序值升序，不分页。申请者看自己的排位用 /orders/mine。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/QueueEntry"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/queue/reorder": {
      "post": {
        "operationId": "reorderQueue",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "state_conflict",
          "version_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "queue"
        ],
        "summary": "拖拽调整顺序",
        "x-permission": "order:reorder",
        "description": "afterOrderId 为 null 表示放到队首。不填备注，只记审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "orderId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "afterOrderId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uuid"
                  },
                  "expectedStatus": {
                    "$ref": "#/components/schemas/OrderStatus"
                  }
                },
                "required": [
                  "orderId",
                  "afterOrderId",
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/QueueEntry"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/queue/suggestions": {
      "get": {
        "operationId": "getDispatchSuggestions",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "queue"
        ],
        "summary": "派单建议",
        "x-permission": "order:dispatch",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/Suggestion"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/dispatch-options": {
      "get": {
        "operationId": "getDispatchOptions",
        "x-error-codes": [
          "not_found",
          "state_conflict",
          "printer_not_available",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "queue"
        ],
        "summary": "某单派到某台的可行性和映射建议",
        "x-permission": "order:dispatch",
        "description": "打印机不是可用或已停用时返回 409 printer_not_available，params.state 和 params.reasons 列出原因。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "orderId",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/DispatchOptions"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/dispatch": {
      "post": {
        "operationId": "dispatchOrder",
        "x-error-codes": [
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
          "printer_unreachable"
        ],
        "tags": [
          "queue"
        ],
        "summary": "派单",
        "x-permission": "order:dispatch",
        "description": "服务端按提交的映射重新校验；有 BLOCK 项返回 422，有 WARN 项但没填原因也返回 422。打印机不是可用或已停用返回 409 printer_not_available（params.state、params.reasons），手动派单也一样。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "orderId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "QUEUED"
                    ]
                  },
                  "expectedState": {
                    "type": "string",
                    "enum": [
                      "AVAILABLE"
                    ]
                  },
                  "bedType": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "bedTypeMismatchConfirmed": {
                    "type": "boolean",
                    "default": false
                  },
                  "mapping": {
                    "type": "array",
                    "items": {
                      "$ref": "#/components/schemas/MappingEntry"
                    }
                  }
                },
                "required": [
                  "orderId",
                  "expectedStatus",
                  "expectedState",
                  "mapping"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers": {
      "get": {
        "operationId": "listPrinters",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机列表（带详情）",
        "x-permission": "printer:operate",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/PrinterDetail"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "post": {
        "operationId": "createPrinter",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "添加打印机",
        "x-permission": "printer:manage",
        "description": "新加的默认不开放给申请者。序列号对上一台原守护进程已删除的打印机时，重新绑定到这个 daemon，保留原来的 ID 和记录。访问码交给 daemon 并确认后才返回；daemon 不在线返回 409 printer_unreachable。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "daemonId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "brand": {
                    "type": "string"
                  },
                  "serial": {
                    "type": "string"
                  },
                  "host": {
                    "type": "string"
                  },
                  "name": {
                    "type": "string"
                  },
                  "accessCode": {
                    "type": "string",
                    "minLength": 1,
                    "writeOnly": true,
                    "description": "面板经 daemon 的已认证连接转交，不落库、不进日志"
                  }
                },
                "required": [
                  "daemonId",
                  "brand",
                  "serial",
                  "host",
                  "name",
                  "accessCode"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}": {
      "get": {
        "operationId": "getPrinter",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机详情",
        "x-permission": "printer:operate",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "patch": {
        "operationId": "updatePrinter",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "编辑打印机",
        "x-permission": "printer:manage",
        "description": "改 daemonId = 显式把打印机移到另一个 daemon（一台打印机同一时间只归一个 daemon），必须同时重填访问码；新 daemon 按下发的 currentJobRef 认领还在打的系统任务。disabled=true 停用、false 重新启用：只在可用或异常且没有当前任务时能停用，否则 409 state_conflict；停用时挂 OFFLINE，重新启用后按对账走，必经待清板；停用后概况页和派单都不显示，记录保留。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "name": {
                    "type": "string"
                  },
                  "host": {
                    "type": "string"
                  },
                  "daemonId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "accessCode": {
                    "type": "string",
                    "minLength": 1,
                    "writeOnly": true,
                    "description": "改 daemonId 时必填；面板只转交给 daemon，不落库"
                  },
                  "disabled": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "deletePrinter",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "删除打印机",
        "x-permission": "printer:manage",
        "description": "只能删从没派过单的；派过单的返回 422。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/open": {
      "put": {
        "operationId": "setPrinterOpen",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "开放给申请者",
        "x-permission": "resource:configure",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "open": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "version",
                  "open"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/trays/{unit}/{slot}/grams": {
      "put": {
        "operationId": "setTrayGrams",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "改料位剩余克数",
        "description": "人改过即去掉\"待确认\"；记审计，不写回打印机。RFID 卷也可以改",
        "x-permission": "filament:catalog",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "unit",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer"
            },
            "description": "AMS 编号；外挂料 = -1"
          },
          {
            "name": "slot",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "grams": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 10000
                  }
                },
                "required": [
                  "grams"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Tray"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/star": {
      "put": {
        "operationId": "setPrinterStar",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "概况页置顶",
        "x-permission": "printer:operate",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "starred": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "starred"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterCard"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/maintenance/enter": {
      "post": {
        "operationId": "enterMaintenance",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "挂上维护原因",
        "x-permission": "printer:maintenance",
        "description": "给打印机挂异常原因 MAINTENANCE，任何状态都能挂；有当前任务时任务照常推进。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "$ref": "#/components/schemas/PrinterState"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1
                  }
                },
                "required": [
                  "expectedState",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/maintenance/exit": {
      "post": {
        "operationId": "exitMaintenance",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "去掉维护原因",
        "x-permission": "printer:maintenance",
        "description": "去掉 MAINTENANCE 原因。没有别的原因时，打印机还在跑东西（如测试打印）进工作，否则进待清板，由人确认清板后才可用；不再需要勾\"热床已清理\"。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "type": "string",
                    "enum": [
                      "ATTENTION"
                    ]
                  }
                },
                "required": [
                  "expectedState"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/takeover": {
      "post": {
        "operationId": "takeOverPrinter",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "手动接管",
        "x-permission": "printer:operate",
        "description": "打印机的上报不可信时（如驱动出错）用。任何状态都能接管，有当前任务也行；已停用的返回 409 state_conflict。打印机挂 OFFLINE，daemon 断开这台打印机、不收它的报文、不执行给它的命令，把还没发开打的任务记为不再开打；接管期间没有实况和抓拍。当前任务由人标记结果，订单可以线下打印，入库不等打印机。写审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "$ref": "#/components/schemas/PrinterState"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  }
                },
                "required": [
                  "expectedState",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "endTakeover",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "结束手动接管",
        "x-permission": "printer:operate",
        "description": "daemon 重新连上这台打印机并对账；离线去掉后先进待清板，不会直接回可用。没在接管返回 409 state_conflict。写审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "type": "string",
                    "enum": [
                      "ATTENTION"
                    ]
                  }
                },
                "required": [
                  "expectedState"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/access-code": {
      "put": {
        "operationId": "setPrinterAccessCode",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected",
          "printer_unreachable"
        ],
        "tags": [
          "printers"
        ],
        "summary": "重填访问码",
        "x-permission": "printer:manage",
        "description": "面板经 daemon 的已认证连接转交访问码，daemon 加密存在本机并确认后返回；面板不落库、不进日志，审计只记「访问码已更新」。daemon 不在线返回 409 printer_unreachable。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "accessCode": {
                    "type": "string",
                    "minLength": 1,
                    "writeOnly": true
                  }
                },
                "required": [
                  "accessCode"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/stop": {
      "post": {
        "operationId": "stopPrint",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "停止打印",
        "x-permission": "printer:stop",
        "description": "前端先让人选原因并二次确认。任务在传文件（daemon 中止传输并确认没开打）、准备中、打印中、暂停中都发 job.stop，没有命令锁；打印机还报打印中或暂停中时可以再点。打印机报告没开打就停下 → 订单回原位；开打后停下 → 失败。\"开打可能没到\"待办里的\"停止并退回队列\"也是调这个接口：订单只在打印机报已停止 / 已取消，或 daemon 确认没开打后才回原位；daemon 确认不了时打印机挂 JUDGE，由人标记结果。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "$ref": "#/components/schemas/PrinterState"
                  },
                  "expectedJobId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "用户看到的当前任务；锁行后和状态一起核对，对不上 409 job_mismatch。外部任务时不带"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1
                  },
                  "reasonVisible": {
                    "type": "boolean",
                    "default": true
                  }
                },
                "required": [
                  "expectedState",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/errors/{errorId}/resolve": {
      "post": {
        "operationId": "resolveError",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "处理报错",
        "x-permission": "printer:operate",
        "description": "同一条报错只接受第一个处理动作，后到的返回 409。requiresOnSite 的选项要 onSiteConfirmed=true。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "errorId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "action": {
                    "type": "string",
                    "description": "必须是这条报错的 actions 之一"
                  },
                  "onSiteConfirmed": {
                    "type": "boolean",
                    "default": false
                  }
                },
                "required": [
                  "action"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/control": {
      "post": {
        "operationId": "controlPrinter",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "设备控制",
        "x-permission": "printer:control",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "action": {
                    "type": "string"
                  },
                  "args": {
                    "type": "object",
                    "additionalProperties": true
                  }
                },
                "required": [
                  "action",
                  "args"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/refresh": {
      "post": {
        "operationId": "refreshPrinter",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected",
          "printer_unreachable"
        ],
        "tags": [
          "printers"
        ],
        "summary": "刷新机器状态（只读）",
        "x-permission": "printer:refresh",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {},
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "202": {
            "$ref": "#/components/responses/Accepted"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/storage": {
      "get": {
        "operationId": "getPrinterStorage",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden",
          "printer_unreachable"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机存储（只读）",
        "x-permission": "printer:operate",
        "description": "面板向 daemon 发一次 storage.list，等结果（最多 10 秒）再返回。daemon 不在线或超时返回 503。只读，没有删除和下载。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          }
        ],
        "responses": {
          "200": {
            "description": "用量和文件列表",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "required": [
                    "media",
                    "files"
                  ],
                  "properties": {
                    "media": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "required": [
                          "medium",
                          "present"
                        ],
                        "properties": {
                          "medium": {
                            "type": "string",
                            "examples": [
                              "internal",
                              "sd"
                            ]
                          },
                          "present": {
                            "type": "boolean"
                          },
                          "freeBytes": {
                            "type": "integer"
                          },
                          "totalBytes": {
                            "type": "integer"
                          }
                        }
                      }
                    },
                    "files": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "required": [
                          "name",
                          "system"
                        ],
                        "properties": {
                          "medium": {
                            "type": "string"
                          },
                          "name": {
                            "type": "string",
                            "description": "打印机上的路径"
                          },
                          "sizeBytes": {
                            "type": "integer"
                          },
                          "modifiedAt": {
                            "type": "string",
                            "format": "date-time"
                          },
                          "system": {
                            "type": "boolean",
                            "description": "是否系统文件"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/release": {
      "post": {
        "operationId": "releasePrinter",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "解除异常",
        "x-permission": "printer:operate",
        "description": "去掉这台打印机除 OFFLINE 以外的全部异常原因，没有别的原因就进待清板；还离线的留在异常，重连后再进待清板。打印机连着且最新上报正在运行时返回 409 state_conflict；挂着 OFFLINE 时不看旧上报。有当前任务时必须带 expectedJobId 和 outcome，没有时两者都不带，否则 422。标记为没开打时给 daemon 发 job.stop。写审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "type": "string",
                    "enum": [
                      "ATTENTION"
                    ]
                  },
                  "expectedJobId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uuid",
                    "description": "用户看到的当前任务；对不上 409 job_mismatch"
                  },
                  "outcome": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "enum": [
                      "FAILED",
                      "PRINTED",
                      "NOT_STARTED",
                      null
                    ],
                    "description": "当前任务的结果标记"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000,
                    "description": "必填，写进审计"
                  }
                },
                "required": [
                  "expectedState",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/events": {
      "get": {
        "operationId": "listPrinterEvents",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机事件日志",
        "x-permission": "printer:operate",
        "description": "最新的在前，游标分页。只读。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "cursor",
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "id": {
                            "type": "string",
                            "format": "uuid"
                          },
                          "kind": {
                            "type": "string",
                            "enum": [
                              "PAUSED",
                              "RESUMED",
                              "ERROR",
                              "HMS",
                              "CONNECTION_DOWN",
                              "CONNECTION_UP",
                              "REFILL"
                            ]
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time"
                          },
                          "jobId": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "format": "uuid"
                          },
                          "data": {
                            "type": "object"
                          }
                        },
                        "required": [
                          "id",
                          "kind",
                          "at",
                          "jobId",
                          "data"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/clear-bed": {
      "post": {
        "operationId": "confirmBedCleared",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "确认清板",
        "x-permission": "order:store",
        "description": "这台打印机上还有待入库的订单时返回 422，要走铲件入库。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedState": {
                    "type": "string",
                    "enum": [
                      "CLEARING_REQUIRED"
                    ]
                  }
                },
                "required": [
                  "expectedState"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PrinterDetail"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/errors": {
      "get": {
        "operationId": "listPrinterErrors",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "printers"
        ],
        "summary": "报错历史",
        "x-permission": "printer:operate",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "error": {
                            "$ref": "#/components/schemas/ActiveError"
                          },
                          "clearedAt": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "format": "date-time"
                          },
                          "clearedBy": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "enum": [
                              "PANEL",
                              "DEVICE",
                              "UNKNOWN"
                            ]
                          },
                          "resolvedAction": {
                            "type": [
                              "string",
                              "null"
                            ]
                          },
                          "resolvedBy": {
                            "oneOf": [
                              {
                                "$ref": "#/components/schemas/Person"
                              },
                              {
                                "type": "null"
                              }
                            ]
                          }
                        },
                        "required": [
                          "error",
                          "clearedAt",
                          "clearedBy",
                          "resolvedAction",
                          "resolvedBy"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/presence": {
      "put": {
        "operationId": "putPrinterPresence",
        "x-error-codes": [
          "validation_failed",
          "not_found",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机详情页在场心跳",
        "x-permission": "printer:operate",
        "description": "详情页打开时每 20 秒调一次，45 秒没续上就算离开。只在内存里记，不进数据库。只是提示，不挡任何操作。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "streamId": {
                    "type": "string",
                    "description": "这个浏览器 SSE 连接的 ID，用来区分同一个人开的多个页面"
                  }
                },
                "required": [
                  "streamId"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "description": "已记下"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "deletePrinterPresence",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "printers"
        ],
        "summary": "离开打印机详情页",
        "x-permission": "printer:operate",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "streamId",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "204": {
            "description": "已去掉"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/jobs": {
      "get": {
        "operationId": "listPrinterJobs",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机的打印记录",
        "x-permission": "printer:operate",
        "description": "打印机详情里的\"打印记录\"：这台打印机的打印任务，最新派的在前（按 dispatchedAt 倒序），游标翻页。任务不单独成页，也没有跨打印机的任务列表。每条点开进订单详情。申请者按通常的可见性规则返回。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "jobId": {
                            "type": "string",
                            "format": "uuid"
                          },
                          "attempt": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "这个订单的第 N 次"
                          },
                          "orderId": {
                            "type": "string",
                            "format": "uuid"
                          },
                          "orderNumber": {
                            "type": "integer"
                          },
                          "owner": {
                            "oneOf": [
                              {
                                "$ref": "#/components/schemas/Person"
                              },
                              {
                                "type": "null"
                              }
                            ]
                          },
                          "phase": {
                            "type": "string",
                            "enum": [
                              "TRANSFERRING",
                              "PREPARING",
                              "PRINTING",
                              "PAUSED",
                              "ENDED"
                            ]
                          },
                          "outcome": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "enum": [
                              "SEND_FAILED",
                              "START_FAILED",
                              "STOPPED_BEFORE_START",
                              "FAILED",
                              "FINISHED",
                              null
                            ]
                          },
                          "dispatchedAt": {
                            "type": "string",
                            "format": "date-time"
                          },
                          "startedAt": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "format": "date-time"
                          },
                          "endedAt": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "format": "date-time"
                          },
                          "endPhoto": {
                            "type": [
                              "object",
                              "null"
                            ],
                            "properties": {
                              "capturedAt": {
                                "type": "string",
                                "format": "date-time"
                              },
                              "url": {
                                "type": "string",
                                "format": "uri",
                                "description": "短期签名链接"
                              }
                            },
                            "required": [
                              "capturedAt",
                              "url"
                            ],
                            "additionalProperties": false
                          }
                        },
                        "required": [
                          "jobId",
                          "attempt",
                          "orderId",
                          "orderNumber",
                          "owner",
                          "phase",
                          "outcome",
                          "dispatchedAt",
                          "startedAt",
                          "endedAt",
                          "endPhoto"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/camera/session": {
      "post": {
        "operationId": "openCameraSession",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "申请看实况",
        "x-permission": [
          "guest",
          "printer:camera:stream"
        ],
        "description": "没登录的访客要「概况页公开」和「访客可看实况」两个设置都开，否则 401。拿不到返回 409 stream_unavailable，到上限返回 409 camera_limit，前端改看抓拍。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {},
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "oneOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "video"
                          ]
                        },
                        "whepUrl": {
                          "type": [
                            "string",
                            "null"
                          ],
                          "format": "uri"
                        },
                        "hlsUrl": {
                          "type": [
                            "string",
                            "null"
                          ],
                          "format": "uri"
                        },
                        "prefer": {
                          "type": "string",
                          "enum": [
                            "webrtc",
                            "llhls"
                          ]
                        },
                        "token": {
                          "type": "string"
                        },
                        "expiresAt": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "transport": {
                          "type": [
                            "string",
                            "null"
                          ],
                          "enum": [
                            "srt",
                            "rtsps"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "whepUrl",
                        "hlsUrl",
                        "prefer",
                        "token",
                        "expiresAt",
                        "transport"
                      ],
                      "additionalProperties": false,
                      "description": "两个地址都给，prefer=webrtc（固定）"
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "jpeg-frames"
                          ]
                        },
                        "wsUrl": {
                          "type": "string",
                          "format": "uri"
                        },
                        "expiresAt": {
                          "type": "string",
                          "format": "date-time"
                        }
                      },
                      "required": [
                        "kind",
                        "wsUrl",
                        "expiresAt"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/printers/{printerId}/camera/snapshot": {
      "get": {
        "operationId": "cameraSnapshot",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden",
          "stream_unavailable"
        ],
        "tags": [
          "printers"
        ],
        "summary": "最新一张抓拍",
        "x-permission": [
          "guest",
          "printer:camera:snapshot"
        ],
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
          },
          {
            "name": "If-None-Match",
            "in": "header",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "内存里最新一张 JPEG",
            "headers": {
              "X-Captured-At": {
                "schema": {
                  "type": "string",
                  "format": "date-time"
                }
              },
              "ETag": {
                "schema": {
                  "type": "string"
                }
              }
            },
            "content": {
              "image/jpeg": {
                "schema": {
                  "type": "string",
                  "contentMediaType": "image/jpeg"
                }
              }
            }
          },
          "304": {
            "description": "没变"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/pickup/redemptions": {
      "get": {
        "operationId": "listRedemptions",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "pickup"
        ],
        "summary": "最近核销记录",
        "x-permission": "order:redeem",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "order": {
                            "$ref": "#/components/schemas/OrderSummary"
                          },
                          "redeemedAt": {
                            "type": "string",
                            "format": "date-time"
                          },
                          "redeemedBy": {
                            "$ref": "#/components/schemas/Person"
                          }
                        },
                        "required": [
                          "order",
                          "redeemedAt",
                          "redeemedBy"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/pickup/slots": {
      "get": {
        "operationId": "listStorageSlots",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "pickup"
        ],
        "summary": "暂存位布局和占用",
        "x-permission": "order:store",
        "description": "按设置里的布局列出每个区；occupied 只列有待取件订单占着的格子，其余都空着。布局改小后，被删格子里的订单仍在 orphaned 里列出。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/StorageSlots"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/pickup/{code}": {
      "get": {
        "operationId": "lookupPickup",
        "x-error-codes": [
          "pickup_code_invalid",
          "not_found",
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "pickup"
        ],
        "summary": "扫码查单",
        "x-permission": "order:redeem",
        "description": "码无效、过期、已作废都返回 404。",
        "parameters": [
          {
            "name": "code",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PickupLookup"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/pickup/{code}/redeem": {
      "post": {
        "operationId": "redeemPickup",
        "x-error-codes": [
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
        ],
        "tags": [
          "pickup"
        ],
        "summary": "核销",
        "x-permission": "order:redeem",
        "parameters": [
          {
            "name": "code",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "expectedStatus": {
                    "type": "string",
                    "enum": [
                      "READY"
                    ]
                  }
                },
                "required": [
                  "expectedStatus"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/OrderSummary"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/overview": {
      "get": {
        "operationId": "getOverview",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "overview"
        ],
        "summary": "概况页",
        "x-permission": [
          "guest",
          "overview:view"
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Overview"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/resources": {
      "get": {
        "operationId": "getResources",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "overview"
        ],
        "summary": "提交页可用资源",
        "x-permission": "resource:view",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Resources"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/todo": {
      "get": {
        "operationId": "getTodo",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "overview"
        ],
        "summary": "待办",
        "x-permission": "printer:operate",
        "description": "操作员和管理员唯一的收件箱。从状态实时算，事情做完就离开列表；待审核不在这里，审核页有自己的计数。处理时别人已经先处理了，返回 409 state_conflict。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/TodoItem"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/catalog": {
      "get": {
        "operationId": "getCatalog",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "耗材目录（含隐藏的）",
        "x-permission": "filament:catalog",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/CatalogRow"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "post": {
        "operationId": "createCatalogRow",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "手动加一行",
        "description": "材料、子类型、颜色和已有行重复时返回 409，改已有行的适用机型即可。",
        "x-permission": "filament:catalog",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "modelIds": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  },
                  "material": {
                    "type": "string"
                  },
                  "subType": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "colour": {
                    "type": "string",
                    "pattern": "^#[0-9A-F]{6}$"
                  },
                  "colourName": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "sort": {
                    "type": "integer"
                  }
                },
                "required": [
                  "modelIds",
                  "material",
                  "colour"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/CatalogRow"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/catalog/{rowId}": {
      "patch": {
        "operationId": "updateCatalogRow",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "改一行（手动添加和打印机录入的行一样改）",
        "x-permission": "filament:catalog",
        "parameters": [
          {
            "name": "rowId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "modelIds": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  },
                  "material": {
                    "type": "string"
                  },
                  "subType": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "colour": {
                    "type": "string"
                  },
                  "colourName": {
                    "type": [
                      "string",
                      "null"
                    ]
                  },
                  "hidden": {
                    "type": "boolean"
                  },
                  "sort": {
                    "type": "integer"
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ]
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/CatalogRow"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "deleteCatalogRow",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "删一行。打印机录入的行删掉后，下次有打印机换上这种料时会再加回来",
        "x-permission": "filament:catalog",
        "parameters": [
          {
            "name": "rowId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/catalog/models/{modelId}/bed-types": {
      "put": {
        "operationId": "setModelBedTypes",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "设置某个机型本场能用的板型（整组替换）",
        "x-permission": "filament:catalog",
        "parameters": [
          {
            "name": "modelId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "bedTypes": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    },
                    "uniqueItems": true
                  }
                },
                "required": [
                  "bedTypes"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/users": {
      "get": {
        "operationId": "listUsers",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "用户列表",
        "x-permission": "user:manage",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "q",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "role",
            "in": "query",
            "schema": {
              "$ref": "#/components/schemas/Role"
            }
          },
          {
            "name": "disabled",
            "in": "query",
            "schema": {
              "type": "boolean"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/User"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/users/{userId}": {
      "patch": {
        "operationId": "updateUser",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "rule_violation",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "改角色、停用",
        "x-permission": "user:manage",
        "description": "disabled=true 时前端先在确认框列出他还没打完的订单。停用只管登录和提交，不连带取消订单，要取消的由管理员另外取消。",
        "parameters": [
          {
            "name": "userId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "role": {
                    "$ref": "#/components/schemas/Role"
                  },
                  "disabled": {
                    "type": "boolean"
                  },
                  "reason": {
                    "type": [
                      "string",
                      "null"
                    ]
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/User"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/invites": {
      "get": {
        "operationId": "listInvites",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "邀请码",
        "x-permission": "user:manage",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/Invite"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "post": {
        "operationId": "createInvite",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "新建邀请码",
        "x-permission": "user:manage",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "label": {
                    "type": "string"
                  },
                  "code": {
                    "type": "string",
                    "pattern": "^[A-Za-z0-9_-]{4,32}$",
                    "description": "自定义邀请码；不填则随机 6 位，去掉易混字符。不分大小写，存大写；和有效的邀请码重复返回 409 state_conflict"
                  },
                  "maxUses": {
                    "type": "integer",
                    "minimum": 0
                  },
                  "expiresAt": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "date-time"
                  }
                },
                "required": [
                  "label",
                  "maxUses",
                  "expiresAt"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Invite"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/invites/{inviteId}": {
      "delete": {
        "operationId": "revokeInvite",
        "x-error-codes": [
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "作废邀请码",
        "x-permission": "user:manage",
        "parameters": [
          {
            "name": "inviteId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/daemons": {
      "get": {
        "operationId": "listDaemons",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "daemon 列表",
        "x-permission": "daemon:manage",
        "description": "不含已删除的。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/Daemon"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/daemons/enrollments": {
      "post": {
        "operationId": "createEnrollment",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "生成安装命令",
        "x-permission": "daemon:manage",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string"
                  }
                },
                "required": [
                  "name"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Enrollment"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/daemons/{daemonId}": {
      "patch": {
        "operationId": "updateDaemon",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "改名字",
        "x-permission": "daemon:manage",
        "parameters": [
          {
            "name": "daemonId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "name": {
                    "type": "string"
                  }
                },
                "required": [
                  "version",
                  "name"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Daemon"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "deleteDaemon",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "删除守护进程",
        "x-permission": "daemon:manage",
        "description": "之后拒绝它的连接，记录保留。名下的打印机解除绑定，可由别的守护进程重新绑定（保留 ID 和记录，只需重填访问码）。必须填原因，写审计。",
        "parameters": [
          {
            "name": "daemonId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1
                  }
                },
                "required": [
                  "version",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/daemons/{daemonId}/rekey": {
      "post": {
        "operationId": "rekeyDaemon",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "更换密钥",
        "x-permission": "daemon:manage",
        "description": "旧公钥立刻作废、现有连接断开，返回和添加时同一条安装命令（令牌绑在这个守护进程上）。在原机或新机器上运行后，新公钥替换旧公钥，守护进程、打印机、任务和记录都不变；换到新机器时本地没有访问码，要重填。必须填原因，写审计。",
        "parameters": [
          {
            "name": "daemonId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "reason": {
                    "type": "string",
                    "minLength": 1
                  }
                },
                "required": [
                  "version",
                  "reason"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Enrollment"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/daemons/{daemonId}/discovered": {
      "get": {
        "operationId": "listDiscovered",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "forbidden",
          "printer_unreachable"
        ],
        "tags": [
          "admin"
        ],
        "summary": "这个 daemon 听到的打印机",
        "x-permission": "printer:manage",
        "parameters": [
          {
            "name": "daemonId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/DiscoveredPrinter"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/form": {
      "get": {
        "operationId": "getForm",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "当前申请表单",
        "x-permission": [
          "order:submit",
          "form:configure"
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Form"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "put": {
        "operationId": "saveForm",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "version_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "保存申请表单（新版本）",
        "x-permission": "form:configure",
        "description": "basedOnVersionId 不是最新版本时返回 409 version_conflict。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "basedOnVersionId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "fields": {
                    "type": "array",
                    "items": {
                      "$ref": "#/components/schemas/FormField"
                    }
                  }
                },
                "required": [
                  "basedOnVersionId",
                  "fields"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Form"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings/public": {
      "get": {
        "operationId": "getPublicSettings",
        "x-error-codes": [],
        "tags": [
          "admin"
        ],
        "summary": "界面需要的公开设置",
        "x-permission": "public",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/PublicSettings"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings": {
      "get": {
        "operationId": "getSettings",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "系统设置（全部分区）",
        "x-permission": [
          "settings:manage",
          "resource:configure"
        ],
        "description": "只有 resource:configure 的人只收到 filament 分区。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/SettingsSection"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings/{section}": {
      "put": {
        "operationId": "saveSettingsSection",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "rule_violation",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "按分区保存",
        "x-permission": [
          "settings:manage",
          "resource:configure"
        ],
        "description": "filament 分区要 resource:configure，其他要 settings:manage。范围和关联校验失败返回 422。按分区保存，同一分区的参数一起提交。",
        "parameters": [
          {
            "name": "section",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "enum": [
                "site",
                "accounts",
                "orders",
                "filament",
                "devices",
                "notifications",
                "data"
              ]
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "values": {
                    "type": "object",
                    "additionalProperties": true
                  },
                  "secrets": {
                    "type": "object",
                    "additionalProperties": {
                      "type": "string",
                      "minLength": 1
                    },
                    "description": "要替换的密钥，整体替换；不带的保持不变。由环境变量提供的不能替换，返回 422"
                  },
                  "confirm": {
                    "type": "string",
                    "enum": [
                      "true"
                    ],
                    "description": "前端已显示改前改后并经确认"
                  }
                },
                "required": [
                  "version",
                  "values",
                  "confirm"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/SettingsSection"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings/services": {
      "get": {
        "operationId": "listServiceStatus",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "各外部服务最近一次成功和失败",
        "x-permission": "settings:manage",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/ServiceStatus"
                  }
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings/services/{service}/test": {
      "post": {
        "operationId": "testService",
        "x-error-codes": [
          "idempotency_key_required",
          "not_found",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "测试一个外部服务的连接",
        "x-permission": "settings:manage",
        "description": "用当前保存的配置连一次，结果同时更新这个服务的最近一次成功或失败。邮件会发一封测试邮件给当前管理员。",
        "parameters": [
          {
            "name": "service",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "description": "storage:{后端 ID}、smtp、sms、feishu、oidc:{提供方 ID}、captcha"
            }
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "200": {
            "description": "测试结果",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "ok": {
                      "type": "boolean"
                    },
                    "detail": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "失败时的完整原因"
                    }
                  },
                  "required": [
                    "ok",
                    "detail"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/settings/data/storage": {
      "get": {
        "operationId": "getStorageUsage",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "存储用量",
        "x-permission": "settings:manage",
        "description": "只读。目前只有本地目录一种存储，部署时自动登记，界面上不能添加或切换。普通用户看不到这些信息。连接测试用 testService（service 填 storage:{后端 ID}）。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/StorageUsage"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/audit": {
      "get": {
        "operationId": "listAudit",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "审计日志",
        "x-permission": "audit:view",
        "description": "按时间倒序。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "action",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "actorId",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "targetType",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "targetId",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "from",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          },
          {
            "name": "to",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/AuditEntry"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/system-logs": {
      "get": {
        "operationId": "listSystemLogs",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "admin"
        ],
        "summary": "系统日志",
        "x-permission": "system:logs",
        "description": "面板的警告和错误，按最近一次出现倒序。只读，没有“标记已处理”；最后出现 30 天后自动删除。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "level",
            "in": "query",
            "schema": {
              "type": "string",
              "enum": [
                "WARN",
                "ERROR"
              ]
            }
          },
          {
            "name": "source",
            "in": "query",
            "schema": {
              "type": "string"
            }
          },
          {
            "name": "requestId",
            "in": "query",
            "description": "只返回最近一次上下文里带这个请求 ID 的条目",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/SystemLogEntry"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/healthz": {
      "servers": [
        {
          "url": "/"
        }
      ],
      "get": {
        "operationId": "healthCheck",
        "x-error-codes": [],
        "tags": [
          "admin"
        ],
        "summary": "健康检查",
        "x-permission": "public",
        "description": "给容器编排和反向代理用。数据库可用回 200，否则 503；响应不带任何细节。",
        "security": [],
        "responses": {
          "200": {
            "description": "正常"
          },
          "503": {
            "description": "不可用"
          }
        }
      }
    },
    "/archive": {
      "post": {
        "operationId": "archivePeriod",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "admin"
        ],
        "summary": "归档本期",
        "x-permission": "settings:manage",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "confirm": {
                    "type": "string",
                    "enum": [
                      "true"
                    ]
                  },
                  "export": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "confirm",
                  "export"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "archiveId": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "cancelled": {
                      "type": "integer"
                    },
                    "disposed": {
                      "type": "integer"
                    },
                    "exportUrl": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "uri"
                    }
                  },
                  "required": [
                    "archiveId",
                    "cancelled",
                    "disposed",
                    "exportUrl"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/announcement": {
      "get": {
        "operationId": "getAnnouncement",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "当前有效公告",
        "x-permission": [
          "guest",
          "authenticated"
        ],
        "description": "同一时间最多一条有效公告（没撤下、没过期）；没有时返回 null。正文里的变量已经替换好。访客关掉公告只记在浏览器里，服务端不记。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "oneOf": [
                    {
                      "$ref": "#/components/schemas/Announcement"
                    },
                    {
                      "type": "null"
                    }
                  ]
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "post": {
        "operationId": "publishAnnouncement",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "发布新公告",
        "x-permission": "announcement:manage",
        "description": "发布新的就在同一个事务里撤下旧的，所有人（包括关掉过旧公告的）都会重新看到。不发站内通知、邮件和飞书，不计入未读数。记审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "bodyMd": {
                    "type": "string",
                    "minLength": 1,
                    "description": "Markdown 子集：加粗、斜体、链接、有序和无序列表、换行；不支持标题、图片、表格、代码块，原始 HTML 一律过滤。可以写 {{变量名}}"
                  },
                  "expiresAt": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "date-time"
                  }
                },
                "required": [
                  "bodyMd",
                  "expiresAt"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Announcement"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/announcement/{announcementId}": {
      "patch": {
        "operationId": "updateAnnouncement",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "修改当前公告",
        "x-permission": "announcement:manage",
        "description": "改正文或过期时间不算新公告，关掉过的人不会重新看到；要让所有人重新看到就发布新的。已撤下或已过期返回 409 state_conflict。记审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/AnnouncementId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "version": {
                    "type": "integer"
                  },
                  "bodyMd": {
                    "type": "string",
                    "minLength": 1
                  },
                  "expiresAt": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "date-time"
                  }
                },
                "required": [
                  "version"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Announcement"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      },
      "delete": {
        "operationId": "withdrawAnnouncement",
        "x-error-codes": [
          "idempotency_key_required",
          "not_found",
          "state_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "forbidden",
          "origin_rejected"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "撤下公告",
        "x-permission": "announcement:manage",
        "description": "撤下后不再返回，不留历史。记审计。",
        "parameters": [
          {
            "$ref": "#/components/parameters/AnnouncementId"
          },
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/announcement/{announcementId}/dismiss": {
      "put": {
        "operationId": "dismissAnnouncement",
        "x-error-codes": [
          "not_found",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "关掉公告",
        "x-permission": "authenticated",
        "description": "按人记住，之后这条不再主动展示，在通知页仍能打开。重复调用无副作用。",
        "parameters": [
          {
            "$ref": "#/components/parameters/AnnouncementId"
          }
        ],
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/notifications": {
      "get": {
        "operationId": "listNotifications",
        "x-error-codes": [
          "unauthenticated"
        ],
        "tags": [
          "notifications"
        ],
        "summary": "我的通知",
        "x-permission": "authenticated",
        "description": "站内通知只有申请者的事件；操作员和管理员的事进待办，没有站内通知。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "$ref": "#/components/parameters/Cursor"
          },
          {
            "name": "unread",
            "in": "query",
            "schema": {
              "type": "boolean"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Notification"
                      }
                    },
                    "nextCursor": {
                      "type": [
                        "string",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ],
                  "additionalProperties": false
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/notifications/read": {
      "post": {
        "operationId": "markNotificationsRead",
        "x-error-codes": [
          "validation_failed",
          "idempotency_key_required",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "unauthenticated",
          "origin_rejected"
        ],
        "tags": [
          "notifications"
        ],
        "summary": "标为已读",
        "x-permission": "authenticated",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "ids": {
                    "type": "array",
                    "items": {
                      "type": "string",
                      "format": "uuid"
                    }
                  },
                  "all": {
                    "type": "boolean"
                  }
                },
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "204": {
            "$ref": "#/components/responses/NoContent"
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    },
    "/stream": {
      "get": {
        "operationId": "stream",
        "x-error-codes": [
          "unauthenticated",
          "forbidden"
        ],
        "tags": [
          "stream"
        ],
        "summary": "实时推送（SSE）",
        "x-permission": [
          "guest",
          "authenticated"
        ],
        "parameters": [
          {
            "name": "Last-Event-ID",
            "in": "header",
            "description": "事件 ID 格式是「面板本次启动标识-递增序号」。启动标识和当前不同（面板重启过）或超出补发窗口时，服务端直接发 resync，前端重新拉全部数据。",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "text/event-stream",
            "content": {
              "text/event-stream": {
                "schema": {
                  "type": "string"
                }
              }
            }
          },
          "default": {
            "$ref": "#/components/responses/Problem"
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Problem": {
        "type": "object",
        "properties": {
          "type": {
            "type": "string",
            "const": "about:blank"
          },
          "title": {
            "type": "string",
            "description": "等于 code"
          },
          "status": {
            "type": "integer"
          },
          "code": {
            "$ref": "#/components/schemas/ProblemCode"
          },
          "detail": {
            "type": "string",
            "description": "英文说明：哪条业务限制、当前是什么状态。只写业务层原因，不写文件路径、主机、异常或堆栈。申请者界面不显示，控制台折叠显示"
          },
          "params": {
            "type": "object",
            "additionalProperties": true
          },
          "requestId": {
            "type": "string",
            "description": "同响应头 X-Request-Id。请求带的值只有 20–200 个字符、只含字母数字和 + / = - _ 时才沿用，否则由服务端生成 UUIDv7"
          },
          "errors": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "path": {
                  "type": "string",
                  "description": "JSON Pointer，如 /plates/0/filaments/1"
                },
                "code": {
                  "type": "string"
                },
                "params": {
                  "type": "object",
                  "additionalProperties": true
                }
              },
              "required": [
                "path",
                "code"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "type",
          "title",
          "status",
          "code",
          "requestId"
        ],
        "additionalProperties": false
      },
      "ProblemCode": {
        "type": "string",
        "description": "错误码，括号里是 HTTP 状态。类型决定运行日志级别和谁看到什么。\n每个接口在 x-error-codes 里列出自己可能返回的码；bad_request、maintenance、internal 任何接口都可能返回，不逐个列出。\n客户端遇到不认识的值按 internal 处理。\n\n输入错误（只在请求摘要里）：\n- bad_request（400）：请求格式不对、JSON 解析失败\n- validation_failed（422）：参数校验失败，带 errors，path 是 JSON Pointer\n- unsupported_file（415）：文件类型不支持，比如不是 .gcode.3mf\n- payload_too_large（413）：上传超过上限\n- captcha_required（422）：这次请求要先过人机验证\n- idempotency_key_required（428）：写请求没带幂等键\n- bad_credentials（401；改密码时 422）：用户名或密码不对\n- username_taken（422）：用户名已被使用\n- bad_public_key（422）：守护进程公钥格式不对\n- pickup_code_invalid（404）：没有这个有效的取件码\n- not_found（404）：对象不存在，或者当前用户看不到\n\n业务冲突（info）：\n- state_conflict（409）：对象当前状态不允许这个操作，params.current 是当前状态\n- job_mismatch（409）：请求带的打印任务或运行身份和打印机当前运行的对不上\n- version_conflict（409）：版本号对不上，别人刚改过，params.currentVersion\n- idempotency_key_reused（409）：同一个幂等键带了不同的请求内容\n- idempotency_in_progress（409）：同一个幂等键的上一个请求还没处理完\n- printer_not_available（409）：打印机不是可用状态或已停用，不能派单，params.state、params.reasons\n- file_expired（410）：文件过了保留期已删除\n- model_not_supported（422）：机型或喷嘴和开放的打印机都对不上\n- queue_limit_reached（422）：超过排队上限，整次拒绝\n- revision_limit_reached（422）：修改次数用完\n- order_dispatched（422）：订单已派单，不能修改或取消，要先停止\n- order_started（422）：订单已开始打印，不能修改或取消，params.current\n- reprint_not_allowed（422）：订单不符合重打条件，比如文件已过期、已标不重打\n- skip_all_parts（422）：跳过后一个零件都不剩\n- rule_violation（422）：其他违反业务规则、前端不需要单独文案的情况，detail 写明是哪条限制\n- camera_limit（409）：观看人数到了上限\n- already_enrolled（409）：守护进程已经注册过\n- key_changed（409）：守护进程的密钥和登记的不一致\n- bed_type_mismatch（422）：热床板类型和文件要求的不一致\n- mapping_blocked（422）：耗材映射有拦截级的问题\n- mapping_reason_required（422）：耗材映射有警告，需要填写原因才能继续\n\n认证与权限：\n- unauthenticated（401）：需要登录\n- forbidden（403）：没有权限\n- origin_rejected（403，warn）：来源检查没通过，可能是跨站请求\n- rate_limited（429）：请求太频繁，带 Retry-After\n- bad_enrollment_token（401）：守护进程安装令牌无效或已用过\n\n依赖不可用（warn；申请者只看到通用提示和请求 ID）：\n- printer_unreachable（409）：打印机所在的守护进程不在线，命令发不出去\n- stream_unavailable（409）：拿不到实时画面，机型不支持或断流，改看抓拍\n- storage_full（507）：存储空间不足，写不进去；响应不带路径、剩余空间等服务器细节\n- maintenance（503）：正在升级或迁移\n- parse_busy（503）：文件解析排队已满，稍后再试\n- upstream_unavailable（502）：外部服务（短信、邮件、登录提供方）调用失败\n\n内部缺陷（error，带堆栈）：\n- internal（500）：服务端错误，只带 requestId",
        "enum": [
          "bad_request",
          "validation_failed",
          "unsupported_file",
          "payload_too_large",
          "captcha_required",
          "idempotency_key_required",
          "bad_credentials",
          "username_taken",
          "bad_public_key",
          "pickup_code_invalid",
          "not_found",
          "state_conflict",
          "job_mismatch",
          "version_conflict",
          "idempotency_key_reused",
          "idempotency_in_progress",
          "printer_not_available",
          "file_expired",
          "model_not_supported",
          "queue_limit_reached",
          "revision_limit_reached",
          "order_dispatched",
          "order_started",
          "reprint_not_allowed",
          "skip_all_parts",
          "rule_violation",
          "camera_limit",
          "already_enrolled",
          "key_changed",
          "bed_type_mismatch",
          "mapping_blocked",
          "mapping_reason_required",
          "unauthenticated",
          "forbidden",
          "origin_rejected",
          "rate_limited",
          "bad_enrollment_token",
          "printer_unreachable",
          "stream_unavailable",
          "storage_full",
          "maintenance",
          "parse_busy",
          "upstream_unavailable",
          "internal"
        ]
      },
      "SystemLogEntry": {
        "type": "object",
        "description": "系统日志的一行：同一个问题（来源 + 错误码或异常类型 + 出错位置）只占一行，累计次数。",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "level": {
            "type": "string",
            "enum": [
              "WARN",
              "ERROR"
            ]
          },
          "source": {
            "type": "string",
            "description": "panel，或外部服务键（同 ServiceStatus.service）"
          },
          "code": {
            "type": [
              "string",
              "null"
            ]
          },
          "message": {
            "type": "string"
          },
          "firstSeenAt": {
            "type": "string",
            "format": "date-time"
          },
          "lastSeenAt": {
            "type": "string",
            "format": "date-time"
          },
          "count": {
            "type": "integer",
            "minimum": 1
          },
          "lastContext": {
            "type": "object",
            "description": "最近一次的上下文：requestId、userId、printerId、daemonId、commandId、jobId、version、err（type、message、stack）。写入前已打码，不含任何秘密。",
            "additionalProperties": true
          }
        },
        "required": [
          "id",
          "level",
          "source",
          "code",
          "message",
          "firstSeenAt",
          "lastSeenAt",
          "count",
          "lastContext"
        ],
        "additionalProperties": false
      },
      "ServiceStatus": {
        "type": "object",
        "description": "一个外部服务最近一次成功和失败。失败说明是完整诊断，不含秘密。",
        "properties": {
          "service": {
            "type": "string",
            "description": "storage:{后端 ID}、smtp、sms、feishu、oidc:{提供方 ID}、captcha"
          },
          "lastSuccessAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "lastFailureAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "lastFailureCode": {
            "type": [
              "string",
              "null"
            ]
          },
          "lastFailureMessage": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "service",
          "lastSuccessAt",
          "lastFailureAt",
          "lastFailureCode",
          "lastFailureMessage"
        ],
        "additionalProperties": false
      },
      "CommandAccepted": {
        "type": "object",
        "properties": {
          "commandId": {
            "type": "string",
            "format": "uuid"
          },
          "printerId": {
            "type": "string",
            "format": "uuid"
          }
        },
        "required": [
          "commandId",
          "printerId"
        ],
        "additionalProperties": false,
        "description": "命令已记下并发出。结果通过实时推送到达。"
      },
      "Person": {
        "type": "object",
        "properties": {
          "id": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "name": {
            "type": "string"
          },
          "avatarUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri"
          }
        },
        "required": [
          "id",
          "name",
          "avatarUrl"
        ],
        "additionalProperties": false,
        "description": "显示名和头像（order:submitter-name:view-others）。系统动作时 id 为 null。"
      },
      "Role": {
        "type": "string",
        "enum": [
          "APPLICANT",
          "STAFF",
          "ADMIN"
        ]
      },
      "OrderStatus": {
        "type": "string",
        "enum": [
          "PENDING_REVIEW",
          "REJECTED",
          "QUEUED",
          "DISPATCHED",
          "PRINTING",
          "FAILED",
          "PRINTED",
          "READY",
          "COMPLETED",
          "CANCELLED",
          "DISPOSED"
        ],
        "description": "订单状态。DISPATCHED = 订单有一个指定了打印机的当前任务，打印机还没报开始打印，传文件和准备中都算"
      },
      "PrinterState": {
        "type": "string",
        "enum": [
          "AVAILABLE",
          "WORKING",
          "ATTENTION",
          "CLEARING_REQUIRED"
        ],
        "description": "打印机的四个状态。准备中、打印中、暂停中看 job.phase"
      },
      "AttentionReason": {
        "type": "string",
        "enum": [
          "OFFLINE",
          "ERROR",
          "MAINTENANCE",
          "JUDGE",
          "SEND_FAILED",
          "DAEMON_UPGRADE"
        ],
        "description": "打印机处于异常的原因，可以同时有多个"
      },
      "PauseReason": {
        "type": "string",
        "enum": [
          "USER",
          "ERROR",
          "RUNOUT"
        ]
      },
      "ColourPref": {
        "type": "string",
        "enum": [
          "EXACT",
          "SIMILAR",
          "ANY"
        ]
      },
      "ProcessNode": {
        "type": "string",
        "enum": [
          "SUBMIT",
          "REVIEW",
          "QUEUE",
          "PRINT",
          "STORE",
          "PICKUP"
        ]
      },
      "NodeState": {
        "type": "string",
        "enum": [
          "NOT_REACHED",
          "ACTIVE",
          "DONE",
          "PROBLEM"
        ]
      },
      "VersionKind": {
        "type": "string",
        "enum": [
          "SUBMIT",
          "REPLACE",
          "REVISION",
          "RESTORE"
        ]
      },
      "VersionState": {
        "type": "string",
        "enum": [
          "PENDING",
          "APPROVED",
          "REJECTED",
          "WITHDRAWN",
          "REPLACED"
        ]
      },
      "Permission": {
        "type": "string",
        "description": "权限节点，如 order:view:any"
      },
      "Nozzle": {
        "type": "object",
        "properties": {
          "extruder": {
            "type": "integer",
            "minimum": 1
          },
          "side": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "LEFT",
              "RIGHT"
            ]
          },
          "diameterMm": {
            "type": "number"
          },
          "flow": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "STANDARD",
              "HIGH"
            ]
          }
        },
        "required": [
          "extruder",
          "side",
          "diameterMm",
          "flow"
        ],
        "additionalProperties": false
      },
      "SliceFilament": {
        "type": "object",
        "properties": {
          "slot": {
            "type": "integer",
            "minimum": 1
          },
          "extruder": {
            "type": [
              "integer",
              "null"
            ]
          },
          "material": {
            "type": "string"
          },
          "subType": {
            "type": [
              "string",
              "null"
            ]
          },
          "colour": {
            "type": "string",
            "pattern": "^#[0-9A-F]{6}$"
          },
          "usedGrams": {
            "type": "number"
          }
        },
        "required": [
          "slot",
          "extruder",
          "material",
          "subType",
          "colour",
          "usedGrams"
        ],
        "additionalProperties": false
      },
      "Part": {
        "type": "object",
        "properties": {
          "id": {
            "type": "integer"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "name"
        ],
        "additionalProperties": false
      },
      "Plate": {
        "type": "object",
        "properties": {
          "index": {
            "type": "integer",
            "minimum": 1
          },
          "name": {
            "type": "string"
          },
          "modelId": {
            "type": "string"
          },
          "modelName": {
            "type": [
              "string",
              "null"
            ]
          },
          "nozzles": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Nozzle"
            }
          },
          "filaments": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/SliceFilament"
            }
          },
          "printSeconds": {
            "type": "integer",
            "minimum": 0
          },
          "weightGrams": {
            "type": "number"
          },
          "thumbnailUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri"
          },
          "parts": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Part"
            }
          },
          "submittable": {
            "type": "boolean",
            "description": "机型、喷嘴能对上开放的打印机"
          },
          "hints": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "code": {
                  "type": "string"
                },
                "params": {
                  "type": "object",
                  "additionalProperties": true
                }
              },
              "required": [
                "code",
                "params"
              ],
              "additionalProperties": false
            },
            "description": "提交页提示：耗材不在目录、颜色缺失、双喷头只用一个……"
          }
        },
        "required": [
          "index",
          "name",
          "modelId",
          "modelName",
          "nozzles",
          "filaments",
          "printSeconds",
          "weightGrams",
          "thumbnailUrl",
          "parts",
          "submittable",
          "hints"
        ],
        "additionalProperties": false
      },
      "Finding": {
        "type": "object",
        "properties": {
          "check": {
            "type": "string",
            "enum": [
              "structure",
              "consistency",
              "bounds",
              "dangerous"
            ]
          },
          "code": {
            "type": "string"
          },
          "severity": {
            "type": "string",
            "enum": [
              "REJECT",
              "WARN"
            ]
          },
          "plate": {
            "type": [
              "integer",
              "null"
            ]
          },
          "detail": {
            "type": "object",
            "additionalProperties": true
          }
        },
        "required": [
          "check",
          "code",
          "severity",
          "plate",
          "detail"
        ],
        "additionalProperties": false
      },
      "FileCheck": {
        "type": "object",
        "properties": {
          "fileId": {
            "type": "string",
            "format": "uuid"
          },
          "fileName": {
            "type": "string"
          },
          "sizeBytes": {
            "type": "integer"
          },
          "status": {
            "type": "string",
            "enum": [
              "QUEUED",
              "RUNNING",
              "DONE",
              "ERROR"
            ]
          },
          "verdict": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "PASS",
              "WARN",
              "REJECT"
            ]
          },
          "plates": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Plate"
            }
          },
          "findings": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Finding"
            },
            "description": "申请者只看到拒收项；警告项只给审核人"
          }
        },
        "required": [
          "fileId",
          "fileName",
          "sizeBytes",
          "status",
          "verdict",
          "plates",
          "findings"
        ],
        "additionalProperties": false
      },
      "Answer": {
        "type": "object",
        "properties": {
          "fieldId": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "type": {
            "$ref": "#/components/schemas/FormFieldType"
          },
          "value": {
            "oneOf": [
              {
                "type": "string"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              {
                "type": "number"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "fieldId",
          "label",
          "type",
          "value"
        ],
        "additionalProperties": false
      },
      "OrderVersion": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "n": {
            "type": "integer",
            "minimum": 1
          },
          "kind": {
            "$ref": "#/components/schemas/VersionKind"
          },
          "state": {
            "$ref": "#/components/schemas/VersionState"
          },
          "restoredFromN": {
            "type": [
              "integer",
              "null"
            ]
          },
          "plate": {
            "$ref": "#/components/schemas/Plate"
          },
          "fileName": {
            "type": "string",
            "x-requires": "order:view:any"
          },
          "deltaSeconds": {
            "type": [
              "integer",
              "null"
            ]
          },
          "placesBack": {
            "type": [
              "integer",
              "null"
            ],
            "description": "-1 = 队尾"
          },
          "counted": {
            "type": "boolean"
          },
          "modelSwitch": {
            "type": "boolean"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "decidedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "reason": {
            "type": [
              "string",
              "null"
            ]
          },
          "fileAvailable": {
            "type": "boolean",
            "description": "文件没过保留期"
          }
        },
        "required": [
          "id",
          "n",
          "kind",
          "state",
          "plate",
          "counted",
          "modelSwitch",
          "createdAt",
          "fileAvailable"
        ],
        "additionalProperties": false
      },
      "OrderSummaryFields": {
        "type": "object",
        "description": "OrderSummary 和 OrderDetail 共用的字段，本身不封闭；封闭在组合外层用 unevaluatedProperties",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "number": {
            "type": "integer"
          },
          "status": {
            "$ref": "#/components/schemas/OrderStatus"
          },
          "frozen": {
            "type": "boolean"
          },
          "owner": {
            "$ref": "#/components/schemas/Person"
          },
          "isMine": {
            "type": "boolean"
          },
          "fileName": {
            "type": "string",
            "description": "x-requires: order:view:any，本人也能看"
          },
          "plate": {
            "$ref": "#/components/schemas/Plate"
          },
          "colourPref": {
            "$ref": "#/components/schemas/ColourPref"
          },
          "bedType": {
            "type": [
              "string",
              "null"
            ]
          },
          "submittedAt": {
            "type": "string",
            "format": "date-time"
          },
          "queue": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "position": {
                "type": "integer"
              },
              "ahead": {
                "type": "integer"
              },
              "wait": {
                "type": [
                  "object",
                  "null"
                ],
                "properties": {
                  "minSeconds": {
                    "type": "integer",
                    "minimum": 0
                  },
                  "maxSeconds": {
                    "type": "integer",
                    "minimum": 0
                  }
                },
                "required": [
                  "minSeconds",
                  "maxSeconds"
                ],
                "additionalProperties": false
              }
            },
            "required": [
              "position",
              "ahead",
              "wait"
            ],
            "additionalProperties": false,
            "description": "申请者只看到自己的排位和前面几单；wait 受 queue:wait:view"
          },
          "printer": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "id": {
                "type": "string",
                "format": "uuid"
              },
              "name": {
                "type": "string"
              },
              "state": {
                "$ref": "#/components/schemas/PrinterState"
              },
              "reasons": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/AttentionReason"
                }
              }
            },
            "required": [
              "id",
              "name",
              "state",
              "reasons"
            ],
            "additionalProperties": false
          },
          "progress": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "percent": {
                "type": "integer"
              },
              "remainingSeconds": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0
              }
            },
            "required": [
              "percent",
              "remainingSeconds"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "id",
          "number",
          "status",
          "frozen",
          "owner",
          "isMine",
          "plate",
          "colourPref",
          "submittedAt"
        ]
      },
      "OrderSummary": {
        "allOf": [
          {
            "$ref": "#/components/schemas/OrderSummaryFields"
          }
        ],
        "unevaluatedProperties": false
      },
      "TimelineNode": {
        "type": "object",
        "properties": {
          "node": {
            "$ref": "#/components/schemas/ProcessNode"
          },
          "state": {
            "$ref": "#/components/schemas/NodeState"
          },
          "label": {
            "type": [
              "string",
              "null"
            ],
            "description": "审核节点：第 N 版 · 状态"
          },
          "note": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "node",
          "state",
          "label",
          "note"
        ],
        "additionalProperties": false
      },
      "OrderDetail": {
        "unevaluatedProperties": false,
        "allOf": [
          {
            "$ref": "#/components/schemas/OrderSummaryFields"
          },
          {
            "type": "object",
            "properties": {
              "activeVersion": {
                "$ref": "#/components/schemas/OrderVersion"
              },
              "pendingVersion": {
                "oneOf": [
                  {
                    "$ref": "#/components/schemas/OrderVersion"
                  },
                  {
                    "type": "null"
                  }
                ]
              },
              "versions": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/OrderVersion"
                }
              },
              "answers": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Answer"
                },
                "description": "本人、审核人、管理员可见"
              },
              "revisions": {
                "type": "object",
                "properties": {
                  "used": {
                    "type": "integer"
                  },
                  "max": {
                    "type": "integer"
                  },
                  "modelSwitches": {
                    "type": "integer"
                  },
                  "maxModelSwitches": {
                    "type": "integer"
                  }
                },
                "required": [
                  "used",
                  "max",
                  "modelSwitches",
                  "maxModelSwitches"
                ],
                "additionalProperties": false
              },
              "nodes": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/TimelineNode"
                },
                "description": "6 个流程节点"
              },
              "findings": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Finding"
                },
                "description": "x-requires: order:review"
              },
              "storage": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "入库信息。入库照片订单本人也能看，前端放在入库节点下",
                "properties": {
                  "slot": {
                    "type": "string"
                  },
                  "photoUrl": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uri",
                    "description": "短期签名链接，本人、操作员、管理员可见"
                  }
                },
                "required": [
                  "slot",
                  "photoUrl"
                ],
                "additionalProperties": false
              },
              "parts": {
                "type": [
                  "object",
                  "null"
                ],
                "properties": {
                  "total": {
                    "type": "integer"
                  },
                  "skipped": {
                    "type": "array",
                    "items": {
                      "type": "integer"
                    }
                  },
                  "canSkip": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "total",
                  "skipped",
                  "canSkip"
                ],
                "additionalProperties": false
              },
              "actions": {
                "type": "array",
                "items": {
                  "type": "string"
                },
                "description": "当前用户此刻能做的操作的 operationId，前端据此显示按钮"
              },
              "printJobs": {
                "type": "array",
                "description": "打印记录：这个订单的每个打印任务，最新的在前。任务阶段不单独显示。endPhoto 订单本人也能看，前端放在打印节点下；默认只展开最新一次，之前的折叠",
                "items": {
                  "type": "object",
                  "properties": {
                    "jobId": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "attempt": {
                      "type": "integer",
                      "minimum": 1,
                      "description": "第 N 次"
                    },
                    "offline": {
                      "type": "boolean",
                      "description": "线下打印的任务"
                    },
                    "printerName": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "线下打印没选打印机时为 null"
                    },
                    "startedAt": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "date-time"
                    },
                    "endedAt": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "date-time"
                    },
                    "outcome": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "enum": [
                        "SEND_FAILED",
                        "START_FAILED",
                        "STOPPED_BEFORE_START",
                        "FAILED",
                        "FINISHED",
                        null
                      ]
                    },
                    "endPhoto": {
                      "type": [
                        "object",
                        "null"
                      ],
                      "properties": {
                        "capturedAt": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "url": {
                          "type": "string",
                          "format": "uri",
                          "description": "短期签名链接"
                        }
                      },
                      "required": [
                        "capturedAt",
                        "url"
                      ],
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "jobId",
                    "attempt",
                    "offline",
                    "printerName",
                    "startedAt",
                    "endedAt",
                    "outcome",
                    "endPhoto"
                  ],
                  "additionalProperties": false
                }
              },
              "reprintBlockedReason": {
                "type": [
                  "string",
                  "null"
                ],
                "description": "如 file_expired、archived、declined"
              },
              "storeFailed": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "入库时改判失败。reason 按 reasonVisible 对申请者裁剪",
                "properties": {
                  "at": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "by": {
                    "oneOf": [
                      {
                        "$ref": "#/components/schemas/Person"
                      },
                      {
                        "type": "null"
                      }
                    ]
                  },
                  "reason": {
                    "type": [
                      "string",
                      "null"
                    ]
                  }
                },
                "required": [
                  "at",
                  "by",
                  "reason"
                ],
                "additionalProperties": false
              },
              "reprintDeclined": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "操作员点了不重打。reason 按 reasonVisible 对申请者裁剪",
                "properties": {
                  "at": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "by": {
                    "oneOf": [
                      {
                        "$ref": "#/components/schemas/Person"
                      },
                      {
                        "type": "null"
                      }
                    ]
                  },
                  "reason": {
                    "type": [
                      "string",
                      "null"
                    ]
                  }
                },
                "required": [
                  "at",
                  "by",
                  "reason"
                ],
                "additionalProperties": false
              }
            },
            "required": [
              "activeVersion",
              "versions",
              "revisions",
              "nodes",
              "actions"
            ]
          }
        ]
      },
      "OrderRecord": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "at": {
            "type": "string",
            "format": "date-time"
          },
          "node": {
            "$ref": "#/components/schemas/ProcessNode"
          },
          "kind": {
            "type": "string",
            "description": "记录类型，如 order.approved"
          },
          "actor": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/Person"
              },
              {
                "type": "null"
              }
            ]
          },
          "fromStatus": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/OrderStatus"
              },
              {
                "type": "null"
              }
            ]
          },
          "toStatus": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/OrderStatus"
              },
              {
                "type": "null"
              }
            ]
          },
          "versionN": {
            "type": [
              "integer",
              "null"
            ]
          },
          "note": {
            "type": [
              "string",
              "null"
            ]
          },
          "noteVisible": {
            "type": "boolean",
            "description": "申请者只收到 noteVisible=true 的备注"
          },
          "data": {
            "type": "object",
            "additionalProperties": true
          }
        },
        "required": [
          "id",
          "at",
          "node",
          "kind",
          "noteVisible",
          "data"
        ],
        "additionalProperties": false
      },
      "Timelapse": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "part": {
            "type": "integer"
          },
          "sizeBytes": {
            "type": "integer"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "part",
          "sizeBytes",
          "createdAt"
        ],
        "additionalProperties": false
      },
      "QueueEntry": {
        "type": "object",
        "properties": {
          "order": {
            "$ref": "#/components/schemas/OrderSummary"
          },
          "sortKey": {
            "type": "string"
          },
          "frozen": {
            "type": "boolean"
          },
          "bypassedSince": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          }
        },
        "required": [
          "order",
          "sortKey",
          "frozen",
          "bypassedSince"
        ],
        "additionalProperties": false
      },
      "Suggestion": {
        "type": "object",
        "properties": {
          "printerId": {
            "type": "string",
            "format": "uuid"
          },
          "orderId": {
            "type": "string",
            "format": "uuid"
          }
        },
        "required": [
          "printerId",
          "orderId"
        ],
        "additionalProperties": false
      },
      "TrayRef": {
        "type": "object",
        "properties": {
          "unit": {
            "type": "integer",
            "description": "AMS 编号；外挂料 = -1"
          },
          "slot": {
            "type": "integer"
          }
        },
        "required": [
          "unit",
          "slot"
        ],
        "additionalProperties": false
      },
      "Tray": {
        "type": "object",
        "properties": {
          "unit": {
            "type": "integer"
          },
          "slot": {
            "type": "integer"
          },
          "label": {
            "type": "string"
          },
          "material": {
            "type": [
              "string",
              "null"
            ]
          },
          "subType": {
            "type": [
              "string",
              "null"
            ]
          },
          "colour": {
            "type": [
              "string",
              "null"
            ]
          },
          "remainingGrams": {
            "type": "integer",
            "description": "面板记的料位克数，不是打印机估的余量"
          },
          "gramsUnconfirmed": {
            "type": "boolean",
            "description": "换料后重置为默认净重、还没人确认"
          },
          "rfid": {
            "type": "boolean",
            "description": "料位信息是否来自 RFID 识别；RFID 料位只能查看，不能改"
          },
          "serial": {
            "type": [
              "string",
              "null"
            ],
            "description": "RFID 耗材卷的序列号（拓竹 `tray_uuid`），只读显示；非 RFID 料位为 null"
          },
          "extruders": {
            "type": "array",
            "items": {
              "type": "integer"
            }
          }
        },
        "required": [
          "unit",
          "slot",
          "label",
          "remainingGrams",
          "gramsUnconfirmed",
          "rfid",
          "serial",
          "extruders"
        ],
        "additionalProperties": false
      },
      "MappingCheck": {
        "type": "object",
        "properties": {
          "rule": {
            "type": "string",
            "enum": [
              "REACH",
              "EMPTY",
              "NOZZLE",
              "DUPLICATE",
              "MATERIAL",
              "SUB_TYPE",
              "COLOUR",
              "REMAINING"
            ]
          },
          "result": {
            "type": "string",
            "enum": [
              "OK",
              "WARN",
              "BLOCK"
            ]
          },
          "deltaE": {
            "type": [
              "number",
              "null"
            ]
          }
        },
        "required": [
          "rule",
          "result"
        ],
        "additionalProperties": false,
        "description": "BLOCK = 物理约束或配置为拦下；物理约束没有放行"
      },
      "MappingEntry": {
        "type": "object",
        "properties": {
          "sliceSlot": {
            "type": "integer"
          },
          "extruder": {
            "type": [
              "integer",
              "null"
            ]
          },
          "tray": {
            "$ref": "#/components/schemas/TrayRef"
          },
          "mismatchReason": {
            "type": [
              "string",
              "null"
            ],
            "description": "设置里「映射不符的原因列表」中的一项；有 WARN 时必选"
          },
          "reasonVisibleToApplicant": {
            "type": "boolean",
            "default": true
          }
        },
        "required": [
          "sliceSlot",
          "tray"
        ],
        "additionalProperties": false
      },
      "DispatchOptions": {
        "type": "object",
        "properties": {
          "printerId": {
            "type": "string",
            "format": "uuid"
          },
          "orderId": {
            "type": "string",
            "format": "uuid"
          },
          "feasible": {
            "type": "boolean"
          },
          "blockers": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "code": {
                  "type": "string"
                },
                "rule": {
                  "type": "string"
                }
              },
              "required": [
                "code",
                "rule"
              ],
              "additionalProperties": false
            },
            "description": "不能派的原因"
          },
          "bedType": {
            "type": "object",
            "properties": {
              "reported": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "required": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "needsConfirmation": {
                "type": "boolean"
              }
            },
            "required": [
              "reported",
              "required",
              "needsConfirmation"
            ],
            "additionalProperties": false,
            "description": "板型。打印机没报板型时由操作员确认；和订单要求不一致时要二次确认"
          },
          "trays": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Tray"
            }
          },
          "proposal": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "entry": {
                  "$ref": "#/components/schemas/MappingEntry"
                },
                "checks": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/MappingCheck"
                  }
                }
              },
              "required": [
                "entry",
                "checks"
              ],
              "additionalProperties": false
            }
          },
          "safety": {
            "type": "object",
            "properties": {
              "verdict": {
                "type": "string",
                "enum": [
                  "PASS",
                  "WARN",
                  "REJECT"
                ]
              },
              "findings": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Finding"
                }
              }
            },
            "required": [
              "verdict",
              "findings"
            ],
            "additionalProperties": false,
            "description": "按当前限值复核"
          },
          "bypasses": {
            "type": "array",
            "items": {
              "type": "string",
              "format": "uuid"
            },
            "description": "派这一单会越过的排队中订单"
          }
        },
        "required": [
          "printerId",
          "orderId",
          "feasible",
          "blockers",
          "bedType",
          "trays",
          "proposal",
          "safety",
          "bypasses"
        ],
        "additionalProperties": false
      },
      "ActiveError": {
        "type": "object",
        "properties": {
          "errorId": {
            "type": "string"
          },
          "vendorCode": {
            "type": "string"
          },
          "channel": {
            "type": "string"
          },
          "severity": {
            "type": "string",
            "enum": [
              "fatal",
              "error",
              "warning",
              "info"
            ]
          },
          "module": {
            "type": [
              "string",
              "null"
            ]
          },
          "message": {
            "type": [
              "string",
              "null"
            ]
          },
          "helpUrl": {
            "type": [
              "string",
              "null"
            ]
          },
          "actions": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "action": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "requiresOnSite": {
                  "type": "boolean"
                },
                "destructive": {
                  "type": "boolean"
                }
              },
              "required": [
                "action",
                "label",
                "requiresOnSite",
                "destructive"
              ],
              "additionalProperties": false
            }
          },
          "raisedAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "errorId",
          "vendorCode",
          "channel",
          "severity",
          "actions",
          "raisedAt"
        ],
        "additionalProperties": false
      },
      "ControlSpec": {
        "type": "object",
        "properties": {
          "action": {
            "type": "string"
          },
          "category": {
            "type": "string",
            "enum": [
              "light",
              "temperature",
              "fan",
              "speed",
              "pause",
              "resume",
              "filament",
              "dry",
              "motion",
              "tray"
            ]
          },
          "args": {
            "type": "object",
            "additionalProperties": true,
            "description": "参数的 JSON Schema"
          },
          "destructive": {
            "type": "boolean"
          },
          "enabled": {
            "type": "boolean",
            "description": "按控制的类别和打印机上报的状态算出的此刻能不能点"
          }
        },
        "required": [
          "action",
          "category",
          "args",
          "destructive",
          "enabled"
        ],
        "additionalProperties": false
      },
      "PrinterCardFields": {
        "type": "object",
        "description": "PrinterCard 和 PrinterDetail 共用的字段，本身不封闭",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "name": {
            "type": "string"
          },
          "modelName": {
            "type": [
              "string",
              "null"
            ]
          },
          "state": {
            "$ref": "#/components/schemas/PrinterState"
          },
          "stateSince": {
            "type": "string",
            "format": "date-time"
          },
          "pauseReason": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/PauseReason"
              },
              {
                "type": "null"
              }
            ]
          },
          "reasons": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/AttentionReason"
            },
            "description": "异常原因；空 = 不在异常"
          },
          "externalRunning": {
            "type": "boolean",
            "description": "工作（外部任务）"
          },
          "starred": {
            "type": "boolean"
          },
          "openToApplicants": {
            "type": "boolean"
          },
          "job": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "orderId": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "uuid"
              },
              "orderNumber": {
                "type": [
                  "integer",
                  "null"
                ]
              },
              "owner": {
                "oneOf": [
                  {
                    "$ref": "#/components/schemas/Person"
                  },
                  {
                    "type": "null"
                  }
                ]
              },
              "fileName": {
                "type": "string",
                "description": "x-requires: overview:filename:view（访客看「访客可看打印中的文件名」设置）。本系统派的任务 = 申请者上传时的原文件名，不是打印机上的 pr-<jobRef 后 12 位> 文件名；external 为 true 时是打印机上报的文件名，只给 order:view:any"
              },
              "external": {
                "type": "boolean"
              },
              "percent": {
                "type": [
                  "integer",
                  "null"
                ]
              },
              "remainingSeconds": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0
              },
              "layer": {
                "type": [
                  "integer",
                  "null"
                ]
              },
              "totalLayers": {
                "type": [
                  "integer",
                  "null"
                ]
              },
              "jobId": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "uuid",
                "description": "本系统派的任务的 ID，停止时作为 expectedJobId 带回；外部任务为 null"
              },
              "phase": {
                "type": [
                  "string",
                  "null"
                ],
                "enum": [
                  "TRANSFERRING",
                  "PREPARING",
                  "PRINTING",
                  "PAUSED",
                  null
                ],
                "description": "任务阶段，按打印机上报推进；外部任务为 null"
              },
              "pausedFrom": {
                "type": [
                  "string",
                  "null"
                ],
                "enum": [
                  "PREPARING",
                  "PRINTING",
                  null
                ],
                "description": "暂停前所在的阶段，只在 phase 为 PAUSED 时有值"
              },
              "substage": {
                "type": [
                  "string",
                  "null"
                ],
                "description": "打印机上报的准备子阶段（如加热、调平），原样透传"
              }
            },
            "required": [
              "orderId",
              "orderNumber",
              "owner",
              "external",
              "percent",
              "remainingSeconds"
            ],
            "additionalProperties": false
          },
          "temps": {
            "type": "object",
            "additionalProperties": {
              "type": "object",
              "properties": {
                "current": {
                  "type": "number"
                },
                "target": {
                  "type": [
                    "number",
                    "null"
                  ]
                }
              },
              "required": [
                "current"
              ],
              "additionalProperties": false
            }
          },
          "camera": {
            "type": "object",
            "properties": {
              "stream": {
                "type": "string",
                "enum": [
                  "video",
                  "jpeg-frames",
                  "none"
                ]
              },
              "snapshotAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time"
              }
            },
            "required": [
              "stream",
              "snapshotAt"
            ],
            "additionalProperties": false,
            "description": "卡片平时显示抓拍，点播放才申请实况"
          },
          "openable": {
            "type": "boolean",
            "description": "能不能点开详情"
          }
        },
        "required": [
          "id",
          "name",
          "state",
          "stateSince",
          "starred",
          "openToApplicants",
          "camera",
          "openable"
        ]
      },
      "PrinterCard": {
        "allOf": [
          {
            "$ref": "#/components/schemas/PrinterCardFields"
          }
        ],
        "unevaluatedProperties": false
      },
      "PrinterDetail": {
        "unevaluatedProperties": false,
        "allOf": [
          {
            "$ref": "#/components/schemas/PrinterCardFields"
          },
          {
            "type": "object",
            "properties": {
              "brand": {
                "type": "string"
              },
              "serial": {
                "type": "string"
              },
              "host": {
                "type": "string"
              },
              "daemon": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "name": {
                    "type": "string"
                  },
                  "online": {
                    "type": "boolean"
                  },
                  "deleted": {
                    "type": "boolean",
                    "description": "守护进程已删除；打印机等别的守护进程重新绑定"
                  }
                },
                "required": [
                  "id",
                  "name",
                  "online",
                  "deleted"
                ],
                "additionalProperties": false
              },
              "disabledAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "停用时间"
              },
              "modelId": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "nozzles": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Nozzle"
                }
              },
              "trays": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Tray"
                }
              },
              "bedType": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "storage": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "medium": {
                      "type": "string",
                      "enum": [
                        "internal",
                        "sd",
                        "usb"
                      ]
                    },
                    "present": {
                      "type": "boolean"
                    },
                    "writable": {
                      "type": "boolean"
                    },
                    "freeBytes": {
                      "type": [
                        "integer",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "medium",
                    "present",
                    "writable",
                    "freeBytes"
                  ],
                  "additionalProperties": false
                }
              },
              "attention": {
                "type": "array",
                "description": "异常的全部原因，每个原因一条；界面合成一个异常，点开列出",
                "items": {
                  "type": "object",
                  "properties": {
                    "reason": {
                      "$ref": "#/components/schemas/AttentionReason"
                    },
                    "since": {
                      "type": "string",
                      "format": "date-time"
                    },
                    "jobId": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "format": "uuid"
                    },
                    "note": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "维护原因等"
                    }
                  },
                  "required": [
                    "reason",
                    "since",
                    "jobId",
                    "note"
                  ],
                  "additionalProperties": false
                }
              },
              "activeErrors": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/ActiveError"
                }
              },
              "controls": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/ControlSpec"
                }
              },
              "maintenanceReason": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "accessCodeSetAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "访问码最近一次交给 daemon 并确认的时间；访问码本身面板不存、永远不返回"
              },
              "takenOver": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "手动接管中",
                "properties": {
                  "at": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "by": {
                    "oneOf": [
                      {
                        "$ref": "#/components/schemas/Person"
                      },
                      {
                        "type": "null"
                      }
                    ]
                  },
                  "reason": {
                    "type": "string"
                  }
                },
                "required": [
                  "at",
                  "by",
                  "reason"
                ],
                "additionalProperties": false
              },
              "currentDispatchId": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "uuid"
              },
              "version": {
                "type": "integer"
              },
              "lastReportAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time"
              }
            },
            "required": [
              "brand",
              "serial",
              "host",
              "daemon",
              "nozzles",
              "trays",
              "storage",
              "activeErrors",
              "attention",
              "controls",
              "accessCodeSetAt",
              "takenOver",
              "version"
            ]
          }
        ]
      },
      "DiscoveredPrinter": {
        "type": "object",
        "properties": {
          "brand": {
            "type": "string"
          },
          "serial": {
            "type": "string"
          },
          "host": {
            "type": "string"
          },
          "modelId": {
            "type": [
              "string",
              "null"
            ]
          },
          "name": {
            "type": [
              "string",
              "null"
            ]
          },
          "lastSeenAt": {
            "type": "string",
            "format": "date-time"
          },
          "claimedBy": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "daemonId": {
                "type": "string",
                "format": "uuid"
              },
              "printerId": {
                "type": "string",
                "format": "uuid"
              }
            },
            "required": [
              "daemonId",
              "printerId"
            ],
            "additionalProperties": false,
            "description": "已被一个在用的守护进程绑定"
          },
          "rebind": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "printerId": {
                "type": "string",
                "format": "uuid"
              },
              "name": {
                "type": "string"
              }
            },
            "required": [
              "printerId",
              "name"
            ],
            "additionalProperties": false,
            "description": "原守护进程已删除的打印机；用 createPrinter 重新绑定，只需重填访问码，保留 ID 和记录"
          }
        },
        "required": [
          "brand",
          "serial",
          "host",
          "modelId",
          "name",
          "lastSeenAt",
          "claimedBy",
          "rebind"
        ],
        "additionalProperties": false
      },
      "PickupCode": {
        "type": "object",
        "properties": {
          "code": {
            "type": "string",
            "description": "只在签发时返回一次"
          },
          "expiresAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "code",
          "expiresAt"
        ],
        "additionalProperties": false
      },
      "PickupLookup": {
        "type": "object",
        "properties": {
          "order": {
            "$ref": "#/components/schemas/OrderSummary"
          },
          "storageSlot": {
            "type": "string"
          },
          "photoUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri"
          },
          "codeExpiresAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "order",
          "storageSlot",
          "photoUrl",
          "codeExpiresAt"
        ],
        "additionalProperties": false
      },
      "Overview": {
        "type": "object",
        "properties": {
          "printers": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/PrinterCard"
            }
          },
          "queue": {
            "type": "object",
            "properties": {
              "waiting": {
                "type": "integer"
              },
              "pendingReview": {
                "type": "integer",
                "description": "x-requires: order:review"
              },
              "restoredTo": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "x-requires: settings:manage。数据恢复到的时间，有值时管理员看到横幅\"数据已恢复到 <时间>，之后提交的订单需要申请者重新提交\""
              }
            },
            "required": [
              "waiting"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "printers",
          "queue"
        ],
        "additionalProperties": false
      },
      "CatalogRow": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "origin": {
            "type": "string",
            "enum": [
              "MANUAL",
              "PRINTER"
            ],
            "description": "手动添加 / 打印机换料时自动加入。只说明来源"
          },
          "modelIds": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "material": {
            "type": "string"
          },
          "subType": {
            "type": [
              "string",
              "null"
            ]
          },
          "colour": {
            "type": "string"
          },
          "colourName": {
            "type": [
              "string",
              "null"
            ]
          },
          "loaded": {
            "type": "boolean",
            "description": "已装上 / 需要换料。按开放给选手的打印机当前料位现算，只用于显示"
          },
          "hidden": {
            "type": "boolean"
          },
          "sort": {
            "type": "integer"
          },
          "note": {
            "type": [
              "string",
              "null"
            ]
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "origin",
          "modelIds",
          "material",
          "subType",
          "colour",
          "colourName",
          "loaded",
          "hidden",
          "sort",
          "note",
          "version"
        ],
        "additionalProperties": false
      },
      "Resources": {
        "type": "object",
        "properties": {
          "printers": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "modelId": {
                  "type": "string"
                },
                "modelName": {
                  "type": "string"
                },
                "nozzles": {
                  "type": "array",
                  "items": {
                    "$ref": "#/components/schemas/Nozzle"
                  }
                },
                "count": {
                  "type": "integer"
                },
                "available": {
                  "type": "integer"
                },
                "bedTypes": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  },
                  "description": "这个机型本场能用的板型"
                }
              },
              "required": [
                "modelId",
                "modelName",
                "nozzles",
                "count",
                "available",
                "bedTypes"
              ],
              "additionalProperties": false
            }
          },
          "catalog": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/CatalogRow"
            }
          },
          "wait": {
            "type": [
              "object",
              "null"
            ],
            "properties": {
              "minSeconds": {
                "type": "integer",
                "minimum": 0
              },
              "maxSeconds": {
                "type": "integer",
                "minimum": 0
              }
            },
            "required": [
              "minSeconds",
              "maxSeconds"
            ],
            "additionalProperties": false
          },
          "bedTypes": {
            "type": [
              "array",
              "null"
            ],
            "items": {
              "type": "string"
            },
            "description": "自选板打开时为各机型板型的并集；提交页按选中各盘的机型取交集"
          }
        },
        "required": [
          "printers",
          "catalog",
          "wait",
          "bedTypes"
        ],
        "additionalProperties": false
      },
      "PowChallenge": {
        "type": "object",
        "description": "内置工作量证明。浏览器在 0 到 maxNumber 之间找出让 SHA-256(salt + 数) 等于 challenge 的数，答案连同签名原样带回",
        "properties": {
          "algorithm": {
            "type": "string",
            "enum": [
              "SHA-256"
            ]
          },
          "challenge": {
            "type": "string",
            "description": "十六进制"
          },
          "salt": {
            "type": "string"
          },
          "maxNumber": {
            "type": "integer",
            "minimum": 1
          },
          "signature": {
            "type": "string"
          }
        },
        "required": [
          "algorithm",
          "challenge",
          "salt",
          "maxNumber",
          "signature"
        ],
        "additionalProperties": false
      },
      "ExternalCaptcha": {
        "type": "object",
        "description": "外部提供商；前端按 provider 加载对应脚本",
        "properties": {
          "siteKey": {
            "type": "string"
          },
          "scriptUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri",
            "description": "只在自定义提供商时有值"
          },
          "tokenField": {
            "type": [
              "string",
              "null"
            ],
            "description": "只在自定义提供商时有值"
          }
        },
        "required": [
          "siteKey",
          "scriptUrl",
          "tokenField"
        ],
        "additionalProperties": false
      },
      "TodoItem": {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "STORE",
              "ATTENTION",
              "PAUSED_TOO_LONG",
              "START_UNCONFIRMED",
              "UNCLAIMED",
              "CLEAR_BED",
              "LOW_FILAMENT"
            ]
          },
          "since": {
            "type": "string",
            "format": "date-time"
          },
          "orderId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "printerId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "data": {
            "type": "object",
            "additionalProperties": true
          }
        },
        "required": [
          "kind",
          "since",
          "orderId",
          "printerId",
          "data"
        ],
        "additionalProperties": false
      },
      "User": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "username": {
            "type": "string"
          },
          "displayName": {
            "type": "string"
          },
          "email": {
            "type": [
              "string",
              "null"
            ]
          },
          "phone": {
            "type": [
              "string",
              "null"
            ]
          },
          "role": {
            "$ref": "#/components/schemas/Role"
          },
          "avatarUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri"
          },
          "disabled": {
            "type": "boolean"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "username",
          "displayName",
          "email",
          "phone",
          "role",
          "avatarUrl",
          "disabled",
          "createdAt",
          "version"
        ],
        "additionalProperties": false
      },
      "Me": {
        "type": "object",
        "properties": {
          "user": {
            "$ref": "#/components/schemas/User"
          },
          "locale": {
            "type": "string"
          },
          "permissions": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/Permission"
            },
            "description": "按角色和设置开关算好的权限节点"
          }
        },
        "required": [
          "user",
          "locale",
          "permissions"
        ],
        "additionalProperties": false
      },
      "AuthMethods": {
        "type": "object",
        "properties": {
          "register": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "OIDC",
                "OPEN",
                "INVITE",
                "PHONE"
              ]
            }
          },
          "oidc": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "displayName": {
                  "type": "string"
                }
              },
              "required": [
                "id",
                "displayName"
              ],
              "additionalProperties": false
            }
          },
          "emailDomains": {
            "type": [
              "array",
              "null"
            ],
            "items": {
              "type": "string"
            }
          },
          "setupRequired": {
            "type": "boolean"
          }
        },
        "required": [
          "register",
          "oidc",
          "emailDomains",
          "setupRequired"
        ],
        "additionalProperties": false
      },
      "Invite": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "label": {
            "type": "string"
          },
          "maxUses": {
            "type": "integer"
          },
          "usedCount": {
            "type": "integer"
          },
          "expiresAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "revokedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "code": {
            "type": "string",
            "description": "明文，大写；邀请码不是凭据，随时可以再复制"
          }
        },
        "required": [
          "id",
          "code",
          "label",
          "maxUses",
          "usedCount",
          "expiresAt",
          "revokedAt",
          "createdAt"
        ],
        "additionalProperties": false
      },
      "Daemon": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "name": {
            "type": "string"
          },
          "online": {
            "type": "boolean"
          },
          "daemonVersion": {
            "type": [
              "string",
              "null"
            ]
          },
          "protocolVersion": {
            "type": [
              "string",
              "null"
            ]
          },
          "platform": {
            "type": [
              "string",
              "null"
            ]
          },
          "lastSeenAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "connectedIp": {
            "type": [
              "string",
              "null"
            ],
            "description": "当前连接的 IP；不在线为 null"
          },
          "keyFingerprint": {
            "type": [
              "string",
              "null"
            ],
            "description": "公钥 SHA-256；更换密钥后、新安装命令跑完前为 null"
          },
          "keyReplacedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "最近一次更换密钥的时间"
          },
          "printerCount": {
            "type": "integer"
          },
          "printerCounts": {
            "type": "object",
            "description": "名下打印机按状态计数；离线单独计，不再算进 attention",
            "properties": {
              "available": {
                "type": "integer"
              },
              "working": {
                "type": "integer"
              },
              "attention": {
                "type": "integer"
              },
              "clearingRequired": {
                "type": "integer"
              },
              "offline": {
                "type": "integer"
              }
            },
            "required": [
              "available",
              "working",
              "attention",
              "clearingRequired",
              "offline"
            ],
            "additionalProperties": false
          },
          "hostStats": {
            "oneOf": [
              {
                "type": "null"
              },
              {
                "$ref": "#/components/schemas/DaemonHostStats"
              }
            ],
            "description": "最近一次主机状态，只在内存里，不存历史；不在线或还没报过为 null。只给管理员"
          },
          "needsUpgrade": {
            "type": "boolean"
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "name",
          "online",
          "daemonVersion",
          "protocolVersion",
          "platform",
          "lastSeenAt",
          "connectedIp",
          "keyFingerprint",
          "keyReplacedAt",
          "printerCount",
          "printerCounts",
          "hostStats",
          "needsUpgrade",
          "version"
        ],
        "additionalProperties": false
      },
      "DaemonHostStats": {
        "type": "object",
        "description": "daemon 所在主机的状态，拿不到的字段为 null；磁盘指 daemon 临时目录所在的盘",
        "properties": {
          "reportedAt": {
            "type": "string",
            "format": "date-time"
          },
          "cpuPercent": {
            "type": [
              "number",
              "null"
            ]
          },
          "load1": {
            "type": [
              "number",
              "null"
            ]
          },
          "load5": {
            "type": [
              "number",
              "null"
            ]
          },
          "load15": {
            "type": [
              "number",
              "null"
            ]
          },
          "memUsedBytes": {
            "type": [
              "integer",
              "null"
            ]
          },
          "memTotalBytes": {
            "type": [
              "integer",
              "null"
            ]
          },
          "diskFreeBytes": {
            "type": [
              "integer",
              "null"
            ]
          },
          "diskTotalBytes": {
            "type": [
              "integer",
              "null"
            ]
          },
          "uptimeSeconds": {
            "type": [
              "integer",
              "null"
            ]
          },
          "os": {
            "type": [
              "string",
              "null"
            ]
          },
          "arch": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "reportedAt",
          "cpuPercent",
          "load1",
          "load5",
          "load15",
          "memUsedBytes",
          "memTotalBytes",
          "diskFreeBytes",
          "diskTotalBytes",
          "uptimeSeconds",
          "os",
          "arch"
        ],
        "additionalProperties": false
      },
      "StorageUsage": {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "LOCAL"
            ]
          },
          "directory": {
            "type": "string",
            "description": "存放文件的目录"
          },
          "usedBytes": {
            "type": "integer",
            "description": "登记在这个存储里的文件总大小"
          },
          "fileCount": {
            "type": "integer"
          },
          "diskUsedBytes": {
            "type": [
              "integer",
              "null"
            ],
            "description": "所在磁盘已用；读不到为 null"
          },
          "diskTotalBytes": {
            "type": [
              "integer",
              "null"
            ],
            "description": "所在磁盘总量；读不到为 null"
          }
        },
        "required": [
          "kind",
          "directory",
          "usedBytes",
          "fileCount",
          "diskUsedBytes",
          "diskTotalBytes"
        ],
        "additionalProperties": false
      },
      "Enrollment": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "expiresAt": {
            "type": "string",
            "format": "date-time"
          },
          "commands": {
            "type": "object",
            "properties": {
              "linux": {
                "type": "string"
              },
              "windows": {
                "type": "string"
              },
              "docker": {
                "type": "string"
              }
            },
            "required": [
              "linux",
              "windows",
              "docker"
            ],
            "additionalProperties": false,
            "description": "一次性令牌放在环境变量里；只在创建时返回。令牌以 pre_ 开头，便于在日志、聊天记录里扫描泄漏"
          }
        },
        "required": [
          "id",
          "expiresAt",
          "commands"
        ],
        "additionalProperties": false
      },
      "FormFieldType": {
        "type": "string",
        "enum": [
          "text",
          "textarea",
          "single",
          "multi",
          "number"
        ]
      },
      "FormField": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "type": {
            "$ref": "#/components/schemas/FormFieldType"
          },
          "required": {
            "type": "boolean"
          },
          "options": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "description": {
            "type": "string",
            "maxLength": 2000,
            "description": "显示在标题下方的说明，Markdown 格式"
          },
          "placeholder": {
            "type": "string",
            "maxLength": 100
          },
          "minLength": {
            "type": "integer",
            "minimum": 0,
            "maximum": 10000,
            "description": "文本字段的最少字数（去掉首尾空白后）"
          },
          "maxLength": {
            "type": "integer",
            "minimum": 1,
            "maximum": 10000,
            "description": "文本字段的最多字数"
          },
          "min": {
            "type": "number",
            "description": "数字字段的最小值（含）"
          },
          "max": {
            "type": "number",
            "description": "数字字段的最大值（含）"
          }
        },
        "required": [
          "id",
          "label",
          "type",
          "required"
        ],
        "additionalProperties": false
      },
      "Form": {
        "type": "object",
        "properties": {
          "versionId": {
            "type": "string",
            "format": "uuid"
          },
          "fields": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/FormField"
            }
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "versionId",
          "fields",
          "createdAt"
        ],
        "additionalProperties": false
      },
      "SettingsSection": {
        "type": "object",
        "properties": {
          "section": {
            "type": "string",
            "enum": [
              "site",
              "accounts",
              "orders",
              "filament",
              "devices",
              "notifications",
              "data"
            ]
          },
          "values": {
            "type": "object",
            "additionalProperties": true,
            "description": "键是参数的英文名，定义表见代码；不含密钥"
          },
          "defaults": {
            "type": "object",
            "additionalProperties": true
          },
          "secrets": {
            "type": "object",
            "description": "这个分区的密钥字段（SMTP 密码、Client Secret 等）。只写不读，永远不返回明文",
            "additionalProperties": {
              "type": "object",
              "properties": {
                "set": {
                  "type": "boolean"
                },
                "fromEnv": {
                  "type": "boolean",
                  "description": "由同名环境变量提供，以环境变量为准，不能通过接口替换"
                }
              },
              "required": [
                "set",
                "fromEnv"
              ],
              "additionalProperties": false
            }
          },
          "info": {
            "type": "object",
            "additionalProperties": true,
            "description": "只读信息，不能通过接口修改，如对象存储的提供商、Endpoint、Bucket，外部登录的回调地址"
          },
          "version": {
            "type": "integer"
          },
          "updatedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "updatedBy": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/Person"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "section",
          "values",
          "defaults",
          "secrets",
          "info",
          "version",
          "updatedAt",
          "updatedBy"
        ],
        "additionalProperties": false
      },
      "PublicSettings": {
        "type": "object",
        "properties": {
          "orgName": {
            "type": "string"
          },
          "timezone": {
            "type": "string"
          },
          "defaultLocale": {
            "type": "string"
          },
          "overviewPublic": {
            "type": "boolean"
          },
          "guestStream": {
            "type": "boolean"
          }
        },
        "required": [
          "orgName",
          "timezone",
          "defaultLocale",
          "overviewPublic",
          "guestStream"
        ],
        "additionalProperties": false
      },
      "AuditEntry": {
        "type": "object",
        "properties": {
          "id": {
            "type": "integer"
          },
          "at": {
            "type": "string",
            "format": "date-time"
          },
          "actorType": {
            "type": "string",
            "enum": [
              "USER",
              "SYSTEM",
              "DAEMON",
              "PRINTER"
            ]
          },
          "actor": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/Person"
              },
              {
                "type": "null"
              }
            ]
          },
          "action": {
            "type": "string"
          },
          "targetType": {
            "type": [
              "string",
              "null"
            ]
          },
          "targetId": {
            "type": [
              "string",
              "null"
            ]
          },
          "before": {},
          "after": {},
          "reason": {
            "type": [
              "string",
              "null"
            ]
          },
          "result": {
            "type": "string",
            "enum": [
              "OK",
              "FAILED",
              "DENIED"
            ]
          },
          "requestId": {
            "type": [
              "string",
              "null"
            ]
          },
          "ip": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "id",
          "at",
          "actorType",
          "actor",
          "action",
          "targetType",
          "targetId",
          "before",
          "after",
          "reason",
          "result",
          "requestId",
          "ip"
        ],
        "additionalProperties": false
      },
      "Notification": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "event": {
            "type": "string"
          },
          "orderId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "printerId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "data": {
            "type": "object",
            "additionalProperties": true
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "readAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "event",
          "orderId",
          "printerId",
          "data",
          "createdAt",
          "readAt"
        ],
        "additionalProperties": false
      },
      "Announcement": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "body": {
            "type": "string",
            "description": "变量已替换的 Markdown，前端按允许的子集渲染"
          },
          "bodyMd": {
            "type": "string",
            "description": "原文，带 {{变量名}}，编辑用",
            "x-requires": "announcement:manage"
          },
          "expiresAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "dismissed": {
            "type": "boolean",
            "description": "本人是否关掉过；访客恒为 false"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "body",
          "expiresAt",
          "dismissed",
          "createdAt",
          "updatedAt",
          "version"
        ],
        "additionalProperties": false
      },
      "StorageSlots": {
        "type": "object",
        "properties": {
          "zones": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "zone": {
                  "type": "string",
                  "pattern": "^[A-Z]$"
                },
                "rows": {
                  "type": "integer",
                  "minimum": 1
                },
                "cells": {
                  "type": "integer",
                  "minimum": 1,
                  "description": "每排格数"
                }
              },
              "required": [
                "zone",
                "rows",
                "cells"
              ],
              "additionalProperties": false
            }
          },
          "occupied": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/OccupiedSlot"
            }
          },
          "orphaned": {
            "type": "array",
            "description": "编号已不在布局里、但还有待取件订单放着的格子",
            "items": {
              "$ref": "#/components/schemas/OccupiedSlot"
            }
          }
        },
        "required": [
          "zones",
          "occupied",
          "orphaned"
        ],
        "additionalProperties": false
      },
      "OccupiedSlot": {
        "type": "object",
        "properties": {
          "slot": {
            "type": "string",
            "description": "区-排-格，如 A-2-3"
          },
          "orderId": {
            "type": "string",
            "format": "uuid"
          },
          "orderNumber": {
            "type": "integer",
            "description": "订单号，界面上显示成 #0027"
          }
        },
        "required": [
          "slot",
          "orderId",
          "orderNumber"
        ],
        "additionalProperties": false
      },
      "LoginMethods": {
        "type": "object",
        "properties": {
          "hasPassword": {
            "type": "boolean"
          },
          "providers": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "providerId": {
                  "type": "string"
                },
                "displayName": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean",
                  "description": "管理员要求必须绑定；没绑的不能提交订单，绑了的不能解绑"
                },
                "identity": {
                  "oneOf": [
                    {
                      "type": "object",
                      "properties": {
                        "accountLabel": {
                          "type": [
                            "string",
                            "null"
                          ],
                          "description": "外部账户的显示名或邮箱"
                        },
                        "linkedAt": {
                          "type": "string",
                          "format": "date-time"
                        }
                      },
                      "required": [
                        "accountLabel",
                        "linkedAt"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "null"
                    }
                  ]
                }
              },
              "required": [
                "providerId",
                "displayName",
                "required",
                "identity"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "hasPassword",
          "providers"
        ],
        "additionalProperties": false
      },
      "NotificationPref": {
        "type": "object",
        "properties": {
          "event": {
            "type": "string"
          },
          "channel": {
            "type": "string",
            "enum": [
              "IN_APP",
              "EMAIL",
              "FEISHU"
            ]
          },
          "enabled": {
            "type": "boolean"
          },
          "locked": {
            "type": "boolean",
            "description": "驳回、可取件的站内通知关不掉"
          }
        },
        "required": [
          "event",
          "channel",
          "enabled"
        ],
        "additionalProperties": false
      }
    },
    "parameters": {
      "OrderId": {
        "name": "orderId",
        "in": "path",
        "required": true,
        "schema": {
          "type": "string",
          "format": "uuid"
        }
      },
      "PrinterId": {
        "name": "printerId",
        "in": "path",
        "required": true,
        "schema": {
          "type": "string",
          "format": "uuid"
        }
      },
      "VersionN": {
        "name": "n",
        "in": "path",
        "required": true,
        "schema": {
          "type": "integer",
          "minimum": 1
        }
      },
      "AnnouncementId": {
        "name": "announcementId",
        "in": "path",
        "required": true,
        "schema": {
          "type": "string",
          "format": "uuid"
        }
      },
      "Limit": {
        "name": "limit",
        "in": "query",
        "schema": {
          "type": "integer",
          "minimum": 1,
          "maximum": 200,
          "default": 50
        }
      },
      "Cursor": {
        "name": "cursor",
        "in": "query",
        "schema": {
          "type": "string"
        }
      },
      "IdempotencyKey": {
        "name": "Idempotency-Key",
        "in": "header",
        "required": true,
        "description": "幂等键，客户端生成，一次用户意图一个；网络重试和连点都用同一个",
        "schema": {
          "type": "string",
          "minLength": 8,
          "maxLength": 128
        }
      }
    },
    "responses": {
      "Problem": {
        "description": "错误",
        "content": {
          "application/problem+json": {
            "schema": {
              "$ref": "#/components/schemas/Problem"
            }
          }
        }
      },
      "Accepted": {
        "description": "命令已发出",
        "content": {
          "application/json": {
            "schema": {
              "$ref": "#/components/schemas/CommandAccepted"
            }
          }
        }
      },
      "NoContent": {
        "description": "成功"
      }
    },
    "securitySchemes": {
      "session": {
        "type": "apiKey",
        "in": "cookie",
        "name": "pr_session"
      }
    }
  },
  "security": [
    {
      "session": []
    },
    {}
  ]
};

// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/** 整份接口契约，运行时校验请求用。体积大，只给服务端引用。 */
export const openapiDocument: Record<string, unknown> = {
  "openapi": "3.1.0",
  "info": {
    "title": "PlateRelay API",
    "version": "1.0.0-draft",
    "description": "接口契约，设计先行、手写，是接口的唯一来源。服务端的请求校验和前端客户端都从这里生成。\n\n- `x-permission`：调用这个接口需要的权限节点，或 public / guest / authenticated。数组表示满足任意一个；`order:submit` 出现在需要\"本人\"的操作上时，服务端还会检查订单所有者。\n- `x-requires`：字段级权限裁剪，没权限时字段不出现。\n- 错误一律是 `application/problem+json`，`code` 取自 `ProblemCode`，前端按它查文案；每个接口在 `x-error-codes` 里列出自己可能返回的码；`type` 固定为 `about:blank`。500 只带 `requestId`，完整诊断按请求 ID 在系统日志里查。\n- 每个响应带 `X-Request-Id` 和 `PlateRelay-Version`（面板的构建版本）。前端发现版本和自己加载时不同，提示用户刷新，不自动刷新。\n- 健康检查 `GET /healthz` 不在 `/api/v1` 下，见该接口。\n- 命名：字段名和查询参数用 camelCase；枚举值、错误码、原因码一律 UPPER_SNAKE_CASE；路径段用小写加连字符，状态转换写成 `POST /对象/{id}/动作`。",
    "license": {
      "name": "GPL-3.0-only",
      "identifier": "GPL-3.0-only"
    },
    "contact": {
      "name": "PlateRelay",
      "url": "https://github.com/PlateRelay/PlateRelay"
    },
    "x-api-id": "5b3c8f2e-7d41-4c6a-9e0f-2a1b6c8d9e47",
    "x-audience": "component-internal"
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
      "name": "jobs"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "CAPTCHA_REQUIRED",
          "BAD_CREDENTIALS",
          "ORIGIN_REJECTED",
          "RATE_LIMITED"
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
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "RATE_LIMITED"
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
                        "BUILTIN_POW",
                        "TURNSTILE",
                        "RECAPTCHA",
                        "HCAPTCHA",
                        "CUSTOM"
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
          "VALIDATION_FAILED",
          "CAPTCHA_REQUIRED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "RATE_LIMITED",
          "UPSTREAM_UNAVAILABLE"
        ],
        "tags": [
          "auth"
        ],
        "summary": "发送短信或邮件验证码",
        "x-permission": "public",
        "description": "短信一律要 captcha；邮件按「发邮件验证码前的人机验证」设置，需要而没带时返回 422 CAPTCHA_REQUIRED。",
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
          "VALIDATION_FAILED",
          "CAPTCHA_REQUIRED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "USERNAME_TAKEN",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "RULE_VIOLATION",
          "ORIGIN_REJECTED",
          "RATE_LIMITED"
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
          "VALIDATION_FAILED",
          "CAPTCHA_REQUIRED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "RATE_LIMITED",
          "OTP_INVALID"
        ],
        "tags": [
          "auth"
        ],
        "summary": "用邮箱验证码重置密码",
        "x-permission": "public",
        "description": "先用 sendOtp（purpose = RESET_PASSWORD，channel = EMAIL）发码。验证码对了就设新密码并直接登录，这个用户其他的会话全部作废。邮箱不存在和验证码不对一样返回 422 OTP_INVALID，不暴露邮箱是否注册过。",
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
          "NOT_FOUND",
          "UPSTREAM_UNAVAILABLE"
        ],
        "tags": [
          "auth"
        ],
        "summary": "跳转到外部登录",
        "x-permission": "public",
        "description": "mode = LINK 时是给已登录的账户绑定这个提供方，要有会话；同一个外部账户已经绑在别的账户上时回调跳回界面并带上错误 IDENTITY_TAKEN。",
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
                "LOGIN",
                "LINK"
              ],
              "default": "LOGIN"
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
          "NOT_FOUND",
          "UPSTREAM_UNAVAILABLE"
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
          "UNAUTHENTICATED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "BAD_CREDENTIALS",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED",
          "RATE_LIMITED"
        ],
        "tags": [
          "me"
        ],
        "summary": "改密码或设置密码",
        "x-permission": "authenticated",
        "description": "已有密码的要带 current 并核对；只用外部登录、还没设过密码的不带 current，直接设置。成功后这个账户在其他设备上的登录全部失效，当前设备保持登录。连续输错 current 会要求等待，返回 429 RATE_LIMITED。",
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
          "VALIDATION_FAILED",
          "UNSUPPORTED_FILE",
          "PAYLOAD_TOO_LARGE",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED",
          "STORAGE_FULL"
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
          "UNAUTHENTICATED"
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
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "RULE_VIOLATION",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED",
          "LAST_LOGIN_METHOD",
          "BINDING_REQUIRED"
        ],
        "tags": [
          "me"
        ],
        "summary": "解绑外部账户",
        "x-permission": "authenticated",
        "description": "这是账户剩下的唯一登录方式（没设密码、也没绑别的提供方）时返回 409 LAST_LOGIN_METHOD；管理员要求必须绑定这个提供方时返回 409 BINDING_REQUIRED。记审计。",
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
          "UNAUTHENTICATED"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/NotificationPref"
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
      },
      "put": {
        "operationId": "setNotificationPrefs",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/NotificationPref"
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
    "/files": {
      "post": {
        "operationId": "uploadFile",
        "x-error-codes": [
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
        ],
        "tags": [
          "files"
        ],
        "summary": "上传 .gcode.3mf",
        "x-permission": "order:submit",
        "description": "返回时校验通常还没完成，等 file.checked 推送或轮询。大小上限见 getPublicSettings 的 uploadLimits.modelFileBytes，超限返回 413 PAYLOAD_TOO_LARGE。这个人手上没提交的文件达到设置的个数（默认从第 3 个起；校验被拒的和已提交的不算）时要带 captcha（先调 issueCaptcha），没带返回 422 CAPTCHA_REQUIRED，和登录一样。没提交的文件过了设置的保留时间（默认 2 小时）自动删除，没有删除接口。",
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
          "NOT_FOUND",
          "FILE_EXPIRED",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "提交：每盘一个订单",
        "x-permission": "order:submit",
        "description": "多盘一次提交，超过排队上限整次拒绝。表单版本不是最新时返回 409 VERSION_CONFLICT。",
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "orders"
        ],
        "summary": "全部订单（订单管理）",
        "x-permission": "order:view:any",
        "description": "按提交时间倒序，按页码分页。counts 是各进行中状态的订单数，不受筛选影响。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "name": "page",
            "in": "query",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 1
            }
          },
          {
            "name": "status",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "逗号分隔的状态"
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
            "description": "搜文件名、订单号、申请者"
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
                    "total": {
                      "type": "integer",
                      "minimum": 0,
                      "description": "符合筛选的订单数"
                    },
                    "counts": {
                      "type": "object",
                      "properties": {
                        "PENDING_REVIEW": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "QUEUED": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "DISPATCHED": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "PRINTING": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "FAILED": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "PRINTED": {
                          "type": "integer",
                          "minimum": 0
                        },
                        "READY": {
                          "type": "integer",
                          "minimum": 0
                        }
                      },
                      "required": [
                        "PENDING_REVIEW",
                        "QUEUED",
                        "DISPATCHED",
                        "PRINTING",
                        "FAILED",
                        "PRINTED",
                        "READY"
                      ],
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "items",
                    "total",
                    "counts"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
    "/orders/by-number/{number}": {
      "get": {
        "operationId": "getOrderByNumber",
        "x-error-codes": [
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "orders"
        ],
        "summary": "按编号取订单详情",
        "x-permission": [
          "order:submit",
          "order:view:any"
        ],
        "description": "编号是给人看的订单号。本人或 order:view:any；看不到返回 404。",
        "parameters": [
          {
            "name": "number",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "minimum": 1
            }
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
    "/orders/{orderId}/notes": {
      "post": {
        "operationId": "addOrderNote",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "orders"
        ],
        "summary": "添加备注",
        "x-permission": "order:view:any",
        "description": "记一条 note.added，归到订单当前所在的流程节点。noteVisible = false 的备注申请者看不到。",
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
    "/orders/{orderId}/records": {
      "get": {
        "operationId": "listOrderRecords",
        "x-error-codes": [
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/OrderRecord"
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
      },
      "post": {
        "operationId": "addDeviceStopNote",
        "x-error-codes": [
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
          "NOT_FOUND",
          "FILE_EXPIRED",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "修改文件（上传新版本）",
        "x-permission": "order:submit",
        "description": "只限本人。第一次审核前是替换；已派单返回 422 ORDER_DISPATCHED，开始打印及之后返回 422 ORDER_STARTED；次数用完返回 422 REVISION_LIMIT_REACHED。",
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "取消订单",
        "x-permission": [
          "order:cancel:own",
          "order:cancel:any"
        ],
        "description": "只有待审核、排队中能取消。已派单返回 422 ORDER_DISPATCHED（请操作员先停止）；打印中、失败、打印完成的单返回 422 ORDER_STARTED。",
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "重打",
        "x-permission": "order:reprint",
        "description": "订单 FAILED / PRINTED → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间。下次打印建立新任务；原任务不变。不检查提交上限；不变更打印机清板状态。\n前置条件：订单最近一个任务为 ENDED；PRINTED 订单未入库；文件未过期；订单未标记不重打。\n错误：409 STATE_CONFLICT（任务未 ENDED）；410 FILE_EXPIRED；422 REPRINT_NOT_ALLOWED（params.reason = DECLINED，与申请者账户状态无关）。",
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
                      "FAILED",
                      "PRINTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "orders"
        ],
        "summary": "不重打，请申请者重新提交",
        "x-permission": "order:reprint",
        "description": "只用于申请者模型本身的问题。订单仍是失败，记下不重打，重打按钮隐藏，移出操作员待办，通知申请者并带原因。时间线记 reprint.declined，挂在打印节点下，原因默认申请者可见。已经标过返回 409 STATE_CONFLICT。",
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
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "orders"
        ],
        "summary": "撤销不重打",
        "x-permission": "order:reprint:restore",
        "description": "只有管理员。清掉不重打标记，重打按钮恢复，订单回操作员待办；时间线记 reprint.decline_revoked，记审计。没标过返回 409 STATE_CONFLICT。",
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
    "/orders/{orderId}/resolve-unknown": {
      "post": {
        "operationId": "resolveUnknownOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "处置结局未知的订单",
        "x-permission": "order:dispatch",
        "description": "处置关联任务结局未知的订单。仅变更订单状态；任务 outcome 保持 null；不下发设备命令。\n动作：\n- CONFIRM_PRINTED：订单 DISPATCHED / PRINTING → PRINTED。\n- REQUEUE：订单 DISPATCHED / PRINTING → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间；下次打印建立新任务。\n不变更：打印机清板状态、其他运行；派单安全要求不变。\n前置条件（同一事务内核对订单、任务、打印机）：\n- 打印机有新鲜报告，且报告另一运行；或报告空闲且 siteConfirmed = true。\n- 该任务的待执行开打请求均已作废；已发送的开打不重放。\n- 订单未经处置。\n错误（409）：\n- JOB_MISMATCH：关联任务不是 expectedJobId，或该任务已有 outcome。\n- STILL_RUNNING：固件报告该运行处于 PREPARING / PRINTING / PAUSED。\n- STATUS_UNCLEAR：无新鲜报告。\n- SITE_CONFIRMATION_REQUIRED：报告空闲且 siteConfirmed ≠ true。\n- PENDING_START_NOT_VOIDED：存在未作废的待执行开打请求。\n- STATE_CONFLICT：订单已处置。\n副作用：任务未收束时收束为 ENDED（closure.reason = NO_LONGER_CURRENT），outcome、endedAt 保持 null；订单时间线与审计记录处置人、时间、动作、任务。此后到达的同一运行固件结局仅写入任务，不变更订单、打印机状态，不重放开打、扣料、拍照。",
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
                    ]
                  },
                  "expectedJobId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "结局未知的关联任务"
                  },
                  "action": {
                    "type": "string",
                    "enum": [
                      "CONFIRM_PRINTED",
                      "REQUEUE"
                    ]
                  },
                  "siteConfirmed": {
                    "type": "boolean",
                    "default": false,
                    "description": "现场确认该任务的运行不会继续。打印机报告空闲时必须为 true"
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
                  "expectedStatus",
                  "expectedJobId",
                  "action"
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
    "/orders/{orderId}/store": {
      "post": {
        "operationId": "storeOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "orders"
        ],
        "summary": "铲件入库",
        "x-permission": "order:store",
        "description": "订单 PRINTED → READY。登记格位、入库照片、清板确认；不评判成品质量；不变更任务结果。\n打印机联动：expectedJobId 为打印机当前 CLEARING_REQUIRED 对象时，同一事务内打印机 → AVAILABLE；否则打印机状态、异常原因、维护标记均不变。\n错误：422 SLOT_UNKNOWN（格位不在布局内）；409 SLOT_OCCUPIED（格位已有 READY 订单）。",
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
                  "expectedJobId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "订单最近一个 ENDED 任务"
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
                  "expectedJobId",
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
    "/orders/{orderId}/dispose": {
      "post": {
        "operationId": "disposeOrder",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Timelapse"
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
    "/orders/{orderId}/timelapses/{timelapseId}": {
      "get": {
        "operationId": "viewTimelapse",
        "x-error-codes": [
          "NOT_FOUND",
          "FILE_EXPIRED",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/QueueEntry"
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
    "/queue/reorder": {
      "post": {
        "operationId": "reorderQueue",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "STATE_CONFLICT",
          "VERSION_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/QueueEntry"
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
    "/queue/suggestions": {
      "get": {
        "operationId": "getDispatchSuggestions",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Suggestion"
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
    "/printers/{printerId}/dispatch-options": {
      "get": {
        "operationId": "getDispatchOptions",
        "x-error-codes": [
          "NOT_FOUND",
          "STATE_CONFLICT",
          "PRINTER_NOT_AVAILABLE",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "queue"
        ],
        "summary": "某单或某个文件派到某台的可行性和映射建议",
        "x-permission": "order:dispatch",
        "description": "orderId 与 fileId 二选一。orderId：使用订单当前通过版本及其盘。fileId：已完成校验的上传文件，plate 指定盘，用于不关联订单的打印。\n维护中的打印机正常返回，maintenance = true。\n错误：409 PRINTER_NOT_AVAILABLE（打印机非 AVAILABLE 或已停用；params.state、params.reasons）。",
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
          },
          {
            "name": "fileId",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "plate",
            "in": "query",
            "description": "盘序号，与 fileId 同用",
            "schema": {
              "type": "integer",
              "minimum": 1
            }
          },
          {
            "name": "flowCalibration",
            "in": "query",
            "description": "动态流量校准的当前选择。带 AB 热端挂架的机型按它向打印机请求热端方案，改了要重新取；省略按系统设置里的默认值",
            "schema": {
              "$ref": "#/components/schemas/PrintOption"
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
        ],
        "tags": [
          "queue"
        ],
        "summary": "派单（关联订单的打印请求）",
        "x-permission": "order:dispatch",
        "description": "以订单当前通过版本及其盘发起打印请求。受理时建立任务（source = PANEL）并关联订单；任务包含本次文件传输。订单 QUEUED → DISPATCHED。\n校验：映射、安全限值、当前占用、清板。maintenanceConfirmed 仅豁免维护标记，不豁免异常原因、占用、清板、安全校验。\nprintOptions 只对这一次生效；带了打印机不支持的项返回 422 VALIDATION_FAILED。延时摄影不在请求里，按系统设置开打。\n错误：422（映射有 BLOCK 项；有 WARN 项未填原因）；409 PRINTER_NOT_AVAILABLE（params.state、params.reasons）；409 PRINTER_IN_MAINTENANCE（打印机在维护中且 maintenanceConfirmed ≠ true）。\n响应 jobId 为新任务。",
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
                  "maintenanceConfirmed": {
                    "type": "boolean",
                    "default": false,
                    "description": "豁免维护标记"
                  },
                  "mapping": {
                    "type": "array",
                    "items": {
                      "$ref": "#/components/schemas/MappingEntry"
                    }
                  },
                  "printOptions": {
                    "$ref": "#/components/schemas/PrintOptions"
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
    "/printers/{printerId}/print-file": {
      "post": {
        "operationId": "printFile",
        "x-error-codes": [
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
        ],
        "tags": [
          "queue"
        ],
        "summary": "不关联订单直接打印上传的文件",
        "x-permission": "order:dispatch",
        "description": "以上传文件（uploadFile）的指定盘发起打印请求，不关联订单。受理时建立任务（source = PANEL，order = null）；任务包含本次文件传输。\n校验与维护豁免同 dispatchOrder。\n任务结束后打印机仅需清板（confirmBedCleared），不经入库。任务可经 linkJobOrder 关联订单。文件按任务保留期保留，不按临时上传期清理。\n错误：409 FILE_NOT_READY（校验未完成）；422 FILE_REJECTED（校验拒收）；其余同 dispatchOrder。",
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
                  "fileId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "plate": {
                    "type": "integer",
                    "minimum": 1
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
                  "maintenanceConfirmed": {
                    "type": "boolean",
                    "default": false,
                    "description": "豁免维护标记"
                  },
                  "mapping": {
                    "type": "array",
                    "items": {
                      "$ref": "#/components/schemas/MappingEntry"
                    }
                  },
                  "printOptions": {
                    "$ref": "#/components/schemas/PrintOptions"
                  }
                },
                "required": [
                  "fileId",
                  "plate",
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/PrinterDetail"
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
      },
      "post": {
        "operationId": "createPrinter",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "添加打印机",
        "x-permission": "printer:manage",
        "description": "新加的默认不开放给申请者。序列号对上一台原守护进程已删除的打印机时，重新绑定到这个 daemon，保留原来的 ID 和记录。访问码交给 daemon 并确认后才返回；daemon 不在线返回 409 PRINTER_UNREACHABLE。发现列表里标了不支持的机型（supported=false）返回 422 MODEL_NOT_SUPPORTED；手动填 IP 添加的，连上后才知道机型，不支持时打印机离线，原因是 UNSUPPORTED_MODEL。",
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
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000,
                    "description": "备注，给工作人员看；重新绑定时不传则保留原来的"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "printers"
        ],
        "summary": "编辑打印机",
        "x-permission": "printer:manage",
        "description": "不能在这里换 daemon：打印机归属只由面板记录，只有原 daemon 删除后，才能在另一个 daemon 上用 createPrinter 重新绑定，daemon 之间不交互。disabled=true 停用、false 重新启用：只在可用或异常且没有当前任务时能停用，否则 409 STATE_CONFLICT；停用时挂 OFFLINE，重新启用后按对账走，必经待清板；停用后概况页和派单都不显示，记录保留。",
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
                  "disabled": {
                    "type": "boolean"
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000,
                    "description": "备注，给工作人员看；null 或空串清空"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
    "/printers/{printerId}/trays/{unit}/{slot}/filament": {
      "put": {
        "operationId": "setTrayFilament",
        "x-error-codes": [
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "设置料位耗材",
        "x-permission": "printer:control",
        "description": "把料位设成一个耗材型号和一个颜色。面板把型号展开为品牌、材料、子类型和喷嘴温度范围，连同颜色经 daemon 写给打印机；由打印机驱动换成本品牌的耗材编号，对不上时用该材料的通用预设。颜色原样下发，格式由驱动转换。\n是设定值命令：只追踪送达和发送，料位显示以打印机之后的上报为准。不改面板记的克数。\n错误：409 STATE_CONFLICT（RFID 料位、空料位，或打印中正在使用的料位）；404 NOT_FOUND（料位或型号不存在）；409 PRINTER_UNREACHABLE。",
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
                  "typeId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "耗材型号"
                  },
                  "colour": {
                    "type": "string",
                    "pattern": "^#[0-9A-F]{6}$"
                  }
                },
                "required": [
                  "typeId",
                  "colour"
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
    "/printers/{printerId}/star": {
      "put": {
        "operationId": "setPrinterStar",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
    "/printers/{printerId}/maintenance": {
      "put": {
        "operationId": "setMaintenance",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "printers"
        ],
        "summary": "挂上维护标记",
        "x-permission": "printer:maintenance",
        "description": "设置维护标记。维护标记独立于打印机状态和异常原因。\n不影响：设备连接、状态上报、摄像头、控制、当前任务；不产生告警。\n影响：打印机不进入公共推荐和派单建议；派单与 printFile 须 maintenanceConfirmed = true。\n已设置时更新 reason。写审计。",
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
                  "reason": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 2000
                  }
                },
                "required": [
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
        "operationId": "clearMaintenance",
        "x-error-codes": [
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "printers"
        ],
        "summary": "去掉维护标记",
        "x-permission": "printer:maintenance",
        "description": "清除维护标记。仅由本接口清除；任务结束与入库不清除。\n结果：打印机无运行中任务且无异常原因时 → CLEARING_REQUIRED；其他情况状态不变。写审计。\n错误：409 STATE_CONFLICT（未设置维护标记）。",
        "parameters": [
          {
            "$ref": "#/components/parameters/PrinterId"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED",
          "PRINTER_UNREACHABLE"
        ],
        "tags": [
          "printers"
        ],
        "summary": "重填访问码",
        "x-permission": "printer:manage",
        "description": "面板经 daemon 的已认证连接转交访问码，daemon 加密存在本机并确认后返回；面板不落库、不进日志，审计只记「访问码已更新」。daemon 不在线返回 409 PRINTER_UNREACHABLE。",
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "停止打印",
        "x-permission": "printer:stop",
        "description": "停止指定任务。须带 reason；客户端须二次确认。适用阶段：TRANSFERRING、PREPARING、PRINTING、PAUSED；适用所有 source；不受维护标记限制。不排在其他命令之后。\n目标核对：面板锁行后核对 expectedJobId、expectedRunIdentity；daemon 发送前再次核对。不一致时返回 409 JOB_MISMATCH（或命令结果 REJECTED / RUN_MISMATCH）。不发送无目标停止。\n结果：\n- 未发送开打：daemon 中止传输并持久化不再开打；任务 outcome = STOPPED_BEFORE_START；关联订单 → QUEUED（原排序值）。\n- 已发送开打：以固件取消事实为准；关联订单 → FAILED。\n命令发送成功不表示设备已停止；同一运行仍被报告时可再次请求。固件仅支持无条件停止时，核对与执行之间不保证原子。",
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
                    "description": "目标任务"
                  },
                  "expectedRunIdentity": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "description": "目标运行（job.runIdentity）；任务尚无运行标识时为 null"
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
                  "expectedJobId",
                  "expectedRunIdentity",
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "处理报错",
        "x-permission": "printer:operate",
        "description": "对报错执行一个标准动作。每条报错仅受理第一个动作，其后返回 409 STATE_CONFLICT。\nrequiresOnSite = true 的动作须 onSiteConfirmed = true。\ndestructive = true 的动作须带 expectedJobId、expectedRunIdentity，核对规则同 stopPrint；不一致返回 409 JOB_MISMATCH。",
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
                  },
                  "expectedJobId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uuid",
                    "description": "destructive 动作必填"
                  },
                  "expectedRunIdentity": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "description": "destructive 动作且任务有运行标识时必填"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED",
          "PRINTER_UNREACHABLE"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "PRINTER_UNREACHABLE"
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
                              "INTERNAL",
                              "SD"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "printers"
        ],
        "summary": "解除异常",
        "x-permission": "printer:operate",
        "description": "解除可人工解除的异常原因：SEND_FAILED；无待处理暂停类报错时的 ERROR。\n不可解除：OFFLINE、固件仍在报告的报错、JUDGE（经 closeUnknownJob / resolveUnknownOrder 处理）。\n不变更：任务阶段与结果、维护标记。\n结果：无剩余异常原因且无运行中任务时 → CLEARING_REQUIRED。写审计。\n错误：409 STATE_CONFLICT（打印机在线且最新报告为运行中）。打印机 OFFLINE 时不依据离线前报告判断。",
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                              "JOB_STARTED",
                              "JOB_ENDED",
                              "PAUSED",
                              "RESUMED",
                              "ERROR",
                              "HMS",
                              "ERROR_CLEARED",
                              "CONNECTION_DOWN",
                              "CONNECTION_UP",
                              "REFILL",
                              "SETTING_CHANGED",
                              "BED_CLEARED",
                              "MAINTENANCE_SET",
                              "MAINTENANCE_CLEARED",
                              "ATTENTION_RELEASED"
                            ],
                            "description": "data 按种类带：\nJOB_STARTED、JOB_ENDED：fileName、orderNumber（无订单为 null）；JOB_ENDED 另带 outcome（FINISHED、FAILED，未知为 null）。\nPAUSED：reason（USER、ERROR、RUNOUT）；ERROR、HMS、ERROR_CLEARED：vendorCode、message。\nCONNECTION_UP：downSeconds（断开了多久）；REFILL：tray（料位标签）。\nSETTING_CHANGED：setting（如 nozzle1、bed、speed、light、fan.part）、from、to。\nMAINTENANCE_SET：reason；ATTENTION_RELEASED：reason（解除时填写的原因）。"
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
                          "actor": {
                            "description": "谁做的；设备上报和系统动作为 null",
                            "oneOf": [
                              {
                                "$ref": "#/components/schemas/Person"
                              },
                              {
                                "type": "null"
                              }
                            ]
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
                          "actor",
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "确认清板",
        "x-permission": "order:store",
        "description": "打印机 CLEARING_REQUIRED → AVAILABLE。expectedJobId 为打印机当前待清板任务；无对应任务（清除维护、重连后）时为 null。维护标记不变。\n错误：409 JOB_MISMATCH（expectedJobId 不是当前待清板对象）；422 ORDER_NOT_STORED（该任务的关联订单为 PRINTED，须经 storeOrder）。",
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
                  },
                  "expectedJobId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "format": "uuid"
                  }
                },
                "required": [
                  "expectedState",
                  "expectedJobId"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "VALIDATION_FAILED",
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "printers"
        ],
        "summary": "打印机的打印记录",
        "x-permission": "printer:operate",
        "description": "打印机详情里的\"打印记录\"：这台打印机的全部任务（面板发起的、外部来源的、有没有关联订单都算），最新观察到的在前（按 observedAt 倒序），游标翻页。跨打印机的列表见 listJobs。不伪造订单号和申请者。",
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
                        "$ref": "#/components/schemas/Job"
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
        ],
        "tags": [
          "printers"
        ],
        "summary": "申请看实况",
        "x-permission": [
          "guest",
          "printer:camera:stream"
        ],
        "description": "没登录的访客要「概况页公开」和「访客可看实况」两个设置都开，否则 401。拿不到返回 409 STREAM_UNAVAILABLE，到上限返回 409 CAMERA_LIMIT，前端改看抓拍。",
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
                            "VIDEO"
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
                            "WEBRTC",
                            "LLHLS"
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
                            "SRT",
                            "RTSPS"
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
                      "description": "两个地址都给，prefer=WEBRTC（固定）"
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "JPEG_FRAMES"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "STREAM_UNAVAILABLE"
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
    "/jobs": {
      "get": {
        "operationId": "listJobs",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "jobs"
        ],
        "summary": "全部打印记录",
        "x-permission": "printer:operate",
        "description": "控制台「打印记录」：所有打印机的全部任务（面板发起的、外部来源的、有没有关联订单都算），按 observedAt 倒序，按页码分页。",
        "parameters": [
          {
            "$ref": "#/components/parameters/Limit"
          },
          {
            "name": "page",
            "in": "query",
            "schema": {
              "type": "integer",
              "minimum": 1,
              "default": 1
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
            "name": "origin",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "逗号分隔。ORDER：已关联订单；UPLOAD：面板发起、未关联订单；EXTERNAL：从打印机发起、未关联订单"
          },
          {
            "name": "result",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "逗号分隔。ACTIVE：未结束；FINISHED：打印完成；FAILED：打印失败；NOT_STARTED：文件下发失败、开打前报错或开打前停止；UNKNOWN：已收束但结果未知"
          },
          {
            "name": "q",
            "in": "query",
            "schema": {
              "type": "string"
            },
            "description": "搜文件名、订单号"
          },
          {
            "name": "observedFrom",
            "in": "query",
            "schema": {
              "type": "string",
              "format": "date-time"
            }
          },
          {
            "name": "observedTo",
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
                        "$ref": "#/components/schemas/Job"
                      }
                    },
                    "total": {
                      "type": "integer",
                      "minimum": 0,
                      "description": "符合筛选的任务数"
                    }
                  },
                  "required": [
                    "items",
                    "total"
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
    "/jobs/{jobId}": {
      "get": {
        "operationId": "getJob",
        "x-error-codes": [
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "jobs"
        ],
        "summary": "任务详情",
        "x-permission": "printer:operate",
        "description": "任务完整记录。所有 source 共用；未知的订单、版本、文件、物理时间为 null。",
        "parameters": [
          {
            "$ref": "#/components/parameters/JobId"
          }
        ],
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Job"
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
    "/jobs/{jobId}/file": {
      "get": {
        "operationId": "downloadJobFile",
        "x-error-codes": [
          "NOT_FOUND",
          "FILE_EXPIRED",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "jobs"
        ],
        "summary": "下载任务用的文件",
        "x-permission": "printer:operate",
        "description": "本次任务实际下发的文件。外部任务没有文件时 404；按文件保留天数清理后 410 FILE_EXPIRED。",
        "parameters": [
          {
            "$ref": "#/components/parameters/JobId"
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
    "/jobs/{jobId}/link": {
      "post": {
        "operationId": "linkJobOrder",
        "x-error-codes": [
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
        ],
        "tags": [
          "jobs"
        ],
        "summary": "把任务补关联到订单",
        "x-permission": "order:dispatch",
        "description": "将未关联订单的任务关联到订单。任务阶段为执行中或 ENDED 均可。\n前置条件（同一事务内锁定订单、任务、打印机，取排队锁）：订单已通过审核、状态 QUEUED、无其他活跃任务；任务实际文件对应订单当前通过版本。\n文件核对：可核对时由系统核对（link.basis = VERIFIED）；内容未知时须 confirmMatch = true（link.basis = OPERATOR_CONFIRMED，记录确认人、时间），不视为已完成系统安全复核。\n结果：分配 attempt；按任务已有阶段与固件结局推进订单。不下发开打；不重复扣料、拍照；不变更外部文件所有权。\n错误：422 FILE_MISMATCH（系统核对不一致）；422 MATCH_UNCONFIRMED（无法核对且 confirmMatch ≠ true）；409 STATE_CONFLICT（订单非 QUEUED 或已有活跃任务）；409 JOB_ALREADY_LINKED。",
        "parameters": [
          {
            "$ref": "#/components/parameters/JobId"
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
                  "expectedOrderStatus": {
                    "type": "string",
                    "enum": [
                      "QUEUED"
                    ]
                  },
                  "confirmMatch": {
                    "type": "boolean",
                    "default": false,
                    "description": "确认任务内容与订单当前通过版本一致；系统无法核对时必须为 true"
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
                  "orderId",
                  "expectedOrderStatus"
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
                  "$ref": "#/components/schemas/Job"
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
    "/jobs/{jobId}/skip-parts": {
      "post": {
        "operationId": "skipJobParts",
        "x-error-codes": [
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
        ],
        "tags": [
          "jobs"
        ],
        "summary": "跳过零件",
        "x-permission": [
          "order:skip-parts:own",
          "order:skip-parts:any"
        ],
        "description": "跳过当前运行中的零件。不可撤回；客户端须二次确认。\n前置条件：固件报告该运行为 PRINTING，或由 PRINTING 进入的 PAUSED；机型支持跳过零件；零件清单已知。order:skip-parts:own 仅限本人订单关联的任务；无订单任务需要 order:skip-parts:any。外部来源的任务在系统里没有文件，零件清单未知，返回 422 PARTS_UNKNOWN。\n受理（同一事务）：合计固件已确认跳过、已受理未确认、本次目标；持久化本次意图。\n结果：发送控制命令，不等待完成。任务 skippedParts 仅按固件确认写入；未确认意图只存命令记录。订单时间线打印节点记 parts.skipped，默认申请者可见。\n错误：409 STATE_CONFLICT（阶段不符，如 PREPARING）；409 JOB_MISMATCH（expectedRunIdentity 不一致）；422 PARTS_UNKNOWN（零件清单未知）；422 SKIP_ALL_PARTS（调用者无 printer:stop 且合计将跳过全部零件）。",
        "parameters": [
          {
            "$ref": "#/components/parameters/JobId"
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
                  "expectedRunIdentity": {
                    "type": "string",
                    "description": "目标运行"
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
                  "expectedRunIdentity",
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
    "/jobs/{jobId}/close": {
      "post": {
        "operationId": "closeUnknownJob",
        "x-error-codes": [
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
        ],
        "tags": [
          "jobs"
        ],
        "summary": "收束结局未知的任务记录",
        "x-permission": "printer:operate",
        "description": "收束结局未知的任务：phase → ENDED，closure.reason = NO_LONGER_CURRENT；outcome、endedAt 保持 null。解除该任务对打印机的占用。\n前置条件与错误码同 resolveUnknownOrder（新鲜报告为另一运行，或报告空闲且 siteConfirmed = true；待执行开打请求均已作废，已发送的开打不重放）。\n不变更：关联订单（经 resolveUnknownOrder 处置）、其他运行、打印机清板状态。\n此后到达的同一运行固件结局写入任务。",
        "parameters": [
          {
            "$ref": "#/components/parameters/JobId"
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
                  "siteConfirmed": {
                    "type": "boolean",
                    "default": false
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 2000
                  }
                },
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
                  "$ref": "#/components/schemas/Job"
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
    "/pickup/redemptions": {
      "get": {
        "operationId": "listRedemptions",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "PICKUP_CODE_INVALID",
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "overview"
        ],
        "summary": "待办",
        "x-permission": "printer:operate",
        "description": "操作员和管理员唯一的收件箱。从状态实时算，事情做完就离开列表；待审核不在这里，审核页有自己的计数。处理时别人已经先处理了，返回 409 STATE_CONFLICT。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/TodoItem"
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
    "/catalog": {
      "get": {
        "operationId": "getCatalog",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/CatalogRow"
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
      },
      "post": {
        "operationId": "createCatalogRow",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "手动加一行",
        "description": "型号和颜色与已有行重复时返回 409，改已有行的适用机型即可。",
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
                  "typeId": {
                    "type": "string",
                    "format": "uuid",
                    "description": "耗材型号"
                  },
                  "colour": {
                    "type": "string",
                    "pattern": "^#[0-9A-F]{6}$"
                  },
                  "colourName": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "description": "色名，只用于显示；不填按型号色卡取"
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
                  "typeId",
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
    "/filament-types": {
      "get": {
        "operationId": "listFilamentTypes",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "耗材型号",
        "x-permission": [
          "filament:catalog",
          "printer:control"
        ],
        "description": "品牌、材料、子类型、喷嘴温度范围和色卡。设置料位耗材时从这里选型号，颜色从色卡选或自定义。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/FilamentType"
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
      },
      "post": {
        "operationId": "createFilamentType",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "加一个耗材型号",
        "x-permission": "filament:catalog",
        "description": "品牌、材料、子类型、支撑及适配材料都和已有型号相同时返回 409 STATE_CONFLICT。",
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
                  "brand": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 60,
                    "description": "品牌，如 Bambu；null = 通用"
                  },
                  "material": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 30,
                    "description": "如 PLA、PETG"
                  },
                  "subType": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 60,
                    "description": "如 Basic、Matte、Metal、HF"
                  },
                  "nozzleTempMin": {
                    "type": [
                      "integer",
                      "null"
                    ],
                    "minimum": 150,
                    "maximum": 350,
                    "description": "喷嘴温度下限，℃"
                  },
                  "nozzleTempMax": {
                    "type": [
                      "integer",
                      "null"
                    ],
                    "minimum": 150,
                    "maximum": 350,
                    "description": "喷嘴温度上限，℃；不小于下限"
                  },
                  "support": {
                    "type": "boolean",
                    "description": "支撑专用耗材"
                  },
                  "pairsWith": {
                    "type": "array",
                    "maxItems": 10,
                    "items": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 30
                    },
                    "description": "支撑耗材适配的主体材料；非支撑耗材为空"
                  },
                  "colours": {
                    "type": "array",
                    "maxItems": 500,
                    "items": {
                      "$ref": "#/components/schemas/FilamentColour"
                    },
                    "description": "整张色卡，颜色值不重复"
                  }
                },
                "required": [
                  "brand",
                  "material",
                  "subType"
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
                  "$ref": "#/components/schemas/FilamentType"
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
    "/filament-types/import": {
      "post": {
        "operationId": "importFilamentColours",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "UNSUPPORTED_FILE",
          "PAYLOAD_TOO_LARGE",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "导入色卡",
        "x-permission": "filament:catalog",
        "description": "从文件导入型号和色卡。支持 Bambu Studio 的 filaments_color_codes.json，和 CSV（列：brand、material、subType、colour、code，以及每种语言一列 name.<语言>，如 name.zh-CN）。\n按品牌、材料、子类型找型号，没有就新建；同一型号内按颜色值合并，新的覆盖旧的色名和色号。内置型号跳过。\n",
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
                  "type": "object",
                  "properties": {
                    "typesCreated": {
                      "type": "integer",
                      "minimum": 0
                    },
                    "coloursAdded": {
                      "type": "integer",
                      "minimum": 0
                    },
                    "coloursUpdated": {
                      "type": "integer",
                      "minimum": 0
                    },
                    "skippedBuiltin": {
                      "type": "integer",
                      "minimum": 0,
                      "description": "属于内置型号而跳过的颜色数"
                    }
                  },
                  "required": [
                    "typesCreated",
                    "coloursAdded",
                    "coloursUpdated",
                    "skippedBuiltin"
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
    "/filament-types/{typeId}": {
      "patch": {
        "operationId": "updateFilamentType",
        "x-error-codes": [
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
        ],
        "tags": [
          "catalog"
        ],
        "summary": "改一个耗材型号",
        "x-permission": "filament:catalog",
        "description": "引用它的目录行一起改变；之后设置料位按新的温度范围下发，已写入打印机的料位不变。内置型号改色卡返回 409 STATE_CONFLICT。",
        "parameters": [
          {
            "name": "typeId",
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
                  "brand": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 60,
                    "description": "品牌，如 Bambu；null = 通用"
                  },
                  "material": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 30,
                    "description": "如 PLA、PETG"
                  },
                  "subType": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 60,
                    "description": "如 Basic、Matte、Metal、HF"
                  },
                  "nozzleTempMin": {
                    "type": [
                      "integer",
                      "null"
                    ],
                    "minimum": 150,
                    "maximum": 350,
                    "description": "喷嘴温度下限，℃"
                  },
                  "nozzleTempMax": {
                    "type": [
                      "integer",
                      "null"
                    ],
                    "minimum": 150,
                    "maximum": 350,
                    "description": "喷嘴温度上限，℃；不小于下限"
                  },
                  "support": {
                    "type": "boolean",
                    "description": "支撑专用耗材"
                  },
                  "pairsWith": {
                    "type": "array",
                    "maxItems": 10,
                    "items": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 30
                    },
                    "description": "支撑耗材适配的主体材料；非支撑耗材为空"
                  },
                  "colours": {
                    "type": "array",
                    "maxItems": 500,
                    "items": {
                      "$ref": "#/components/schemas/FilamentColour"
                    },
                    "description": "整张色卡，颜色值不重复"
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
                  "$ref": "#/components/schemas/FilamentType"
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
        "operationId": "deleteFilamentType",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "catalog"
        ],
        "summary": "删一个耗材型号",
        "x-permission": "filament:catalog",
        "description": "还有目录行引用它时返回 409 STATE_CONFLICT，先删或改这些行。",
        "parameters": [
          {
            "name": "typeId",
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
    "/catalog/{rowId}": {
      "patch": {
        "operationId": "updateCatalogRow",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
                  "typeId": {
                    "type": "string",
                    "format": "uuid"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
    "/printer-models": {
      "get": {
        "operationId": "listPrinterModels",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "printers"
        ],
        "summary": "机型列表",
        "x-permission": "printer:operate",
        "description": "至少有一台打印机（含停用的）的机型，按名称排序。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/PrinterModel"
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
    "/printer-models/{modelId}": {
      "patch": {
        "operationId": "updatePrinterModel",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "VERSION_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "printers"
        ],
        "summary": "编辑机型：本场能用的板型（整组替换）和备注",
        "x-permission": "filament:catalog",
        "description": "bedTypes 只能取 bedTypeOptions 里的，否则 422 VALIDATION_FAILED。",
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
                  "version": {
                    "type": "integer"
                  },
                  "bedTypes": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    },
                    "uniqueItems": true
                  },
                  "note": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 500,
                    "description": "null 或空串清空"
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
                  "$ref": "#/components/schemas/PrinterModel"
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
    "/users": {
      "get": {
        "operationId": "listUsers",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "RULE_VIOLATION",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Invite"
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
      },
      "post": {
        "operationId": "createInvite",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
                    "description": "自定义邀请码；不填则随机 6 位，去掉易混字符。不分大小写，存大写；和有效的邀请码重复返回 409 STATE_CONFLICT"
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
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "admin"
        ],
        "summary": "daemon 列表",
        "x-permission": [
          "daemon:manage",
          "printer:manage"
        ],
        "description": "不含已删除的。",
        "responses": {
          "200": {
            "description": "成功",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Daemon"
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
    "/daemons/enrollments": {
      "post": {
        "operationId": "createEnrollment",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "PRINTER_UNREACHABLE"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/DiscoveredPrinter"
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
    "/form": {
      "get": {
        "operationId": "getForm",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "VERSION_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "admin"
        ],
        "summary": "保存申请表单（新版本）",
        "x-permission": "form:configure",
        "description": "basedOnVersionId 不是最新版本时返回 409 VERSION_CONFLICT。",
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/SettingsSection"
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
    "/settings/{section}": {
      "put": {
        "operationId": "saveSettingsSection",
        "x-error-codes": [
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
        ],
        "tags": [
          "admin"
        ],
        "summary": "按分区保存",
        "x-permission": [
          "settings:manage",
          "resource:configure"
        ],
        "description": "filament 分区要 resource:configure，其他要 settings:manage。范围和关联校验失败返回 422。按分区保存，同一分区的参数一起提交。orders 分区变更排序政策（首次提交 / 首次通过）须无 PENDING_REVIEW 与 QUEUED 订单，否则 409 QUEUE_NOT_EMPTY；变更不影响已派任务。",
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/ServiceStatus"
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
    "/settings/services/{service}/test": {
      "post": {
        "operationId": "testService",
        "x-error-codes": [
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
                  "$ref": "#/components/schemas/TestResult"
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
    "/settings/notifications/events/{event}/test": {
      "post": {
        "operationId": "testNotificationEvent",
        "x-error-codes": [
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "NOT_FOUND",
          "RATE_LIMITED",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "admin"
        ],
        "summary": "发送一条事件测试通知",
        "x-permission": "settings:manage",
        "description": "用该事件的模板渲染一条通知，变量取示例值，经每个已启用的通知渠道发给当前用户。不写站内通知，不记发送历史。\n模板：带 template 时用请求中的内容（可为未保存的编辑内容），否则用已保存的模板；不保存。\n结果：逐渠道返回投递结果；当前用户在某渠道没有收件方（没有邮箱、没绑飞书）时该渠道 ok = false。渠道连接本身的测试用 testService。",
        "parameters": [
          {
            "name": "event",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "description": "通知事件标识"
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
                  "template": {
                    "type": "object",
                    "additionalProperties": true,
                    "description": "该事件的模板内容，键同 notifications 分区中的事件模板"
                  }
                },
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "逐渠道投递结果",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "items"
                  ],
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "channel": {
                            "type": "string",
                            "description": "通知渠道标识"
                          },
                          "ok": {
                            "type": "boolean"
                          },
                          "detail": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "description": "失败时的原因"
                          }
                        },
                        "required": [
                          "channel",
                          "ok",
                          "detail"
                        ],
                        "additionalProperties": false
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
    "/settings/images": {
      "post": {
        "operationId": "uploadSettingsImage",
        "x-error-codes": [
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
        ],
        "tags": [
          "admin"
        ],
        "summary": "上传设置用图片",
        "x-permission": "settings:manage",
        "description": "上传站点图标或登录提供方图标。接受 PNG、JPEG、WebP，不接受 SVG；服务端重新编码，去除元数据。\n结果：返回 imageId；在 site 分区（站点图标）或 accounts 分区（登录提供方图标）的 values 中引用后随该分区保存生效。未被任何已保存设置引用的图片按未提交文件保留时长删除。\n错误：413 PAYLOAD_TOO_LARGE；415 UNSUPPORTED_FILE；422 VALIDATION_FAILED（无法解码）。",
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
          "201": {
            "description": "已上传",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "imageId": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "url": {
                      "type": "string",
                      "format": "uri",
                      "description": "预览链接"
                    }
                  },
                  "required": [
                    "imageId",
                    "url"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
    "/backups": {
      "get": {
        "operationId": "listBackups",
        "x-error-codes": [
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "admin"
        ],
        "summary": "备份快照列表",
        "x-permission": "settings:manage",
        "description": "本机备份库中的快照（手动、定时、迁移前），按 startedAt 倒序；含失败的尝试。无远端目的地。保留份数按定时备份设置，删旧快照只删不再被任何保留快照引用的对象。",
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
                        "$ref": "#/components/schemas/Backup"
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
      },
      "post": {
        "operationId": "createBackup",
        "x-error-codes": [
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "ORIGIN_REJECTED",
          "BACKUP_IN_PROGRESS",
          "STORAGE_FULL",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "admin"
        ],
        "summary": "立即备份",
        "x-permission": "settings:manage",
        "description": "异步往本机备份库加一份快照（kind = MANUAL），与定时备份相同。\n内容：一致性数据库快照与必要部署配置（不含密钥），每次全量；仍需保留的对象（模型、预览、照片、未过期延时摄影）按 ID 原样复制，库中已有的跳过；最后写快照清单（版本、引用对象及其大小和哈希、主密钥指纹）。\n不含：主密钥、daemon 程序、私钥、访问码、临时文件；不访问打印机存储。备份库不加密。\n失败判定：任一必需对象缺失、读取失败或哈希不符 → status = FAILED，不写清单，该快照不可用于恢复。\n恢复仅经命令行。写审计。\n错误：409 BACKUP_IN_PROGRESS。",
        "parameters": [
          {
            "$ref": "#/components/parameters/IdempotencyKey"
          }
        ],
        "responses": {
          "202": {
            "description": "已开始；状态见 listBackups",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Backup"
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
    "/backups/{backupId}/file": {
      "get": {
        "operationId": "downloadBackup",
        "x-error-codes": [
          "NOT_FOUND",
          "STATE_CONFLICT",
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "admin"
        ],
        "summary": "导出备份快照",
        "x-permission": "settings:manage",
        "description": "把一份快照及其引用的对象打包成单个文件下载，可用于命令行恢复。不加密、不含主密钥，由管理员保管。仅 status = SUCCEEDED 可导出，否则 409 STATE_CONFLICT。每次导出写审计。",
        "parameters": [
          {
            "name": "backupId",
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
            "description": "快照导出文件（ZIP，不加密）",
            "content": {
              "application/zip": {
                "schema": {
                  "type": "string",
                  "contentMediaType": "application/zip"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
        ],
        "tags": [
          "announcements"
        ],
        "summary": "修改当前公告",
        "x-permission": "announcement:manage",
        "description": "改正文或过期时间不算新公告，关掉过的人不会重新看到；要让所有人重新看到就发布新的。已撤下或已过期返回 409 STATE_CONFLICT。记审计。",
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
          "IDEMPOTENCY_KEY_REQUIRED",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED"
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
          "NOT_FOUND",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED"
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
          "UNAUTHENTICATED"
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
          "VALIDATION_FAILED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "UNAUTHENTICATED",
          "ORIGIN_REJECTED"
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
          "UNAUTHENTICATED",
          "FORBIDDEN"
        ],
        "tags": [
          "stream"
        ],
        "summary": "实时推送（SSE）",
        "x-permission": [
          "guest",
          "authenticated"
        ],
        "description": "事件：printer.updated、order.updated、queue.changed、todo.changed、notification.created、command.updated、printer.presence、stream.opened、file.checked、snapshot.updated、resync。内容按连接权限裁剪。\ncommand.updated 仅推送给发起该命令的会话；不广播他人操作。printer.presence 仅推送给对该打印机有 printer:operate 且已登记在场的连接。",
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
        "description": "错误码，括号里是 HTTP 状态。类型决定运行日志级别和谁看到什么。\n每个接口在 x-error-codes 里列出自己可能返回的码；BAD_REQUEST、MAINTENANCE、INTERNAL 任何接口都可能返回，不逐个列出。\n客户端遇到不认识的值按 INTERNAL 处理。\n\n输入错误（只在请求摘要里）：\n- BAD_REQUEST（400）：请求格式不对、JSON 解析失败\n- VALIDATION_FAILED（422）：参数校验失败，带 errors，path 是 JSON Pointer\n- UNSUPPORTED_FILE（415）：文件类型不支持，比如不是 .gcode.3mf\n- PAYLOAD_TOO_LARGE（413）：上传超过上限，params.maxBytes 是该类上传的上限\n- CAPTCHA_REQUIRED（422）：这次请求要先过人机验证\n- IDEMPOTENCY_KEY_REQUIRED（428）：写请求没带幂等键\n- BAD_CREDENTIALS（401；改密码时 422）：用户名或密码不对\n- USERNAME_TAKEN（422）：用户名已被使用\n- BAD_PUBLIC_KEY（422）：守护进程公钥格式不对\n- PICKUP_CODE_INVALID（404）：没有这个有效的取件码\n- OTP_INVALID（422）：验证码不对或已过期；邮箱不存在也返回它，不暴露是否注册过\n- SLOT_UNKNOWN（422）：暂存格位不在布局内\n- NOT_FOUND（404）：对象不存在，或者当前用户看不到\n\n业务冲突（info）：\n- STATE_CONFLICT（409）：对象当前状态不允许这个操作，params.current 是当前状态\n- JOB_MISMATCH（409）：请求带的打印任务或运行身份和打印机当前运行的对不上\n- VERSION_CONFLICT（409）：版本号对不上，别人刚改过，params.currentVersion\n- IDEMPOTENCY_KEY_REUSED（409）：同一个幂等键带了不同的请求内容\n- IDEMPOTENCY_IN_PROGRESS（409）：同一个幂等键的上一个请求还没处理完\n- PRINTER_NOT_AVAILABLE（409）：打印机不是可用状态或已停用，不能派单，params.state、params.reasons\n- FILE_EXPIRED（410）：文件过了保留期已删除\n- MODEL_NOT_SUPPORTED（422）：提交时机型或喷嘴和开放的打印机都对不上；添加打印机时机型不受支持\n- QUEUE_LIMIT_REACHED（422）：超过排队上限，整次拒绝\n- REVISION_LIMIT_REACHED（422）：修改次数用完\n- ORDER_DISPATCHED（422）：订单已派单，不能修改或取消，要先停止\n- ORDER_STARTED（422）：订单已开始打印，不能修改或取消，params.current\n- REPRINT_NOT_ALLOWED（422）：订单不符合重打条件，比如文件已过期、已标不重打\n- SKIP_ALL_PARTS（422）：跳过后一个零件都不剩\n- RULE_VIOLATION（422）：其他违反业务规则、前端不需要单独文案的情况，detail 写明是哪条限制\n- CAMERA_LIMIT（409）：观看人数到了上限\n- ALREADY_ENROLLED（409）：守护进程已经注册过\n- KEY_CHANGED（409）：守护进程的密钥和登记的不一致\n- BED_TYPE_MISMATCH（422）：热床板类型和文件要求的不一致\n- MAPPING_BLOCKED（422）：耗材映射有拦截级的问题\n- MAPPING_REASON_REQUIRED（422）：耗材映射有警告，需要填写原因才能继续\n- PRINTER_IN_MAINTENANCE（409）：打印机有维护标记，请求没有确认维护\n- STILL_RUNNING（409）：打印机仍报告同一次运行在准备、打印或暂停，不能处置或收束\n- STATUS_UNCLEAR（409）：没有打印机当前的新鲜报告，无法判断旧运行是否结束\n- SITE_CONFIRMATION_REQUIRED（409）：打印机报告空闲，需要现场确认旧运行不会继续\n- PENDING_START_NOT_VOIDED（409）：仍有未作废的待执行开打请求\n- JOB_ALREADY_LINKED（409）：任务已经关联了订单\n- FILE_NOT_READY（409）：上传的文件还没完成解析和校验\n- QUEUE_NOT_EMPTY（409）：还有待审核或排队中的订单，不能切换排序政策\n- BACKUP_IN_PROGRESS（409）：已有备份在进行\n- FILE_REJECTED（422）：上传的文件校验没通过\n- FILE_MISMATCH（422）：任务的文件和订单当前通过的版本不一致\n- MATCH_UNCONFIRMED（422）：系统无法核对任务文件，需要确认与订单一致\n- PARTS_UNKNOWN（422）：任务的零件清单未知，不能跳过零件\n- ORDER_NOT_STORED（422）：该任务的订单还没入库，要先入库\n- SLOT_OCCUPIED（409）：暂存格位已有待取件的订单\n- LAST_LOGIN_METHOD（409）：这是账户剩下的唯一登录方式，不能解绑\n- BINDING_REQUIRED（409）：管理员要求必须绑定这个登录方式，不能解绑\n\n认证与权限：\n- UNAUTHENTICATED（401）：需要登录\n- FORBIDDEN（403）：没有权限\n- ORIGIN_REJECTED（403，warn）：来源检查没通过，可能是跨站请求\n- RATE_LIMITED（429）：请求太频繁，带 Retry-After\n- BAD_ENROLLMENT_TOKEN（401）：守护进程安装令牌无效或已用过\n\n依赖不可用（warn；申请者只看到通用提示和请求 ID）：\n- PRINTER_UNREACHABLE（409）：打印机所在的守护进程不在线，命令发不出去\n- STREAM_UNAVAILABLE（409）：拿不到实时画面，机型不支持或断流，改看抓拍\n- STORAGE_FULL（507）：存储空间不足，写不进去；响应不带路径、剩余空间等服务器细节\n- MAINTENANCE（503）：正在升级或迁移\n- PARSE_BUSY（503）：文件解析排队已满，稍后再试\n- UPSTREAM_UNAVAILABLE（502）：外部服务（短信、邮件、登录提供方）调用失败\n\n内部缺陷（error，带堆栈）：\n- INTERNAL（500）：服务端错误，只带 requestId",
        "enum": [
          "BAD_REQUEST",
          "VALIDATION_FAILED",
          "UNSUPPORTED_FILE",
          "PAYLOAD_TOO_LARGE",
          "CAPTCHA_REQUIRED",
          "IDEMPOTENCY_KEY_REQUIRED",
          "BAD_CREDENTIALS",
          "USERNAME_TAKEN",
          "BAD_PUBLIC_KEY",
          "PICKUP_CODE_INVALID",
          "OTP_INVALID",
          "SLOT_UNKNOWN",
          "NOT_FOUND",
          "STATE_CONFLICT",
          "JOB_MISMATCH",
          "VERSION_CONFLICT",
          "IDEMPOTENCY_KEY_REUSED",
          "IDEMPOTENCY_IN_PROGRESS",
          "PRINTER_NOT_AVAILABLE",
          "FILE_EXPIRED",
          "MODEL_NOT_SUPPORTED",
          "QUEUE_LIMIT_REACHED",
          "REVISION_LIMIT_REACHED",
          "ORDER_DISPATCHED",
          "ORDER_STARTED",
          "REPRINT_NOT_ALLOWED",
          "SKIP_ALL_PARTS",
          "RULE_VIOLATION",
          "CAMERA_LIMIT",
          "ALREADY_ENROLLED",
          "KEY_CHANGED",
          "BED_TYPE_MISMATCH",
          "MAPPING_BLOCKED",
          "MAPPING_REASON_REQUIRED",
          "PRINTER_IN_MAINTENANCE",
          "STILL_RUNNING",
          "STATUS_UNCLEAR",
          "SITE_CONFIRMATION_REQUIRED",
          "PENDING_START_NOT_VOIDED",
          "JOB_ALREADY_LINKED",
          "FILE_NOT_READY",
          "QUEUE_NOT_EMPTY",
          "BACKUP_IN_PROGRESS",
          "FILE_REJECTED",
          "FILE_MISMATCH",
          "MATCH_UNCONFIRMED",
          "PARTS_UNKNOWN",
          "ORDER_NOT_STORED",
          "SLOT_OCCUPIED",
          "LAST_LOGIN_METHOD",
          "BINDING_REQUIRED",
          "UNAUTHENTICATED",
          "FORBIDDEN",
          "ORIGIN_REJECTED",
          "RATE_LIMITED",
          "BAD_ENROLLMENT_TOKEN",
          "PRINTER_UNREACHABLE",
          "STREAM_UNAVAILABLE",
          "STORAGE_FULL",
          "MAINTENANCE",
          "PARSE_BUSY",
          "UPSTREAM_UNAVAILABLE",
          "INTERNAL"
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
          },
          "jobId": {
            "type": "string",
            "format": "uuid",
            "description": "打印请求（dispatchOrder、printFile）建立的任务；其他命令无此字段"
          }
        },
        "required": [
          "commandId",
          "printerId"
        ],
        "additionalProperties": false,
        "description": "命令已受理并交付 daemon；不表示设备已执行。发送结果经 command.updated 仅推送给发起会话；任务进展以固件事件为准。"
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
        "description": "订单状态。DISPATCHED = 订单有当前任务且固件未报告开始打印，含 TRANSFERRING、PREPARING。PRINTED = 待入库：固件确认完成，或结局未知时经处置确认已打印"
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
          "JUDGE",
          "SEND_FAILED"
        ],
        "description": "打印机处于异常的原因，可以同时有多个。维护不是异常原因，见 maintenance 字段。守护进程版本太老被拒绝连接时，名下打印机只是 OFFLINE，需要升级看守护进程的 needsUpgrade"
      },
      "JobSource": {
        "type": "string",
        "enum": [
          "PANEL",
          "EXTERNAL"
        ],
        "description": "PANEL：面板受理的打印请求；EXTERNAL：设备屏幕或其他软件发起、经 daemon 观察到的运行。两者生命周期相同"
      },
      "JobPhase": {
        "type": "string",
        "enum": [
          "TRANSFERRING",
          "PREPARING",
          "PRINTING",
          "PAUSED",
          "ENDED"
        ],
        "description": "任务阶段。ENDED 仅表示记录已收束；物理结束与结局以 outcome、endedAt 为准"
      },
      "JobOutcome": {
        "type": "string",
        "enum": [
          "SEND_FAILED",
          "START_FAILED",
          "STOPPED_BEFORE_START",
          "FAILED",
          "FINISHED"
        ],
        "description": "FINISHED、FAILED 仅来自固件。SEND_FAILED、STOPPED_BEFORE_START 为 daemon 可证明的技术结束，不属打印失败"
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
            "$ref": "#/components/schemas/NozzleFlow"
          },
          "material": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "STAINLESS",
              "HARDENED",
              "TUNGSTEN_CARBIDE",
              null
            ],
            "description": "喷嘴材质；读不到或切片不指定为 null"
          }
        },
        "required": [
          "extruder",
          "side",
          "diameterMm",
          "flow",
          "material"
        ],
        "additionalProperties": false
      },
      "PrintOption": {
        "type": "string",
        "enum": [
          "AUTO",
          "ON",
          "OFF"
        ],
        "description": "自动 / 打开 / 关闭；自动由打印机判断是否需要"
      },
      "PrintOptions": {
        "type": "object",
        "description": "开打前的校准选项。打印机不支持的项不能带；不带的项取系统设置里的默认值，打印机对该项没有「自动」时默认的自动按打开处理",
        "properties": {
          "bedLeveling": {
            "$ref": "#/components/schemas/PrintOption"
          },
          "flowCalibration": {
            "$ref": "#/components/schemas/PrintOption"
          },
          "nozzleOffsetCalibration": {
            "$ref": "#/components/schemas/PrintOption"
          }
        },
        "additionalProperties": false
      },
      "PrintOptionChoice": {
        "type": [
          "object",
          "null"
        ],
        "description": "打印机支持该项时给出可选值和预选值；不支持为 null，界面不显示该项",
        "properties": {
          "choices": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/PrintOption"
            }
          },
          "default": {
            "$ref": "#/components/schemas/PrintOption"
          }
        },
        "required": [
          "choices",
          "default"
        ],
        "additionalProperties": false
      },
      "NozzleFlow": {
        "type": [
          "string",
          "null"
        ],
        "enum": [
          "STANDARD",
          "HIGH",
          "TPU_HIGH",
          "E3D_HIGH",
          null
        ],
        "description": "标准 / 高流量 / TPU 高流量 / E3D 高流量；不指定为 null"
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
          },
          "presetId": {
            "type": [
              "string",
              "null"
            ],
            "description": "切片用的耗材预设 ID（拓竹 tray_info_idx，如 GFG02）"
          },
          "nozzleGroups": {
            "type": "array",
            "items": {
              "type": "integer"
            },
            "description": "切片给这个耗材分的逻辑喷嘴分组；同组耗材共用一个热端。没分组为空数组"
          },
          "requiredHrc": {
            "type": [
              "integer",
              "null"
            ],
            "description": "耗材要求的喷嘴最低硬度（HRC）；不要求为 null"
          }
        },
        "required": [
          "slot",
          "extruder",
          "material",
          "subType",
          "colour",
          "usedGrams",
          "presetId",
          "nozzleGroups",
          "requiredHrc"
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
              "STRUCTURE",
              "CONSISTENCY",
              "BOUNDS",
              "DANGEROUS"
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
          "decidedBy": {
            "description": "审核人；还没审核、或由系统处理时为 null",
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
              },
              "bypassCount": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0,
                "description": "自上次派单以来被后面的单越过的次数；无 order:dispatch 时为 null"
              }
            },
            "required": [
              "position",
              "ahead",
              "wait",
              "bypassCount"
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
          },
          "storageSlot": {
            "type": [
              "string",
              "null"
            ],
            "description": "待取件时存放的格位，如 A-2-3；其他状态为 null"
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
                "description": "当前任务的零件清单与固件确认的跳过情况；无当前任务或清单未知时为 null",
                "properties": {
                  "jobId": {
                    "type": "string",
                    "format": "uuid"
                  },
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
                  "jobId",
                  "total",
                  "skipped",
                  "canSkip"
                ],
                "additionalProperties": false
              },
              "unknownOutcome": {
                "type": [
                  "object",
                  "null"
                ],
                "x-requires": "order:dispatch",
                "description": "仅当订单为 DISPATCHED / PRINTING 且关联任务对账后无可靠结局时存在；供 resolveUnknownOrder 使用",
                "properties": {
                  "jobId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "resolvable": {
                    "type": "boolean",
                    "description": "当前是否满足处置前置条件"
                  },
                  "blockedReason": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "enum": [
                      "STILL_RUNNING",
                      "STATUS_UNCLEAR",
                      "PENDING_START_NOT_VOIDED",
                      null
                    ],
                    "description": "不满足的条件；resolvable = true 时为 null"
                  },
                  "needsSiteConfirmation": {
                    "type": "boolean",
                    "description": "打印机报告空闲；处置须 siteConfirmed = true"
                  }
                },
                "required": [
                  "jobId",
                  "resolvable",
                  "blockedReason",
                  "needsSiteConfirmation"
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
                "description": "关联本订单的全部任务（含事后关联），按 observedAt 倒序。endPhoto 订单本人可见，显示于打印节点；默认仅展开最新一项",
                "items": {
                  "$ref": "#/components/schemas/Job"
                }
              },
              "reprintBlockedReason": {
                "type": [
                  "string",
                  "null"
                ],
                "enum": [
                  "FILE_EXPIRED",
                  "DECLINED",
                  "JOB_ACTIVE",
                  null
                ],
                "description": "不能重打的原因；JOB_ACTIVE = 最近任务未 ENDED"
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
      "ColourPattern": {
        "type": "string",
        "enum": [
          "SOLID",
          "GRADIENT",
          "MULTI"
        ],
        "description": "单色 / 渐变 / 多拼色"
      },
      "Transparency": {
        "type": "string",
        "enum": [
          "NONE",
          "TRANSLUCENT",
          "TRANSPARENT"
        ],
        "description": "不透明 / 半透明 / 完全透明"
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
            ],
            "description": "#RRGGBB；多色料卷为第一个颜色"
          },
          "colours": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "description": "全部颜色（#RRGGBB，按顺序）；空料位为空数组"
          },
          "pattern": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/ColourPattern"
              },
              {
                "type": "null"
              }
            ]
          },
          "transparency": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/Transparency"
              },
              {
                "type": "null"
              }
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
            },
            "description": "这个料位能送到的挤出机，按所在单元的挤出机绑定和耗材变轨器算；读不到绑定为空数组，映射当作够不着"
          },
          "active": {
            "type": "boolean",
            "description": "打印机报告正在从这个料位送料"
          },
          "typeId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid",
            "description": "按品牌、材料、子类型匹配到的耗材型号；对不上为 null"
          },
          "colourName": {
            "type": [
              "string",
              "null"
            ],
            "description": "按型号色卡取的色名（当前语言）：先比打印机报的厂商色号，再比颜色值；对不上为 null，显示为自定义色"
          },
          "presetId": {
            "type": [
              "string",
              "null"
            ],
            "description": "打印机报的耗材预设 ID（拓竹 tray_info_idx）"
          },
          "settingId": {
            "type": [
              "string",
              "null"
            ],
            "description": "打印机报的具体耗材设置 ID（拓竹 setting_id）"
          },
          "runout": {
            "type": "boolean",
            "description": "打印机报告这个料位断料或为空"
          }
        },
        "required": [
          "unit",
          "slot",
          "label",
          "colours",
          "pattern",
          "transparency",
          "remainingGrams",
          "gramsUnconfirmed",
          "rfid",
          "serial",
          "extruders",
          "active",
          "runout",
          "typeId",
          "colourName",
          "presetId",
          "settingId"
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
              "TYPE",
              "NOZZLE",
              "HARDNESS",
              "BLACKLIST",
              "SUB_TYPE",
              "COLOUR",
              "REMAINING"
            ]
          },
          "result": {
            "type": "string",
            "enum": [
              "OK",
              "NOTICE",
              "WARN",
              "BLOCK"
            ]
          },
          "deltaE": {
            "type": [
              "number",
              "null"
            ],
            "description": "COLOUR 的色差（ΔE2000）"
          },
          "params": {
            "type": "object",
            "additionalProperties": true,
            "description": "提示需要的数，如 REMAINING 的 leftGrams、needGrams，BLACKLIST 的 code"
          }
        },
        "required": [
          "rule",
          "result"
        ],
        "additionalProperties": false,
        "description": "BLOCK 不能派，没有放行；WARN 要填原因，默认申请者可见；NOTICE 只提示，不用填原因"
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
          "hotend": {
            "type": [
              "string",
              "null"
            ],
            "description": "热端（HotendSlot.label）；只在带 AB 热端挂架的机型上填，默认取打印机的热端方案，可逐个耗材改"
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
            "type": [
              "string",
              "null"
            ],
            "format": "uuid",
            "description": "按订单查询时有值"
          },
          "fileId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid",
            "description": "按上传文件查询时有值"
          },
          "plate": {
            "type": "integer",
            "minimum": 1,
            "description": "盘序号"
          },
          "maintenance": {
            "type": "boolean",
            "description": "打印机在维护中；dispatchOrder、printFile 须 maintenanceConfirmed = true"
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
          "hotends": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/HotendSlot"
            },
            "description": "热端挂架和工具头；只有带 AB 热端挂架的机型有，其他为空数组"
          },
          "filamentSwitch": {
            "type": "object",
            "properties": {
              "installed": {
                "type": "boolean"
              },
              "ready": {
                "type": "boolean",
                "description": "装了且每个单元都读到了接法"
              }
            },
            "required": [
              "installed",
              "ready"
            ],
            "additionalProperties": false,
            "description": "耗材变轨器"
          },
          "hotendRack": {
            "type": [
              "object",
              "null"
            ],
            "description": "AB 热端挂架的状态；没有挂架的机型为 null。读取中、移动中或出错时不能派",
            "properties": {
              "status": {
                "type": "string",
                "enum": [
                  "IDLE",
                  "READING",
                  "MOVING",
                  "ERROR"
                ]
              },
              "reading": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "读取热端信息的进度，READING 时有值",
                "properties": {
                  "current": {
                    "type": "integer",
                    "minimum": 1,
                    "description": "正在读第几个"
                  },
                  "total": {
                    "type": "integer",
                    "minimum": 1
                  }
                },
                "required": [
                  "current",
                  "total"
                ],
                "additionalProperties": false
              },
              "calibrated": {
                "type": "boolean",
                "description": "挂架已完成初始化"
              }
            },
            "required": [
              "status",
              "reading",
              "calibrated"
            ],
            "additionalProperties": false
          },
          "hotendPlan": {
            "type": [
              "object",
              "null"
            ],
            "description": "打印机给的热端方案（经 daemon 查 get_auto_nozzle_mapping）；没有 AB 热端挂架的机型为 null。PENDING 时稍后再取",
            "properties": {
              "status": {
                "type": "string",
                "enum": [
                  "PENDING",
                  "READY",
                  "FAILED"
                ]
              },
              "error": {
                "type": [
                  "string",
                  "null"
                ],
                "description": "FAILED 时打印机返回的原因，原样"
              },
              "groups": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "group": {
                      "type": "integer",
                      "description": "切片的逻辑喷嘴分组"
                    },
                    "extruder": {
                      "type": "integer"
                    },
                    "diameterMm": {
                      "type": "number"
                    },
                    "flow": {
                      "$ref": "#/components/schemas/NozzleFlow"
                    },
                    "sliceSlots": {
                      "type": "array",
                      "items": {
                        "type": "integer"
                      }
                    },
                    "hotend": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "打印机给的热端（HotendSlot.label）"
                    }
                  },
                  "required": [
                    "group",
                    "extruder",
                    "diameterMm",
                    "flow",
                    "sliceSlots",
                    "hotend"
                  ],
                  "additionalProperties": false
                }
              },
              "flush": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "估算废料用：切片的换料顺序（耗材槽）和各挤出机的冲刷量矩阵（mm³，已乘冲刷倍率，volumes[挤出机][从槽][到槽]）",
                "properties": {
                  "sequence": {
                    "type": "array",
                    "items": {
                      "type": "integer"
                    }
                  },
                  "volumes": {
                    "type": "array",
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "array",
                        "items": {
                          "type": "number"
                        }
                      }
                    }
                  }
                },
                "required": [
                  "sequence",
                  "volumes"
                ],
                "additionalProperties": false
              },
              "baseGrams": {
                "type": [
                  "number",
                  "null"
                ],
                "description": "打印机方案的估算废料克数"
              }
            },
            "required": [
              "status",
              "error",
              "groups",
              "flush",
              "baseGrams"
            ],
            "additionalProperties": false
          },
          "notices": {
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
            "description": "不针对某个耗材的提醒，只提示，如热端方案多出的废料"
          },
          "printOptions": {
            "type": "object",
            "description": "这台打印机支持的校准选项；预选值取系统设置里的默认值",
            "properties": {
              "bedLeveling": {
                "$ref": "#/components/schemas/PrintOptionChoice"
              },
              "flowCalibration": {
                "$ref": "#/components/schemas/PrintOptionChoice"
              },
              "nozzleOffsetCalibration": {
                "$ref": "#/components/schemas/PrintOptionChoice"
              }
            },
            "required": [
              "bedLeveling",
              "flowCalibration",
              "nozzleOffsetCalibration"
            ],
            "additionalProperties": false
          },
          "mappingRules": {
            "type": "object",
            "description": "当前映射设置，供人工改映射后在前端重新校验；以受理时服务端校验为准",
            "properties": {
              "subTypeMismatch": {
                "type": "string",
                "enum": [
                  "BLOCK",
                  "WARN",
                  "IGNORE"
                ]
              },
              "sameColourDeltaE": {
                "type": "number",
                "description": "色差不超过它算一致（ΔE2000）"
              },
              "similarColourDeltaE": {
                "type": "number",
                "description": "色差不超过它算相近（ΔE2000）"
              },
              "mismatchReasons": {
                "type": "array",
                "items": {
                  "type": "string"
                },
                "description": "有警告时可选的原因"
              }
            },
            "required": [
              "subTypeMismatch",
              "sameColourDeltaE",
              "similarColourDeltaE",
              "mismatchReasons"
            ],
            "additionalProperties": false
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
          "fileId",
          "plate",
          "maintenance",
          "feasible",
          "blockers",
          "bedType",
          "trays",
          "hotends",
          "hotendRack",
          "filamentSwitch",
          "hotendPlan",
          "notices",
          "printOptions",
          "mappingRules",
          "proposal",
          "safety",
          "bypasses"
        ]
      },
      "HotendSlot": {
        "type": "object",
        "properties": {
          "label": {
            "type": "string",
            "description": "挂架位号（如 1–6）或工具头（如 L、R）"
          },
          "place": {
            "type": "string",
            "enum": [
              "RACK",
              "TOOLHEAD"
            ]
          },
          "extruder": {
            "type": "integer",
            "minimum": 1,
            "description": "能装到哪个挤出机"
          },
          "hotend": {
            "type": [
              "object",
              "null"
            ],
            "description": "空位为 null",
            "properties": {
              "diameterMm": {
                "type": "number"
              },
              "flow": {
                "$ref": "#/components/schemas/NozzleFlow"
              },
              "material": {
                "type": [
                  "string",
                  "null"
                ],
                "enum": [
                  "STAINLESS",
                  "HARDENED",
                  "TUNGSTEN_CARBIDE",
                  null
                ]
              },
              "wear": {
                "type": [
                  "number",
                  "null"
                ],
                "description": "磨损程度，打印机原样上报"
              },
              "reliable": {
                "type": "boolean",
                "description": "打印机报这个热端的信息可靠"
              },
              "residue": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "热端里残留的耗材（工具头上没退料的也按残留算）；没有或读不到为 null。不关联料位",
                "properties": {
                  "presetId": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "description": "耗材预设 ID"
                  },
                  "colour": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "description": "#RRGGBB"
                  }
                },
                "required": [
                  "presetId",
                  "colour"
                ],
                "additionalProperties": false
              }
            },
            "required": [
              "diameterMm",
              "flow",
              "material",
              "wear",
              "reliable",
              "residue"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "label",
          "place",
          "extruder",
          "hotend"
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
              "FATAL",
              "ERROR",
              "WARNING",
              "INFO"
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
      "ControlState": {
        "type": "object",
        "description": "设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的为 null",
        "properties": {
          "light": {
            "type": [
              "boolean",
              "null"
            ],
            "description": "腔体灯是否开着"
          },
          "speed": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "SILENT",
              "STANDARD",
              "SPORT",
              "LUDICROUS",
              null
            ],
            "description": "打印速度档位"
          },
          "fans": {
            "type": "object",
            "description": "风扇转速，百分比",
            "properties": {
              "part": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0,
                "maximum": 100,
                "description": "部件冷却风扇"
              },
              "aux": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0,
                "maximum": 100,
                "description": "辅助风扇"
              },
              "chamber": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0,
                "maximum": 100,
                "description": "机箱风扇"
              }
            },
            "required": [
              "part",
              "aux",
              "chamber"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "light",
          "speed",
          "fans"
        ],
        "additionalProperties": false
      },
      "AmsUnit": {
        "type": "object",
        "properties": {
          "unit": {
            "type": "integer",
            "minimum": 0,
            "description": "AMS 编号，和料位的 unit 一致"
          },
          "kind": {
            "type": "string",
            "description": "单元型号，如 AMS、AMS_2_PRO、AMS_HT、AMS_LITE；原样透传"
          },
          "extruders": {
            "type": "array",
            "items": {
              "type": "integer"
            },
            "description": "这个单元能送到的挤出机（按 info 和耗材变轨器）；读不到为空数组"
          },
          "humidityPercent": {
            "type": [
              "integer",
              "null"
            ],
            "minimum": 0,
            "maximum": 100
          },
          "temperatureC": {
            "type": [
              "number",
              "null"
            ]
          },
          "drying": {
            "type": [
              "object",
              "null"
            ],
            "description": "正在烘干时存在",
            "properties": {
              "targetC": {
                "type": "number"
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
              "targetC",
              "remainingSeconds"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "unit",
          "kind",
          "extruders",
          "humidityPercent",
          "temperatureC",
          "drying"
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
              "LIGHT",
              "TEMPERATURE",
              "FAN",
              "SPEED",
              "PAUSE",
              "RESUME",
              "DRY",
              "TRAY"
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
          "maintenance": {
            "type": [
              "object",
              "null"
            ],
            "description": "维护标记，独立于状态与异常原因；null = 未设置",
            "properties": {
              "since": {
                "type": "string",
                "format": "date-time"
              },
              "by": {
                "x-requires": "printer:operate",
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
                "type": "string",
                "x-requires": "printer:operate"
              }
            },
            "required": [
              "since"
            ],
            "additionalProperties": false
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
            "description": "当前任务；CLEARING_REQUIRED 时为待清板任务",
            "properties": {
              "jobId": {
                "type": "string",
                "format": "uuid",
                "description": "停止、清板时用作 expectedJobId"
              },
              "source": {
                "$ref": "#/components/schemas/JobSource"
              },
              "runIdentity": {
                "type": [
                  "string",
                  "null"
                ],
                "x-requires": "printer:operate",
                "description": "运行标识，停止时用作 expectedRunIdentity；尚未观察到运行时为 null"
              },
              "orderId": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "uuid",
                "description": "未关联订单时为 null"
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
                "description": "x-requires: overview:filename:view（访客按「访客可看打印中的文件名」设置）。已关联订单：申请者上传时的原文件名，不是打印机上的 pr-<jobRef 后 12 位> 文件名。未关联订单（含 EXTERNAL）：仅 order:view:any 可见"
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
              "phase": {
                "$ref": "#/components/schemas/JobPhase"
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
              },
              "outcome": {
                "oneOf": [
                  {
                    "$ref": "#/components/schemas/JobOutcome"
                  },
                  {
                    "type": "null"
                  }
                ]
              }
            },
            "required": [
              "jobId",
              "source",
              "orderId",
              "orderNumber",
              "owner",
              "phase",
              "percent",
              "remainingSeconds",
              "outcome"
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
                  "VIDEO",
                  "JPEG_FRAMES",
                  "NONE"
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
          "activeErrors": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/ActiveError"
            },
            "description": "打印机当前报告的待处理报错，原样透传"
          },
          "lastReportAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "最近一次收到打印机报告的时间；离线时显示，也用于判断报告新鲜度"
          },
          "busy": {
            "type": [
              "object",
              "null"
            ],
            "description": "打印机连着但暂时不能接单（如固件升级中）；不改变 state，只用于显示，派单时这台打印机不可选。null = 不忙",
            "properties": {
              "reason": {
                "type": [
                  "string",
                  "null"
                ],
                "enum": [
                  "FIRMWARE_UPGRADING",
                  null
                ],
                "description": "具体原因；打印机没报具体原因时为 null，界面显示「打印机忙」"
              }
            },
            "required": [
              "reason"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "id",
          "name",
          "state",
          "stateSince",
          "maintenance",
          "starred",
          "openToApplicants",
          "camera",
          "openable",
          "nozzles",
          "trays",
          "activeErrors",
          "lastReportAt",
          "busy"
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
              "firmware": {
                "type": [
                  "string",
                  "null"
                ],
                "description": "打印机上报的固件版本；没报过时为 null"
              },
              "note": {
                "type": [
                  "string",
                  "null"
                ],
                "description": "工作人员写的备注"
              },
              "createdAt": {
                "type": "string",
                "format": "date-time",
                "description": "添加时间"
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
                        "INTERNAL",
                        "SD",
                        "USB"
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
                    },
                    "jobTarget": {
                      "type": "boolean",
                      "description": "下发的打印文件写到这个介质；这些介质都不在位时不能派单给这台打印机"
                    }
                  },
                  "required": [
                    "medium",
                    "present",
                    "writable",
                    "freeBytes",
                    "jobTarget"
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
                      "description": "解除时填写的原因"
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
              "controls": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/ControlSpec"
                }
              },
              "controlState": {
                "$ref": "#/components/schemas/ControlState"
              },
              "amsUnits": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/AmsUnit"
                },
                "description": "接着的 AMS 单元；外挂料不在其中"
              },
              "accessCodeSetAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "访问码最近一次交给 daemon 并确认的时间；访问码本身面板不存、永远不返回"
              },
              "version": {
                "type": "integer"
              }
            },
            "required": [
              "brand",
              "serial",
              "host",
              "daemon",
              "firmware",
              "note",
              "createdAt",
              "storage",
              "attention",
              "controls",
              "controlState",
              "amsUnits",
              "accessCodeSetAt",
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
          "modelName": {
            "type": [
              "string",
              "null"
            ]
          },
          "name": {
            "type": [
              "string",
              "null"
            ],
            "description": "打印机广播的名字"
          },
          "supported": {
            "type": "boolean",
            "description": "机型在适配器数据文件和守护进程本地覆盖文件里都找不到时为 false；界面置灰，标「不支持的机型」，createPrinter 返回 422 MODEL_NOT_SUPPORTED"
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
              "daemonName": {
                "type": "string"
              },
              "printerId": {
                "type": "string",
                "format": "uuid"
              },
              "printerName": {
                "type": "string"
              }
            },
            "required": [
              "daemonId",
              "daemonName",
              "printerId",
              "printerName"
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
              },
              "daemonName": {
                "type": "string",
                "description": "原守护进程的名字"
              },
              "note": {
                "type": [
                  "string",
                  "null"
                ]
              }
            },
            "required": [
              "printerId",
              "name",
              "daemonName",
              "note"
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
      "Job": {
        "type": "object",
        "description": "任务：一次单盘执行，所有 source 共用。受理打印请求或观察到外部运行时建立；包含本次文件传输；重打建立新任务。未知的订单、版本、文件、操作者、物理时间为 null",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "source": {
            "$ref": "#/components/schemas/JobSource"
          },
          "printer": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string",
                "format": "uuid"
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
          "runIdentity": {
            "type": [
              "string",
              "null"
            ],
            "x-requires": "printer:operate",
            "description": "运行标识；尚未观察到运行时为 null"
          },
          "order": {
            "type": [
              "object",
              "null"
            ],
            "description": "关联订单；未关联时为 null",
            "properties": {
              "id": {
                "type": "string",
                "format": "uuid"
              },
              "number": {
                "type": "integer"
              },
              "owner": {
                "$ref": "#/components/schemas/Person"
              },
              "versionN": {
                "type": "integer",
                "minimum": 1
              }
            },
            "required": [
              "id",
              "number",
              "owner",
              "versionN"
            ],
            "additionalProperties": false
          },
          "attempt": {
            "type": [
              "integer",
              "null"
            ],
            "minimum": 1,
            "description": "关联订单的第 N 次执行；未关联时为 null"
          },
          "fileName": {
            "type": [
              "string",
              "null"
            ],
            "description": "已关联订单：申请者原文件名。未关联订单：仅 printer:operate 可见。未知时为 null"
          },
          "plateIndex": {
            "type": [
              "integer",
              "null"
            ],
            "minimum": 1
          },
          "phase": {
            "$ref": "#/components/schemas/JobPhase"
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
            ]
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
          "outcome": {
            "oneOf": [
              {
                "$ref": "#/components/schemas/JobOutcome"
              },
              {
                "type": "null"
              }
            ]
          },
          "failReason": {
            "type": [
              "string",
              "null"
            ],
            "description": "固件或技术失败原因原文、停止原因；不含人工判定"
          },
          "observedAt": {
            "type": "string",
            "format": "date-time",
            "description": "任务建立时间（面板受理，或首次观察到外部运行）"
          },
          "dispatchedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "面板受理时间；EXTERNAL 为 null"
          },
          "dispatchedBy": {
            "x-requires": "printer:operate",
            "oneOf": [
              {
                "$ref": "#/components/schemas/Person"
              },
              {
                "type": "null"
              }
            ]
          },
          "printOptions": {
            "x-requires": "printer:operate",
            "description": "面板开打时发给打印机的校准选项（含按默认值补上的项）；外部任务为 null",
            "oneOf": [
              {
                "$ref": "#/components/schemas/PrintOptions"
              },
              {
                "type": "null"
              }
            ]
          },
          "timelapse": {
            "type": [
              "boolean",
              "null"
            ],
            "x-requires": "printer:operate",
            "description": "面板开打时是否开启延时摄影；外部任务为 null"
          },
          "startedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "固件确认的开打时间；未知为 null"
          },
          "endedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "固件确认的结束时间；未知为 null（含经收束的未知任务）"
          },
          "lastProgress": {
            "type": [
              "object",
              "null"
            ],
            "description": "打印机最近一次上报的本任务进度；固件确认结束后保留结束前最后一次。未收到进度时为 null。不表示任务仍在运行",
            "properties": {
              "percent": {
                "type": "integer",
                "minimum": 0,
                "maximum": 100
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
              "reportedAt": {
                "type": "string",
                "format": "date-time"
              }
            },
            "required": [
              "percent",
              "layer",
              "totalLayers",
              "reportedAt"
            ],
            "additionalProperties": false
          },
          "closure": {
            "type": [
              "object",
              "null"
            ],
            "x-requires": "printer:operate",
            "description": "收束记录。技术结束或确认运行不会继续时存在；不表示打印成功或失败",
            "properties": {
              "at": {
                "type": "string",
                "format": "date-time"
              },
              "reason": {
                "type": "string",
                "enum": [
                  "TECHNICAL_END",
                  "NO_LONGER_CURRENT"
                ]
              }
            },
            "required": [
              "at",
              "reason"
            ],
            "additionalProperties": false
          },
          "link": {
            "type": [
              "object",
              "null"
            ],
            "x-requires": "printer:operate",
            "description": "事后关联记录；受理时已关联订单的任务为 null",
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
              "basis": {
                "type": "string",
                "enum": [
                  "VERIFIED",
                  "OPERATOR_CONFIRMED"
                ],
                "description": "VERIFIED：系统核对文件一致；OPERATOR_CONFIRMED：内容未知，经操作员确认"
              }
            },
            "required": [
              "at",
              "by",
              "basis"
            ],
            "additionalProperties": false
          },
          "parts": {
            "type": [
              "array",
              "null"
            ],
            "items": {
              "$ref": "#/components/schemas/Part"
            },
            "description": "本次输入的零件清单；未知为 null"
          },
          "skippedParts": {
            "type": [
              "array",
              "null"
            ],
            "items": {
              "type": "integer"
            },
            "description": "固件确认已跳过的零件。未知为 null；已知且无跳过为空数组。与任务结果无关"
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
          },
          "input": {
            "type": [
              "object",
              "null"
            ],
            "description": "本次输入的切片信息快照，不随订单当前版本变化。外部任务等未知时为 null；旧服务端可能不返回",
            "properties": {
              "thumbnailUrl": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "uri",
                "description": "盘预览图"
              },
              "printSeconds": {
                "type": [
                  "integer",
                  "null"
                ],
                "minimum": 0,
                "description": "切片预计用时"
              },
              "weightGrams": {
                "type": [
                  "number",
                  "null"
                ],
                "description": "切片预估总克数"
              },
              "filaments": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/SliceFilament"
                },
                "description": "切片里本盘用到的耗材和预估克数"
              },
              "fileExpired": {
                "type": "boolean",
                "description": "文件已按保留天数清理，不能再下载"
              }
            },
            "required": [
              "thumbnailUrl",
              "printSeconds",
              "weightGrams",
              "filaments",
              "fileExpired"
            ],
            "additionalProperties": false
          },
          "mapping": {
            "type": [
              "array",
              "null"
            ],
            "x-requires": "printer:operate",
            "items": {
              "$ref": "#/components/schemas/MappingEntry"
            },
            "description": "面板开打时的切片耗材到料位映射；外部任务为 null；旧服务端可能不返回"
          }
        },
        "required": [
          "id",
          "source",
          "printer",
          "order",
          "attempt",
          "fileName",
          "plateIndex",
          "phase",
          "pausedFrom",
          "pauseReason",
          "outcome",
          "failReason",
          "observedAt",
          "dispatchedAt",
          "startedAt",
          "endedAt",
          "lastProgress",
          "parts",
          "skippedParts",
          "endPhoto"
        ],
        "additionalProperties": false
      },
      "TestResult": {
        "type": "object",
        "description": "外部服务测试结果",
        "properties": {
          "ok": {
            "type": "boolean"
          },
          "detail": {
            "type": [
              "string",
              "null"
            ],
            "description": "失败时的原因"
          }
        },
        "required": [
          "ok",
          "detail"
        ],
        "additionalProperties": false
      },
      "Backup": {
        "type": "object",
        "description": "本机备份库中的一份快照",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "kind": {
            "type": "string",
            "enum": [
              "MANUAL",
              "SCHEDULED",
              "PRE_MIGRATION"
            ]
          },
          "status": {
            "type": "string",
            "enum": [
              "RUNNING",
              "SUCCEEDED",
              "FAILED"
            ]
          },
          "startedAt": {
            "type": "string",
            "format": "date-time"
          },
          "finishedAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time"
          },
          "snapshotAt": {
            "type": [
              "string",
              "null"
            ],
            "format": "date-time",
            "description": "数据库快照时刻；恢复后数据截至此刻"
          },
          "addedBytes": {
            "type": [
              "integer",
              "null"
            ],
            "description": "本次写入备份库的新增大小（数据库快照、配置与库中原先没有的对象）；未完成时为 null"
          },
          "failedObjects": {
            "type": [
              "integer",
              "null"
            ],
            "description": "读取失败或哈希不符的对象数；未失败或非对象原因失败时为 null"
          },
          "errorCode": {
            "type": [
              "string",
              "null"
            ],
            "enum": [
              "STORAGE_FULL",
              "OBJECTS_UNREADABLE",
              "INTERNAL",
              null
            ],
            "description": "失败原因分类；STORAGE_FULL 备份目录写不进去，OBJECTS_UNREADABLE 有对象缺失、读取失败或哈希不符"
          },
          "error": {
            "type": [
              "string",
              "null"
            ],
            "description": "失败时的完整原因，只给管理员"
          },
          "createdBy": {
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
          "id",
          "kind",
          "status",
          "startedAt",
          "finishedAt",
          "snapshotAt",
          "addedBytes",
          "failedObjects",
          "errorCode",
          "error",
          "createdBy"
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
              "wait": {
                "type": [
                  "object",
                  "null"
                ],
                "description": "新提交订单的预计等待区间；关闭「向用户显示预计等待时间」或资料不足无法估计时为 null",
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
              "pendingReview": {
                "type": "integer",
                "description": "x-requires: order:review"
              },
              "pendingReviewSince": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "x-requires: order:review。等得最久的一单进入待审核的时间；没有待审核时为 null"
              },
              "pendingRevisions": {
                "type": "integer",
                "description": "x-requires: order:review。待审核里属于修改文件的单数"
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
              "waiting",
              "wait"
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
      "FilamentType": {
        "type": "object",
        "description": "耗材型号：品牌、材料、子类型、喷嘴温度范围和色卡。颜色是目录行和料位各自的属性，色卡只给颜色起名",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "brand": {
            "type": [
              "string",
              "null"
            ],
            "description": "品牌，如 Bambu；null = 通用"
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
          "nozzleTempMin": {
            "type": [
              "integer",
              "null"
            ],
            "description": "喷嘴温度下限，℃；未知为 null"
          },
          "nozzleTempMax": {
            "type": [
              "integer",
              "null"
            ],
            "description": "喷嘴温度上限，℃；未知为 null"
          },
          "support": {
            "type": "boolean",
            "description": "支撑专用耗材。派单映射不检查（用哪卷料由切片决定）"
          },
          "pairsWith": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "description": "支撑耗材适配的主体材料，如 [PLA, PETG]；非支撑耗材为空。派单映射不检查"
          },
          "colours": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/FilamentColour"
            },
            "description": "色卡：这个系列出的颜色；通用型号一般为空"
          },
          "origin": {
            "type": "string",
            "enum": [
              "MANUAL",
              "PRINTER",
              "BUILTIN"
            ],
            "description": "手动添加 / 打印机换料时自动加入 / 随版本内置。内置型号的色卡随版本更新，不能手动改"
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "brand",
          "material",
          "subType",
          "nozzleTempMin",
          "nozzleTempMax",
          "support",
          "pairsWith",
          "colours",
          "origin",
          "version"
        ],
        "additionalProperties": false
      },
      "FilamentColour": {
        "type": "object",
        "properties": {
          "colour": {
            "type": "string",
            "pattern": "^#[0-9A-F]{6}$",
            "description": "主色，多色为第一个颜色；按它匹配颜色值"
          },
          "colours": {
            "type": "array",
            "minItems": 1,
            "items": {
              "type": "string",
              "pattern": "^#[0-9A-F]{6}$"
            },
            "description": "全部颜色，单色就一个；渐变、多拼色按顺序"
          },
          "pattern": {
            "$ref": "#/components/schemas/ColourPattern"
          },
          "transparency": {
            "$ref": "#/components/schemas/Transparency"
          },
          "names": {
            "type": "object",
            "additionalProperties": {
              "type": "string",
              "minLength": 1,
              "maxLength": 40
            },
            "minProperties": 1,
            "description": "按语言的色名，如 {\"zh-CN\": \"湖蓝\", \"en\": \"Lake Blue\"}；当前语言没有时取任一"
          },
          "code": {
            "type": [
              "string",
              "null"
            ],
            "maxLength": 40,
            "description": "厂商色号，与打印机上报的料位色号同格式（如拓竹「A01-K1」）"
          }
        },
        "required": [
          "colour",
          "colours",
          "pattern",
          "transparency",
          "names",
          "code"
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
          "type": {
            "$ref": "#/components/schemas/FilamentType"
          },
          "colour": {
            "type": "string",
            "description": "#RRGGBB"
          },
          "colourName": {
            "type": [
              "string",
              "null"
            ],
            "description": "色名，只用于显示；没填时按型号色卡取（当前语言）"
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
          "type",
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
      "PrinterModel": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "description": "适配器报的机型 ID"
          },
          "name": {
            "type": "string"
          },
          "brand": {
            "type": "string"
          },
          "printers": {
            "type": "integer",
            "minimum": 1,
            "description": "这个机型的打印机台数，含停用的"
          },
          "nozzleDiameters": {
            "type": "array",
            "items": {
              "type": "number"
            },
            "description": "这些打印机装着的喷嘴口径，去重升序"
          },
          "bedTypeOptions": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "description": "适配器声明这个机型能装的板型，取切片里的板型名"
          },
          "bedTypes": {
            "type": "array",
            "items": {
              "type": "string"
            },
            "description": "本场能用的板型，是 bedTypeOptions 的子集"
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
          "name",
          "brand",
          "printers",
          "nozzleDiameters",
          "bedTypeOptions",
          "bedTypes",
          "note",
          "version"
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
              "UNKNOWN_OUTCOME",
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
          "orderNumber": {
            "type": [
              "integer",
              "null"
            ],
            "description": "订单号，界面上显示成 #0027；与订单无关时为 null"
          },
          "printerId": {
            "type": [
              "string",
              "null"
            ],
            "format": "uuid"
          },
          "printerName": {
            "type": [
              "string",
              "null"
            ],
            "description": "与打印机无关时为 null"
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
          "orderNumber",
          "printerId",
          "printerName",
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
                },
                "iconUrl": {
                  "type": [
                    "string",
                    "null"
                  ],
                  "format": "uri",
                  "description": "提供方图标；未设置时为 null"
                }
              },
              "required": [
                "id",
                "displayName",
                "iconUrl"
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
          "latencyMs": {
            "type": [
              "integer",
              "null"
            ],
            "minimum": 0,
            "description": "面板到守护进程最近一次心跳的往返延迟（毫秒），只在内存里，不存历史；不在线或还没测到为 null"
          },
          "keyFingerprint": {
            "type": [
              "string",
              "null"
            ],
            "pattern": "^[0-9a-f]{64}$",
            "description": "公钥（SPKI DER）的 SHA-256，64 位小写十六进制，和守护进程注册时打印的一致；更换密钥后、新安装命令跑完前为 null"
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
            "type": "boolean",
            "description": "最近一次连接因协议版本太老被拒绝；名下打印机只算离线，不另挂异常原因。升级后重新连上即为 false"
          },
          "adapters": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "brand": {
                  "type": "string"
                },
                "version": {
                  "type": "string"
                }
              },
              "required": [
                "brand",
                "version"
              ],
              "additionalProperties": false
            },
            "description": "最近一次连上时报的适配器；从没连上过为空"
          },
          "version": {
            "type": "integer"
          }
        },
        "required": [
          "id",
          "name",
          "online",
          "adapters",
          "daemonVersion",
          "protocolVersion",
          "platform",
          "lastSeenAt",
          "connectedIp",
          "latencyMs",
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
            "description": "在守护进程所在电脑上执行的安装命令，内含一次性令牌；只在创建时返回。令牌以 pre_ 开头，便于在日志、聊天记录里扫描泄漏"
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
          "TEXT",
          "TEXTAREA",
          "SINGLE",
          "MULTI",
          "NUMBER"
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
                },
                "updatedAt": {
                  "type": [
                    "string",
                    "null"
                  ],
                  "format": "date-time",
                  "description": "经接口最近一次替换的时间；未设置或 fromEnv = true 时为 null"
                },
                "hint": {
                  "type": [
                    "string",
                    "null"
                  ],
                  "description": "密钥末 4 位，用于辨认；未设置、fromEnv = true 或密钥短于 12 位时为 null"
                }
              },
              "required": [
                "set",
                "fromEnv",
                "updatedAt",
                "hint"
              ],
              "additionalProperties": false
            }
          },
          "info": {
            "type": "object",
            "additionalProperties": true,
            "description": "只读信息，不能通过接口修改，如存储后端的提供商、Endpoint、Bucket，外部登录的回调地址"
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
          "siteIconUrl": {
            "type": [
              "string",
              "null"
            ],
            "format": "uri",
            "description": "站点图标；未设置时为 null，界面用默认图标"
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
          },
          "uploadLimits": {
            "type": "object",
            "description": "上传大小上限，由部署配置提供。前端按此值在上传前拦截；服务端超限返回 413 PAYLOAD_TOO_LARGE，params.maxBytes 为对应上限",
            "properties": {
              "modelFileBytes": {
                "type": "integer",
                "minimum": 1,
                "description": ".gcode.3mf 文件（uploadFile）"
              },
              "imageBytes": {
                "type": "integer",
                "minimum": 1,
                "description": "图片（头像、入库照片、设置用图片）"
              }
            },
            "required": [
              "modelFileBytes",
              "imageBytes"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "orgName",
          "siteIconUrl",
          "timezone",
          "defaultLocale",
          "overviewPublic",
          "guestStream",
          "uploadLimits"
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
                "iconUrl": {
                  "type": [
                    "string",
                    "null"
                  ],
                  "format": "uri",
                  "description": "提供方图标；未设置时为 null"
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
                "iconUrl",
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
      "JobId": {
        "name": "jobId",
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

// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/** 整份接口契约，运行时校验请求用。体积大，只给服务端引用。 */
export const openapiDocument: Record<string, unknown> = {
  "openapi": "3.1.0",
  "info": {
    "title": "PlateRelay API",
    "version": "1.0.0-draft",
    "description": "接口契约，设计先行、手写，是接口的唯一来源。服务端的请求校验和前端客户端都从这里生成。\n\n- `x-permission`：调用这个接口需要的权限节点，或 public / guest / authenticated。数组表示满足任意一个；`order:submit` 出现在需要\"本人\"的操作上时，服务端还会检查订单所有者。\n- `x-requires`：字段级权限裁剪，没权限时字段不出现。",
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
        "tags": [
          "files"
        ],
        "summary": "上传 .gcode.3mf",
        "x-permission": "order:submit",
        "description": "返回时校验通常还没完成，等 file.checked 推送或轮询。大小上限见 getPublicSettings 的 uploadLimits.modelFileBytes，超限返回 413 payload_too_large。这个人手上没提交的文件达到设置的个数（默认从第 3 个起；校验被拒的和已提交的不算）时要带 captcha（先调 issueCaptcha），没带返回 422 captcha_required，和登录一样。没提交的文件过了设置的保留时间（默认 2 小时）自动删除，没有删除接口。",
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
        "tags": [
          "orders"
        ],
        "summary": "重打",
        "x-permission": "order:reprint",
        "description": "订单 FAILED / PRINTED → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间。下次打印建立新任务；原任务不变。不检查提交上限；不变更打印机清板状态。\n前置条件：订单最近一个任务为 ENDED；PRINTED 订单未入库；文件未过期；订单未标记不重打。\n错误：409 state_conflict（任务未 ENDED）；410 file_expired；422 reprint_not_allowed（params.reason = DECLINED，与申请者账户状态无关）。",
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
        "tags": [
          "orders"
        ],
        "summary": "不重打，请申请者重新提交",
        "x-permission": "order:reprint",
        "description": "只用于申请者模型本身的问题。订单仍是失败，记下不重打，重打按钮隐藏，移出操作员待办，通知申请者并带原因。时间线记 reprint.declined，挂在打印节点下，原因默认申请者可见。已经标过返回 409 state_conflict。",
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
        "tags": [
          "orders"
        ],
        "summary": "撤销不重打",
        "x-permission": "order:reprint:restore",
        "description": "只有管理员。清掉不重打标记，重打按钮恢复，订单回操作员待办；时间线记 reprint.decline_revoked，记审计。没标过返回 409 state_conflict。",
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
        "tags": [
          "orders"
        ],
        "summary": "处置结局未知的订单",
        "x-permission": "order:dispatch",
        "description": "处置关联任务结局未知的订单。仅变更订单状态；任务 outcome 保持 null；不下发设备命令。\n动作：\n- CONFIRM_PRINTED：订单 DISPATCHED / PRINTING → PRINTED。\n- REQUEUE：订单 DISPATCHED / PRINTING → QUEUED，恢复原排序值；文件、版本、修改次数不变；清空文件到期时间；下次打印建立新任务。\n不变更：打印机清板状态、其他运行；派单安全要求不变。\n前置条件（同一事务内核对订单、任务、打印机）：\n- 打印机有新鲜报告，且报告另一运行；或报告空闲且 siteConfirmed = true。\n- 该任务的待执行开打请求均已作废；已发送的开打不重放。\n- 订单未经处置。\n错误（409）：\n- job_mismatch：关联任务不是 expectedJobId，或该任务已有 outcome。\n- still_running：固件报告该运行处于 PREPARING / PRINTING / PAUSED。\n- status_unclear：无新鲜报告。\n- site_confirmation_required：报告空闲且 siteConfirmed ≠ true。\n- pending_start_not_voided：存在未作废的待执行开打请求。\n- state_conflict：订单已处置。\n副作用：任务未收束时收束为 ENDED（closure.reason = NO_LONGER_CURRENT），outcome、endedAt 保持 null；订单时间线与审计记录处置人、时间、动作、任务。此后到达的同一运行固件结局仅写入任务，不变更订单、打印机状态，不重放开打、扣料、拍照。",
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
        "tags": [
          "orders"
        ],
        "summary": "铲件入库",
        "x-permission": "order:store",
        "description": "订单 PRINTED → READY。登记格位、入库照片、清板确认；不评判成品质量；不变更任务结果。\n打印机联动：expectedJobId 为打印机当前 CLEARING_REQUIRED 对象时，同一事务内打印机 → AVAILABLE；否则打印机状态、异常原因、维护标记均不变。\n错误：422 slot_unknown（格位不在布局内）；409 slot_occupied（格位已有 READY 订单）。",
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
        "tags": [
          "queue"
        ],
        "summary": "某单或某个文件派到某台的可行性和映射建议",
        "x-permission": "order:dispatch",
        "description": "orderId 与 fileId 二选一。orderId：使用订单当前通过版本及其盘。fileId：已完成校验的上传文件，plate 指定盘，用于不关联订单的打印。\n维护中的打印机正常返回，maintenance = true。\n错误：409 printer_not_available（打印机非 AVAILABLE 或已停用；params.state、params.reasons）。",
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
        "tags": [
          "queue"
        ],
        "summary": "派单（关联订单的打印请求）",
        "x-permission": "order:dispatch",
        "description": "以订单当前通过版本及其盘发起打印请求。受理时建立任务（source = PANEL）并关联订单；任务包含本次文件传输。订单 QUEUED → DISPATCHED。\n校验：映射、安全限值、当前占用、清板。maintenanceConfirmed 仅豁免维护标记，不豁免异常原因、占用、清板、安全校验。\n错误：422（映射有 BLOCK 项；有 WARN 项未填原因）；409 printer_not_available（params.state、params.reasons）；409 printer_in_maintenance（打印机在维护中且 maintenanceConfirmed ≠ true）。\n响应 jobId 为新任务。",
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
        "tags": [
          "queue"
        ],
        "summary": "不关联订单直接打印上传的文件",
        "x-permission": "order:dispatch",
        "description": "以上传文件（uploadFile）的指定盘发起打印请求，不关联订单。受理时建立任务（source = PANEL，order = null）；任务包含本次文件传输。\n校验与维护豁免同 dispatchOrder。\n任务结束后打印机仅需清板（confirmBedCleared），不经入库。任务可经 linkJobOrder 关联订单。文件按任务保留期保留，不按临时上传期清理。\n错误：409 file_not_ready（校验未完成）；422 file_rejected（校验拒收）；其余同 dispatchOrder。",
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
        "tags": [
          "printers"
        ],
        "summary": "去掉维护标记",
        "x-permission": "printer:maintenance",
        "description": "清除维护标记。仅由本接口清除；任务结束与入库不清除。\n结果：打印机无运行中任务且无异常原因时 → CLEARING_REQUIRED；其他情况状态不变。写审计。\n错误：409 state_conflict（未设置维护标记）。",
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
        "tags": [
          "printers"
        ],
        "summary": "重填访问码",
        "x-permission": "printer:manage",
        "description": "经 daemon 当前认证连接转交访问码（printer.access_code）；daemon 确认已存入本机凭据存储后返回。\n面板不持久化访问码：不入库、日志、命令记录、幂等记录。审计仅记录事件。\n错误：409 printer_unreachable（daemon 离线）；409 access_code_not_confirmed（确认前连接断开，须重新提交）。",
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
        "tags": [
          "printers"
        ],
        "summary": "停止打印",
        "x-permission": "printer:stop",
        "description": "停止指定任务。须带 reason；客户端须二次确认。适用阶段：TRANSFERRING、PREPARING、PRINTING、PAUSED；适用所有 source；不受维护标记限制。不排在其他命令之后。\n目标核对：面板锁行后核对 expectedJobId、expectedRunIdentity；daemon 发送前再次核对。不一致时返回 409 job_mismatch（或命令结果 rejected / job_mismatch）。不发送无目标停止。\n结果：\n- 未发送开打：daemon 中止传输并持久化不再开打；任务 outcome = STOPPED_BEFORE_START；关联订单 → QUEUED（原排序值）。\n- 已发送开打：以固件取消事实为准；关联订单 → FAILED。\n命令发送成功不表示设备已停止；同一运行仍被报告时可再次请求。固件仅支持无条件停止时，核对与执行之间不保证原子。",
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
        "tags": [
          "printers"
        ],
        "summary": "处理报错",
        "x-permission": "printer:operate",
        "description": "对报错执行一个标准动作。每条报错仅受理第一个动作，其后返回 409 state_conflict。\nrequiresOnSite = true 的动作须 onSiteConfirmed = true。\ndestructive = true 的动作须带 expectedJobId、expectedRunIdentity，核对规则同 stopPrint；不一致返回 409 job_mismatch。",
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
        "tags": [
          "printers"
        ],
        "summary": "解除异常",
        "x-permission": "printer:operate",
        "description": "解除可人工解除的异常原因：SEND_FAILED；无待处理暂停类报错时的 ERROR。\n不可解除：OFFLINE、固件仍在报告的报错、DAEMON_UPGRADE、JUDGE（经 closeUnknownJob / resolveUnknownOrder 处理）。\n不变更：任务阶段与结果、维护标记。\n结果：无剩余异常原因且无运行中任务时 → CLEARING_REQUIRED。写审计。\n错误：409 state_conflict（打印机在线且最新报告为运行中）。打印机 OFFLINE 时不依据离线前报告判断。",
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
        "tags": [
          "printers"
        ],
        "summary": "确认清板",
        "x-permission": "order:store",
        "description": "打印机 CLEARING_REQUIRED → AVAILABLE。expectedJobId 为打印机当前待清板任务；无对应任务（清除维护、重连后）时为 null。维护标记不变。\n错误：409 job_mismatch（expectedJobId 不是当前待清板对象）；422 order_not_stored（该任务的关联订单为 PRINTED，须经 storeOrder）。",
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
        "tags": [
          "printers"
        ],
        "summary": "打印机的打印记录",
        "x-permission": "printer:operate",
        "description": "打印机详情里的\"打印记录\"：这台打印机的全部任务（面板发起的、外部来源的、有没有关联订单都算），最新观察到的在前（按 observedAt 倒序），游标翻页。没有跨打印机的任务列表。有订单的点开进订单详情，没有订单的只在这里看，不伪造订单号和申请者。",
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
    "/jobs/{jobId}": {
      "get": {
        "operationId": "getJob",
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
    "/jobs/{jobId}/link": {
      "post": {
        "operationId": "linkJobOrder",
        "tags": [
          "jobs"
        ],
        "summary": "把任务补关联到订单",
        "x-permission": "order:dispatch",
        "description": "将未关联订单的任务关联到订单。任务阶段为执行中或 ENDED 均可。\n前置条件（同一事务内锁定订单、任务、打印机，取排队锁）：订单已通过审核、状态 QUEUED、无其他活跃任务；任务实际文件对应订单当前通过版本。\n文件核对：可核对时由系统核对（link.basis = VERIFIED）；内容未知时须 confirmMatch = true（link.basis = OPERATOR_CONFIRMED，记录确认人、时间），不视为已完成系统安全复核。\n结果：分配 attempt；按任务已有阶段与固件结局推进订单。不下发开打；不重复扣料、拍照；不变更外部文件所有权。\n错误：422 file_mismatch（系统核对不一致）；422 match_unconfirmed（无法核对且 confirmMatch ≠ true）；409 state_conflict（订单非 QUEUED 或已有活跃任务）；409 job_already_linked。",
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
        "tags": [
          "jobs"
        ],
        "summary": "跳过零件",
        "x-permission": [
          "order:skip-parts:own",
          "order:skip-parts:any"
        ],
        "description": "跳过当前运行中的零件。不可撤回；客户端须二次确认。\n前置条件：固件报告该运行为 PRINTING，或由 PRINTING 进入的 PAUSED；机型支持跳过零件；零件清单已知。order:skip-parts:own 仅限本人订单关联的任务。\n受理（同一事务）：合计固件已确认跳过、已受理未确认、本次目标；持久化本次意图。\n结果：发送控制命令，不等待完成。任务 skippedParts 仅按固件确认写入；未确认意图只存命令记录。订单时间线打印节点记 parts.skipped，默认申请者可见。\n错误：409 state_conflict（阶段不符，如 PREPARING）；409 job_mismatch（expectedRunIdentity 不一致）；422 parts_unknown（零件清单未知）；422 skip_all_parts（调用者无 printer:stop 且合计将跳过全部零件）。",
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
        "tags": [
          "admin"
        ],
        "summary": "按分区保存",
        "x-permission": [
          "settings:manage",
          "resource:configure"
        ],
        "description": "filament 分区要 resource:configure，其他要 settings:manage。范围和关联校验失败返回 422。按分区保存，同一分区的参数一起提交。orders 分区变更排序政策（首次提交 / 首次通过）须无 PENDING_REVIEW 与 QUEUED 订单，否则 409 queue_not_empty；变更不影响已派任务。data 分区的备份密码仅由部署配置提供，info 中只返回是否已配置。",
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
    "/settings/data/storage-test": {
      "post": {
        "operationId": "testStorage",
        "tags": [
          "admin"
        ],
        "summary": "测试对象存储连接",
        "x-permission": "settings:manage",
        "description": "对象存储只走环境变量配置，这里只做连接测试，不能修改。",
        "parameters": [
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
    "/settings/notifications/test": {
      "post": {
        "operationId": "testNotificationChannel",
        "tags": [
          "admin"
        ],
        "summary": "发送测试通知",
        "x-permission": "settings:manage",
        "description": "经指定通知渠道向当前用户发送一条测试消息。不写站内通知，不记发送历史。\n配置：带 values、secrets 时用请求中的配置（可为未保存的编辑内容），不带的项取已保存值；不保存。由环境变量提供的密钥以环境变量为准。\n内容：带 event 时用该事件的模板渲染（template 存在时用 template，可为未保存内容），变量取示例值；不带时发送固定测试文本。\n收件方：邮件为当前用户邮箱；飞书为当前用户绑定的飞书账户。\n结果：200 返回投递结果，渠道拒绝或连接失败时 ok = false，detail 为原因。\n错误：404 not_found（channelId 不存在且未带完整配置）；422 recipient_missing（当前用户在该渠道无收件方）；422 validation_failed；429 rate_limited。",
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
                  "channelId": {
                    "type": "string",
                    "description": "通知渠道标识；新建未保存的渠道用前端临时标识并带完整配置"
                  },
                  "values": {
                    "type": "object",
                    "additionalProperties": true,
                    "description": "渠道配置，键同 notifications 分区中该渠道的参数"
                  },
                  "secrets": {
                    "type": "object",
                    "additionalProperties": {
                      "type": "string",
                      "minLength": 1
                    },
                    "description": "渠道密钥，仅本次使用，不保存"
                  },
                  "event": {
                    "type": "string",
                    "description": "通知事件标识"
                  },
                  "template": {
                    "type": "object",
                    "additionalProperties": true,
                    "description": "该事件的模板内容"
                  }
                },
                "required": [
                  "channelId"
                ],
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "投递结果",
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
    "/settings/accounts/sms-test": {
      "post": {
        "operationId": "testSms",
        "tags": [
          "admin"
        ],
        "summary": "发送测试短信",
        "x-permission": "settings:manage",
        "description": "经短信服务向当前用户绑定的手机号发送一条验证码模板短信，验证码为随机示例值，不可用于验证。不需要人机验证，按发送短信限频。\n配置：带 values、secrets 时用请求中的配置（可为未保存的编辑内容），不带的项取已保存值；不保存。\n结果：200 返回投递结果，服务商拒绝或连接失败时 ok = false，detail 为原因。\n错误：422 recipient_missing（当前用户未绑定手机号）；422 validation_failed；429 rate_limited。",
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
                  "values": {
                    "type": "object",
                    "additionalProperties": true,
                    "description": "短信服务配置，键同 accounts 分区中短信服务的参数"
                  },
                  "secrets": {
                    "type": "object",
                    "additionalProperties": {
                      "type": "string",
                      "minLength": 1
                    },
                    "description": "短信服务密钥，仅本次使用，不保存"
                  }
                },
                "additionalProperties": false
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "投递结果",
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
    "/settings/images": {
      "post": {
        "operationId": "uploadSettingsImage",
        "tags": [
          "admin"
        ],
        "summary": "上传设置用图片",
        "x-permission": "settings:manage",
        "description": "上传站点图标或登录提供方图标。接受 PNG、JPEG、WebP，不接受 SVG；服务端重新编码，去除元数据。\n结果：返回 imageId；在 site 分区（站点图标）或 accounts 分区（登录提供方图标）的 values 中引用后随该分区保存生效。未被任何已保存设置引用的图片按未提交文件保留时长删除。\n错误：413 payload_too_large；415 unsupported_file；422 validation_failed（无法解码）。",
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
    "/audit": {
      "get": {
        "operationId": "listAudit",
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
    "/backups": {
      "get": {
        "operationId": "listBackups",
        "tags": [
          "admin"
        ],
        "summary": "备份列表",
        "x-permission": "settings:manage",
        "description": "全部备份（手动、定时、迁移前），按 startedAt 倒序。备份文件存于面板本机，无远端目的地。",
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
        "tags": [
          "admin"
        ],
        "summary": "立即导出完整备份",
        "x-permission": "settings:manage",
        "description": "异步生成完整加密备份（kind = MANUAL），格式与定时备份相同：单个加密 ZIP。\n内容：一致性数据库快照；仍需保留的对象存储文件实体（只读下载，不以引用代替）；必要部署配置；恢复用密钥材料；版本清单与哈希。\n不含：daemon 程序、私钥、访问码、临时文件；不访问打印机存储。\n加密：使用部署配置提供的备份密码；密码不经本接口传输，不写入包、日志、命令行。\n失败判定：任一必需文件缺失、下载失败或哈希不符 → status = FAILED。\n恢复仅经命令行。写审计。\n错误：409 backup_password_missing（未配置备份密码）；409 backup_in_progress。",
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
        "tags": [
          "admin"
        ],
        "summary": "下载备份文件",
        "x-permission": "settings:manage",
        "description": "仅 status = SUCCEEDED 可下载，否则 409 state_conflict。每次下载写审计。",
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
            "description": "加密 ZIP",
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
            "format": "uri"
          },
          "title": {
            "type": "string"
          },
          "status": {
            "type": "integer"
          },
          "code": {
            "type": "string",
            "description": "英文错误码，前端靠它查文案"
          },
          "detail": {
            "type": "string"
          },
          "params": {
            "type": "object",
            "additionalProperties": true
          },
          "requestId": {
            "type": "string"
          },
          "errors": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "path": {
                  "type": "string"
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
          "SEND_FAILED",
          "DAEMON_UPGRADE"
        ],
        "description": "打印机处于异常的原因，可以同时有多个。维护不是异常原因，见 maintenance 字段"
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
                      "still_running",
                      "status_unclear",
                      "pending_start_not_voided",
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
                  "file_expired",
                  "declined",
                  "job_active",
                  null
                ],
                "description": "不能重打的原因；job_active = 最近任务未 ENDED"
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
          "maintenance",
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
              },
              "lastReportAt": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "date-time",
                "description": "最近一次收到打印机报告的时间；用于判断报告新鲜度"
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
        "description": "一份完整加密备份",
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
          "sizeBytes": {
            "type": [
              "integer",
              "null"
            ]
          },
          "sha256": {
            "type": [
              "string",
              "null"
            ],
            "description": "整个加密 ZIP 的哈希"
          },
          "error": {
            "type": [
              "string",
              "null"
            ],
            "description": "失败原因"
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
          "sizeBytes",
          "sha256",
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
          "needsUpgrade",
          "version"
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
            "description": "一次性令牌放在环境变量里；只在创建时返回"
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
            "description": "上传大小上限，由部署配置提供。前端按此值在上传前拦截；服务端超限返回 413 payload_too_large，params.maxBytes 为对应上限",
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

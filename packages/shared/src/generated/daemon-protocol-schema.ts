// 自动生成，不要手改。来源在 packages/shared/schema/，用 `pnpm --filter @platerelay/shared generate` 重新生成。

/** 合成后的 daemon 协议 Schema，运行时校验消息用。 */
export const daemonProtocolSchema: Record<string, unknown> = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://platerelay.dev/schema/daemon/v1/bundle.schema.json",
  "title": "DaemonProtocol",
  "description": "daemon 协议的全部消息，由 schema/daemon/v1/ 下的文件合成。",
  "$defs": {
    "Uuid": {
      "type": "string",
      "format": "uuid",
      "description": "UUIDv7"
    },
    "Timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "RFC 3339 UTC 时间"
    },
    "JobSource": {
      "title": "JobSource",
      "type": "string",
      "description": "任务来源。PANEL：面板受理的打印请求；EXTERNAL：设备屏幕或其他软件发起、经 daemon 观察到的运行。两者生命周期相同。",
      "enum": [
        "PANEL",
        "EXTERNAL"
      ]
    },
    "RunIdentity": {
      "type": "string",
      "minLength": 1,
      "description": "设备运行的稳定标识。daemon 首次观察到该运行时生成并持久化，与 jobRef 绑定；固件提供运行标识时以其为依据；不得仅凭文件名判定同一运行。重连后沿用。面板视为不透明字符串，仅做相等比较。与 runSeq 无关。"
    },
    "RecoveryGeneration": {
      "type": "string",
      "format": "uuid",
      "description": "面板命令的恢复代次。正常重连不变；面板每次从备份恢复后生成新值。daemon 仅受理与当前会话代次一致的命令；代次变化时，先持久化作废旧代次未发送的命令与未开打的传输流水线并清理其自有临时文件。已可能发送的开打不重放，不自动停止运行。"
    },
    "NormalizedState": {
      "type": "string",
      "description": "适配器上报的标准设备状态，不是面板的打印机状态；换算只在面板做。",
      "enum": [
        "OFFLINE",
        "NOT_READY",
        "IDLE",
        "BUSY",
        "PREPARING",
        "PRINTING",
        "PAUSED",
        "ERROR_PAUSED",
        "FINISHED",
        "FAILED",
        "CANCELLED",
        "FAULT",
        "UNKNOWN"
      ]
    },
    "Substage": {
      "type": "string",
      "description": "标准子阶段，只用于展示。",
      "enum": [
        "HEATING_BED",
        "HEATING_NOZZLE",
        "HEATING_CHAMBER",
        "COOLING",
        "HOMING",
        "LEVELING",
        "CALIBRATING",
        "CLEANING_NOZZLE",
        "INSPECTING_FIRST_LAYER",
        "IDENTIFYING_PLATE",
        "CHANGING_FILAMENT",
        "LOADING_FILAMENT",
        "UNLOADING_FILAMENT",
        "OTHER"
      ]
    },
    "StandardErrorAction": {
      "type": "string",
      "description": "报错可选的标准动作。",
      "enum": [
        "RESUME",
        "RESUME_ACCEPT_DEFECTS",
        "RESUME_PROBLEM_SOLVED",
        "RETRY",
        "CONFIRM_DONE",
        "IGNORE",
        "IGNORE_PERMANENTLY",
        "ACKNOWLEDGE",
        "STOP",
        "ABORT_OPERATION",
        "SILENCE_ALARM",
        "RECHECK",
        "FIRMWARE_RESTART",
        "EMERGENCY_STOP"
      ]
    },
    "ErrorActionOption": {
      "title": "ErrorActionOption",
      "type": "object",
      "properties": {
        "action": {
          "$ref": "#/$defs/StandardErrorAction"
        },
        "vendorActionId": {
          "type": [
            "string",
            "integer"
          ],
          "description": "厂商原始按钮 ID，排查用"
        },
        "label": {
          "type": "string"
        },
        "requiresOnSite": {
          "type": "boolean",
          "description": "必须有人在机器旁处理过才能点"
        },
        "destructive": {
          "type": "boolean",
          "description": "会终止任务"
        }
      },
      "required": [
        "action",
        "label",
        "requiresOnSite",
        "destructive"
      ]
    },
    "ActiveError": {
      "title": "ActiveError",
      "type": "object",
      "properties": {
        "errorId": {
          "type": "string",
          "description": "本次报错的唯一 ID，适配器生成"
        },
        "vendorCode": {
          "type": "string",
          "description": "厂商原始码"
        },
        "channel": {
          "type": "string",
          "description": "报错来源通道，如 print_error、hms"
        },
        "severity": {
          "title": "ErrorSeverity",
          "type": "string",
          "enum": [
            "FATAL",
            "ERROR",
            "WARNING",
            "INFO"
          ]
        },
        "module": {
          "type": "string",
          "description": "如 ams、toolhead"
        },
        "message": {
          "type": "string"
        },
        "helpUrl": {
          "type": "string"
        },
        "blocksJob": {
          "type": "boolean",
          "description": "是否卡住了当前任务"
        },
        "actions": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/ErrorActionOption"
          }
        },
        "raisedAt": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "description": "打印机上一条还没消失的报错。",
      "required": [
        "errorId",
        "vendorCode",
        "channel",
        "severity",
        "blocksJob",
        "actions",
        "raisedAt"
      ]
    },
    "AssignedPrinter": {
      "title": "AssignedPrinter",
      "type": "object",
      "properties": {
        "printerId": {
          "$ref": "#/$defs/Uuid"
        },
        "brand": {
          "type": "string",
          "description": "适配器品牌，如 bambu"
        },
        "serial": {
          "type": "string"
        },
        "host": {
          "type": "string",
          "description": "打印机在局域网里的地址"
        },
        "currentJobRef": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid",
              "description": "面板记录的当前任务（任一 source）；无则为 null"
            },
            {
              "type": "null"
            }
          ]
        },
        "cleanupJobRefs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "description": "已结束且打印机上可能留有本系统文件待清理的任务。不构成删除授权；删除以 daemon 自有传输清单为依据"
        },
        "knownRunSeq": {
          "type": "integer",
          "description": "面板已知的这台打印机的最大运行序号；daemon 丢了本地状态时从比它大的数重新开始"
        }
      },
      "description": "分配给这个 daemon 的一台打印机。是不是系统任务以面板下发的为准。不带访问码：访问码由 printer.access_code 单独交给 daemon 保存。维护中的打印机仍在列表中，照常连接与上报。",
      "required": [
        "printerId",
        "brand",
        "serial",
        "host",
        "currentJobRef",
        "cleanupJobRefs"
      ]
    },
    "DaemonConfig": {
      "title": "DaemonConfig",
      "type": "object",
      "properties": {
        "snapshot": {
          "title": "SnapshotConfig",
          "type": "object",
          "properties": {
            "watchedSeconds": {
              "type": "integer",
              "description": "有人在看时的抓拍间隔"
            },
            "unwatchedSeconds": {
              "type": "integer",
              "description": "没人看时的抓拍间隔"
            },
            "staggerSeconds": {
              "type": "integer",
              "description": "多台打印机之间错开的秒数"
            },
            "uploadKbps": {
              "type": "integer",
              "description": "抓拍上传的总速率上限"
            }
          },
          "required": [
            "watchedSeconds",
            "unwatchedSeconds",
            "staggerSeconds",
            "uploadKbps"
          ]
        },
        "transferTimeoutSeconds": {
          "type": "integer",
          "description": "下载或上传文件每次尝试的超时，从真正开始传起算"
        },
        "downloadConcurrency": {
          "type": "integer",
          "description": "同时下载的文件数"
        },
        "discoveryEnabled": {
          "type": "boolean",
          "description": "是否被动监听局域网里的打印机广播"
        }
      },
      "description": "面板下发给 daemon 的参数。",
      "required": [
        "snapshot",
        "transferTimeoutSeconds",
        "downloadConcurrency",
        "discoveryEnabled"
      ]
    },
    "Ack": {
      "title": "Ack",
      "description": "接收方处理完一条需要确认的消息后回。重复收到的消息也直接回 ack，不再处理。带 REJECTED 的 ack 表示没有处理成功，目前只用于 printer.access_code。",
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid",
          "description": "被确认的那条消息的 id"
        },
        "rejected": {
          "type": "object",
          "description": "只用于 printer.access_code：没有处理成功。面板收到后不记访问码已更新，把 detail 原样显示给控制台里的管理员，提示重填或排查守护进程所在的电脑。",
          "properties": {
            "reason": {
              "type": "string",
              "enum": [
                "INVALID",
                "STORE_FAILED"
              ],
              "description": "INVALID：消息不合契约；STORE_FAILED：daemon 没能把访问码写进本机凭据存储"
            },
            "detail": {
              "type": "string",
              "maxLength": 2000,
              "description": "给管理员看的完整诊断，如出错的字段和规则、系统错误码、文件路径。绝不包含访问码本身。"
            }
          },
          "required": [
            "reason",
            "detail"
          ]
        }
      },
      "required": [
        "id"
      ]
    },
    "Auth": {
      "title": "Auth",
      "description": "daemon 用私钥对挑战签名。",
      "type": "object",
      "properties": {
        "signature": {
          "type": "string",
          "description": "RSA-PSS（SHA-256，盐长 32）签名的 base64。签的是 UTF-8 字符串 \"platerelay-daemon-auth/v1\\n\" + daemonId + \"\\n\" + nonce + \"\\n\" + 面板的 origin"
        }
      },
      "required": [
        "signature"
      ]
    },
    "Challenge": {
      "title": "Challenge",
      "description": "面板对 hello 的回应。",
      "type": "object",
      "properties": {
        "nonce": {
          "type": "string",
          "description": "32 字节随机数的 base64，只能用一次，30 秒内有效"
        },
        "serverTime": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "nonce",
        "serverTime"
      ]
    },
    "CommandResult": {
      "title": "CommandResult",
      "description": "daemon 对一条命令的回复。",
      "type": "object",
      "properties": {
        "commandId": {
          "$ref": "#/$defs/Uuid"
        },
        "status": {
          "title": "CommandStatus",
          "type": "string",
          "enum": [
            "ACCEPTED",
            "SENT",
            "DONE",
            "REJECTED",
            "EXPIRED",
            "FAILED"
          ],
          "description": "ACCEPTED：job.start 的传输流水线已受理，未开打。SENT：设备动作已调用一次发送且本地发送成功；不保证固件接受或执行，不推进任务阶段。DONE：只读查询或 daemon 技术工作已完成（如列目录）；不表示设备动作完成。REJECTED：未发送（不在白名单、状态不允许、目标运行已变、参数无效）。EXPIRED：受理时已过期，未发送，且此后不再发送。FAILED：发送调用或传输流水线失败；不等于打印失败。同一命令可先回 ACCEPTED 再回 SENT 或 FAILED，以最后一次为准。任务开始与结束仅依据固件事件。"
        },
        "code": {
          "title": "CommandResultCode",
          "type": [
            "string",
            "null"
          ],
          "enum": [
            "UNSUPPORTED_COMMAND",
            "NOT_ALLOWED_IN_STATE",
            "RUN_MISMATCH",
            "INVALID_PARAMS",
            "EXPIRED",
            "DEVICE_REJECTED",
            "SEND_FAILED",
            "TRANSFER_FAILED",
            "STREAM_UNAVAILABLE",
            "INTERNAL",
            "NOT_RUNNING",
            "STALE_GENERATION",
            null
          ],
          "description": "机器可读的原因。REJECTED：UNSUPPORTED_COMMAND 不认识或不在白名单；NOT_ALLOWED_IN_STATE 打印机当前状态或模式不允许（message 写具体哪种，如 PRINTER_BUSY、PRINTER_USED）；RUN_MISMATCH 目标运行已变化；INVALID_PARAMS 参数不对、超设备限值或这台打印机不归这个 daemon；STALE_GENERATION 命令的 recoveryGeneration 不是 daemon 当前记录的恢复代次。EXPIRED：EXPIRED。FAILED：DEVICE_REJECTED 固件拒绝，message 照传原文；SEND_FAILED 发送调用失败；TRANSFER_FAILED 传文件重试耗尽或 daemon 在发起打印前重启；STREAM_UNAVAILABLE 拉不到实况；INTERNAL daemon 自身出错。DONE：NOT_RUNNING 停止的目标没在打印机上跑，只记下不再开打，什么都没发给打印机。其余情况为 null。"
        },
        "message": {
          "type": [
            "string",
            "null"
          ],
          "description": "固件或打印机原样返回的内容"
        },
        "data": {
          "type": "object",
          "description": "按命令类型：job.start 的 step（queued / download / upload）和 attempts，storage.list 的 media 和 files，hotend.plan 的 version 和 mapping 等"
        }
      },
      "required": [
        "commandId",
        "status"
      ]
    },
    "Command": {
      "title": "Command",
      "description": "面板发给 daemon 的命令。仅执行此处列出的类型，其他回 REJECTED（UNSUPPORTED_COMMAND）。同一 commandId 至多向设备发送一次：发送前持久化受理记录；重启后无法确认是否已发送时不重发。recoveryGeneration 与当前会话不一致时回 REJECTED（STALE_GENERATION）。camera.open 含短期推流令牌，不进入持久发件箱或日志，断线后重新签发，不补投；其他命令不含秘密。",
      "oneOf": [
        {
          "title": "JobStartCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "job.start"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "JobStartParams",
              "type": "object",
              "properties": {
                "jobRef": {
                  "$ref": "#/$defs/Uuid"
                },
                "expectedRunSeq": {
                  "type": "integer",
                  "description": "面板派单时见到的运行序号；发开打指令前对不上就拒绝，什么都不发"
                },
                "file": {
                  "title": "JobFile",
                  "type": "object",
                  "properties": {
                    "fileId": {
                      "$ref": "#/$defs/Uuid"
                    },
                    "sha256": {
                      "type": "string"
                    },
                    "sizeBytes": {
                      "type": "integer"
                    }
                  },
                  "required": [
                    "fileId",
                    "sha256",
                    "sizeBytes"
                  ]
                },
                "plateIndex": {
                  "type": "integer"
                },
                "bedType": {
                  "type": "string"
                },
                "mapping": {
                  "type": "array",
                  "items": {
                    "title": "FilamentMapping",
                    "type": "object",
                    "properties": {
                      "sliceSlot": {
                        "type": "integer",
                        "description": "切片文件里的耗材槽"
                      },
                      "extruder": {
                        "type": "integer"
                      },
                      "unit": {
                        "type": "integer"
                      },
                      "slot": {
                        "type": "integer"
                      },
                      "hotend": {
                        "type": "string",
                        "description": "带 AB 热端挂架的机型：这个耗材用的热端（挂架位号 1–6 或工具头 L、R）；其他机型省略。daemon 照 Bambu Studio 的打印指令格式下发"
                      }
                    },
                    "required": [
                      "sliceSlot",
                      "extruder",
                      "unit",
                      "slot"
                    ]
                  }
                },
                "timelapse": {
                  "type": "boolean"
                },
                "printOptions": {
                  "title": "PrintOptions",
                  "type": "object",
                  "description": "开打前的校准选项，面板已按打印机能力和系统设置补齐；只带打印机支持的项。AUTO 由打印机判断是否需要",
                  "properties": {
                    "bedLeveling": {
                      "title": "PrintOption",
                      "type": "string",
                      "enum": [
                        "AUTO",
                        "ON",
                        "OFF"
                      ]
                    },
                    "flowCalibration": {
                      "title": "PrintOption",
                      "type": "string",
                      "enum": [
                        "AUTO",
                        "ON",
                        "OFF"
                      ]
                    },
                    "nozzleOffsetCalibration": {
                      "title": "PrintOption",
                      "type": "string",
                      "enum": [
                        "AUTO",
                        "ON",
                        "OFF"
                      ]
                    }
                  },
                  "additionalProperties": false
                }
              },
              "required": [
                "jobRef",
                "expectedRunSeq",
                "file",
                "plateIndex",
                "bedType",
                "mapping",
                "timelapse"
              ]
            }
          },
          "description": "下载文件、上传至打印机并开打，均属同一任务；不要求关联订单。仅接受 .gcode.3mf。进入下载队列即回 ACCEPTED。下载与上传各自最多尝试 3 次；开打指令至多发送一次，发送后不再重试任何步骤。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "JobStopCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "job.stop"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "JobStopParams",
              "type": "object",
              "properties": {
                "jobRef": {
                  "$ref": "#/$defs/Uuid"
                },
                "expectedRunIdentity": {
                  "$ref": "#/$defs/RunIdentity",
                  "description": "目标运行。已观察到运行的任务必填（任一 source）；传输中、未开打的任务省略"
                }
              },
              "required": [
                "jobRef"
              ]
            }
          },
          "description": "停止任务；适用于传输、准备、打印、暂停。未发送开打：中止传输，持久化不再开打，报 job.cancelled（beforeStart = true）。已在运行：发送前核对 jobRef 与 expectedRunIdentity，不一致或无法确认时回 REJECTED（RUN_MISMATCH），不发送无目标停止。固件仅支持无条件停止时，核对与执行之间不保证原子。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "JobSkipPartsCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "job.skip_parts"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "JobSkipPartsParams",
              "type": "object",
              "properties": {
                "jobRef": {
                  "$ref": "#/$defs/Uuid"
                },
                "expectedRunIdentity": {
                  "$ref": "#/$defs/RunIdentity",
                  "description": "目标运行；与当前运行不一致时回 REJECTED（RUN_MISMATCH）"
                },
                "partIds": {
                  "type": "array",
                  "items": {
                    "type": "integer"
                  }
                }
              },
              "required": [
                "jobRef",
                "expectedRunIdentity",
                "partIds"
              ]
            }
          },
          "description": "跳过零件。发送不表示已跳过；以固件确认（job.parts_skipped）为准。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "ErrorResolveCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "error.resolve"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "ErrorResolveParams",
              "type": "object",
              "properties": {
                "errorId": {
                  "type": "string"
                },
                "action": {
                  "$ref": "#/$defs/StandardErrorAction"
                },
                "jobRef": {
                  "$ref": "#/$defs/Uuid",
                  "description": "终止任务的动作（如 STOP、ABORT_OPERATION）必填"
                },
                "expectedRunIdentity": {
                  "$ref": "#/$defs/RunIdentity",
                  "description": "终止任务的动作且已观察到运行时必填；核对规则同 job.stop"
                }
              },
              "required": [
                "errorId",
                "action"
              ]
            }
          },
          "description": "对报错执行一个标准动作。终止任务的动作须带目标运行，核对规则同 job.stop。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "ControlCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "control"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "ControlParams",
              "type": "object",
              "properties": {
                "action": {
                  "type": "string",
                  "description": "须在该机型静态命令清单中。停止不经此命令，使用 job.stop"
                },
                "args": {
                  "type": "object",
                  "description": "设定值一律是目标值，不用切换或加减"
                }
              },
              "required": [
                "action",
                "args"
              ]
            }
          },
          "description": "设备控制：灯、温度、风扇、速度、暂停、继续、烘干等。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "TraySetCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "tray.set"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "TraySetParams",
              "type": "object",
              "properties": {
                "unit": {
                  "type": "integer",
                  "description": "AMS 编号；外挂料 = -1"
                },
                "slot": {
                  "type": "integer"
                },
                "filament": {
                  "title": "FilamentSpec",
                  "type": "object",
                  "description": "与品牌无关的耗材描述；驱动换成本品牌的耗材编号，对不上时用该材料的通用预设",
                  "properties": {
                    "brand": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "如 Bambu；null = 通用"
                    },
                    "material": {
                      "type": "string",
                      "description": "如 PLA、PETG"
                    },
                    "subType": {
                      "type": [
                        "string",
                        "null"
                      ],
                      "description": "如 Basic、HF、Matte"
                    },
                    "colour": {
                      "type": "string",
                      "pattern": "^#[0-9A-F]{6}$"
                    },
                    "nozzleTempMin": {
                      "type": [
                        "integer",
                        "null"
                      ]
                    },
                    "nozzleTempMax": {
                      "type": [
                        "integer",
                        "null"
                      ]
                    }
                  },
                  "required": [
                    "brand",
                    "material",
                    "subType",
                    "colour",
                    "nozzleTempMin",
                    "nozzleTempMax"
                  ]
                }
              },
              "required": [
                "unit",
                "slot",
                "filament"
              ]
            }
          },
          "description": "设置料位耗材（设定值命令）。RFID 料位或打印中正在使用的料位回 REJECTED（NOT_ALLOWED_IN_STATE）。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "RefreshCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "refresh"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "type": "object",
              "properties": {},
              "required": []
            }
          },
          "description": "让打印机重新上报一次完整状态（只读）。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "HotendPlanCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "hotend.plan"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "HotendPlanParams",
              "type": "object",
              "properties": {
                "groups": {
                  "type": "array",
                  "description": "切片的逻辑喷嘴分组",
                  "items": {
                    "title": "NozzleGroup",
                    "type": "object",
                    "properties": {
                      "group": {
                        "type": "integer"
                      },
                      "extruder": {
                        "type": "integer",
                        "minimum": 1
                      },
                      "diameterMm": {
                        "type": "number"
                      },
                      "flow": {
                        "type": "string",
                        "enum": [
                          "STANDARD",
                          "HIGH",
                          "TPU_HIGH",
                          "E3D_HIGH"
                        ]
                      }
                    },
                    "required": [
                      "group",
                      "extruder",
                      "diameterMm",
                      "flow"
                    ]
                  }
                },
                "filaments": {
                  "type": "array",
                  "description": "各耗材所在分组和映射到的料位，供打印机不支持分组时按耗材回答",
                  "items": {
                    "title": "PlanFilament",
                    "type": "object",
                    "properties": {
                      "sliceSlot": {
                        "type": "integer"
                      },
                      "groups": {
                        "type": "array",
                        "items": {
                          "type": "integer"
                        }
                      },
                      "unit": {
                        "type": "integer"
                      },
                      "slot": {
                        "type": "integer"
                      },
                      "presetId": {
                        "type": "string"
                      },
                      "colour": {
                        "type": "string",
                        "description": "#RRGGBB"
                      }
                    },
                    "required": [
                      "sliceSlot",
                      "groups",
                      "unit",
                      "slot"
                    ]
                  }
                },
                "sequence": {
                  "type": "array",
                  "items": {
                    "type": "integer"
                  },
                  "description": "切片的换料顺序（耗材槽）"
                },
                "flowCalibration": {
                  "type": "string",
                  "enum": [
                    "AUTO",
                    "ON",
                    "OFF"
                  ],
                  "description": "这次打印选的动态流量校准；打印机按它分配热端，和开打时发的一致"
                }
              },
              "required": [
                "groups",
                "filaments",
                "sequence"
              ]
            }
          },
          "description": "向打印机查自动热端方案（拓竹 get_auto_nozzle_mapping，只读）。带 AB 热端挂架的机型才用。结果在 CommandResult.data：status 为 DONE 时 data.mapping 为「分组（version 1）或耗材槽（version 0）→ 热端」，失败时 code 为 DEVICE_REJECTED，message 为打印机给的原因。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "StorageListCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "storage.list"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "type": "object",
              "properties": {},
              "required": []
            }
          },
          "description": "列出打印机存储里的文件（只读，不删不下载）。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "CameraOpenCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "camera.open"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "oneOf": [
                {
                  "title": "VideoStreamParams",
                  "type": "object",
                  "properties": {
                    "srtUrl": {
                      "type": "string"
                    },
                    "rtspsUrl": {
                      "type": "string"
                    },
                    "publishToken": {
                      "type": "string"
                    },
                    "latencyMs": {
                      "type": "integer"
                    },
                    "expiresAt": {
                      "$ref": "#/$defs/Timestamp"
                    }
                  },
                  "required": [
                    "srtUrl",
                    "rtspsUrl",
                    "publishToken",
                    "latencyMs",
                    "expiresAt"
                  ]
                },
                {
                  "title": "JpegFramesParams",
                  "type": "object",
                  "properties": {
                    "framesUrl": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "framesUrl"
                  ]
                }
              ]
            }
          },
          "description": "开始往媒体服务推实况。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "CameraCloseCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "camera.close"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "type": "object",
              "properties": {},
              "required": []
            }
          },
          "description": "停止推实况。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "SnapshotModeCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "snapshot.mode"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "SnapshotModeParams",
              "type": "object",
              "properties": {
                "watched": {
                  "type": "boolean",
                  "description": "这台打印机现在有没有人在看"
                }
              },
              "required": [
                "watched"
              ]
            }
          },
          "description": "切换抓拍频率。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "SnapshotNowCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "snapshot.now"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "SnapshotNowParams",
              "type": "object",
              "properties": {
                "reason": {
                  "title": "SnapshotReason",
                  "type": "string",
                  "enum": [
                    "FIRST_VIEWER",
                    "ERROR"
                  ]
                }
              },
              "required": [
                "reason"
              ]
            }
          },
          "description": "立刻抓拍一张。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        },
        {
          "title": "TimelapseCollectCommand",
          "type": "object",
          "properties": {
            "commandId": {
              "$ref": "#/$defs/Uuid"
            },
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "kind": {
              "const": "timelapse.collect"
            },
            "recoveryGeneration": {
              "$ref": "#/$defs/RecoveryGeneration"
            },
            "expiresAt": {
              "$ref": "#/$defs/Timestamp",
              "description": "送达并受理的截止时间（按面板时间）。受理时已过期回 EXPIRED，不发送。不是设备动作完成期限"
            },
            "params": {
              "title": "TimelapseCollectParams",
              "type": "object",
              "properties": {
                "jobRef": {
                  "$ref": "#/$defs/Uuid"
                }
              },
              "required": [
                "jobRef"
              ]
            }
          },
          "description": "取回并上传这个任务的延时摄影。",
          "required": [
            "commandId",
            "printerId",
            "recoveryGeneration",
            "kind",
            "expiresAt",
            "params"
          ]
        }
      ]
    },
    "ConfigUpdate": {
      "title": "ConfigUpdate",
      "description": "面板设置变了且和 daemon 有关时下发。",
      "$ref": "#/$defs/DaemonConfig"
    },
    "DiscoveryReport": {
      "title": "DiscoveryReport",
      "description": "被动监听局域网广播听到的打印机，每次是完整列表，有变化时发，最多每 10 秒一次。只听不发。",
      "type": "object",
      "properties": {
        "printers": {
          "type": "array",
          "items": {
            "title": "DiscoveredPrinter",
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
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "supported": {
                "type": "boolean",
                "description": "按 modelId 查适配器数据文件和本地覆盖文件，都没有就是 false，面板列出但不能添加"
              },
              "lastSeenAt": {
                "$ref": "#/$defs/Timestamp"
              }
            },
            "required": [
              "brand",
              "serial",
              "host",
              "supported",
              "lastSeenAt"
            ]
          }
        }
      },
      "required": [
        "printers"
      ]
    },
    "EnrollRequest": {
      "title": "EnrollRequest",
      "description": "POST /daemon/v1/enroll 的请求体。",
      "type": "object",
      "properties": {
        "token": {
          "type": "string",
          "description": "一次性注册令牌，15 分钟有效，用一次就作废。以 pre_ 开头，后接 32 字节随机数的 base64url",
          "pattern": "^pre_[A-Za-z0-9_-]{43}$"
        },
        "publicKey": {
          "type": "string",
          "description": "daemon 公钥，SPKI DER 的 base64"
        },
        "name": {
          "type": "string"
        },
        "platform": {
          "type": "string"
        },
        "daemonVersion": {
          "type": "string"
        },
        "protocolVersion": {
          "type": "string",
          "pattern": "^\\d+\\.\\d+$"
        }
      },
      "required": [
        "token",
        "publicKey",
        "name",
        "platform",
        "daemonVersion",
        "protocolVersion"
      ]
    },
    "EnrollResponse": {
      "title": "EnrollResponse",
      "description": "POST /daemon/v1/enroll 的响应体。",
      "type": "object",
      "properties": {
        "daemonId": {
          "$ref": "#/$defs/Uuid"
        }
      },
      "required": [
        "daemonId"
      ]
    },
    "Envelope": {
      "title": "Envelope",
      "description": "控制通道上每个 JSON 文本帧的信封。",
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid",
          "description": "每条消息唯一，接收方按它去重"
        },
        "type": {
          "type": "string",
          "description": "消息类型，如 printer.event；不认识的类型回 ack 后忽略"
        },
        "ts": {
          "$ref": "#/$defs/Timestamp"
        },
        "body": {
          "type": "object"
        }
      },
      "required": [
        "id",
        "type",
        "ts",
        "body"
      ]
    },
    "Hello": {
      "title": "Hello",
      "description": "daemon 连上后发的第一条消息。",
      "type": "object",
      "properties": {
        "daemonId": {
          "$ref": "#/$defs/Uuid"
        },
        "protocolVersion": {
          "type": "string",
          "pattern": "^\\d+\\.\\d+$",
          "description": "主.次，如 1.0"
        },
        "daemonVersion": {
          "type": "string"
        },
        "platform": {
          "type": "string",
          "description": "linux / windows / docker 等"
        },
        "bootId": {
          "$ref": "#/$defs/Uuid",
          "description": "daemon 进程每次启动生成"
        },
        "adapters": {
          "type": "array",
          "items": {
            "title": "AdapterInfo",
            "type": "object",
            "properties": {
              "brand": {
                "type": "string"
              },
              "version": {
                "type": "string"
              },
              "models": {
                "type": "array",
                "description": "这个适配器支持的机型，静态描述，同一适配器版本不变",
                "items": {
                  "title": "ModelInfo",
                  "type": "object",
                  "properties": {
                    "modelId": {
                      "type": "string"
                    },
                    "modelName": {
                      "type": "string"
                    },
                    "bedTypes": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      },
                      "uniqueItems": true,
                      "description": "这个机型能装的板型，取切片里的板型名"
                    }
                  },
                  "required": [
                    "modelId",
                    "modelName",
                    "bedTypes"
                  ],
                  "additionalProperties": false
                }
              }
            },
            "required": [
              "brand",
              "version",
              "models"
            ]
          }
        }
      },
      "required": [
        "daemonId",
        "protocolVersion",
        "daemonVersion",
        "platform",
        "bootId",
        "adapters"
      ]
    },
    "HostStats": {
      "title": "HostStats",
      "description": "daemon 所在主机的状态，每 60 秒一次。磁盘指 daemon 临时目录所在的盘；拿不到的字段省略。面板只留最新一份，不需要确认。",
      "type": "object",
      "properties": {
        "cpuPercent": {
          "type": "number",
          "minimum": 0,
          "maximum": 100
        },
        "load1": {
          "type": "number",
          "minimum": 0
        },
        "load5": {
          "type": "number",
          "minimum": 0
        },
        "load15": {
          "type": "number",
          "minimum": 0
        },
        "memUsedBytes": {
          "type": "integer",
          "minimum": 0
        },
        "memTotalBytes": {
          "type": "integer",
          "minimum": 0
        },
        "diskFreeBytes": {
          "type": "integer",
          "minimum": 0
        },
        "diskTotalBytes": {
          "type": "integer",
          "minimum": 0
        },
        "uptimeSeconds": {
          "type": "integer",
          "minimum": 0
        },
        "os": {
          "type": "string",
          "description": "如 linux、windows"
        },
        "arch": {
          "type": "string",
          "description": "如 x86_64、arm64"
        }
      },
      "required": [],
      "additionalProperties": false
    },
    "Ping": {
      "title": "Ping",
      "description": "心跳。",
      "type": "object",
      "properties": {},
      "required": []
    },
    "Pong": {
      "title": "Pong",
      "description": "心跳回应。",
      "type": "object",
      "properties": {},
      "required": []
    },
    "PrinterAccessCode": {
      "title": "PrinterAccessCode",
      "description": "管理员添加打印机或重填访问码时，面板经已认证的连接把访问码交给 daemon。daemon 写进本机凭据存储成功后才回 ack，失败回带 REJECTED 的 ack。面板只在内存里经手、等确认，不落库、不进发件箱和日志；连接断了没确认就要管理员重填。",
      "type": "object",
      "properties": {
        "printerId": {
          "$ref": "#/$defs/Uuid"
        },
        "accessCode": {
          "type": "string",
          "minLength": 1,
          "maxLength": 64,
          "description": "打印机访问码明文。只在这条消息里出现，任何一方都不得写日志。"
        }
      },
      "required": [
        "printerId",
        "accessCode"
      ]
    },
    "PrinterEvent": {
      "title": "PrinterEvent",
      "description": "打印机上的一个离散事件。面板靠事件推进状态，用快照对账。同一台打印机的事件按 seq 顺序处理。",
      "oneOf": [
        {
          "title": "ConnectionUpEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "connection.up"
            },
            "data": {
              "type": "object"
            }
          },
          "description": "daemon 重新连上打印机；面板随后按最新快照对账。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind"
          ]
        },
        {
          "title": "ConnectionDownEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "connection.down"
            },
            "data": {
              "title": "ConnectionDownData",
              "type": "object",
              "properties": {
                "reason": {
                  "title": "ConnectionDownReason",
                  "type": "string",
                  "enum": [
                    "ACCESS_CODE_MISSING",
                    "AUTH_FAILED",
                    "UNREACHABLE",
                    "TLS_FAILED",
                    "LAN_MODE_REQUIRED",
                    "UNSUPPORTED_MODEL",
                    "DISABLED",
                    "UNKNOWN"
                  ],
                  "description": "ACCESS_CODE_MISSING 本机没有能用的访问码，要人重填；AUTH_FAILED 打印机拒绝了访问码；UNREACHABLE 连不上（端口被拒、建连超时、连上后太久没有报文）；TLS_FAILED 加密连接建立失败；LAN_MODE_REQUIRED 打印机没开局域网或开发者模式；UNSUPPORTED_MODEL 连上后打印机报的机型在适配器数据文件和本地覆盖文件里都没有，不再重连，直到 daemon 重启；DISABLED 打印机已停用；UNKNOWN 其他。具体原因只写 daemon 本机日志。"
                }
              },
              "required": [
                "reason"
              ]
            }
          },
          "description": "daemon 连不上这台打印机。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "data"
          ]
        },
        {
          "title": "JobStagedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.staged"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "type": "object"
            }
          },
          "description": "文件已放到打印机上，开打指令已调用一次发送。不表示固件已开始打印。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef"
          ]
        },
        {
          "title": "JobStartedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.started"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobStartedData",
              "type": "object",
              "properties": {
                "runIdentity": {
                  "$ref": "#/$defs/RunIdentity"
                },
                "source": {
                  "$ref": "#/$defs/JobSource"
                }
              },
              "required": [
                "runIdentity",
                "source"
              ]
            }
          },
          "description": "观察到设备运行开始。适用所有 source；EXTERNAL 的 jobRef 由 daemon 生成。面板按打印机与 runIdentity 幂等处理，重连不重复建立任务。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "JobPausedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.paused"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobPausedData",
              "type": "object",
              "properties": {
                "reason": {
                  "title": "PauseReason",
                  "type": "string",
                  "enum": [
                    "USER",
                    "ERROR",
                    "RUNOUT"
                  ]
                }
              },
              "required": [
                "reason"
              ]
            }
          },
          "description": "任务暂停。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "JobResumedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.resumed"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "type": "object"
            }
          },
          "description": "任务从暂停恢复。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef"
          ]
        },
        {
          "title": "JobFinishedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.finished"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobFinishedData",
              "type": "object",
              "properties": {
                "runIdentity": {
                  "$ref": "#/$defs/RunIdentity"
                }
              },
              "required": [
                "runIdentity"
              ]
            }
          },
          "description": "固件明确报告该运行完成。仅来自固件，daemon 不推断。同一运行的迟到结束事件幂等处理。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "JobFailedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.failed"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobFailedData",
              "type": "object",
              "properties": {
                "runIdentity": {
                  "$ref": "#/$defs/RunIdentity"
                },
                "reason": {
                  "type": "string",
                  "description": "固件失败原因原文或代码"
                },
                "beforeStart": {
                  "type": "boolean",
                  "description": "true：确认开打前失败；false：已开打；无法确认时省略"
                }
              },
              "required": [
                "runIdentity",
                "reason"
              ]
            }
          },
          "description": "固件明确报告该运行失败。仅来自固件；文件传输等技术失败经 command.result 报告，不产生本事件。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "JobCancelledEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.cancelled"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobCancelledData",
              "type": "object",
              "properties": {
                "runIdentity": {
                  "$ref": "#/$defs/RunIdentity",
                  "description": "已观察到设备运行时必填；开打前终止时省略"
                },
                "commandId": {
                  "$ref": "#/$defs/Uuid",
                  "description": "可确认对应的面板停止命令时填写；省略不表示由设备端停止"
                },
                "beforeStart": {
                  "type": "boolean",
                  "description": "true：daemon 可证明未发送开打即终止（技术结束，不属打印失败）；false：发送开打后固件报告取消"
                }
              },
              "required": [
                "beforeStart"
              ]
            }
          },
          "description": "任务被停止。开打后的取消须有固件取消事实。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "JobPartsSkippedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "job.parts_skipped"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "JobPartsSkippedData",
              "type": "object",
              "properties": {
                "runIdentity": {
                  "$ref": "#/$defs/RunIdentity"
                },
                "partIds": {
                  "type": "array",
                  "items": {
                    "type": "integer"
                  },
                  "description": "固件确认已跳过的零件的完整列表"
                }
              },
              "required": [
                "runIdentity",
                "partIds"
              ]
            }
          },
          "description": "该运行中固件确认跳过的零件发生变化。仅含固件确认项；已发送未确认的跳过请求不计入。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        },
        {
          "title": "ErrorRaisedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "error.raised"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "ErrorRaisedData",
              "type": "object",
              "properties": {
                "error": {
                  "$ref": "#/$defs/ActiveError"
                }
              },
              "required": [
                "error"
              ]
            }
          },
          "description": "打印机出现一条新报错。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "data"
          ]
        },
        {
          "title": "ErrorClearedEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "error.cleared"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "ErrorClearedData",
              "type": "object",
              "properties": {
                "errorId": {
                  "type": "string"
                },
                "clearedBy": {
                  "title": "ErrorClearedBy",
                  "type": "string",
                  "enum": [
                    "PANEL",
                    "DEVICE",
                    "UNKNOWN"
                  ]
                }
              },
              "required": [
                "errorId",
                "clearedBy"
              ]
            }
          },
          "description": "一条报错消失了。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "data"
          ]
        },
        {
          "title": "FilamentRefilledEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "filament.refilled"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "type": "object",
              "description": "fromSlot、toSlot；具体字段等真机实测后再定"
            }
          },
          "description": "固件自动续料换了槽，只记日志。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "data"
          ]
        },
        {
          "title": "TimelapseReadyEvent",
          "type": "object",
          "properties": {
            "printerId": {
              "$ref": "#/$defs/Uuid"
            },
            "bootId": {
              "$ref": "#/$defs/Uuid"
            },
            "seq": {
              "type": "integer",
              "minimum": 0
            },
            "kind": {
              "const": "timelapse.ready"
            },
            "jobRef": {
              "$ref": "#/$defs/Uuid"
            },
            "data": {
              "title": "TimelapseReadyData",
              "type": "object",
              "properties": {
                "files": {
                  "type": "array",
                  "items": {
                    "title": "TimelapseFile",
                    "type": "object",
                    "properties": {
                      "name": {
                        "type": "string"
                      },
                      "sizeBytes": {
                        "type": "integer"
                      }
                    },
                    "required": [
                      "name",
                      "sizeBytes"
                    ]
                  }
                }
              },
              "required": [
                "files"
              ]
            }
          },
          "description": "延时摄影文件已经生成，等 daemon 上传。",
          "required": [
            "printerId",
            "bootId",
            "seq",
            "kind",
            "jobRef",
            "data"
          ]
        }
      ]
    },
    "PrinterSnapshot": {
      "title": "PrinterSnapshot",
      "description": "整台打印机的完整状态（不是增量），变化时发，同一台最多每秒一次。不确认、不重发，下一份会覆盖它。拿不到的字段省略，不填假值。",
      "type": "object",
      "properties": {
        "printerId": {
          "$ref": "#/$defs/Uuid"
        },
        "bootId": {
          "$ref": "#/$defs/Uuid",
          "description": "daemon 这次启动的标识"
        },
        "seq": {
          "type": "integer",
          "minimum": 0,
          "description": "这台打印机在这次启动里单调递增；面板丢掉比已处理的更旧的快照"
        },
        "connected": {
          "type": "boolean",
          "description": "daemon 现在连不连得上这台打印机"
        },
        "state": {
          "$ref": "#/$defs/NormalizedState"
        },
        "stateReason": {
          "type": "string",
          "enum": [
            "FIRMWARE_UPGRADING"
          ],
          "description": "state 为 NOT_READY 或 BUSY 时的具体原因，只用于显示；没有具体原因时省略"
        },
        "substage": {
          "anyOf": [
            {
              "$ref": "#/$defs/Substage"
            },
            {
              "type": "null"
            }
          ]
        },
        "job": {
          "title": "SnapshotJob",
          "type": [
            "object",
            "null"
          ],
          "properties": {
            "jobRef": {
              "$ref": "#/$defs/Uuid",
              "description": "任务 ID。PANEL：受理时的 ID；EXTERNAL：daemon 首次观察到时生成并持久化"
            },
            "runIdentity": {
              "$ref": "#/$defs/RunIdentity",
              "description": "尚未观察到设备运行时省略。用于停止命令的目标核对"
            },
            "source": {
              "$ref": "#/$defs/JobSource"
            },
            "name": {
              "type": "string",
              "description": "打印机上的任务名或文件名；仅用于显示，不作为运行判定依据"
            },
            "percent": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100
            },
            "remainingSeconds": {
              "type": "integer",
              "minimum": 0
            },
            "layer": {
              "type": "integer",
              "minimum": 0
            },
            "totalLayers": {
              "type": "integer",
              "minimum": 0
            },
            "skippedParts": {
              "type": "array",
              "items": {
                "type": "integer"
              },
              "description": "固件确认已跳过的零件；未知时省略，不以空列表代替"
            }
          },
          "description": "打印机正在跑或刚结束的任务，没有为 null。",
          "required": [
            "jobRef",
            "source"
          ]
        },
        "pendingStarts": {
          "type": "array",
          "items": {
            "title": "PendingStart",
            "type": "object",
            "properties": {
              "jobRef": {
                "$ref": "#/$defs/Uuid"
              },
              "stage": {
                "title": "PendingStartStage",
                "type": "string",
                "enum": [
                  "QUEUED",
                  "DOWNLOADING",
                  "UPLOADING"
                ]
              }
            },
            "required": [
              "jobRef",
              "stage"
            ]
          },
          "description": "daemon 已受理、尚未发送开打指令的任务（处于本次执行的文件传输中）。已持久化为不再开打的不列。用于对账识别进行中的任务。"
        },
        "temps": {
          "type": "object",
          "description": "键如 nozzle1、bed、chamber",
          "additionalProperties": {
            "title": "Temperature",
            "type": "object",
            "properties": {
              "current": {
                "type": "number"
              },
              "target": {
                "type": "number"
              }
            },
            "required": [
              "current"
            ]
          }
        },
        "nozzles": {
          "type": "array",
          "description": "装在各挤出机上的喷嘴",
          "items": {
            "title": "SnapshotNozzle",
            "type": "object",
            "properties": {
              "extruder": {
                "type": "integer",
                "minimum": 1
              },
              "diameterMm": {
                "type": "number"
              },
              "flow": {
                "type": "string",
                "enum": [
                  "STANDARD",
                  "HIGH",
                  "TPU_HIGH",
                  "E3D_HIGH"
                ],
                "description": "照 Bambu Studio 解析类型码第 2 位；读不到省略"
              },
              "material": {
                "type": "string",
                "enum": [
                  "STAINLESS",
                  "HARDENED",
                  "TUNGSTEN_CARBIDE"
                ],
                "description": "照类型码第 3–4 位；读不到省略"
              },
              "wear": {
                "type": "number",
                "description": "磨损程度，原样转发；读不到省略"
              },
              "reliable": {
                "type": "boolean",
                "description": "打印机报这个喷嘴的信息可靠"
              },
              "residuePresetId": {
                "type": "string",
                "description": "残留耗材的预设 ID（fila_id）；没有或读不到省略"
              },
              "residueColour": {
                "type": "string",
                "description": "残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略"
              }
            },
            "required": [
              "extruder",
              "diameterMm"
            ]
          }
        },
        "hotendRack": {
          "title": "SnapshotHotendRack",
          "type": "object",
          "description": "AB 热端挂架（如 H2C）；没有的机型省略。直连挂架 v1 不报",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "IDLE",
                "READING",
                "MOVING",
                "ERROR"
              ],
              "description": "挂架在读取热端信息、换热端或出错时不能派单"
            },
            "reading": {
              "type": "object",
              "description": "读取热端信息的进度，READING 时报",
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
            },
            "hotends": {
              "type": "array",
              "description": "挂架各位和工具头上的热端，空位也报",
              "items": {
                "title": "SnapshotHotend",
                "type": "object",
                "properties": {
                  "label": {
                    "type": "string",
                    "description": "挂架位号（1–6）或工具头（L、R）"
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
                  "empty": {
                    "type": "boolean",
                    "description": "空位"
                  },
                  "diameterMm": {
                    "type": "number"
                  },
                  "flow": {
                    "type": "string",
                    "enum": [
                      "STANDARD",
                      "HIGH",
                      "TPU_HIGH",
                      "E3D_HIGH"
                    ],
                    "description": "照 Bambu Studio 解析类型码第 2 位；读不到省略"
                  },
                  "material": {
                    "type": "string",
                    "enum": [
                      "STAINLESS",
                      "HARDENED",
                      "TUNGSTEN_CARBIDE"
                    ],
                    "description": "照类型码第 3–4 位；读不到省略"
                  },
                  "wear": {
                    "type": "number",
                    "description": "磨损程度，原样转发；读不到省略"
                  },
                  "reliable": {
                    "type": "boolean",
                    "description": "打印机报这个喷嘴的信息可靠"
                  },
                  "residuePresetId": {
                    "type": "string",
                    "description": "残留耗材的预设 ID（fila_id）；没有或读不到省略"
                  },
                  "residueColour": {
                    "type": "string",
                    "description": "残留耗材的颜色 #RRGGBB（color_m）；没有或读不到省略"
                  }
                },
                "required": [
                  "label",
                  "place",
                  "extruder",
                  "empty"
                ]
              }
            }
          },
          "required": [
            "status",
            "hotends",
            "calibrated"
          ]
        },
        "filamentSwitch": {
          "title": "SnapshotFilamentSwitch",
          "type": "object",
          "description": "耗材变轨器；照 Bambu Studio，装没装看 aux 第 29 位",
          "properties": {
            "installed": {
              "type": "boolean"
            },
            "ready": {
              "type": "boolean",
              "description": "装了且每个 AMS 单元都读到了接法"
            }
          },
          "required": [
            "installed",
            "ready"
          ]
        },
        "trays": {
          "type": "array",
          "items": {
            "title": "SnapshotTray",
            "type": "object",
            "properties": {
              "unit": {
                "type": "integer",
                "description": "AMS 编号；外挂料 = -1"
              },
              "slot": {
                "type": "integer"
              },
              "label": {
                "type": "string"
              },
              "brand": {
                "type": "string",
                "description": "耗材品牌，读得到才填（如拓竹 RFID 卷为 Bambu）"
              },
              "material": {
                "type": "string"
              },
              "subType": {
                "type": "string"
              },
              "colour": {
                "type": "string",
                "description": "#RRGGBB，多色料卷为第一个颜色"
              },
              "colours": {
                "type": "array",
                "items": {
                  "type": "string"
                },
                "description": "多色料卷的全部颜色（#RRGGBB，按顺序）；单色省略"
              },
              "pattern": {
                "type": "string",
                "enum": [
                  "SOLID",
                  "GRADIENT",
                  "MULTI"
                ],
                "description": "单色 / 渐变 / 多拼色；读不到省略"
              },
              "transparency": {
                "type": "string",
                "enum": [
                  "NONE",
                  "TRANSLUCENT",
                  "TRANSPARENT"
                ],
                "description": "不透明 / 半透明 / 完全透明；读不到省略"
              },
              "colourCode": {
                "type": "string",
                "description": "厂商色号，原样转发（如拓竹 tray_id_name「A01-K1」）；读不到省略。面板按型号色卡取色名"
              },
              "rfidUid": {
                "type": "string",
                "description": "RFID 卷的唯一号，非 RFID 卷省略；面板拿它判断是否换过料"
              },
              "remainingPercent": {
                "type": "integer",
                "minimum": 0,
                "maximum": 100,
                "description": "打印机自己估的余量，照传但面板不用来算"
              },
              "extruders": {
                "type": "array",
                "items": {
                  "type": "integer"
                },
                "description": "这个料位能送到的挤出机，按所在单元的挤出机绑定和耗材变轨器算；读不到绑定省略，映射当作够不着"
              },
              "presetId": {
                "type": "string",
                "description": "耗材预设 ID（拓竹 tray_info_idx）；读不到省略"
              },
              "settingId": {
                "type": "string",
                "description": "具体耗材设置 ID（拓竹 setting_id）；读不到省略"
              }
            },
            "required": [
              "unit",
              "slot"
            ]
          }
        },
        "bedType": {
          "type": "string"
        },
        "storage": {
          "type": "array",
          "items": {
            "title": "StorageMedium",
            "type": "object",
            "properties": {
              "medium": {
                "type": "string",
                "description": "存储介质：INTERNAL / SD / USB"
              },
              "present": {
                "type": "boolean"
              },
              "writable": {
                "type": "boolean"
              },
              "freeBytes": {
                "type": "integer"
              },
              "jobTarget": {
                "type": "boolean",
                "description": "下发的打印文件写到这个介质。所有 jobTarget 的介质都不在位时，面板不派单给这台打印机"
              }
            },
            "required": [
              "medium",
              "present"
            ]
          }
        },
        "activeErrors": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/ActiveError"
          }
        },
        "modelId": {
          "type": "string",
          "description": "打印机自己报的机型代号（如拓竹 X2D 是 N6），和切片文件里的机型代号是同一套；不知道时省略"
        },
        "modelName": {
          "type": "string",
          "description": "给人看的机型名"
        },
        "controls": {
          "title": "ControlState",
          "type": "object",
          "description": "设定值类控制的当前值，取打印机最近一次上报；不支持或没报过的项省略",
          "properties": {
            "light": {
              "type": "boolean",
              "description": "腔体灯是否开着"
            },
            "speed": {
              "type": "string",
              "enum": [
                "SILENT",
                "STANDARD",
                "SPORT",
                "LUDICROUS"
              ],
              "description": "打印速度档位"
            },
            "fans": {
              "title": "FanSpeeds",
              "type": "object",
              "description": "风扇转速，百分比",
              "properties": {
                "part": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 100,
                  "description": "部件冷却风扇"
                },
                "aux": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 100,
                  "description": "辅助风扇"
                },
                "chamber": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 100,
                  "description": "机箱风扇"
                }
              }
            }
          }
        },
        "amsUnits": {
          "type": "array",
          "description": "接着的 AMS 单元；外挂料不在其中",
          "items": {
            "title": "AmsUnit",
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
                  "type": "integer",
                  "minimum": 1
                },
                "description": "照 Bambu Studio 解析 info（第 8–11 位所接挤出机；0xE 且装了变轨器时两侧都能送）得到的挤出机；读不到省略"
              },
              "humidityPercent": {
                "type": "integer",
                "minimum": 0,
                "maximum": 100,
                "description": "相对湿度；不支持时省略"
              },
              "temperatureC": {
                "type": "number",
                "description": "单元内温度；不支持时省略"
              },
              "drying": {
                "title": "AmsDrying",
                "type": "object",
                "description": "正在烘干时存在",
                "properties": {
                  "targetC": {
                    "type": "number"
                  },
                  "remainingSeconds": {
                    "type": "integer",
                    "minimum": 0
                  }
                },
                "required": [
                  "targetC"
                ]
              }
            },
            "required": [
              "unit",
              "kind"
            ]
          }
        },
        "camera": {
          "title": "CameraCapabilities",
          "type": "object",
          "properties": {
            "stream": {
              "type": "boolean"
            },
            "snapshot": {
              "type": "boolean"
            }
          },
          "required": [
            "stream",
            "snapshot"
          ]
        },
        "printOptions": {
          "title": "PrintOptionCapabilities",
          "type": "object",
          "description": "打印机报告支持的开打前校准选项，每项列出可选值；不支持的项省略。随固件上报变化",
          "properties": {
            "bedLeveling": {
              "title": "PrintOptionValues",
              "type": "array",
              "items": {
                "type": "string",
                "enum": [
                  "AUTO",
                  "ON",
                  "OFF"
                ]
              }
            },
            "flowCalibration": {
              "title": "PrintOptionValues",
              "type": "array",
              "items": {
                "type": "string",
                "enum": [
                  "AUTO",
                  "ON",
                  "OFF"
                ]
              }
            },
            "nozzleOffsetCalibration": {
              "title": "PrintOptionValues",
              "type": "array",
              "items": {
                "type": "string",
                "enum": [
                  "AUTO",
                  "ON",
                  "OFF"
                ]
              }
            }
          },
          "additionalProperties": false
        },
        "deviceBoot": {
          "type": "string",
          "description": "适配器给的打印机这次开机的标识，拿不到就省略；只用于显示"
        },
        "runSeq": {
          "type": "integer",
          "minimum": 0,
          "description": "daemon 为该打印机维护的保守运行序号，持久化，单调递增：观察到一次新运行加一；失去观察期间无法证明未运行也加一。仅用于开打前检查（防止在可能未清板时开打）；不作为建立任务、判定旧任务失败或运行身份的依据。"
        }
      },
      "required": [
        "printerId",
        "bootId",
        "seq",
        "connected",
        "state",
        "runSeq"
      ]
    },
    "PrintersAssign": {
      "title": "PrintersAssign",
      "description": "这个 daemon 负责哪些打印机，每次都是完整列表。列表里没有的打印机，daemon 断开它并删掉它的本地状态。",
      "type": "object",
      "properties": {
        "printers": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/AssignedPrinter"
          }
        }
      },
      "required": [
        "printers"
      ]
    },
    "TokenRenew": {
      "title": "TokenRenew",
      "description": "HTTP 令牌到期前面板换新的。",
      "type": "object",
      "properties": {
        "httpToken": {
          "type": "string"
        },
        "httpTokenExpiresAt": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "httpToken",
        "httpTokenExpiresAt"
      ]
    },
    "UpgradeRequired": {
      "title": "UpgradeRequired",
      "description": "daemon 的协议版本太老，面板发完这条就断开。",
      "type": "object",
      "properties": {
        "minProtocolVersion": {
          "type": "string",
          "pattern": "^\\d+\\.\\d+$"
        },
        "upgradeCommand": {
          "type": "string",
          "description": "给人执行的升级命令；daemon 只记进日志，不自动升级"
        }
      },
      "required": [
        "minProtocolVersion",
        "upgradeCommand"
      ]
    },
    "Welcome": {
      "title": "Welcome",
      "description": "认证通过。daemon 用 serverTime 算出和面板的时钟差，之后按面板的时间判断命令是否过期。",
      "type": "object",
      "properties": {
        "sessionId": {
          "$ref": "#/$defs/Uuid"
        },
        "protocolVersion": {
          "type": "string",
          "pattern": "^\\d+\\.\\d+$"
        },
        "recoveryGeneration": {
          "$ref": "#/$defs/RecoveryGeneration"
        },
        "serverTime": {
          "$ref": "#/$defs/Timestamp"
        },
        "heartbeatSeconds": {
          "type": "integer",
          "minimum": 1
        },
        "httpToken": {
          "type": "string",
          "description": "调 HTTP 接口用的令牌，和这条连接同生共死"
        },
        "httpTokenExpiresAt": {
          "$ref": "#/$defs/Timestamp"
        },
        "printers": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/AssignedPrinter"
          }
        },
        "config": {
          "$ref": "#/$defs/DaemonConfig"
        }
      },
      "required": [
        "sessionId",
        "protocolVersion",
        "recoveryGeneration",
        "serverTime",
        "heartbeatSeconds",
        "httpToken",
        "httpTokenExpiresAt",
        "printers",
        "config"
      ]
    }
  }
};

/** 协议里的消息清单：方向、要不要确认。 */
export const daemonMessages = [
  {
    "type": "hello",
    "schema": "hello.schema.json",
    "title": "Hello",
    "direction": "daemon-to-panel",
    "needsAck": false
  },
  {
    "type": "challenge",
    "schema": "challenge.schema.json",
    "title": "Challenge",
    "direction": "panel-to-daemon",
    "needsAck": false
  },
  {
    "type": "auth",
    "schema": "auth.schema.json",
    "title": "Auth",
    "direction": "daemon-to-panel",
    "needsAck": false
  },
  {
    "type": "welcome",
    "schema": "welcome.schema.json",
    "title": "Welcome",
    "direction": "panel-to-daemon",
    "needsAck": false
  },
  {
    "type": "ack",
    "schema": "ack.schema.json",
    "title": "Ack",
    "direction": "both",
    "needsAck": false
  },
  {
    "type": "ping",
    "schema": "ping.schema.json",
    "title": "Ping",
    "direction": "both",
    "needsAck": false
  },
  {
    "type": "pong",
    "schema": "pong.schema.json",
    "title": "Pong",
    "direction": "both",
    "needsAck": false
  },
  {
    "type": "host.stats",
    "schema": "host.stats.schema.json",
    "title": "HostStats",
    "direction": "daemon-to-panel",
    "needsAck": false
  },
  {
    "type": "printer.snapshot",
    "schema": "printer.snapshot.schema.json",
    "title": "PrinterSnapshot",
    "direction": "daemon-to-panel",
    "needsAck": false
  },
  {
    "type": "printer.event",
    "schema": "printer.event.schema.json",
    "title": "PrinterEvent",
    "direction": "daemon-to-panel",
    "needsAck": true
  },
  {
    "type": "command.result",
    "schema": "command.result.schema.json",
    "title": "CommandResult",
    "direction": "daemon-to-panel",
    "needsAck": true
  },
  {
    "type": "discovery.report",
    "schema": "discovery.report.schema.json",
    "title": "DiscoveryReport",
    "direction": "daemon-to-panel",
    "needsAck": true
  },
  {
    "type": "printers.assign",
    "schema": "printers.assign.schema.json",
    "title": "PrintersAssign",
    "direction": "panel-to-daemon",
    "needsAck": true
  },
  {
    "type": "printer.access_code",
    "schema": "printer.access_code.schema.json",
    "title": "PrinterAccessCode",
    "direction": "panel-to-daemon",
    "needsAck": true
  },
  {
    "type": "command",
    "schema": "command.schema.json",
    "title": "Command",
    "direction": "panel-to-daemon",
    "needsAck": true
  },
  {
    "type": "config.update",
    "schema": "config.update.schema.json",
    "title": "ConfigUpdate",
    "direction": "panel-to-daemon",
    "needsAck": true
  },
  {
    "type": "token.renew",
    "schema": "token.renew.schema.json",
    "title": "TokenRenew",
    "direction": "panel-to-daemon",
    "needsAck": true
  },
  {
    "type": "upgrade_required",
    "schema": "upgrade_required.schema.json",
    "title": "UpgradeRequired",
    "direction": "panel-to-daemon",
    "needsAck": false
  }
] as const;

export const daemonProtocolVersion = "1.0";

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
      "description": "任务是谁发起的：PANEL = 面板受理的打印请求；EXTERNAL = 在打印机屏幕或其他软件上发起、被 daemon 观察到的运行。两者是同一种任务，只是来源不同。",
      "enum": [
        "PANEL",
        "EXTERNAL"
      ]
    },
    "RunIdentity": {
      "type": "string",
      "minLength": 1,
      "description": "一次真实设备运行的稳定标识。daemon 第一次观察到这次运行时生成并落盘，和 jobRef 绑定；能拿到固件自己的运行标识时以它为依据，不能只凭文件名认定是同一次运行。断线重连沿用同一个值。对面板是不透明字符串，只做相等比较；和 runSeq 无关。"
    },
    "RecoveryGeneration": {
      "type": "string",
      "format": "uuid",
      "description": "面板命令的恢复代次。正常重连不变；面板每次从备份恢复后换一个新值。daemon 只受理和当前会话代次一致的命令，发现代次变了就先作废旧代次还没发出的命令和还没开打的传输。"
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
        "heating_bed",
        "heating_nozzle",
        "heating_chamber",
        "cooling",
        "homing",
        "leveling",
        "calibrating",
        "cleaning_nozzle",
        "inspecting_first_layer",
        "identifying_plate",
        "changing_filament",
        "loading_filament",
        "unloading_filament",
        "other"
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
            "fatal",
            "error",
            "warning",
            "info"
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
              "description": "面板记的这台打印机的当前任务（面板发起或外部来源都算），没有为 null"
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
          "description": "已结束、但打印机上可能还留着本系统文件要收尾的任务。只列出任务不等于授权删除文件，删除仍要 daemon 自己的传输清单作证"
        },
        "knownRunSeq": {
          "type": "integer",
          "description": "面板已知的这台打印机的最大运行序号；daemon 丢了本地状态时从比它大的数重新开始"
        }
      },
      "description": "分配给这个 daemon 的一台打印机。不带访问码：访问码只经 printer.access_code 单独转交，daemon 本机没有时报 connection.down（access_code_missing）。处于维护中的打印机照样在列表里，照常连接和上报。",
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
      "description": "接收方处理完一条需要确认的消息后回。重复收到的消息也直接回 ack，不再处理。",
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid",
          "description": "被确认的那条消息的 id"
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
            "accepted",
            "sent",
            "done",
            "rejected",
            "expired",
            "failed"
          ],
          "description": "accepted = daemon 已受理 job.start 的传输流水线，还没开打；sent = 设备动作已调用一次发送且本地发送成功，不保证固件接受或执行，不能据此推进任务阶段；done = 只读查询或 daemon 自己的技术工作做完了（如列目录），不表示设备动作完成；rejected = daemon 没发送（不在白名单、状态不允许、目标运行变了、参数不对）；expired = 受理时已过期，没发送，也保证以后不再发送；failed = 发送调用或传输流水线失败，不等于打印失败。一条命令可能先回 accepted 再回 sent 或 failed，以最后一次为准。任务的开始、结束只看固件事件。"
        },
        "code": {
          "type": [
            "string",
            "null"
          ],
          "description": "机器可读的原因，如 unsupported_command、printer_busy、printer_used、job_mismatch、stale_generation、daemon_restarted、stream_unavailable"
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
          "description": "按命令类型：job.start 的 step（queued / download / upload）和 attempts，storage.list 的 media 和 files 等"
        }
      },
      "required": [
        "commandId",
        "status"
      ]
    },
    "Command": {
      "title": "Command",
      "description": "面板发给 daemon 的命令。daemon 只执行这里列出的类型，别的一律 rejected。同一个 commandId 最多向设备发送一次：发送前先把它写进硬盘，daemon 重启后即使不确定是否已发送也不重发。recoveryGeneration 和当前会话不一致的命令回 rejected（stale_generation）。camera.open 带短期推流令牌，不进持久发件箱或日志，断线后重新签发、不补投旧令牌；其他命令不带秘密。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
          "description": "下载文件、放到打印机上并开打，这些都属于同一个任务；不要求任务关联订单。进了下载队列就回 accepted。下载和上传各自最多试 3 次；开打指令最多发送一次，发出之后不再重试任何一步。只接受 .gcode.3mf。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
                  "description": "用户看到的那次设备运行。已观察到运行的任务必填（外部来源也一样）；还在传文件、没开打的任务省略"
                }
              },
              "required": [
                "jobRef"
              ]
            }
          },
          "description": "停止一个任务，传文件、准备中、打印中、暂停中都用它。还没发开打：中止传输、落盘不再开打，报 job.cancelled（beforeStart = true）。已在运行：发送前再核对 jobRef 和 expectedRunIdentity，对不上或确认不了就 rejected（job_mismatch），不向打印机发无目标的停止。固件只支持无条件停止时，核对和固件执行之间仍有竞态。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
                  "description": "要跳过零件的那次运行；和打印机当前运行对不上就 rejected"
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
          "description": "打印中跳过零件。发送不等于已跳过，以固件确认（job.parts_skipped）为准。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
                  "description": "动作会终止任务（如 STOP、ABORT_OPERATION）时必填"
                },
                "expectedRunIdentity": {
                  "$ref": "#/$defs/RunIdentity",
                  "description": "动作会终止任务且已观察到运行时必填，核对规则同 job.stop"
                }
              },
              "required": [
                "errorId",
                "action"
              ]
            }
          },
          "description": "对一条报错选一个动作。会终止任务的动作必须带目标运行，核对规则同 job.stop。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
            },
            "params": {
              "title": "ControlParams",
              "type": "object",
              "properties": {
                "action": {
                  "type": "string",
                  "description": "必须在这台打印机机型的静态命令清单里；停止不走这里，改用带目标运行的 job.stop"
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
          "description": "设备控制：灯、温度、风扇、速度、暂停、继续、进退料等。",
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "description": "送达并受理的截止时间（按面板时间）；收到时已过期的回 expired，不执行。不是设备动作完成的期限"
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
              "lastSeenAt": {
                "$ref": "#/$defs/Timestamp"
              }
            },
            "required": [
              "brand",
              "serial",
              "host",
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
          "description": "一次性注册令牌，15 分钟有效，用一次就作废"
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
              }
            },
            "required": [
              "brand",
              "version"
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
      "description": "管理员添加打印机或重填访问码时，面板经当前已认证的连接转交访问码。这是秘密消息：面板只在内存里经手，不落库、不进命令台账、发件箱、日志或审计载荷；daemon 先成功写进本机专用凭据存储，再回 ack，保存失败不回 ack。会话断开时还没确认的，面板提示管理员重填，不跨断线重发。",
      "type": "object",
      "properties": {
        "printerId": {
          "$ref": "#/$defs/Uuid"
        },
        "accessCode": {
          "type": "string",
          "minLength": 1,
          "description": "打印机的局域网访问码，明文只在这条消息里出现"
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
                  "type": "string",
                  "description": "如 access_code_missing（daemon 本机没有这台的访问码，面板提示重填）、access_code_rejected、silent（连着但太久没收到报文）"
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
          "description": "文件已经放到打印机上，开打指令已调用一次发送。不代表固件已经开始打印。",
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
          "description": "观察到一次设备运行开始。面板发起的任务和外部运行都报这个；外部运行的 jobRef 由 daemon 生成，面板按打印机和运行身份幂等接入，重连不重复建任务。",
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
          "description": "固件明确报告这次运行打完。只来自固件，不由 daemon 推断。迟到的同一次运行结束要幂等接收。",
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
                  "description": "固件给的失败原因原文或代码"
                },
                "beforeStart": {
                  "type": "boolean",
                  "description": "true = 能确认开打前就失败了；false = 已开打；确认不了就省略"
                }
              },
              "required": [
                "runIdentity",
                "reason"
              ]
            }
          },
          "description": "固件明确报告这次运行失败。只来自固件；文件传输等技术失败走 command.result，不报这个。",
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
                  "description": "已观察到设备运行时必填；开打前停下的没有"
                },
                "commandId": {
                  "$ref": "#/$defs/Uuid",
                  "description": "能确认是面板哪条停止命令生效时才填；没有不代表一定是在屏幕上停的"
                },
                "beforeStart": {
                  "type": "boolean",
                  "description": "true = daemon 能证明没发出开打就停下了（技术结束，不是打印失败）；false = 已发开打后固件报告取消"
                }
              },
              "required": [
                "beforeStart"
              ]
            }
          },
          "description": "任务被停止。开打后的取消必须有固件取消事实。",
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
          "description": "这次运行里固件确认跳过的零件变了。只写固件确认的，已发送但没确认的跳过请求不算。",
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
              "description": "打印任务 ID。面板发起的任务用受理时的 ID；外部运行由 daemon 第一次观察到时生成并落盘"
            },
            "runIdentity": {
              "$ref": "#/$defs/RunIdentity",
              "description": "这次设备运行的稳定标识；还没观察到设备真正开始运行时省略，不伪造。停止命令用它核对目标"
            },
            "source": {
              "$ref": "#/$defs/JobSource"
            },
            "name": {
              "type": "string",
              "description": "打印机上的任务名或文件名，只用于显示，不能据此认定是哪次运行"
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
              "description": "固件确认已跳过的零件；不知道时省略，不当成空列表"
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
          "description": "daemon 已受理、还没发出开打指令的任务，只含这次执行的文件传输；已经落盘为不再开打的不列。对账靠它认出任务还在进行。"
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
                "type": "string"
              }
            },
            "required": [
              "extruder",
              "diameterMm"
            ]
          }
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
              "material": {
                "type": "string"
              },
              "subType": {
                "type": "string"
              },
              "colour": {
                "type": "string",
                "description": "#RRGGBB"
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
                "description": "这个料位能供给的挤出机"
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
                "description": "internal / usb / sdcard 等"
              },
              "present": {
                "type": "boolean"
              },
              "writable": {
                "type": "boolean"
              },
              "freeBytes": {
                "type": "integer"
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
          "type": "object",
          "description": "设定值类控制的当前值，如灯、速度档"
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
        "deviceBoot": {
          "type": "string",
          "description": "适配器给的打印机这次开机的标识，拿不到就省略；只用于显示"
        },
        "runSeq": {
          "type": "integer",
          "minimum": 0,
          "description": "daemon 给这台打印机记的保守运行序号，落盘、只增不减：每看到打印机开始一次运行加一；有一段时间看不到打印机、证明不了它没跑过东西的也加一。只用于开打前检查（防止在可能没清板时开打），不能据此建新任务或判旧任务失败，也不是运行身份。"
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

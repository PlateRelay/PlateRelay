"""只读保护：pybambu 里有大量控制命令，PlateRelay 默认一条都不放行。

- MQTT：只放行只读请求：pybambu 连接时自动发的三条（pushall、pushing start、get_version），
  以及查热端方案的 get_auto_nozzle_mapping（打印机只回答，不动作）。
- FTPS：拦下所有写操作命令（上传、删除、建目录、改名等），只允许列目录和下载。

用户在当次任务里明确同意之后，才能用 allow_control=True 放开（见 CLAUDE.md 硬约束）。
"""

from __future__ import annotations

import json
import logging
import ssl
from collections.abc import Callable
from typing import Any

from platerelay_daemon.adapter_api import ControlNotAllowedError

from ._vendor.pybambu.bambu_client import FTPS_PORT, BambuClient, ImplicitFTP_TLS

LOGGER = logging.getLogger(__name__)

READ_ONLY_MQTT_REQUESTS = {
    ("pushing", "pushall"),
    ("pushing", "start"),
    ("info", "get_version"),
    ("print", "get_auto_nozzle_mapping"),
}

FTP_WRITE_VERBS = {
    "STOR", "STOU", "APPE", "DELE", "RMD", "XRMD", "MKD", "XMKD",
    "RNFR", "RNTO", "SITE", "MFMT", "MFCT", "MFF",
}


def is_read_only_request(msg: object) -> bool:
    if not isinstance(msg, dict) or len(msg) != 1:
        return False
    ((section, body),) = msg.items()
    return isinstance(body, dict) and (section, body.get("command")) in READ_ONLY_MQTT_REQUESTS


class ReadOnlyFTP(ImplicitFTP_TLS):
    def putcmd(self, line: str) -> None:
        verb = line.split(" ", 1)[0].upper()
        if verb in FTP_WRITE_VERBS:
            raise ControlNotAllowedError(f"FTPS writes are not allowed in read-only mode: {verb}")
        super().putcmd(line)


class ReadOnlyBambuClient(BambuClient):
    """pybambu 的 BambuClient，加上 MQTT 和 FTPS 的只读拦截。"""

    allow_control: bool = False

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        # 合并后的 print 报文：打印机先给一份完整的，之后只推变了的字段
        self.merged_print: dict[str, Any] = {}
        self.reply_listeners: list[Callable[[dict[str, Any]], None]] = []

    def on_message(self, client, userdata, message):
        try:
            data = json.loads(message.payload)
        except (TypeError, ValueError):
            data = None
        body = data.get("print") if isinstance(data, dict) else None
        if isinstance(body, dict):
            if body.get("command") == "get_auto_nozzle_mapping":
                for listener in list(self.reply_listeners):
                    listener(body)
            else:
                merge_into(self.merged_print, body)
        return super().on_message(client, userdata, message)

    def _on_disconnect(self, allow_grace_period: bool = True):
        # 重连后打印机会再给一份完整的，旧的不能留着冒充现状
        self.merged_print = {}
        return super()._on_disconnect(allow_grace_period=allow_grace_period)

    def publish(self, msg):
        if not self.allow_control and not is_read_only_request(msg):
            # 不抛异常：pybambu 内部有些地方在后台线程里调 publish，抛出去没人接。
            LOGGER.warning("read-only mode, MQTT request blocked: %s", _describe(msg))
            return False
        return super().publish(msg)

    def ftp_connection(self) -> ImplicitFTP_TLS:
        cls = ImplicitFTP_TLS if self.allow_control else ReadOnlyFTP
        ftp = cls(context=self.local_tls_context)
        try:
            ftp.connect(host=self._device.info.ip_address, port=FTPS_PORT, timeout=15)
        except ssl.SSLError as e:
            # 990 端口回的是明文：交给 pybambu 记一条说明打印机回了什么
            if e.reason == "WRONG_VERSION_NUMBER":
                self._report_ftps_cleartext_reply()
            raise
        ftp.login(user="bblp", passwd=self._access_code)
        ftp.prot_p()
        return ftp


def merge_into(target: dict[str, Any], patch: dict[str, Any]) -> None:
    """把增量合并进完整报文：字典递归合并，其余整值替换。"""
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(target.get(key), dict):
            merge_into(target[key], value)
        else:
            target[key] = value


def _describe(msg: object) -> str:
    # 只记录命令名，不记录整条消息，免得把参数原样写进日志。
    if isinstance(msg, dict):
        return ", ".join(
            f"{section}.{body.get('command') if isinstance(body, dict) else '?'}"
            for section, body in msg.items()
        )
    return type(msg).__name__

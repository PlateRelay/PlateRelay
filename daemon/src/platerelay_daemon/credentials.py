"""打印机访问码的本机凭据存储。

访问码只存在 daemon 所在的机器上，面板不保存。存法：
- Windows：每个访问码先用系统数据保护接口（DPAPI，绑定运行 daemon 的账户）加密，再写文件；
- Linux、Docker：权限 0600 的文件，Docker 把数据目录挂成卷。

不进 SQLite、发件箱或日志。写入是原子的：先写临时文件、落盘，再替换，写坏了旧文件还在。
"""

from __future__ import annotations

import base64
import contextlib
import json
import os
import stat
import sys
from pathlib import Path

from platerelay_daemon.log import DAEMON, Log

LOG = Log(DAEMON)

FORMAT_VERSION = 1
# 让别的程序即使拿到同一账户的 DPAPI 也不能直接解开这里的数据
_DPAPI_ENTROPY = b"platerelay-access-code/v1"


class AccessCodes:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._protection = "dpapi" if sys.platform == "win32" else "file"
        self._codes: dict[str, str] = self._load()

    def get(self, printer_id: str) -> str | None:
        return self._codes.get(printer_id)

    def put(self, printer_id: str, access_code: str) -> None:
        """写盘成功才返回；失败抛异常，内存里的值也不变。"""
        codes = {**self._codes, printer_id: access_code}
        self._write(codes)
        self._codes = codes

    def forget(self, printer_id: str) -> None:
        if printer_id not in self._codes:
            return
        codes = {key: value for key, value in self._codes.items() if key != printer_id}
        self._write(codes)
        self._codes = codes

    # 读写文件

    def _load(self) -> dict[str, str]:
        if not self.path.exists():
            return {}
        if self._protection == "file":
            mode = stat.S_IMODE(self.path.stat().st_mode)
            if mode & 0o077:
                LOG.warn("access code file was readable by others, permissions changed to 600", mode=f"{mode:o}")
                os.chmod(self.path, 0o600)
        data = json.loads(self.path.read_text(encoding="utf-8"))
        if data.get("version") != FORMAT_VERSION:
            raise ValueError(f"unknown access code file version: {data.get('version')}")
        protection = data.get("protection")
        if protection != self._protection:
            # 例如把 Linux 上的数据目录拷到 Windows：这些访问码解不开，按没有处理，由管理员重填
            LOG.warn("access codes ignored, they were stored on another system; enter them again in the panel", stored=protection, expected=self._protection)
            return {}
        codes: dict[str, str] = {}
        for printer_id, value in data.get("codes", {}).items():
            try:
                codes[printer_id] = self._unprotect(value)
            except Exception:
                LOG.warn("an access code cannot be decrypted, enter it again in the panel", ids={"printerId": printer_id})
        return codes

    def _write(self, codes: dict[str, str]) -> None:
        payload = json.dumps(
            {
                "version": FORMAT_VERSION,
                "protection": self._protection,
                "codes": {printer_id: self._protect(code) for printer_id, code in sorted(codes.items())},
            },
            ensure_ascii=False,
        ).encode("utf-8")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_name(self.path.name + ".tmp")
        with contextlib.suppress(FileNotFoundError):
            temporary.unlink()
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600)
        try:
            with os.fdopen(descriptor, "wb") as handle:
                handle.write(payload)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(temporary, self.path)
        except BaseException:
            with contextlib.suppress(FileNotFoundError):
                temporary.unlink()
            raise
        _fsync_directory(self.path.parent)

    def _protect(self, access_code: str) -> str:
        raw = access_code.encode("utf-8")
        if self._protection == "dpapi":
            raw = _dpapi_protect(raw)
        return base64.b64encode(raw).decode("ascii")

    def _unprotect(self, value: str) -> str:
        raw = base64.b64decode(value)
        if self._protection == "dpapi":
            raw = _dpapi_unprotect(raw)
        return raw.decode("utf-8")


def _fsync_directory(directory: Path) -> None:
    """让替换操作本身也落盘。Windows 不支持打开目录，跳过。"""
    if sys.platform == "win32":
        return
    descriptor = os.open(directory, os.O_RDONLY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


# Windows 数据保护接口（DPAPI）

_CRYPTPROTECT_UI_FORBIDDEN = 0x1


def _dpapi_call(function_name: str, data: bytes) -> bytes:
    import ctypes
    from ctypes import wintypes

    class DataBlob(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]

    def blob(value: bytes) -> tuple[DataBlob, ctypes.Array]:
        buffer = ctypes.create_string_buffer(value, len(value))
        return DataBlob(len(value), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_char))), buffer

    crypt32 = ctypes.WinDLL("crypt32", use_last_error=True)  # type: ignore[attr-defined]
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)  # type: ignore[attr-defined]
    data_in, _keep_in = blob(data)
    entropy, _keep_entropy = blob(_DPAPI_ENTROPY)
    data_out = DataBlob()
    function = getattr(crypt32, function_name)
    # 两个函数参数布局相同：输入、描述、附加熵、保留、提示、标志、输出
    ok = function(ctypes.byref(data_in), None, ctypes.byref(entropy), None, None, _CRYPTPROTECT_UI_FORBIDDEN, ctypes.byref(data_out))
    if not ok:
        raise OSError(ctypes.get_last_error(), f"{function_name} failed")
    try:
        return ctypes.string_at(data_out.pbData, data_out.cbData)
    finally:
        kernel32.LocalFree(data_out.pbData)


def _dpapi_protect(data: bytes) -> bytes:
    return _dpapi_call("CryptProtectData", data)


def _dpapi_unprotect(data: bytes) -> bytes:
    return _dpapi_call("CryptUnprotectData", data)

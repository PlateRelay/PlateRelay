"""假面板：按契约收发消息，daemon 的集成测试对着它跑。

它真的校验挑战签名、真的按契约解析每一条消息，但没有任何业务：只把收到的东西记下来，
测试自己决定发什么命令。
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from aiohttp import WSMsgType, web
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

from platerelay_daemon.link import new_id
from platerelay_daemon.protocol import needs_ack, parse_message

ENROLL_TOKEN = "pre_" + "A" * 43
SECOND_TOKEN = ENROLL_TOKEN[:-1] + "B"


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class FakePanel:
    def __init__(self) -> None:
        self.daemons: dict[str, bytes] = {}  # daemonId -> 公钥 DER
        self.printers: list[dict[str, Any]] = []
        self.files: dict[str, bytes] = {}
        self.received: list[tuple[str, dict[str, Any]]] = []
        self.acks: list[dict[str, Any]] = []
        self.acking = True
        self.download_failures = 0
        # 正在更换密钥的守护进程：令牌是给它用的
        self.rekeying: str | None = None
        self.download_delay = 0.0
        # 下载时每块之间停这么久；块数见 _file
        self.download_chunk_delay = 0.0
        self.transfer_idle_timeout = 20
        self.downloading = 0
        self.most_downloading = 0
        # 面板的恢复代次：从备份恢复后才会变
        self.recovery_generation = str(uuid.uuid4())
        self.connections = 0
        # 为 True 时面板不接受 daemon 连上来（模拟面板停机）
        self.refusing = False
        # 为 True 时面板收下连接但不回质询
        self.silent = False
        self._socket: web.WebSocketResponse | None = None
        self._arrived = asyncio.Condition()
        self._seen_ids: list[str] = []
        self._runner: web.AppRunner | None = None
        self.port = 0

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    async def start(self) -> None:
        app = web.Application()
        app.add_routes([
            web.post("/daemon/v1/enroll", self._enroll),
            web.get("/daemon/v1/ws", self._ws),
            web.get("/healthz", self._healthz),
            web.get("/daemon/v1/files/{file_id}", self._file),
        ])
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        site = web.TCPSite(self._runner, "127.0.0.1", self.port)
        await site.start()
        self.port = site._server.sockets[0].getsockname()[1]

    async def stop(self) -> None:
        if self._socket is not None:
            await self._socket.close()
        if self._runner is not None:
            await self._runner.cleanup()

    # 测试用的操作

    def add_printer(self, host: str, serial: str, **extra: Any) -> str:
        printer_id = str(uuid.uuid4())
        self.printers.append({
            "printerId": printer_id, "brand": "sim", "serial": serial, "host": host,
            "currentJobRef": None, "cleanupJobRefs": [], **extra,
        })
        return printer_id

    def add_file(self, content: bytes) -> dict[str, Any]:
        file_id = str(uuid.uuid4())
        self.files[file_id] = content
        return {"fileId": file_id, "sha256": hashlib.sha256(content).hexdigest(), "sizeBytes": len(content)}

    async def send(self, message_type: str, body: dict[str, Any]) -> str:
        assert self._socket is not None, "daemon 还没连上"
        message_id = new_id()
        await self._socket.send_json({"id": message_id, "type": message_type, "ts": now(), "body": body})
        return message_id

    async def command(self, printer_id: str, kind: str, params: dict[str, Any], *, expires_in: float = 60) -> str:
        command_id = new_id()
        expires = (datetime.now(UTC) + timedelta(seconds=expires_in)).isoformat().replace("+00:00", "Z")
        await self.send("command", {"commandId": command_id, "printerId": printer_id, "kind": kind, "recoveryGeneration": self.recovery_generation, "expiresAt": expires, "params": params})
        return command_id

    async def start_job(
        self,
        printer_id: str,
        file: dict[str, Any],
        *,
        expected_run_seq: int,
        job_ref: str | None = None,
        mapping: list[dict[str, Any]] | None = None,
        print_options: dict[str, str] | None = None,
    ) -> tuple[str, str]:
        job_ref = job_ref or new_id()
        params: dict[str, Any] = {
            "jobRef": job_ref, "expectedRunSeq": expected_run_seq, "file": file, "plateIndex": 1,
            "bedType": "textured_pei", "mapping": mapping or [{"sliceSlot": 0, "extruder": 1, "unit": 0, "slot": 0}], "timelapse": False,
        }
        if print_options is not None:
            params["printOptions"] = print_options
        command_id = await self.command(printer_id, "job.start", params)
        return job_ref, command_id

    async def send_access_code(self, printer_id: str, access_code: str) -> dict[str, Any]:
        """把访问码交给 daemon，等它回确认（成功或拒绝）。"""
        message_id = await self.send("printer.access_code", {"printerId": printer_id, "accessCode": access_code})
        return await self.wait_for(lambda: next((ack for ack in self.acks if ack["id"] == message_id), None))

    async def drop_connection(self) -> None:
        if self._socket is not None:
            await self._socket.close()

    def events(self, kind: str | None = None) -> list[dict[str, Any]]:
        return [body for message_type, body in self.received if message_type == "printer.event" and (kind is None or body["kind"] == kind)]

    def results(self, command_id: str) -> list[dict[str, Any]]:
        return [body for message_type, body in self.received if message_type == "command.result" and body["commandId"] == command_id]

    def last_snapshot(self, printer_id: str) -> dict[str, Any] | None:
        for message_type, body in reversed(self.received):
            if message_type == "printer.snapshot" and body["printerId"] == printer_id:
                return body
        return None

    async def wait_for(self, predicate, timeout: float = 10.0):
        async with self._arrived:
            return await asyncio.wait_for(self._arrived.wait_for(predicate), timeout)

    async def wait_event(self, kind: str, timeout: float = 10.0, **match: Any) -> dict[str, Any]:
        def find():
            for body in self.events(kind):
                if all(body.get(key) == value for key, value in match.items()):
                    return body
            return None

        return await self.wait_for(find, timeout)

    async def wait_result(self, command_id: str, status: str, timeout: float = 10.0) -> dict[str, Any]:
        return await self.wait_for(lambda: next((item for item in self.results(command_id) if item["status"] == status), None), timeout)

    async def wait_snapshot(self, printer_id: str, predicate, timeout: float = 10.0) -> dict[str, Any]:
        """等到收到过一份满足条件的快照（不一定是最新的一份）。"""

        def find():
            for message_type, body in reversed(self.received):
                if message_type == "printer.snapshot" and body["printerId"] == printer_id and predicate(body):
                    return body
            return None

        return await self.wait_for(find, timeout)

    # 接口

    async def _enroll(self, request: web.Request) -> web.Response:
        body = await request.json()
        if body["token"] not in (ENROLL_TOKEN, SECOND_TOKEN):
            return web.json_response({"title": "invalid token"}, status=401)
        daemon_id = self.rekeying or str(uuid.uuid4())
        self.daemons[daemon_id] = base64.b64decode(body["publicKey"])
        return web.json_response({"daemonId": daemon_id}, status=201)

    async def _healthz(self, request: web.Request) -> web.Response:
        return web.json_response({"status": "ok"})

    async def _file(self, request: web.Request) -> web.Response:
        if request.headers.get("Authorization") != "Bearer test-http-token":
            return web.Response(status=401)
        await asyncio.sleep(self.download_delay)
        if self.download_failures > 0:
            self.download_failures -= 1
            return web.Response(status=503)
        content = self.files.get(request.match_info["file_id"])
        if content is None or "jobRef" not in request.query:
            return web.Response(status=404)
        self.downloading += 1
        self.most_downloading = max(self.most_downloading, self.downloading)
        try:
            response = web.StreamResponse(headers={"Content-Length": str(len(content))})
            await response.prepare(request)
            size = max(1, len(content) // 4)
            for start in range(0, len(content), size):
                await response.write(content[start:start + size])
                await asyncio.sleep(self.download_chunk_delay)
            return response
        finally:
            self.downloading -= 1

    async def _ws(self, request: web.Request) -> web.WebSocketResponse:
        socket = web.WebSocketResponse()
        await socket.prepare(request)
        if self.refusing:
            await socket.close(code=1013)
            return socket
        hello = parse_message(json.loads((await socket.receive()).data)).body
        daemon_id = str(hello.daemonId.root)
        if self.silent:
            await socket.receive()
            return socket
        nonce = base64.b64encode(os.urandom(32)).decode()
        await socket.send_json({"id": new_id(), "type": "challenge", "ts": now(), "body": {"nonce": nonce, "serverTime": now()}})
        auth = parse_message(json.loads((await socket.receive()).data)).body
        public_key = serialization.load_der_public_key(self.daemons[daemon_id])
        signed = f"platerelay-daemon-auth/v1\n{daemon_id}\n{nonce}\n{self.url}".encode()
        try:
            public_key.verify(base64.b64decode(auth.signature), signed, padding.PSS(mgf=padding.MGF1(hashes.SHA256()), salt_length=32), hashes.SHA256())
        except Exception:
            await socket.close(code=4401)
            return socket
        self.connections += 1
        await socket.send_json({"id": new_id(), "type": "welcome", "ts": now(), "body": {
            "sessionId": str(uuid.uuid4()), "protocolVersion": "1.0", "recoveryGeneration": self.recovery_generation, "serverTime": now(), "heartbeatSeconds": 15,
            "httpToken": "test-http-token", "httpTokenExpiresAt": now(), "printers": self.printers,
            "config": {
                "snapshot": {"watchedSeconds": 5, "unwatchedSeconds": 60, "staggerSeconds": 1, "uploadKbps": 512},
                "transferIdleTimeoutSeconds": self.transfer_idle_timeout,
            },
        }})
        self._socket = socket
        async for message in socket:
            if message.type != WSMsgType.TEXT:
                continue
            frame = json.loads(message.data)
            parsed = parse_message(frame)  # 不合契约直接让测试失败
            message_type = parsed.envelope.type
            # 面板按 JSON 类型严格校验，默认的宽松校验会把 "on" 当成 true 放过去
            type(parsed.body).model_validate_json(json.dumps(frame["body"]), strict=True)
            if message_type == "ping":
                await socket.send_json({"id": new_id(), "type": "pong", "ts": now(), "body": {}})
                continue
            if message_type == "ack":
                async with self._arrived:
                    self.acks.append(frame["body"])
                    self._arrived.notify_all()
                continue
            if message_type == "pong":
                continue
            if needs_ack(message_type):
                if not self.acking:
                    continue
                await socket.send_json({"id": new_id(), "type": "ack", "ts": now(), "body": {"id": frame["id"]}})
                if any(seen_id == frame["id"] for seen_id in self._seen_ids):
                    continue
                self._seen_ids.append(frame["id"])
            async with self._arrived:
                self.received.append((message_type, frame["body"]))
                self._arrived.notify_all()
        if self._socket is socket:
            self._socket = None
        return socket


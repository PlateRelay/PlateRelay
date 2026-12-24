"""和面板的控制通道：永远是 daemon 主动连出去。

负责：握手和挑战认证、心跳、断线后退避重连、和面板的时钟差、发件箱（没被确认的消息落盘，
重连后按原顺序重发）、收到的消息先按契约校验再交给上层。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import random
import time
import uuid
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Protocol
from urllib.parse import urlsplit

import aiohttp
from pydantic import BaseModel

from platerelay_daemon.log import PANEL, Log, duration
from platerelay_daemon.protocol import (
    PROTOCOL_VERSION,
    InvalidBody,
    InvalidEnvelope,
    UnknownType,
    needs_ack,
    parse_message,
    v1,
)
from platerelay_daemon.store import OutboxMessage, Store

from .keys import DaemonKeys

LOG = Log(PANEL)

CLOSE_BAD_SIGNATURE = 4401
CLOSE_KEY_INVALID = 4403  # 面板已删除这个守护进程，或已为它更换密钥
CLOSE_REPLACED = 4409
CLOSE_UPGRADE_REQUIRED = 4426
# 从连上到认证通过最多这么久，和面板那边一致
HANDSHAKE_TIMEOUT = 60
CONNECT_TIMEOUT = 10
RECONNECT_MAX_SECONDS = 60
REMEMBERED_IDS = 5000
ACCESS_CODE = "printer.access_code"


class KeyRejected(Exception):
    """The panel deleted this daemon or replaced its key: connecting again cannot help."""


class DaemonTooOld(Exception):
    def __init__(self, upgrade_command: str) -> None:
        super().__init__("daemon is too old for this panel")
        self.upgrade_command = upgrade_command


class EnrollFailed(Exception):
    """Registration did not happen. `hints` tell the person what to do next."""

    def __init__(self, message: str, *hints: str, retry: bool = False) -> None:
        super().__init__(message)
        self.hints = hints
        self.retry = retry  # trying the same thing again may work


def new_id() -> str:
    """UUIDv7：前 48 位是毫秒时间戳，其余随机。"""
    millis = int(datetime.now(UTC).timestamp() * 1000)
    value = (millis << 80) | (0x7 << 76) | (random.getrandbits(12) << 64) | (0b10 << 62) | random.getrandbits(62)
    return str(uuid.UUID(int=value))


def origin_of(panel_url: str) -> str:
    parts = urlsplit(panel_url)
    return f"{parts.scheme}://{parts.netloc}"


def check_panel_url(panel_url: str, allow_insecure_localhost: bool) -> None:
    parts = urlsplit(panel_url)
    if parts.scheme == "https":
        return
    if parts.scheme == "http" and allow_insecure_localhost and parts.hostname in ("localhost", "127.0.0.1", "::1"):
        return
    raise ValueError("the panel address must start with https://")


class SilentPanel(TimeoutError):
    def __init__(self, seconds: float) -> None:
        super().__init__(f"no data for {seconds:g}s")
        self.seconds = seconds


def describe_failure(error: BaseException) -> tuple[str, str | None]:
    """What went wrong with a connection, in words, and the detail that goes after it."""
    if isinstance(error, SilentPanel):
        return f"connection timed out after {error.seconds:g}s without data", None
    if isinstance(error, aiohttp.ConnectionTimeoutError):
        return f"connection timed out after {CONNECT_TIMEOUT}s", None
    if isinstance(error, aiohttp.ClientConnectorDNSError):
        return "connection failed", "DNS lookup failed"
    if isinstance(error, aiohttp.ClientConnectorCertificateError):
        return "connection failed, the certificate of the panel is not trusted", str(error.certificate_error)
    if isinstance(error, aiohttp.ClientResponseError):
        return "connection failed", f"HTTP {error.status}"
    if isinstance(error, TimeoutError):
        return f"handshake timed out after {HANDSHAKE_TIMEOUT}s", None
    if isinstance(error, OSError) and error.strerror:
        return "connection failed", error.strerror
    return "connection failed", str(error) or type(error).__name__


class LinkHandler(Protocol):
    async def on_welcome(self, welcome: v1.Welcome) -> None: ...
    async def on_message(self, message_type: str, body: BaseModel) -> None: ...
    async def on_access_code(self, body: v1.PrinterAccessCode) -> str | None: ...
    async def on_disconnected(self) -> None: ...


class PanelLink:
    def __init__(
        self,
        *,
        panel_url: str,
        daemon_id: str,
        keys: DaemonKeys,
        store: Store,
        hello: Callable[[], dict[str, Any]],
        allow_insecure_localhost: bool = False,
    ) -> None:
        check_panel_url(panel_url, allow_insecure_localhost)
        self.panel_url = panel_url.rstrip("/")
        self.daemon_id = daemon_id
        self._keys = keys
        self._store = store
        self._hello = hello
        self.handler: LinkHandler | None = None
        self._http: aiohttp.ClientSession | None = None
        self._socket: aiohttp.ClientWebSocketResponse | None = None
        self._ready = False
        self._clock_offset = timedelta(0)
        self._http_token: str | None = None
        self._seen: OrderedDict[str, None] = OrderedDict()
        self._stopped = False
        self._upgrade_command = ""
        # For the log: when the connection was lost and which failure was reported last
        self._lost_at: float | None = None
        self._reported: tuple[str, str | None] | None = None
        self.connected = asyncio.Event()

    # 时间：命令过不过期按面板的钟算

    def panel_now(self) -> datetime:
        return datetime.now(UTC) + self._clock_offset

    # 发送

    def send(self, message_type: str, body: dict[str, Any]) -> str:
        """发一条消息。要确认的先落盘进发件箱，连着就马上发；不要确认的没连上就丢掉。"""
        message = OutboxMessage(id=new_id(), type=message_type, ts=_timestamp(), body=body)
        if needs_ack(message_type):
            self._store.outbox_add(message)
        self._write(message.frame())
        return message.id

    def prepare(self, message_type: str, body: dict[str, Any]) -> OutboxMessage:
        """只生成消息、不发：调用方要把它和别的记录放进同一个事务，之后再 deliver。"""
        return OutboxMessage(id=new_id(), type=message_type, ts=_timestamp(), body=body)

    def deliver(self, message: OutboxMessage) -> None:
        self._write(message.frame())

    def _write(self, frame: dict[str, Any]) -> None:
        socket = self._socket
        if socket is None or not self._ready or socket.closed:
            return
        task = asyncio.ensure_future(socket.send_str(json.dumps(frame)))
        task.add_done_callback(lambda done: done.exception() if not done.cancelled() else None)

    # 连接循环

    async def run(self) -> None:
        delay = 1.0
        timeouts = aiohttp.ClientTimeout(total=None, sock_connect=CONNECT_TIMEOUT)
        async with aiohttp.ClientSession(timeout=timeouts) as http:
            self._http = http
            while not self._stopped:
                close_code, failure = None, ("connection lost", None)
                try:
                    close_code = await self._session(http)
                except (aiohttp.ClientError, TimeoutError, OSError) as error:
                    failure = describe_failure(error)
                finally:
                    was_ready = self._ready
                    self._ready, self._socket = False, None
                    self.connected.clear()
                    if was_ready and self.handler is not None:
                        await self.handler.on_disconnected()
                if self._stopped:
                    return
                if close_code == CLOSE_KEY_INVALID:
                    raise KeyRejected
                if close_code == CLOSE_UPGRADE_REQUIRED:
                    raise DaemonTooOld(self._upgrade_command)
                if was_ready:
                    delay = 1.0
                    self._lost_at, self._reported = time.monotonic(), None
                if close_code == CLOSE_BAD_SIGNATURE:
                    # Usually the panel moved to another address, or another panel answers at this one
                    failure = ("signature rejected, check that endpoint in the config file is the public address of the panel", None)
                elif close_code == CLOSE_REPLACED:
                    failure = ("replaced by another daemon with the same key", None)
                elif not was_ready and failure[0] == "connection lost":
                    failure = ("connection closed by the panel", str(close_code) if close_code else None)
                wait = delay * random.uniform(0.8, 1.2)
                self._report(failure, wait, serious=close_code == CLOSE_BAD_SIGNATURE)
                await asyncio.sleep(wait)
                delay = min(delay * 2, RECONNECT_MAX_SECONDS)

    def _report(self, failure: tuple[str, str | None], wait: float, *, serious: bool) -> None:
        """Retries that fail for the same reason are reported once."""
        if failure == self._reported:
            return
        self._reported = failure
        message, detail = failure
        (LOG.error if serious else LOG.warn)(f"{message}, retrying in {duration(max(1, wait))}", error=detail)

    def stop(self) -> None:
        self._stopped = True
        if self._socket is not None:
            asyncio.ensure_future(self._socket.close())

    async def _session(self, http: aiohttp.ClientSession) -> int | None:
        url = self.panel_url.replace("http", "ws", 1) + "/daemon/v1/ws"
        async with asyncio.timeout(HANDSHAKE_TIMEOUT):
            socket = await http.ws_connect(url, heartbeat=None, max_msg_size=8 * 1024 * 1024)
        async with socket:
            self._socket = socket
            async with asyncio.timeout(HANDSHAKE_TIMEOUT):
                welcome = await self._handshake(socket)
            if welcome is None:
                return socket.close_code
            if welcome.serverTime is not None:
                self._clock_offset = welcome.serverTime.root - datetime.now(UTC)
            self._http_token = welcome.httpToken
            self._ready = True
            self._report_connected(str(welcome.sessionId.root))
            # 先让每台打印机报一份快照给面板对账，再补发断线期间攒下的消息
            if self.handler is not None:
                await self.handler.on_welcome(welcome)
            dropped = self._store.outbox_trim()
            if dropped:
                LOG.warn("messages waiting for the panel were too old or too many, the oldest were dropped", dropped=dropped)
            for message in self._store.outbox_pending():
                await socket.send_str(json.dumps(message.frame()))
            self.connected.set()
            heartbeat = asyncio.create_task(self._heartbeat(socket, welcome.heartbeatSeconds))
            try:
                await self._read(socket, welcome.heartbeatSeconds)
            finally:
                heartbeat.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await heartbeat
            return socket.close_code

    def _report_connected(self, session_id: str) -> None:
        ids = {"sessionId": session_id}
        if self._lost_at is None:
            LOG.info("connected", url=self.panel_url, ids=ids)
        else:
            LOG.info("reconnected", downtime=duration(time.monotonic() - self._lost_at), ids=ids)
        self._lost_at, self._reported = None, None

    async def _handshake(self, socket: aiohttp.ClientWebSocketResponse) -> v1.Welcome | None:
        await socket.send_str(json.dumps(_frame("hello", self._hello())))
        challenge = await self._expect(socket, v1.Challenge)
        if challenge is None:
            return None
        signature = self._keys.sign_challenge(self.daemon_id, challenge.nonce, origin_of(self.panel_url))
        await socket.send_str(json.dumps(_frame("auth", {"signature": signature})))
        return await self._expect(socket, v1.Welcome)

    async def _expect(self, socket: aiohttp.ClientWebSocketResponse, model: type[BaseModel]) -> Any:
        while True:
            message = await socket.receive()
            if message.type != aiohttp.WSMsgType.TEXT:
                return None
            try:
                parsed = parse_message(json.loads(message.data))
            except (ValueError, InvalidEnvelope, UnknownType, InvalidBody):
                continue
            if isinstance(parsed.body, v1.UpgradeRequired):
                # 只记下来给人看，daemon 不自动升级
                self._upgrade_command = parsed.body.upgradeCommand
                continue
            if isinstance(parsed.body, model):
                return parsed.body

    async def _heartbeat(self, socket: aiohttp.ClientWebSocketResponse, seconds: int) -> None:
        while True:
            await asyncio.sleep(seconds)
            await socket.send_str(json.dumps(_frame("ping", {})))

    async def _read(self, socket: aiohttp.ClientWebSocketResponse, heartbeat_seconds: int) -> None:
        while True:
            try:
                # 三个心跳周期什么都没收到，就当连接已经断了
                message = await socket.receive(timeout=heartbeat_seconds * 3)
            except TimeoutError:
                await socket.close()
                raise SilentPanel(heartbeat_seconds * 3) from None
            if message.type != aiohttp.WSMsgType.TEXT:
                return
            try:
                await self._on_frame(socket, json.loads(message.data))
            except json.JSONDecodeError:
                LOG.warn("message ignored, it is not JSON")

    async def _on_frame(self, socket: aiohttp.ClientWebSocketResponse, frame: Any) -> None:
        try:
            parsed = parse_message(frame)
        except InvalidEnvelope:
            LOG.warn("message ignored, its envelope is invalid")
            return
        except UnknownType as error:
            # 不认识的消息类型：确认后忽略，新版面板不会被老 daemon 卡住
            await self._ack(socket, error.message_id)
            return
        except InvalidBody as error:
            if error.message_type == ACCESS_CODE:
                # 带秘密的消息：不记内容，也不能当成功确认，回一个拒绝让面板提示重填
                detail = describe_invalid(error)
                LOG.warn("access code refused, the message is invalid", error=detail, ids={"messageId": error.message_id})
                await self._ack(socket, error.message_id, rejected={"reason": "INVALID", "detail": detail})
                return
            LOG.warn("message ignored, its content is invalid", type=error.message_type, ids={"messageId": error.message_id})
            await self._ack(socket, error.message_id)
            return
        message_type = parsed.envelope.type
        message_id = str(parsed.envelope.id.root)
        if isinstance(parsed.body, v1.Ack):
            self._store.outbox_ack(str(parsed.body.id.root))
            return
        if message_type == "ping":
            await socket.send_str(json.dumps(_frame("pong", {})))
            return
        if message_type == "pong":
            return
        if isinstance(parsed.body, v1.PrinterAccessCode):
            await self._on_access_code(socket, message_id, parsed.body)
            return
        if isinstance(parsed.body, v1.TokenRenew):
            self._http_token = parsed.body.httpToken
        elif message_id in self._seen:
            pass  # 重复投递：只确认，不再处理
        elif self.handler is not None:
            await self.handler.on_message(message_type, parsed.body)
        if needs_ack(message_type):
            self._remember(message_id)
            await self._ack(socket, message_id)

    async def _on_access_code(self, socket: aiohttp.ClientWebSocketResponse, message_id: str, body: v1.PrinterAccessCode) -> None:
        """访问码写进本机凭据存储成功才确认；失败回拒绝，也不记成已处理，面板重发时再试。"""
        if message_id not in self._seen:
            failure = "no handler" if self.handler is None else await self.handler.on_access_code(body)
            if failure is not None:
                await self._ack(socket, message_id, rejected={"reason": "STORE_FAILED", "detail": failure[:2000]})
                return
            self._remember(message_id)
        await self._ack(socket, message_id)

    def _remember(self, message_id: str) -> None:
        self._seen[message_id] = None
        while len(self._seen) > REMEMBERED_IDS:
            self._seen.popitem(last=False)

    async def _ack(self, socket: aiohttp.ClientWebSocketResponse, message_id: str, *, rejected: dict[str, str] | None = None) -> None:
        body: dict[str, Any] = {"id": message_id}
        if rejected is not None:
            body["rejected"] = rejected
        await socket.send_str(json.dumps(_frame("ack", body)))

    # 大文件不走控制通道

    async def download(self, file_id: str, job_ref: str, destination: Path, on_data: Callable[[], None]) -> None:
        """每收到一块数据调一次 on_data；多久没有数据算超时由调用方管，这里不限总时长。"""
        if self._http is None or self._http_token is None:
            raise ConnectionError("not connected to panel")
        url = f"{self.panel_url}/daemon/v1/files/{file_id}"
        headers = {"Authorization": f"Bearer {self._http_token}"}
        timeout = aiohttp.ClientTimeout(total=None)
        async with self._http.get(url, params={"jobRef": job_ref}, headers=headers, timeout=timeout) as response:
            response.raise_for_status()
            with destination.open("wb") as handle:
                async for chunk in response.content.iter_chunked(256 * 1024):
                    handle.write(chunk)
                    on_data()


def describe_invalid(error: InvalidBody) -> str:
    """校验错误的可读说明：哪个字段、违反哪条。不带输入值，免得把访问码带出去。"""
    parts = []
    for item in error.error.errors(include_input=False, include_url=False, include_context=False):
        location = ".".join(str(part) for part in item["loc"]) or "body"
        parts.append(f"{location}: {item['msg']}")
    return "; ".join(parts)[:2000]


def _timestamp() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _frame(message_type: str, body: dict[str, Any]) -> dict[str, Any]:
    return {"id": new_id(), "type": message_type, "ts": _timestamp(), "body": body}


async def enroll(panel_url: str, token: str, keys: DaemonKeys, *, name: str, platform: str, daemon_version: str) -> str:
    """用一次性令牌注册，换回 daemonId。令牌用完就作废，不写进配置或日志。"""
    request = v1.EnrollRequest(
        token=token,
        publicKey=keys.public_key_base64(),
        name=name,
        platform=platform,
        daemonVersion=daemon_version,
        protocolVersion=PROTOCOL_VERSION,
    )
    address = panel_url.rstrip("/")
    try:
        async with (
            aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=60, sock_connect=CONNECT_TIMEOUT)) as http,
            http.post(f"{address}/daemon/v1/enroll", json=request.model_dump(mode="json")) as response,
        ):
            if response.status == 401:
                raise EnrollFailed(
                    "token is invalid, expired or already used",
                    "Generate a new install command in the panel.",
                    "If someone else used the token, delete the unknown daemon there.",
                )
            if response.status >= 400:
                raise EnrollFailed(f"the panel answered HTTP {response.status}", (await response.text())[:200])
            return str(v1.EnrollResponse.model_validate(await response.json()).daemonId.root)
    except (aiohttp.ClientError, TimeoutError, OSError, ValueError) as error:
        message, detail = describe_failure(error)
        raise EnrollFailed(f"cannot reach {address} ({detail or message})", "Check the network and the panel address, then run it again.", retry=True) from error


Sender = Callable[[str, dict[str, Any]], Awaitable[None]]

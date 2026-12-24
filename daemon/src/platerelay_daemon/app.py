"""daemon 进程：把连接、存储和每台打印机的 worker 接在一起。"""

from __future__ import annotations

import asyncio
import platform
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel

from platerelay_daemon import __version__
from platerelay_daemon.config import DaemonSettings
from platerelay_daemon.credentials import AccessCodes
from platerelay_daemon.link import DaemonKeys, PanelLink
from platerelay_daemon.log import DAEMON, Log
from platerelay_daemon.models import OVERRIDES_FILE, ModelCatalog
from platerelay_daemon.paths import Paths
from platerelay_daemon.printers import PrinterWorker
from platerelay_daemon.protocol import PROTOCOL_VERSION, v1
from platerelay_daemon.registry import ADAPTERS
from platerelay_daemon.store import Store

LOG = Log(DAEMON)

# 面板下发设置之前用的值：传文件时连续这么多秒没有数据就算这次失败
DEFAULT_TRANSFER_IDLE_TIMEOUT = 60.0


class Daemon:
    def __init__(
        self,
        *,
        paths: Paths,
        panel_url: str,
        daemon_id: str,
        allow_insecure_localhost: bool = False,
        settings: DaemonSettings | None = None,
        on_panel_connection: Callable[[bool], None] | None = None,
    ) -> None:
        self.paths = paths
        self.work_dir = paths.spool
        self.work_dir.mkdir(parents=True, exist_ok=True)
        # 上次没传完的临时文件用不上了
        for leftover in self.work_dir.iterdir():
            leftover.unlink(missing_ok=True)
        self.store = Store(paths.database)
        self.keys = DaemonKeys.load_or_create(paths.key)
        self.access_codes = AccessCodes(paths.access_codes)
        self.models = ModelCatalog(ADAPTERS, paths.config_dir / OVERRIDES_FILE)
        self.boot_id = str(uuid.uuid4())
        self.daemon_id = daemon_id
        settings = settings or DaemonSettings()
        self.retry_delays = settings.retry_delays
        self.transfer_idle_timeout_seconds = DEFAULT_TRANSFER_IDLE_TIMEOUT
        self.download_slots = asyncio.Semaphore(settings.max_concurrent_panel_downloads)
        self.upload_slots = asyncio.Semaphore(settings.max_concurrent_printer_uploads)
        self.workers: dict[str, PrinterWorker] = {}
        self._commands: set[asyncio.Task] = set()
        self._assigned_before = False
        self._on_panel_connection = on_panel_connection or (lambda connected: None)
        self.link = PanelLink(
            panel_url=panel_url,
            daemon_id=daemon_id,
            keys=self.keys,
            store=self.store,
            hello=self._hello,
            allow_insecure_localhost=allow_insecure_localhost,
        )
        self.link.handler = self

    def _hello(self) -> dict[str, Any]:
        return {
            "daemonId": self.daemon_id,
            "protocolVersion": PROTOCOL_VERSION,
            "daemonVersion": __version__,
            "platform": platform.system().lower(),
            "bootId": self.boot_id,
            "adapters": [
                {
                    "brand": adapter.brand,
                    "version": adapter.version,
                    "models": [
                        {"modelId": model.model_id, "modelName": model.model_name, "bedTypes": list(model.bed_types)}
                        for model in self.models.models(adapter.brand)
                    ],
                }
                for adapter in ADAPTERS.values()
            ],
        }

    async def run(self) -> None:
        """Runs until stopped. Raises KeyRejected or DaemonTooOld when the panel will not accept this daemon again."""
        LOG.info("started", version=__version__, drivers=",".join(sorted(ADAPTERS)), ids={"home": str(self.paths.home), "daemonId": self.daemon_id})
        self.store.set_setting("started_at", datetime.now(UTC).isoformat())
        self._panel_connection(False)
        try:
            await self.link.run()
        finally:
            await self.close()

    async def close(self) -> None:
        self.link.stop()
        for task in list(self._commands):
            task.cancel()
        for worker in list(self.workers.values()):
            await worker.stop()
        self.workers.clear()
        self.store.close()

    def _panel_connection(self, connected: bool) -> None:
        self.store.set_setting("panel_connection", "connected" if connected else "connecting")
        self._on_panel_connection(connected)

    # 开打流程在"发起打印"落盘之后、发指令之前会调一下，测试用它模拟进程在这一刻被杀
    def before_start_command(self, pipeline: Any) -> None:
        return None

    # 访问码：面板交来后存在本机凭据存储里，不进 SQLite、不进日志

    def access_code(self, assignment: v1.AssignedPrinter) -> str | None:
        """本机没有这台打印机的访问码时返回 None。模拟打印机默认不需要访问码。"""
        code = self.access_codes.get(str(assignment.printerId.root))
        if code is None and assignment.brand == "sim":
            return ""
        return code

    async def on_access_code(self, body: v1.PrinterAccessCode) -> str | None:
        """先写进凭据存储，成功了才算收到；连接用的是旧访问码的打印机按新的重连。

        成功返回 None；失败返回给管理员看的诊断（不含访问码）。
        """
        printer_id = str(body.printerId.root)
        worker = self.workers.get(printer_id)
        log = worker.log if worker is not None else LOG
        try:
            self.access_codes.put(printer_id, body.accessCode)
        except Exception as error:
            detail = f"{type(error).__name__}: {error}".replace(body.accessCode, "***")
            log.error("access code not saved", error=detail, ids={"printerId": printer_id})
            return detail
        log.info("access code saved", ids={"printerId": printer_id})
        if worker is not None:
            await worker.reconnect()
        return None

    # 面板来的消息

    async def on_welcome(self, welcome: v1.Welcome) -> None:
        self._panel_connection(True)
        self._apply_generation(str(welcome.recoveryGeneration.root))
        self._apply_config(welcome.config)
        await self._apply_assignment(welcome.printers)
        # 每台打印机先报一份快照，面板拿它对账
        for worker in self.workers.values():
            worker.send_snapshot_now()

    async def on_disconnected(self) -> None:
        self._panel_connection(False)

    async def on_message(self, message_type: str, body: BaseModel) -> None:
        if isinstance(body, v1.PrintersAssign):
            await self._apply_assignment(body.printers)
        elif isinstance(body, v1.ConfigUpdate):
            self._apply_config(body.root)
        elif isinstance(body, v1.Command):
            self._on_command(body.root)

    @property
    def recovery_generation(self) -> str | None:
        return self.store.recovery_generation()

    def _apply_generation(self, generation: str) -> None:
        """面板从备份恢复后会换一个新代次：旧代次下还没发开打的流水线一律作废，不能等它们下载完再绕过恢复去开打。

        已经可能发过开打的不重放，也不去停真实运行，交给对账。
        """
        previous = self.store.recovery_generation()
        if previous == generation:
            return
        self.store.set_setting("recovery_generation", generation)
        if previous is None:
            return
        voided = 0
        for worker in self.workers.values():
            for pipeline in list(worker.pipelines.values()):
                if not pipeline.start_issued:
                    pipeline.void()
                    voided += 1
        LOG.warn("the panel was restored from a backup, jobs not yet started were dropped", dropped=voided)

    def _apply_config(self, config: v1.DaemonConfig) -> None:
        self.transfer_idle_timeout_seconds = float(config.transferIdleTimeoutSeconds)

    async def _apply_assignment(self, printers: list[v1.AssignedPrinter]) -> None:
        """面板每次发的都是完整列表：不在列表里的打印机断开并忘掉。"""
        wanted = {str(printer.printerId.root): printer for printer in printers}
        for printer_id in self.workers.keys() - wanted.keys():
            removed = self.workers.pop(printer_id)
            await removed.stop()
            removed.log.info("removed")
            self.store.forget_printer(printer_id)
            self.access_codes.forget(printer_id)
        for printer_id, assignment in wanted.items():
            worker = self.workers.get(printer_id)
            if worker is not None:
                old = worker.assignment
                same_target = (old.host, old.serial, old.brand) == (assignment.host, assignment.serial, assignment.brand)
                if same_target:
                    worker.assignment = assignment
                    continue
                await worker.stop()  # 地址变了：按新的重连，本地状态留着
                if old.host != assignment.host:
                    worker.log.info("IP changed", ip=assignment.host, previous=old.host)
            adapter = ADAPTERS.get(assignment.brand)
            if adapter is None:
                LOG.error("no driver for this brand, printer not used", brand=assignment.brand, ip=assignment.host, ids={"printerId": printer_id, "serial": assignment.serial})
                self.workers.pop(printer_id, None)
                continue
            added = worker is None and self._assigned_before
            worker = self.workers[printer_id] = PrinterWorker(self, assignment, adapter)
            if added:
                worker.log.info("added", ip=assignment.host)
            worker.start()
        self._assigned_before = True

    def _on_command(self, command: Any) -> None:
        command_id = str(command.commandId.root)
        printer_id = str(command.printerId.root)
        worker = self.workers.get(printer_id)
        # 执行之前先把命令 ID 写进硬盘：同一条命令最多执行一次，重启也一样
        if not self.store.command_claim(command_id, command.expiresAt.root):
            return
        if worker is None:
            self.link.send("command.result", {"commandId": command_id, "status": "REJECTED", "code": "INVALID_PARAMS", "message": "UNKNOWN_PRINTER"})
            return
        if str(command.recoveryGeneration.root) != self.recovery_generation:
            # 面板恢复备份之前发的命令：不执行
            worker.result(command_id, "REJECTED", code="STALE_GENERATION")
            return
        if self.link.panel_now() > command.expiresAt.root:
            # 过期的命令永远不再执行：断线很久之后，积压的旧"开打"不会突然被执行
            worker.result(command_id, "EXPIRED")
            return
        task = asyncio.create_task(worker.handle_command(command), name=f"command-{command_id}")
        self._commands.add(task)
        task.add_done_callback(self._command_done)

    def _command_done(self, task: asyncio.Task) -> None:
        self._commands.discard(task)
        if not task.cancelled() and task.exception() is not None:
            LOG.error("command crashed", exc=task.exception())

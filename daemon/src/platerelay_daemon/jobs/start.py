"""一条"开打"命令在 daemon 里的全过程：

    排队 → 下载 → 核对 → 传到打印机 → 开打前检查 → 发起打印（落盘）→ 发开打指令

"发起打印"是分界线：之前出任何事，开打指令一定没发过，可以干净地退回；
之后不再重试任何一步，结果只看打印机上报。
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import shutil
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any

from platerelay_daemon.adapter_api import (
    RUNNING_STATES,
    AdapterError,
    SlotMapping,
    StartJob,
)
from platerelay_daemon.log import duration, size

if TYPE_CHECKING:
    from platerelay_daemon.printers.worker import PrinterWorker

# Below this much free space, say so before the disk is full
LOW_DISK_BYTES = 1_000_000_000


class _StepFailed(Exception):
    pass


class IdleTimeout(TimeoutError):
    def __init__(self, seconds: float) -> None:
        super().__init__(f"no data for {seconds:g} seconds")
        self.seconds = seconds


_GIVE_UP_REASONS = {
    "PRINTER_BUSY": "printer is busy",
    "PRINTER_USED": "printer was used after the job was sent",
    "STALE_GENERATION": "the panel was restored from a backup",
}


class StartPipeline:
    def __init__(self, worker: PrinterWorker, command: Any) -> None:
        from platerelay_daemon.printers.worker import file_name, task_name

        self.worker = worker
        self.command_id = str(command.commandId.root)
        self.params = command.params
        self.job_ref = str(command.params.jobRef.root)
        self.remote_name = file_name(self.job_ref)
        self.task_name = task_name(self.job_ref)
        self.stage = "QUEUED"
        self.start_issued = False
        self.attempts: list[dict[str, Any]] = []
        self._task: asyncio.Task | None = None
        self._uploaded = False
        self._sight_epoch: int | None = None
        self.generation = str(command.recoveryGeneration.root)

    @property
    def _daemon(self):
        return self.worker.daemon

    @property
    def _log(self):
        return self.worker.log

    @property
    def _ids(self) -> dict[str, str]:
        return {"jobRef": self.job_ref, "commandId": self.command_id}

    def begin(self) -> None:
        store = self._daemon.store
        if store.no_start_has(self.job_ref) or store.job_end_kind(self.job_ref):
            self.worker.pipelines.pop(self.job_ref, None)
            self.worker.result(self.command_id, "REJECTED", code="RUN_MISMATCH")
            return
        store.start_add(self.job_ref, self.worker.printer_id, self.command_id, self.params.model_dump(mode="json"))
        # 进了队列就算开始执行，之后不会因为排队而过期
        self._log.info("job received", ids=self._ids)
        self._progress("queued")
        self._task = asyncio.create_task(self._run(), name=f"start-{self.job_ref}")

    def abort(self) -> None:
        """daemon 要退出了：只停下协程，收尾留给下次启动。"""
        if self._task is not None:
            self._task.cancel()

    def _progress(self, step: str) -> None:
        data: dict[str, Any] = {"step": step}
        if self.attempts:
            data["attempts"] = self.attempts
        self.worker.result(self.command_id, "ACCEPTED", data=data)
        self.worker.request_snapshot()

    # 主流程

    async def _run(self) -> None:
        local = self._daemon.work_dir / f"{self.job_ref}.3mf"
        try:
            await self._with_retries("download", self._daemon.download_slots, lambda on_data: self._download(local, on_data))
            await self._with_retries("upload", self._daemon.upload_slots, lambda on_data: self._upload(local, on_data))
            await self._issue_start()
        except _StepFailed:
            await self._give_up("FAILED", "TRANSFER_FAILED")
        except asyncio.CancelledError:
            raise
        except Exception as error:
            self._log.error("starting the job crashed", exc=error, ids=self._ids)
            if not self.start_issued:
                await self._give_up("FAILED", "INTERNAL")
        finally:
            with contextlib.suppress(OSError):
                local.unlink()

    async def _with_retries(self, step: str, slots: asyncio.Semaphore, action: Callable[[Callable[[], None]], Awaitable[None]]) -> None:
        """等到空位才开始传；等下一次重试时把空位让出来，一台连不上的打印机不会挡住别的。"""
        delays = self._daemon.retry_delays
        for attempt in range(len(delays) + 1):
            try:
                async with slots:
                    if attempt == 0:
                        self.stage = "DOWNLOADING" if step == "download" else "UPLOADING"
                        self._progress(step)
                    await self._until_idle(action)
                return
            except asyncio.CancelledError:
                raise
            except Exception as error:
                # 每次失败都记下来给面板看；下一次重试会覆盖没传完的文件
                self._log_failure(step, error, delays[attempt] if attempt < len(delays) else None)
                self.attempts.append({"step": step, "error": _describe(error), "at": datetime.now(UTC).isoformat().replace("+00:00", "Z")})
                if attempt == len(delays):
                    raise _StepFailed from error
                self._progress(step)
                await asyncio.sleep(delays[attempt])

    def _log_failure(self, step: str, error: Exception, retry_in: float | None) -> None:
        """Retries that fail for the same reason are logged once; giving up always is."""
        same = bool(self.attempts) and self.attempts[-1]["step"] == step and self.attempts[-1]["error"] == _describe(error)
        what = f"{step} failed"
        if isinstance(error, IdleTimeout):
            what = f"{step} timed out after {error.seconds:g}s without data"
        detail = None if isinstance(error, IdleTimeout) else _describe(error)
        if retry_in is None:
            self._log.error(f"{what}, giving up", error=detail, ids=self._ids)
        elif not same:
            self._log.warn(f"{what}, retrying in {duration(retry_in)}", error=detail, ids=self._ids)

    async def _until_idle(self, action: Callable[[Callable[[], None]], Awaitable[None]]) -> None:
        """只要一直有数据就不限总时长；连续一段时间没有数据才算超时。"""
        idle_seconds = self._daemon.transfer_idle_timeout_seconds
        loop = asyncio.get_running_loop()
        try:
            async with asyncio.timeout(idle_seconds) as limit:

                def on_data() -> None:
                    # 已经到点的不能再续
                    if not limit.expired():
                        limit.reschedule(loop.time() + idle_seconds)

                await action(on_data)
        except TimeoutError as error:
            if limit.expired():
                raise IdleTimeout(idle_seconds) from error
            raise

    async def _download(self, local: Path, on_data: Callable[[], None]) -> None:
        file = self.params.file
        free = shutil.disk_usage(local.parent).free
        if free < LOW_DISK_BYTES:
            self._log.warn("disk of this computer is almost full", free=size(free))
        await self._daemon.link.download(str(file.fileId.root), self.job_ref, local, on_data)
        digest = hashlib.sha256()
        received = 0
        with local.open("rb") as handle:
            while chunk := await asyncio.to_thread(handle.read, 1024 * 1024):
                digest.update(chunk)
                received += len(chunk)
                on_data()
        if received != file.sizeBytes or digest.hexdigest() != file.sha256.lower():
            raise ValueError("downloaded file does not match size or sha256")
        self._log.info("file downloaded from panel", size=size(received), ids=self._ids)

    async def _upload(self, local: Path, on_data: Callable[[], None]) -> None:
        worker = self.worker
        if worker.session is None or not worker.sight.connected:
            raise ConnectionError("printer_unreachable")
        if self._sight_epoch is None:
            self._sight_epoch = worker.sight.epoch
        # 先记进清单再传：传到一半失败留下的残片也算我们的，之后才能删
        self._daemon.store.file_add(worker.printer_id, self.remote_name, self.job_ref)
        self._uploaded = True
        remote = await worker.session.upload(local, self.remote_name, on_data)
        if remote.size_bytes is not None and remote.size_bytes != self.params.file.sizeBytes:
            raise ValueError("uploaded file size mismatch")
        self._log.info("file uploaded to printer", ids=self._ids)

    async def _issue_start(self) -> None:
        worker = self.worker
        store = self._daemon.store
        if store.no_start_has(self.job_ref):
            return
        link = self._daemon.link
        while not link.connected.is_set():
            # 和面板断开了：不发开打，等重连握手完成。面板若在这期间从备份恢复，
            # 握手时就会作废这条流水线，不会绕过恢复去开打
            await link.connected.wait()
        if store.no_start_has(self.job_ref):
            return
        if self._daemon.recovery_generation != self.generation:
            await self._give_up("REJECTED", "STALE_GENERATION")
            return
        if worker.snap.state in RUNNING_STATES:
            # 打印机正在跑别的任务：什么都不发
            await self._give_up("REJECTED", "NOT_ALLOWED_IN_STATE", message="PRINTER_BUSY")
            return
        seen_all_along = worker.sight.connected and worker.sight.epoch == self._sight_epoch
        if worker.run_seq != self.params.expectedRunSeq or not seen_all_along:
            # 派单之后打印机跑过东西，或者传文件期间有一段时间看不到它：
            # 板子可能没清，不能开打
            await self._give_up("REJECTED", "NOT_ALLOWED_IN_STATE", message="PRINTER_USED")
            return
        mapping = tuple(SlotMapping(item.sliceSlot, item.extruder, item.unit, item.slot, item.hotend) for item in self.params.mapping)
        options = self.params.printOptions.model_dump(exclude_none=True, mode="json") if self.params.printOptions else {}
        job = StartJob(
            remote_file=self.remote_name,
            task_name=self.task_name,
            plate_index=self.params.plateIndex,
            bed_type=self.params.bedType,
            mapping=mapping,
            timelapse=self.params.timelapse,
            print_options=options,
        )
        # 先落盘"发起打印"，再发指令：重启后据此知道指令可能已经发出，不能重发
        store.start_mark_issued(self.job_ref)
        self.start_issued = True
        self.stage = "ISSUED"
        self._daemon.before_start_command(self)
        try:
            assert worker.session is not None
            await worker.session.start(job)
        except AdapterError as error:
            if error.error_class == "transient":
                # 说不清打印机收没收到：不重发、不下结论，等它上报
                self._log.warn("no answer to the start command, check the printer", error=error, ids=self._ids)
            else:
                # 打印机明确拒绝了，任务没有开始
                await self._give_up("FAILED", "DEVICE_REJECTED", message=str(error))
                return
        else:
            self.worker.result(self.command_id, "SENT", data={"attempts": self.attempts} if self.attempts else None)
        worker.emit_job_event("job.staged", self.job_ref)
        worker.request_snapshot()

    # 各种退出

    async def _give_up(self, status: str, code: str, message: str | None = None) -> None:
        """这条开打到此为止：写下不再开打，删掉自己传上去的文件，把原因回给面板。"""
        if code not in ("TRANSFER_FAILED", "INTERNAL"):  # those were logged where they happened
            reason = _GIVE_UP_REASONS.get(message or code, message or code)
            self._log.info("printer refused the job" if code == "DEVICE_REJECTED" else "job not started", reason=reason, ids=self._ids)
        store = self._daemon.store
        with store.transaction():
            store.no_start_add(self.job_ref)
            store.file_mark_delete(self.worker.printer_id, self.job_ref)
            store.start_remove(self.job_ref)
        self.worker.pipelines.pop(self.job_ref, None)
        data = {"attempts": self.attempts} if self.attempts else None
        self.worker.result(self.command_id, status, code=code, message=message, data=data)
        self.worker._schedule_cleanup()
        self.worker.request_snapshot()

    async def cancel(self, stop_command_id: str) -> None:
        """传文件期间被停止：中止传输，之后永远不再为这个任务发开打。"""
        self._daemon.store.no_start_add(self.job_ref)
        if self._task is not None:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self._task
        self.worker.end_job(self.job_ref, "job.cancelled", {"commandId": stop_command_id, "beforeStart": True})
        self.worker.request_snapshot()

    def void(self) -> None:
        """面板换了恢复代次：还没发开打的流水线作废，写下不再开打并清理自己传的文件。"""
        if self._task is not None:
            self._task.cancel()
        store = self._daemon.store
        with store.transaction():
            store.no_start_add(self.job_ref)
            store.file_mark_delete(self.worker.printer_id, self.job_ref)
            store.start_remove(self.job_ref)
        self.worker.pipelines.pop(self.job_ref, None)
        self.worker.result(self.command_id, "REJECTED", code="STALE_GENERATION")
        self.worker._schedule_cleanup()


def _describe(error: Exception) -> str:
    text = str(error)
    if isinstance(error, IdleTimeout):
        return f"TimeoutError: {text}"
    return f"{type(error).__name__}: {text}" if text else type(error).__name__

"""每台打印机一个 worker。业务判断都在这里，所有品牌共用：

- 把适配器给的状态转成发给面板的快照，同一台最多每秒一份；
- 比较前后两份状态，判断任务的开始、暂停、恢复、结束，以及它是系统派的还是外部的；
- 维护运行序号：每看到打印机开始一次运行加一；有一段时间看不到它、又证明不了它没跑过的也加一；
- 执行面板的命令：先查过期和台账，再交给适配器。
"""

from __future__ import annotations

import asyncio
import contextlib
import re
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from platerelay_daemon.adapter_api import (
    ENDED_STATES,
    OFFLINE_SNAPSHOT,
    RUNNING_STATES,
    Adapter,
    AdapterError,
    DeviceError,
    DeviceEvent,
    DeviceSnapshot,
    Hotend,
    HotendPlanRequest,
    ModelDescription,
    NormalizedState,
    NozzleGroup,
    PlanFilament,
    PrinterSession,
    PrinterTarget,
)
from platerelay_daemon.link.client import new_id
from platerelay_daemon.log import Log, Source, duration
from platerelay_daemon.protocol import v1
from platerelay_daemon.store import RunBinding

if TYPE_CHECKING:
    from platerelay_daemon.app import Daemon
    from platerelay_daemon.jobs.start import StartPipeline

# 面板只认这几种连不上的原因；适配器报的原话只写本机日志
_CONNECTION_REASONS = {
    "access_code_rejected": "AUTH_FAILED",
    "worker_restarted": "UNKNOWN",
    "serial_mismatch": "UNKNOWN",
}
_KNOWN_CONNECTION_REASONS = {"ACCESS_CODE_MISSING", "AUTH_FAILED", "UNREACHABLE", "TLS_FAILED", "LAN_MODE_REQUIRED", "UNSUPPORTED_MODEL", "DISABLED", "UNKNOWN"}


def connection_reason(raw: str) -> str:
    if raw.upper() in _KNOWN_CONNECTION_REASONS:
        return raw.upper()
    return _CONNECTION_REASONS.get(raw, "UNREACHABLE")

# Problems that retrying cannot solve: what to do about them, and how `status` calls them
_NEEDS_PERSON = {
    "access_code_rejected": ("wrong access code, update it in panel", "wrong access code"),
    "serial_mismatch": ("another printer answers at this address, check the IP in panel", "another printer at this address"),
}


def describe_disconnect(event: DeviceEvent, was_connected: bool) -> str:
    if event.waited is not None:
        text = f"connection timed out after {event.waited:g}s"
    else:
        text = "connection lost" if was_connected else "connection failed"
    return f"{text}, retrying in {duration(max(1, event.retry_in))}" if event.retry_in is not None else text


# Routine requests the panel sends on its own; logging each one would bury what people did
_ROUTINE_COMMANDS = frozenset({"refresh", "storage.list", "hotend.plan", "snapshot.mode", "snapshot.now", "camera.open", "camera.close", "timelapse.collect"})

SNAPSHOT_MIN_INTERVAL = 1.0
LAST_SEEN_WRITE_INTERVAL = 10.0
FILE_SUFFIX = ".gcode.3mf"
SYSTEM_NAME = re.compile(r"^pr-([0-9a-f]{12})(?:\.gcode\.3mf)?$")
PAUSED_STATES = (NormalizedState.PAUSED, NormalizedState.ERROR_PAUSED)
# 会终止任务的报错动作：和停止一样要核对目标运行
JOB_ENDING_ACTIONS = frozenset({"STOP", "ABORT_OPERATION"})


def task_name(job_ref: str) -> str:
    """系统任务在打印机上的名字。用 jobRef 的后 12 位：那是随机部分，前面的时间戳一分钟内会撞。"""
    return f"pr-{job_ref.replace('-', '')[-12:]}"


def file_name(job_ref: str) -> str:
    return task_name(job_ref) + FILE_SUFFIX


@dataclass
class Run:
    """打印机上正在跑的一次运行，以及它绑着的任务。

    面板派的任务和别处（打印机屏幕、其他软件）开的任务一样有任务 ID 和运行身份，只是来源不同。
    """

    name: str | None
    key: str  # 认出同一次运行用的：打印机给的运行标识，没有就用任务名
    job_ref: str
    run_identity: str
    source: str  # PANEL / EXTERNAL
    started_reported: bool = False
    paused: bool = False
    skipped: tuple[int, ...] = ()

    @property
    def external(self) -> bool:
        return self.source == "EXTERNAL"


def run_key(job: Any) -> str | None:
    if job is None:
        return None
    if job.run_key:
        return f"run:{job.run_key}"
    return f"name:{job.name}" if job.name else None


@dataclass
class _Sight:
    """看不看得到这台打印机。epoch 每断一次加一，别处用它判断"这段时间一直看得到"。"""

    connected: bool = False
    epoch: int = 0
    lost_at: datetime | None = None
    last_seen_written: float = 0.0


@dataclass
class _StopRequests:
    by_job: dict[str, str] = field(default_factory=dict)  # jobRef -> 面板停止命令的 ID


class PrinterWorker:
    def __init__(self, daemon: Daemon, assignment: v1.AssignedPrinter, adapter: type[Adapter]) -> None:
        self.daemon = daemon
        self.assignment = assignment
        self.printer_id = str(assignment.printerId.root)
        self._adapter = adapter
        self.session: PrinterSession | None = None
        self.snap: DeviceSnapshot = OFFLINE_SNAPSHOT
        self.run: Run | None = None
        self._ended_run: Run | None = None  # 刚结束的那次运行，打印机还停在它的结局上
        self.sight = _Sight()
        self.pipelines: dict[str, StartPipeline] = {}
        self._stops = _StopRequests()
        self._resolved_errors: set[str] = set()
        self._errors: dict[str, DeviceError] = {}
        self._seq = 0
        self._first_contact = True
        self._first_state = True
        self._task: asyncio.Task | None = None
        self._snapshot_task: asyncio.Task | None = None
        self._snapshot_dirty = False
        self._last_snapshot_at = 0.0
        self._cleanup_task: asyncio.Task | None = None

        self._commands: dict[str, dict[str, Any]] = {}  # command ID -> what to log when its result is known
        self._reported_down: str | None = None

        store = daemon.store
        known_printer = store.printer_assigned(self.printer_id, assignment.brand, assignment.host, assignment.serial)
        self._model_name, self._device_name = known_printer.model, known_printer.name
        self.log = Log(self._log_source)
        stored = store.run_seq(self.printer_id)
        if stored is None:
            # 没有本地记录（新打印机，或 daemon 丢了状态）：从比面板见过的更大的数开始
            known = assignment.knownRunSeq
            stored = known + 1 if known is not None else 0
            store.run_seq_set(self.printer_id, stored)
        self.run_seq = stored

    def _log_source(self) -> Source:
        """Brand, model and the name set on the printer; the IP stands in for a name that was never read."""
        assignment = self.assignment
        label = " ".join(part for part in (assignment.brand, self._model_name, self._device_name or assignment.host) if part)
        return Source(label, {"brand": assignment.brand, "serial": assignment.serial, "printerId": self.printer_id})

    def _identify(self, cur: DeviceSnapshot) -> None:
        model, name = cur.model_name or self._model_name, cur.device_name or self._device_name
        if (model, name) != (self._model_name, self._device_name):
            self._model_name, self._device_name = model, name
            self.daemon.store.printer_identified(self.printer_id, model, name)

    # 生命周期

    def start(self) -> None:
        self._recover_unfinished_starts()
        self._task = asyncio.create_task(self._supervise(), name=f"printer-{self.printer_id}")

    async def reconnect(self) -> None:
        """访问码换了：只断开设备连接再按新的连上，进行中的下载、上传和本地记录都不动。"""
        if self._task is not None:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self._task
        if self.session is not None:
            with contextlib.suppress(Exception):
                await self.session.close()
            self.session = None
        self._task = asyncio.create_task(self._supervise(), name=f"printer-{self.printer_id}")

    async def stop(self) -> None:
        for pipeline in list(self.pipelines.values()):
            pipeline.abort()
        for task in (self._task, self._snapshot_task, self._cleanup_task):
            if task is not None:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await task
        if self.session is not None:
            with contextlib.suppress(Exception):
                await self.session.close()

    def _target(self) -> PrinterTarget:
        return PrinterTarget(
            host=self.assignment.host,
            serial=self.assignment.serial,
            access_code=lambda: self.daemon.access_code(self.assignment) or "",
        )

    async def _supervise(self) -> None:
        """这台打印机出了没料到的错只重启它自己，不影响别的打印机。"""
        delay = 1.0
        while True:
            try:
                await self._serve()
            except asyncio.CancelledError:
                raise
            except Exception as error:
                self.log.error(f"driver crashed, restarting in {delay:g}s", exc=error)
            if self.session is not None:
                with contextlib.suppress(Exception):
                    await self.session.close()
                self.session = None
            if self.sight.connected:
                self._on_disconnected("worker_restarted")
            await asyncio.sleep(delay)
            delay = min(delay * 2, 60)

    async def _serve(self) -> None:
        if self.daemon.access_code(self.assignment) is None:
            # 本机没有访问码（新绑到这台 daemon、换了机器或凭据文件丢了），等管理员重填
            self._emit("connection.down", data={"reason": "ACCESS_CODE_MISSING"})
            self.log.error("no access code on this computer, enter it in panel", ip=self.assignment.host)
            self.daemon.store.printer_connection(self.printer_id, "no access code")
            await asyncio.Event().wait()
        self.session = self._adapter.open(self._target())
        await self.session.connect()
        async for event in self.session.events():
            if event.kind == "disconnected":
                self._log_disconnected(event)
                if self.sight.connected or self._first_contact:
                    self._on_disconnected(event.reason or "unreachable")
                continue
            cur = self.session.snapshot()
            if cur.connected and cur.model_id is not None and self._model(cur.model_id) is None:
                await self._give_up_on_model(cur.model_id)
            await self._on_state(cur)

    def _model(self, model_id: str) -> ModelDescription | None:
        return self.daemon.models.find(self._adapter.brand, model_id)

    async def _give_up_on_model(self, model_id: str) -> None:
        """连上才知道是不支持的机型：断开、报离线，不再重连，等 daemon 重启重新读机型数据。"""
        self.log.error("model not supported, giving up", model=model_id, ip=self.assignment.host)
        session, self.session = self.session, None
        if session is not None:
            with contextlib.suppress(Exception):
                await session.close()
        self._on_disconnected("UNSUPPORTED_MODEL")
        self.daemon.store.printer_connection(self.printer_id, "model not supported")
        await asyncio.Event().wait()

    # 状态变化

    def _log_disconnected(self, event: DeviceEvent) -> None:
        """One line when the connection is lost and one per new reason; repeated tries stay quiet."""
        reason = event.reason or "unreachable"
        if not self.sight.connected and reason == self._reported_down:
            return
        self._reported_down = reason
        ip = self.assignment.host
        if reason in _NEEDS_PERSON:
            message, status = _NEEDS_PERSON[reason]
            self.log.error(message, ip=ip)
        else:
            status = "offline"
            self.log.warn(describe_disconnect(event, self.sight.connected), ip=ip, ids={"reason": reason})
        self.daemon.store.printer_connection(self.printer_id, status)

    def _on_disconnected(self, reason: str) -> None:
        was_connected = self.sight.connected
        self.sight.connected = False
        if was_connected:
            self.sight.epoch += 1
            self.sight.lost_at = datetime.now(UTC)
        self.snap = OFFLINE_SNAPSHOT
        if was_connected or self._first_contact:
            self._emit("connection.down", data={"reason": connection_reason(reason)})
        self.request_snapshot()

    async def _on_state(self, cur: DeviceSnapshot) -> None:
        if not cur.connected:
            return
        self._identify(cur)
        if not self.sight.connected:
            await self._on_connected()
        self._track_run(cur)
        self._first_state = False
        self._track_errors(cur)
        self.snap = cur
        self._remember_seen()
        self.request_snapshot()

    async def _on_connected(self) -> None:
        store = self.daemon.store
        since = self.sight.lost_at
        if since is None and self._first_contact:
            # daemon 刚启动：上次看到这台打印机是什么时候，按落盘的时间算
            written = store.get_setting(f"last_seen:{self.printer_id}")
            since = datetime.fromisoformat(written) if written else None
        if since is not None:
            assert self.session is not None
            ran = await self.session.ran_during_gap(since)
            if ran is not False:
                # 证明不了这段时间它没跑过东西，就按跑过算：派单时看到的板子可能已经不是现在的板子
                self._bump_run_seq()
        lost_at = self.sight.lost_at
        if lost_at is None:
            self.log.info("connected", ip=self.assignment.host)
        else:
            self.log.info("reconnected", downtime=duration((datetime.now(UTC) - lost_at).total_seconds()), ip=self.assignment.host)
        self.daemon.store.printer_connection(self.printer_id, "connected")
        self._reported_down = None
        self._first_contact = False
        self.sight.connected = True
        self.sight.lost_at = None
        self._emit("connection.up")
        self._schedule_cleanup()

    def _remember_seen(self) -> None:
        now = asyncio.get_running_loop().time()
        if now - self.sight.last_seen_written >= LAST_SEEN_WRITE_INTERVAL:
            self.sight.last_seen_written = now
            self.daemon.store.set_setting(f"last_seen:{self.printer_id}", datetime.now(UTC).isoformat())

    def _bump_run_seq(self) -> None:
        self.run_seq += 1
        self.daemon.store.run_seq_set(self.printer_id, self.run_seq)  # 先写盘，再上报

    def _track_run(self, cur: DeviceSnapshot) -> None:
        running = cur.state in RUNNING_STATES
        name = cur.job.name if cur.job else None
        key = run_key(cur.job)
        run = self.run
        new_run = running and key is not None and (run is None or run.key != key)

        if run is not None and (not running or new_run):
            same_task_ended = not new_run and cur.state in ENDED_STATES and key == run.key
            self._run_ended(run, cur.state if same_task_ended else None, cur)
            self._ended_run = run
            self.run = run = None

        if new_run:
            assert key is not None
            run = self.run = self._bind_run(name, key)
            if run.source == "PANEL":
                pending = self.daemon.store.start_get(run.job_ref)
                run.started_reported = bool(pending and pending.started_seen)
                self.pipelines.pop(run.job_ref, None)
            else:
                # 别处开的任务：第一次看到时已经在跑，马上告诉面板建任务
                run.started_reported = True
                self.log.info("print started outside the panel", file=name, ids={"jobRef": run.job_ref})
                self._emit("job.started", job_ref=run.job_ref, data={"runIdentity": run.run_identity, "source": run.source})
        elif run is None and cur.state is NormalizedState.FINISHED and self._first_state:
            self._report_finish_seen_late(name, key)

        if run is None or not running:
            return
        if cur.state is NormalizedState.PRINTING and not run.started_reported:
            run.started_reported = True
            self.daemon.store.start_mark_seen(run.job_ref)
            self.log.info("print started", ids={"jobRef": run.job_ref})
            self._emit("job.started", job_ref=run.job_ref, data={"runIdentity": run.run_identity, "source": run.source})
        paused = cur.state in PAUSED_STATES
        if paused and not run.paused:
            reason = "USER"
            if cur.state is NormalizedState.ERROR_PAUSED:
                reason = "RUNOUT" if any(error.runout for error in cur.errors) else "ERROR"
            self.log.info("print paused", reason={"USER": None, "RUNOUT": "filament ran out", "ERROR": "printer fault"}[reason], ids={"jobRef": run.job_ref})
            self._emit("job.paused", job_ref=run.job_ref, data={"reason": reason})
        elif not paused and run.paused:
            self.log.info("print resumed", ids={"jobRef": run.job_ref})
            self._emit("job.resumed", job_ref=run.job_ref)
        run.paused = paused
        skipped = cur.job.skipped_parts if cur.job else ()
        if skipped != run.skipped:
            run.skipped = skipped
            self._emit("job.parts_skipped", job_ref=run.job_ref, data={"runIdentity": run.run_identity, "partIds": list(skipped)})

    def _bind_run(self, name: str | None, key: str) -> Run:
        """一次运行第一次被看到：沿用已有的绑定（daemon 重启、重连之后），没有就新建并先写盘。

        新运行才给运行序号加一。系统派的任务按打印机上的任务名对回任务 ID；对不上的，
        或者对上了但那个任务不可能是这次运行（已经结束，或开打指令从没发出过），
        都算别处开的任务，另建任务 ID。开打指令可能已发出、之后才被停止的任务，
        迟到开打时仍算回原任务，不另建任务。
        """
        store = self.daemon.store
        binding = store.run_find(self.printer_id, key)
        if binding is not None and store.job_end_kind(binding.job_ref) is None:
            return Run(name=name, key=key, job_ref=binding.job_ref, run_identity=binding.run_identity, source=binding.source)
        job_ref = self._job_ref_of(name)
        if job_ref is not None and not self._may_run(job_ref):
            job_ref = None
        binding = RunBinding(run_identity=new_id(), job_ref=job_ref or new_id(), source="PANEL" if job_ref else "EXTERNAL")
        store.run_bind(self.printer_id, key, binding)
        self._bump_run_seq()
        return Run(name=name, key=key, job_ref=binding.job_ref, run_identity=binding.run_identity, source=binding.source)

    def _may_run(self, job_ref: str) -> bool:
        """这个任务还可能在打印机上跑起来：没结束，并且没被标成不再开打，或者标之前开打指令已经可能发出。"""
        store = self.daemon.store
        if store.job_end_kind(job_ref) is not None:
            return False
        if not store.no_start_has(job_ref):
            return True
        pending = store.start_get(job_ref)
        return pending is not None and pending.start_issued_at is not None

    def _run_ended(self, run: Run, result: NormalizedState | None, cur: DeviceSnapshot) -> None:
        if result is None:
            # 任务不见了但打印机没给结局（比如断电重启后回到空闲）：不下结论，留给面板对账或人判
            self.log.warn("print disappeared without a result, check the printer", ids={"jobRef": run.job_ref})
            return
        identity = {"runIdentity": run.run_identity}
        before_start = not run.started_reported
        if result is NormalizedState.FINISHED:
            self._end_job(run.job_ref, "job.finished", identity)
        elif result is NormalizedState.FAILED:
            fatal = next((error for error in cur.errors if error.severity == "FATAL"), None)
            reason = (fatal.message or fatal.vendor_code) if fatal else "PRINTER_REPORTED_FAILURE"
            self._end_job(run.job_ref, "job.failed", {**identity, "reason": reason, "beforeStart": before_start})
        else:
            data: dict[str, Any] = {**identity, "beforeStart": before_start}
            command_id = self._stops.by_job.pop(run.job_ref, None)
            if command_id is not None:
                data["commandId"] = command_id  # 是面板的停止生效了；没有就是有人在打印机上停的
            self._end_job(run.job_ref, "job.cancelled", data)

    def _report_finish_seen_late(self, name: str | None, key: str | None) -> None:
        """daemon 重启后第一眼看到打印机停在"打完"，而面板还把这个任务当作当前任务：补报一次。

        只补报认得出是哪次运行的（之前绑过运行身份）。失败和取消不补报：没看到过程，
        分不清是开打前还是开打后，留给人判。
        """
        current = self.assignment.currentJobRef
        if key is None or current is None:
            return
        binding = self.daemon.store.run_find(self.printer_id, key)
        if binding is None or binding.job_ref != str(current.root):
            return
        if not self._may_run(binding.job_ref):
            return
        self._end_job(binding.job_ref, "job.finished", {"runIdentity": binding.run_identity})

    def _end_job(self, job_ref: str, kind: str, data: dict[str, Any] | None) -> bool:
        """记下任务的结局并报给面板。结束记录、待发的事件、"文件待删"在一个事务里。一个任务只结束一次。"""
        store = self.daemon.store
        if store.job_end_kind(job_ref) is not None:
            return False
        message = self.daemon.link.prepare("printer.event", self._event_body(kind, job_ref, data))
        with store.transaction():
            store.job_end_add(job_ref, self.printer_id, kind, message.id)
            store.outbox_add(message)
            store.file_mark_delete(self.printer_id, job_ref)
            store.start_remove(job_ref)
        self.daemon.link.deliver(message)
        outcome = {"job.finished": "print finished", "job.failed": "print failed", "job.cancelled": "print stopped"}[kind]
        if kind == "job.cancelled" and data and "runIdentity" not in data:
            outcome = "job cancelled before printing"
        self.log.info(outcome, reason=(data or {}).get("reason"), ids={"jobRef": job_ref})
        self.pipelines.pop(job_ref, None)
        self._schedule_cleanup()
        return True

    def _track_errors(self, cur: DeviceSnapshot) -> None:
        current = {error.error_id: error for error in cur.errors}
        job_ref = self.run.job_ref if self.run else None
        for error_id, error in current.items():
            if error_id not in self._errors:
                self.log.info("printer reported a fault", reason=error.message or error.vendor_code, code=error.vendor_code if error.message else None)
                self._emit("error.raised", job_ref=job_ref, data={"error": _error_body(error)})
        for error_id in self._errors.keys() - current.keys():
            cleared_by = "PANEL" if error_id in self._resolved_errors else "UNKNOWN"
            self._resolved_errors.discard(error_id)
            gone = self._errors[error_id]
            self.log.info("printer fault cleared", reason=gone.message or gone.vendor_code)
            self._emit("error.cleared", job_ref=job_ref, data={"errorId": error_id, "clearedBy": cleared_by})
        self._errors = current

    def _job_ref_of(self, name: str | None) -> str | None:
        """打印机上的任务名对不对得上系统任务。本机清单只是缓存，面板下发的才算数。"""
        match = SYSTEM_NAME.match(name or "")
        if match is None:
            return None
        store = self.daemon.store
        remote = f"pr-{match.group(1)}{FILE_SUFFIX}"
        job_ref = store.file_job_ref(self.printer_id, remote)
        if job_ref is not None:
            return job_ref
        candidates = [self.assignment.currentJobRef, *self.assignment.cleanupJobRefs]
        for candidate in candidates:
            if candidate is not None and task_name(str(candidate.root)) == f"pr-{match.group(1)}":
                # 面板认它、清单里没有（打印机刚移过来，或清单丢了）：收进清单
                store.file_add(self.printer_id, remote, str(candidate.root))
                return str(candidate.root)
        return None

    # 往面板发

    def _next_seq(self) -> int:
        self._seq += 1
        return self._seq

    def _event_body(self, kind: str, job_ref: str | None, data: dict[str, Any] | None) -> dict[str, Any]:
        body: dict[str, Any] = {"printerId": self.printer_id, "bootId": self.daemon.boot_id, "seq": self._next_seq(), "kind": kind}
        if job_ref is not None:
            body["jobRef"] = job_ref
        if data is not None:
            body["data"] = data
        return body

    def _emit(self, kind: str, *, job_ref: str | None = None, data: dict[str, Any] | None = None) -> None:
        self.daemon.link.send("printer.event", self._event_body(kind, job_ref, data))

    def emit_job_event(self, kind: str, job_ref: str, data: dict[str, Any] | None = None) -> None:
        self._emit(kind, job_ref=job_ref, data=data)

    def end_job(self, job_ref: str, kind: str, data: dict[str, Any] | None) -> bool:
        return self._end_job(job_ref, kind, data)

    def result(self, command_id: str, status: str, *, code: str | None = None, message: str | None = None, data: dict[str, Any] | None = None) -> None:
        body: dict[str, Any] = {"commandId": command_id, "status": status}
        if code is not None:
            body["code"] = code
        if message is not None:
            body["message"] = message
        if data is not None:
            body["data"] = data
        self.daemon.link.send("command.result", body)
        shown = self._commands.pop(command_id, None)
        if shown is None:
            return
        ids = {"commandId": command_id}
        if code == "SEND_FAILED":
            self.log.warn("command not sent", **shown, error=message, ids=ids)
        elif code == "DEVICE_REJECTED":
            self.log.info("printer refused the command", **shown, reason=message, ids=ids)
        elif status in ("REJECTED", "FAILED"):
            self.log.info("command refused", **shown, reason=code, ids=ids)
        else:
            self.log.info("command sent" if status == "SENT" else "command done", **shown, ids=ids)

    def request_snapshot(self) -> None:
        """有变化就要发快照，但同一台最多每秒一份；中间的变化合并成最新的一份。"""
        self._snapshot_dirty = True
        if self._snapshot_task is None or self._snapshot_task.done():
            self._snapshot_task = asyncio.create_task(self._flush_snapshots())

    async def _flush_snapshots(self) -> None:
        loop = asyncio.get_running_loop()
        while self._snapshot_dirty:
            wait = self._last_snapshot_at + SNAPSHOT_MIN_INTERVAL - loop.time()
            if wait > 0:
                await asyncio.sleep(wait)
            self.send_snapshot_now()

    def send_snapshot_now(self) -> None:
        self._snapshot_dirty = False
        self._last_snapshot_at = asyncio.get_running_loop().time()
        self.daemon.link.send("printer.snapshot", self.snapshot_body())

    def snapshot_body(self) -> dict[str, Any]:
        snap = self.snap
        body: dict[str, Any] = {
            "printerId": self.printer_id,
            "bootId": self.daemon.boot_id,
            "seq": self._next_seq(),
            "connected": snap.connected,
            "state": snap.state.value,
            "runSeq": self.run_seq,
        }
        pending = [
            {"jobRef": job_ref, "stage": pipeline.stage}
            for job_ref, pipeline in self.pipelines.items()
            if pipeline.stage in ("QUEUED", "DOWNLOADING", "UPLOADING")
        ]
        if pending:
            body["pendingStarts"] = pending
        if not snap.connected:
            return body
        if snap.state_reason is not None and snap.state in (NormalizedState.NOT_READY, NormalizedState.BUSY):
            body["stateReason"] = snap.state_reason
        if snap.substage is not None:
            body["substage"] = snap.substage.value
        known = self._known_run(snap)
        if snap.job is not None and snap.state is not NormalizedState.IDLE and known is not None:
            # 认不出是哪次运行（比如 daemon 刚启动时打印机停在上一个任务的结局上）就不报任务，等面板对账
            job = snap.job
            entry: dict[str, Any] = {"jobRef": known.job_ref, "runIdentity": known.run_identity, "source": known.source}
            for key, value in (
                ("name", job.name),
                ("percent", job.percent),
                ("remainingSeconds", job.remaining_seconds),
                ("layer", job.layer),
                ("totalLayers", job.total_layers),
            ):
                if value is not None:
                    entry[key] = value
            if job.skipped_parts:
                entry["skippedParts"] = list(job.skipped_parts)
            body["job"] = entry
        if snap.temps:
            body["temps"] = {
                key: {"current": value.current, **({"target": value.target} if value.target is not None else {})}
                for key, value in snap.temps.items()
            }
        if snap.nozzles:
            body["nozzles"] = [
                {"extruder": nozzle.extruder, "diameterMm": nozzle.diameter_mm, **_hotend_details(nozzle)}
                for nozzle in snap.nozzles
            ]
        if snap.hotend_rack is not None:
            rack = snap.hotend_rack
            body["hotendRack"] = {
                "status": rack.status,
                "calibrated": rack.calibrated,
                "hotends": [_hotend_body(hotend) for hotend in rack.hotends],
            }
            if rack.status == "READING" and rack.reading is not None:
                body["hotendRack"]["reading"] = {"current": rack.reading[0], "total": rack.reading[1]}
        if snap.filament_switch is not None:
            body["filamentSwitch"] = {"installed": snap.filament_switch.installed, "ready": snap.filament_switch.ready}
        if snap.trays:
            body["trays"] = [_tray_body(tray) for tray in snap.trays]
        if snap.ams_units:
            body["amsUnits"] = [_ams_unit_body(unit) for unit in snap.ams_units]
        if snap.print_options:
            body["printOptions"] = {key: list(values) for key, values in snap.print_options.items() if values}
        if snap.bed_type is not None:
            body["bedType"] = snap.bed_type
        if snap.storage:
            body["storage"] = [
                {key: value for key, value in (("medium", item.medium), ("present", item.present), ("writable", item.writable), ("freeBytes", item.free_bytes), ("jobTarget", item.job_target)) if value is not None}
                for item in snap.storage
            ]
        body["activeErrors"] = [_error_body(error) for error in snap.errors]
        if snap.controls:
            body["controls"] = dict(snap.controls)
        body["camera"] = {"stream": snap.camera_stream, "snapshot": snap.camera_snapshot}
        if snap.device_boot is not None:
            body["deviceBoot"] = snap.device_boot
        # 面板按机型判断打印机能不能开放、提交的切片对不对得上
        if snap.model_id is not None:
            body["modelId"] = snap.model_id
        if snap.model_name is not None:
            body["modelName"] = snap.model_name
        return body

    def _known_run(self, snap: DeviceSnapshot) -> Run | RunBinding | None:
        key = run_key(snap.job)
        if key is None:
            return None
        for run in (self.run, self._ended_run):
            if run is not None and run.key == key:
                return run
        return self.daemon.store.run_find(self.printer_id, key)

    # 开打流程的重启收尾

    def _recover_unfinished_starts(self) -> None:
        """daemon 重启后，上次没走完的开打流程不接着做。

        没"发起打印"的，开打指令一定没发过：写下不再开打，传了一半的文件待删，按下发失败回给面板。
        已经"发起打印"的，说不清指令发没发出去：不重发、不下结论，等打印机上报或面板对账。
        """
        store = self.daemon.store
        for pending in store.starts_for(self.printer_id):
            if pending.start_issued_at is not None:
                continue
            with store.transaction():
                store.no_start_add(pending.job_ref)
                store.file_mark_delete(self.printer_id, pending.job_ref)
                store.start_remove(pending.job_ref)
            self.result(pending.command_id, "FAILED", code="TRANSFER_FAILED")

    # 收尾：只删 daemon 自己放上去的文件

    def _schedule_cleanup(self) -> None:
        if self._cleanup_task is None or self._cleanup_task.done():
            self._cleanup_task = asyncio.create_task(self._cleanup())

    async def _cleanup(self) -> None:
        store = self.daemon.store
        for name in store.files_to_delete(self.printer_id):
            if self.session is None or not self.sight.connected:
                return
            try:
                await self.session.delete(name)
            except AdapterError as error:
                if error.error_class == "transient":
                    return
                # 机器说删不了（多半是已经不在了）：不再惦记它
            store.file_forget(self.printer_id, name)

    # 命令

    async def handle_command(self, command: Any) -> None:
        """一条已经登记进台账、没过期的命令。"""
        from platerelay_daemon.jobs.start import StartPipeline

        command_id = str(command.commandId.root)
        kind = command.kind
        if kind != "job.start" and kind not in _ROUTINE_COMMANDS:
            action = getattr(command.params, "action", None)
            self._commands[command_id] = {"command": kind, "action": getattr(action, "value", action)}
        try:
            if kind == "job.start":
                pipeline = StartPipeline(self, command)
                self.pipelines[pipeline.job_ref] = pipeline
                pipeline.begin()
            elif kind == "job.stop":
                await self._stop(command_id, command.params)
            elif kind == "job.skip_parts":
                params = command.params
                if not self._is_current_run(str(params.jobRef.root), params.expectedRunIdentity):
                    self.result(command_id, "REJECTED", code="RUN_MISMATCH")
                    return
                await self._session().skip_parts(list(params.partIds))
                self.result(command_id, "SENT")
            elif kind == "error.resolve":
                await self._resolve_error(command_id, command.params)
            elif kind == "control":
                await self._control(command_id, command.params.action, command.params.args or {})
            elif kind == "refresh":
                await self._session().refresh()
                self.result(command_id, "DONE")
            elif kind == "storage.list":
                await self._storage_list(command_id)
            elif kind == "hotend.plan":
                await self._hotend_plan(command_id, command.params)
            elif kind in ("snapshot.mode", "snapshot.now", "camera.close"):
                self.result(command_id, "DONE")  # 抓拍和实况还没做，这几条收下即可
            elif kind == "camera.open":
                self.result(command_id, "FAILED", code="STREAM_UNAVAILABLE")
            elif kind == "timelapse.collect":
                self.result(command_id, "DONE", data={"files": []})
            else:
                self.result(command_id, "REJECTED", code="UNSUPPORTED_COMMAND")
        except AdapterError as error:
            self._result_for_error(command_id, error)

    def _session(self) -> PrinterSession:
        if self.session is None or not self.sight.connected:
            raise AdapterError("printer_unreachable")
        return self.session

    def _result_for_error(self, command_id: str, error: AdapterError) -> None:
        if error.error_class == "unsupported":
            self.result(command_id, "REJECTED", code="UNSUPPORTED_COMMAND", message=str(error))
        elif error.error_class in ("transient", "fatal_config"):
            self.result(command_id, "FAILED", code="SEND_FAILED", message=str(error))
        else:
            # 固件或打印机的原话，原样带给人看
            self.result(command_id, "FAILED", code="DEVICE_REJECTED", message=str(error))

    def _is_current_run(self, job_ref: str, expected: Any) -> bool:
        """命令要动的是不是打印机正在跑的这一次运行：任务 ID 和运行身份都要对得上。"""
        run = self.run
        identity = expected.root if expected is not None else None
        return run is not None and run.job_ref == job_ref and identity == run.run_identity

    async def _stop(self, command_id: str, params: Any) -> None:
        job_ref = str(params.jobRef.root)
        run = self.run
        if run is not None and run.job_ref == job_ref:
            # 打印机正在跑这个任务：运行身份也对上才发停止。有的打印机的停止不分任务，
            # 目标变了还发出去，会停掉正在跑的别的运行。
            if not self._is_current_run(job_ref, params.expectedRunIdentity):
                self.result(command_id, "REJECTED", code="RUN_MISMATCH")
                return
            self._stops.by_job[job_ref] = command_id
            try:
                await self._session().stop()
            except AdapterError:
                self._stops.by_job.pop(job_ref, None)
                raise
            self.result(command_id, "SENT")
            return
        if params.expectedRunIdentity is not None:
            # 面板以为它在跑，但打印机上跑的已经不是它了
            self.daemon.store.no_start_add(job_ref)
            self.result(command_id, "REJECTED", code="RUN_MISMATCH")
            return

        pipeline = self.pipelines.get(job_ref)
        if pipeline is not None and not pipeline.start_issued:
            # 开打指令只有 daemon 会发，还没发就以 daemon 为准，不用等打印机
            await pipeline.cancel(command_id)
            self.result(command_id, "DONE")
            return

        # 开打指令可能已经发出去了，或者根本没在这里：只记下不再开打，什么都不发给打印机。
        # 删掉文件也证明不了它不会迟到开打，所以不报"开打前停下"，等打印机上报或面板对账。
        self.daemon.store.no_start_add(job_ref)
        self.result(command_id, "DONE", code="NOT_RUNNING")

    async def _resolve_error(self, command_id: str, params: Any) -> None:
        error_id, action = params.errorId, params.action.value
        if error_id not in self._errors:
            self.result(command_id, "REJECTED", code="NOT_ALLOWED_IN_STATE")
            return
        ends_job = action in JOB_ENDING_ACTIONS
        if ends_job and self.run is not None:
            # 会终止任务的动作和停止一样，先核对目标运行
            if params.jobRef is None or not self._is_current_run(str(params.jobRef.root), params.expectedRunIdentity):
                self.result(command_id, "REJECTED", code="RUN_MISMATCH")
                return
            self._stops.by_job[self.run.job_ref] = command_id
        self._resolved_errors.add(error_id)
        try:
            await self._session().resolve_error(error_id, action)
        except AdapterError:
            self._resolved_errors.discard(error_id)
            if ends_job and self.run is not None:
                self._stops.by_job.pop(self.run.job_ref, None)
            raise
        self.result(command_id, "SENT")

    async def _control(self, command_id: str, action: str, args: dict[str, Any]) -> None:
        session = self._session()
        model = self._model(self.snap.model_id or "")
        if model is None or action not in {control.action for control in model.controls}:
            # 只执行这个机型静态清单里的动作
            self.result(command_id, "REJECTED", code="UNSUPPORTED_COMMAND")
            return
        await session.control(action, args)
        self.result(command_id, "SENT")

    async def _hotend_plan(self, command_id: str, params: Any) -> None:
        """问打印机它会给每个分组用哪个热端。只读查询，打印机的回答原样带回去。"""
        if self.snap.hotend_rack is None:
            # 没有热端挂架的机型不用问，热端就是装在挤出机上的那个
            self.result(command_id, "REJECTED", code="UNSUPPORTED_COMMAND")
            return
        request = HotendPlanRequest(
            groups=tuple(NozzleGroup(item.group, item.extruder, item.diameterMm, item.flow.value) for item in params.groups),
            filaments=tuple(
                PlanFilament(item.sliceSlot, tuple(item.groups), item.unit, item.slot, item.presetId, item.colour)
                for item in params.filaments
            ),
            sequence=tuple(params.sequence),
            flow_calibration=params.flowCalibration.value if params.flowCalibration else None,
        )
        plan = await self._session().hotend_plan(request)
        self.result(command_id, "DONE", data={
            "version": plan.version,
            "mapping": {str(key): label for key, label in sorted(plan.mapping.items())},
        })

    async def _storage_list(self, command_id: str) -> None:
        session = self._session()
        media = await session.storage_status()
        files = await session.list_files()
        self.result(command_id, "DONE", data={
            "media": [
                {key: value for key, value in (("medium", item.medium), ("present", item.present), ("freeBytes", item.free_bytes), ("totalBytes", item.total_bytes)) if value is not None}
                for item in media
            ],
            "files": [
                {
                    "medium": item.medium,
                    "name": item.name,
                    **({"sizeBytes": item.size_bytes} if item.size_bytes is not None else {}),
                    **({"modifiedAt": item.modified_at.isoformat().replace("+00:00", "Z")} if item.modified_at else {}),
                    "system": self._job_ref_of(item.name) is not None,
                }
                for item in files
            ],
        })


def _tray_body(tray: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"unit": tray.unit, "slot": tray.slot}
    for key, value in (
        ("label", tray.label),
        ("material", tray.material),
        ("subType", tray.sub_type),
        ("colour", tray.colour),
        ("rfidUid", tray.rfid_uid),
        ("remainingPercent", tray.remaining_percent),
        ("presetId", tray.preset_id),
        ("settingId", tray.setting_id),
    ):
        if value is not None:
            body[key] = value
    if tray.extruders:
        body["extruders"] = list(tray.extruders)
    return body


def _hotend_details(item: Any) -> dict[str, Any]:
    """喷嘴和热端共有的那几项，读不到的不写。"""
    body: dict[str, Any] = {}
    for key, value in (
        ("flow", item.flow),
        ("material", item.material),
        ("wear", item.wear),
        ("reliable", item.reliable),
        ("residuePresetId", item.residue_preset_id),
        ("residueColour", item.residue_colour),
    ):
        if value is not None:
            body[key] = value
    return body


def _hotend_body(hotend: Hotend) -> dict[str, Any]:
    body: dict[str, Any] = {"label": hotend.label, "place": hotend.place, "extruder": hotend.extruder, "empty": hotend.empty}
    if hotend.empty:
        return body
    if hotend.diameter_mm is not None:
        body["diameterMm"] = hotend.diameter_mm
    body.update(_hotend_details(hotend))
    return body


def _ams_unit_body(unit: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"unit": unit.unit, "kind": unit.kind}
    if unit.extruders:
        body["extruders"] = list(unit.extruders)
    if unit.humidity_percent is not None:
        body["humidityPercent"] = unit.humidity_percent
    if unit.temperature_c is not None:
        body["temperatureC"] = unit.temperature_c
    return body


def _error_body(error: DeviceError) -> dict[str, Any]:
    body: dict[str, Any] = {
        "errorId": error.error_id,
        "vendorCode": error.vendor_code,
        "channel": error.channel,
        "severity": error.severity,
        "blocksJob": error.blocks_job,
        "actions": [
            {
                "action": action.action,
                "label": action.label,
                "requiresOnSite": action.requires_on_site,
                "destructive": action.destructive,
                **({"vendorActionId": action.vendor_action_id} if action.vendor_action_id is not None else {}),
            }
            for action in error.actions
        ],
        "raisedAt": error.raised_at.isoformat().replace("+00:00", "Z"),
    }
    if error.module is not None:
        body["module"] = error.module
    if error.message is not None:
        body["message"] = error.message
    if error.help_url is not None:
        body["helpUrl"] = error.help_url
    return body

"""传文件：没有数据才算超时，同时传几个由配置决定。"""

from __future__ import annotations

import asyncio

from test_main_flow import CONTENT, connect

from platerelay_sim import SimConfig, SimPrinter, SimPrinterServer


async def test_a_slow_download_is_not_cut_off_while_data_keeps_coming(panel, sim, harness):
    panel.transfer_idle_timeout = 1
    panel.download_chunk_delay = 0.6  # 每块都在时限内，总共远超时限
    printer_id, snapshot = await connect(panel, sim, harness)
    job_ref, command_id = await panel.start_job(printer_id, panel.add_file(CONTENT), expected_run_seq=snapshot["runSeq"])
    await panel.wait_event("job.staged", jobRef=job_ref)
    assert "attempts" not in (panel.results(command_id)[-1].get("data") or {})


async def test_a_download_with_no_data_times_out(panel, sim, harness):
    panel.transfer_idle_timeout = 1
    panel.download_delay = 3
    harness.settings = {"retry_delays": ()}
    printer_id, snapshot = await connect(panel, sim, harness)
    _, command_id = await panel.start_job(printer_id, panel.add_file(CONTENT), expected_run_seq=snapshot["runSeq"])
    result = await panel.wait_result(command_id, "FAILED")
    assert result["code"] == "TRANSFER_FAILED"
    assert [attempt["error"] for attempt in result["data"]["attempts"]] == ["TimeoutError: no data for 1 seconds"]


async def test_downloads_beyond_the_limit_wait_their_turn(panel, harness):
    servers = [SimPrinterServer(SimPrinter(SimConfig(serial=f"SIM-000{index}"))) for index in range(1, 4)]
    try:
        for server in servers:
            await server.start()
        printers = [panel.add_printer(server.address, server.printer.config.serial) for server in servers]
        harness.settings = {"max_concurrent_panel_downloads": 2}
        panel.download_chunk_delay = 0.2
        await harness.start()
        jobs = []
        for printer_id in printers:
            snapshot = await panel.wait_snapshot(printer_id, lambda item: item["connected"])
            jobs.append((printer_id, snapshot["runSeq"]))
        started = await asyncio.gather(*(
            panel.start_job(printer_id, panel.add_file(CONTENT), expected_run_seq=run_seq) for printer_id, run_seq in jobs
        ))
        for job_ref, _ in started:
            await panel.wait_event("job.staged", jobRef=job_ref)
        assert panel.most_downloading == 2
    finally:
        await harness.kill()
        for server in servers:
            await server.stop()

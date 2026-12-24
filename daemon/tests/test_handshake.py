from __future__ import annotations

import asyncio

from platerelay_daemon.link import client


async def test_an_unanswered_handshake_is_dropped_and_tried_again(panel, harness, monkeypatch):
    monkeypatch.setattr(client, "HANDSHAKE_TIMEOUT", 0.3)
    panel.silent = True
    starting = asyncio.create_task(harness.start())
    await asyncio.sleep(0.8)
    assert not starting.done()
    panel.silent = False
    await starting
    assert panel.connections == 1

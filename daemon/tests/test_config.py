"""本机配置文件 config.toml，以及第一次启动、换面板地址时怎么用它。"""

from __future__ import annotations

import sys

import pytest
from fake_panel import ENROLL_TOKEN, SECOND_TOKEN

from platerelay_daemon import cli
from platerelay_daemon.config import (
    CONFIG_FILE,
    ConfigError,
    DaemonSettings,
    create_config,
    load_settings,
)


def test_missing_file_gives_the_defaults(tmp_path):
    assert load_settings(tmp_path / CONFIG_FILE) == DaemonSettings()


def test_created_file_holds_the_defaults_and_is_never_overwritten(tmp_path):
    path = tmp_path / "config" / CONFIG_FILE
    assert create_config(path, "https://panel.example")
    assert load_settings(path) == DaemonSettings(endpoint="https://panel.example")
    assert not create_config(path, "https://other.example")
    assert load_settings(path).endpoint == "https://panel.example"


def test_values_are_read_and_the_rest_stay_default(tmp_path):
    path = tmp_path / CONFIG_FILE
    path.write_text('max_concurrent_panel_downloads = 10\nretry_delays = []\nlog_level = "debug"\n', encoding="utf-8")
    assert load_settings(path) == DaemonSettings(max_concurrent_panel_downloads=10, retry_delays=(), log_level="debug")


@pytest.mark.parametrize(("content", "named"), [
    ("max_concurrent_panel_download = 3", "max_concurrent_panel_download"),
    ("max_concurrent_panel_downloads = 0", "max_concurrent_panel_downloads"),
    ("max_concurrent_printer_uploads = true", "max_concurrent_printer_uploads"),
    ("retry_delays = 5", "retry_delays"),
    ("retry_delays = [-1]", "retry_delays"),
    ('log_level = "loud"', "log_level"),
    ("log_level = []", "log_level"),
    ('endpoint = ""', "endpoint"),
    ("not toml", CONFIG_FILE),
])
def test_a_mistake_is_refused_by_name(tmp_path, content, named):
    path = tmp_path / CONFIG_FILE
    path.write_text(content, encoding="utf-8")
    with pytest.raises(ConfigError, match=named):
        load_settings(path)


@pytest.fixture
def run_cli(monkeypatch, tmp_path):
    """跑到要真正启动 daemon 为止，返回启动参数。"""
    started = []

    class FakeDaemon:
        def __init__(self, **kwargs):
            started.append(kwargs)

        async def run(self):
            return None

    monkeypatch.setattr(cli, "Daemon", FakeDaemon)
    monkeypatch.setenv(cli.DEV_INSECURE_ENV, "1")
    for name in (cli.PANEL_URL_ENV, cli.CONFIG_DIR_ENV, cli.ENROLL_TOKEN_ENV):
        monkeypatch.delenv(name, raising=False)

    async def run(*args):
        monkeypatch.setattr(sys, "argv", ["platerelay-daemon", "--data-dir", str(tmp_path), "run", *args])
        await cli._run(cli._parser().parse_args())
        return started[-1]

    return run


async def test_first_start_writes_the_file_and_later_starts_need_no_address(panel, run_cli, tmp_path):
    first = await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    assert load_settings(tmp_path / "config" / CONFIG_FILE).endpoint == panel.url
    again = await run_cli()
    assert (again["panel_url"], again["daemon_id"]) == (panel.url, first["daemon_id"])


async def test_a_new_domain_keeps_the_identity_and_the_key(panel, run_cli, tmp_path):
    first = await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    key = (tmp_path / "daemon.key").read_bytes()
    path = tmp_path / "config" / CONFIG_FILE
    path.write_text(path.read_text(encoding="utf-8").replace(panel.url, "https://new.example"), encoding="utf-8")
    moved = await run_cli()
    assert (moved["panel_url"], moved["daemon_id"]) == ("https://new.example", first["daemon_id"])
    assert (tmp_path / "daemon.key").read_bytes() == key


async def test_what_is_left_in_the_environment_does_not_override_the_file(panel, run_cli, tmp_path, monkeypatch):
    monkeypatch.setenv(cli.PANEL_URL_ENV, panel.url)
    monkeypatch.setenv(cli.ENROLL_TOKEN_ENV, ENROLL_TOKEN)
    first = await run_cli()
    path = tmp_path / "config" / CONFIG_FILE
    path.write_text('endpoint = "https://new.example"', encoding="utf-8")
    moved = await run_cli()
    assert (moved["panel_url"], moved["daemon_id"]) == ("https://new.example", first["daemon_id"])


async def test_installing_for_another_address_is_refused_and_changes_nothing(panel, run_cli, tmp_path):
    await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    path = tmp_path / "config" / CONFIG_FILE
    before = (path.read_bytes(), (tmp_path / "daemon.key").read_bytes())
    with pytest.raises(SystemExit, match="本机已注册到"):
        await run_cli("--panel", "https://other.example", "--token", "another")
    assert (path.read_bytes(), (tmp_path / "daemon.key").read_bytes()) == before


async def test_replacing_the_key_keeps_the_identity_and_the_edited_file(panel, run_cli, tmp_path):
    first = await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    path = tmp_path / "config" / CONFIG_FILE
    path.write_text(path.read_text(encoding="utf-8").replace("panel_downloads = 3", "panel_downloads = 9"), encoding="utf-8")
    old_key = (tmp_path / "daemon.key").read_bytes()
    panel.rekeying = first["daemon_id"]
    again = await run_cli("--panel", panel.url, "--token", SECOND_TOKEN)
    assert again["daemon_id"] == first["daemon_id"]
    assert again["settings"].max_concurrent_panel_downloads == 9
    assert (tmp_path / "daemon.key").read_bytes() != old_key
    assert not (tmp_path / "daemon.key.new").exists()


async def test_a_command_for_adding_a_daemon_does_not_replace_the_registered_one(panel, run_cli, tmp_path):
    first = await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    key = (tmp_path / "daemon.key").read_bytes()
    with pytest.raises(SystemExit, match="添加新守护进程"):
        await run_cli("--panel", panel.url, "--token", SECOND_TOKEN)
    assert (tmp_path / "daemon.key").read_bytes() == key
    assert (await run_cli())["daemon_id"] == first["daemon_id"]


async def test_the_token_is_not_kept(panel, run_cli, tmp_path):
    await run_cli("--panel", panel.url, "--token", ENROLL_TOKEN)
    for path in tmp_path.rglob("*"):
        assert not path.is_file() or ENROLL_TOKEN.encode() not in path.read_bytes()

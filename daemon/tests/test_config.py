"""The config file, and how starting and registering use it."""

from __future__ import annotations

import pytest
from fake_panel import ENROLL_TOKEN, SECOND_TOKEN
from platerelay_daemon.cli.main import _parser
from platerelay_daemon.cli.run import (
    DEV_INSECURE_ENV,
    ENROLL_TOKEN_ENV,
    PANEL_URL_ENV,
    prepare,
)
from platerelay_daemon.cli.terminal import CommandError, Terminal
from platerelay_daemon.config import (
    CONFIG_FILE,
    ConfigError,
    DaemonSettings,
    create_config,
    load_settings,
)
from platerelay_daemon.paths import Paths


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
def start(monkeypatch, tmp_path):
    """Everything `run` does before the daemon starts. Returns the panel address and the daemon ID."""
    monkeypatch.setenv(DEV_INSECURE_ENV, "1")
    for name in (PANEL_URL_ENV, ENROLL_TOKEN_ENV):
        monkeypatch.delenv(name, raising=False)

    async def start(*args):
        return await prepare(Paths(tmp_path), _parser().parse_args(["run", *args]), Terminal())

    return start


@pytest.fixture
def paths(tmp_path):
    return Paths(tmp_path)


async def test_first_start_writes_the_file_and_later_starts_need_no_address(panel, start, paths):
    first = await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    assert load_settings(paths.config).endpoint == panel.url
    again = await start()
    assert again == first == (panel.url, first[1])


async def test_a_new_domain_keeps_the_identity_and_the_key(panel, start, paths):
    first = await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    key = paths.key.read_bytes()
    path = paths.config
    path.write_text(path.read_text(encoding="utf-8").replace(panel.url, "https://new.example"), encoding="utf-8")
    moved = await start()
    assert moved == ("https://new.example", first[1])
    assert paths.key.read_bytes() == key


async def test_what_is_left_in_the_environment_does_not_override_the_file(panel, start, paths, monkeypatch):
    monkeypatch.setenv(PANEL_URL_ENV, panel.url)
    monkeypatch.setenv(ENROLL_TOKEN_ENV, ENROLL_TOKEN)
    first = await start()
    path = paths.config
    path.write_text('endpoint = "https://new.example"', encoding="utf-8")
    moved = await start()
    assert moved == ("https://new.example", first[1])


async def test_installing_for_another_address_is_refused_and_changes_nothing(panel, start, paths):
    await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    path = paths.config
    before = (path.read_bytes(), paths.key.read_bytes())
    with pytest.raises(CommandError, match="already enrolled to"):
        await start("--panel", "https://other.example", "--token", "another")
    assert (path.read_bytes(), paths.key.read_bytes()) == before


async def test_replacing_the_key_keeps_the_identity_and_the_edited_file(panel, start, paths):
    first = await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    path = paths.config
    path.write_text(path.read_text(encoding="utf-8").replace("panel_downloads = 3", "panel_downloads = 9"), encoding="utf-8")
    old_key = paths.key.read_bytes()
    panel.rekeying = first[1]
    again = await start("--panel", panel.url, "--token", SECOND_TOKEN)
    assert again == first
    assert load_settings(path).max_concurrent_panel_downloads == 9
    assert paths.key.read_bytes() != old_key
    assert not paths.new_key.exists()


async def test_a_command_for_adding_a_daemon_does_not_replace_the_registered_one(panel, start, paths):
    first = await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    key = paths.key.read_bytes()
    with pytest.raises(CommandError, match="already enrolled as"):
        await start("--panel", panel.url, "--token", SECOND_TOKEN)
    assert paths.key.read_bytes() == key
    assert await start() == first


async def test_the_token_is_not_kept(panel, start, paths):
    await start("--panel", panel.url, "--token", ENROLL_TOKEN)
    for path in paths.home.rglob("*"):
        assert not path.is_file() or ENROLL_TOKEN.encode() not in path.read_bytes()


async def test_a_used_token_says_what_to_do(panel, start):
    with pytest.raises(CommandError) as failure:
        await start("--panel", panel.url, "--token", "pre_" + "Z" * 43)
    assert str(failure.value) == "token is invalid, expired or already used"
    assert (failure.value.code, failure.value.hints[0]) == (2, "Generate a new install command in the panel.")


async def test_an_unreachable_panel_can_be_tried_again(start):
    with pytest.raises(CommandError, match="cannot reach http://127.0.0.1:9 ") as failure:
        await start("--panel", "http://127.0.0.1:9", "--token", ENROLL_TOKEN)
    assert failure.value.code == 1

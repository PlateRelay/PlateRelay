"""命令行入口：run（启动，第一次会先注册）和 status（看本机状态）。"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import logging
import os
import platform
import socket
import sqlite3
from pathlib import Path

from platerelay_daemon import __version__
from platerelay_daemon.app import Daemon
from platerelay_daemon.config import (
    CONFIG_FILE,
    ConfigError,
    create_config,
    load_settings,
)
from platerelay_daemon.link import DaemonKeys, check_panel_url, enroll
from platerelay_daemon.store import Store

LOGGER = logging.getLogger(__name__)

ENROLL_TOKEN_ENV = "PLATERELAY_ENROLL_TOKEN"
DEV_INSECURE_ENV = "PLATERELAY_DEV_INSECURE"
DATA_DIR_ENV = "PLATERELAY_DATA_DIR"
CONFIG_DIR_ENV = "PLATERELAY_CONFIG_DIR"
PANEL_URL_ENV = "PLATERELAY_PANEL_URL"


def _default_data_dir() -> Path:
    return Path(os.environ.get(DATA_DIR_ENV) or Path.home() / ".platerelay-daemon")


def _config_dir(data_dir: Path) -> Path:
    return Path(os.environ.get(CONFIG_DIR_ENV) or data_dir / "config")


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def _enroll(store: Store, data_dir: Path, panel_url: str, token: str, name: str | None) -> str:
    """用一次性令牌注册。已经注册过的是更换密钥：面板确认是同一个守护进程才换上新密钥，本机数据不动。"""
    key_path = data_dir / "daemon.key"
    new_key_path = data_dir / "daemon.key.new"
    known_id = store.get_setting("daemon_id")
    if known_id is not None:
        new_key_path.unlink(missing_ok=True)
    keys = DaemonKeys.load_or_create(key_path if known_id is None else new_key_path)
    daemon_id = await enroll(
        panel_url, token, keys,
        name=name or socket.gethostname(),
        platform=platform.system().lower(),
        daemon_version=__version__,
    )
    if known_id is not None and daemon_id != known_id:
        new_key_path.unlink(missing_ok=True)
        store.set_setting("used_token_digest", _digest(token))
        raise SystemExit(
            f"本机已注册为 {known_id}，这条命令却是用来添加新守护进程的，本机没有改动。"
            f"请在面板上删除刚添加的 {daemon_id}，再对原来的守护进程更换密钥；原来的已经删除时，先清除本机数据再安装"
        )
    if known_id is not None:
        os.replace(new_key_path, key_path)
    with store.transaction():
        store.set_setting("daemon_id", daemon_id)
        store.set_setting("used_token_digest", _digest(token))
    fingerprint = keys.fingerprint()
    grouped = " ".join(fingerprint[index:index + 4] for index in range(0, len(fingerprint), 4))
    print(f"已注册。公钥指纹（请和面板上显示的核对）：\n  {grouped}", flush=True)
    return daemon_id


async def _run(options: argparse.Namespace) -> None:
    data_dir: Path = options.data_dir
    insecure = os.environ.get(DEV_INSECURE_ENV) == "1"
    config_dir = _config_dir(data_dir)
    config_path = config_dir / CONFIG_FILE
    settings = load_settings(config_path)
    logging.getLogger().setLevel(settings.log_level.upper())
    given_url = options.panel or os.environ.get(PANEL_URL_ENV)
    # 一次性注册令牌只从环境变量或参数拿，用完即弃，不写进配置和日志
    token = options.token or os.environ.get(ENROLL_TOKEN_ENV)
    store = Store(data_dir / "daemon.sqlite")
    try:
        daemon_id = store.get_setting("daemon_id")
        # 用过的令牌可能还留在环境变量里（比如 compose 文件），之后每次启动都不再理它
        fresh_token = bool(token) and _digest(token) != store.get_setting("used_token_digest")
        if given_url and settings.endpoint and given_url.rstrip("/") != settings.endpoint.rstrip("/"):
            if daemon_id is None:
                raise SystemExit(f"给的面板地址和 {config_path} 里的 endpoint 不一样，请先改成一致")
            if options.panel or fresh_token:
                raise SystemExit(f"本机已注册到 {settings.endpoint}。同一个面板换了域名请改 {config_path} 里的 endpoint；要换到另一个面板，请先卸载并清除本机数据")
        # 以配置文件为准：改了 endpoint 重启，身份、密钥和本机数据照旧
        panel_url = settings.endpoint or given_url
        if not panel_url:
            raise SystemExit(f"第一次启动要给面板地址：--panel、环境变量 {PANEL_URL_ENV}，或写在 {config_path} 的 endpoint")
        check_panel_url(panel_url, insecure)
        if daemon_id is None and not token:
            raise SystemExit(f"这个 daemon 还没注册：用面板生成的安装命令启动，或设环境变量 {ENROLL_TOKEN_ENV}")
        if daemon_id is None or fresh_token:
            daemon_id = await _enroll(store, data_dir, panel_url, token, options.name)
    finally:
        store.close()
    if settings.endpoint is None:
        try:
            created = create_config(config_path, panel_url)
        except OSError as error:
            LOGGER.warning("配置文件 %s 写不了：%s", config_path, error)
        else:
            if not created:
                LOGGER.warning("%s 里没有 endpoint，不写的话每次启动都要另外给面板地址", config_path)
    daemon = Daemon(
        data_dir=data_dir, config_dir=config_dir, panel_url=panel_url, daemon_id=daemon_id,
        settings=settings, allow_insecure_localhost=insecure,
    )
    await daemon.run()


def _status(options: argparse.Namespace) -> None:
    path = options.data_dir / "daemon.sqlite"
    if not path.exists():
        raise SystemExit("还没有本机数据")
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    daemon_id = db.execute("SELECT value FROM settings WHERE key = 'daemon_id'").fetchone()
    panel_url = load_settings(_config_dir(options.data_dir) / CONFIG_FILE).endpoint
    print(f"面板：{panel_url or '—'}\ndaemon：{daemon_id[0] if daemon_id else '—'}")
    print(f"发件箱里等面板确认的消息：{db.execute('SELECT COUNT(*) FROM outbox').fetchone()[0]} 条")
    print(f"没走完的开打流程：{db.execute('SELECT COUNT(*) FROM starts').fetchone()[0]} 条")
    for printer_id, value in db.execute("SELECT printer_id, value FROM run_seq"):
        print(f"打印机 {printer_id}：运行序号 {value}")


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="platerelay-daemon")
    parser.add_argument("--data-dir", type=Path, default=_default_data_dir())
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("run", help="启动 daemon；还没注册时先注册")
    run.add_argument("--panel", help="面板地址，如 https://panel.example")
    run.add_argument("--token", help=f"一次性注册令牌；不想让它出现在命令行里就用环境变量 {ENROLL_TOKEN_ENV}")
    run.add_argument("--name", help="在面板上显示的名字，默认用主机名")
    commands.add_parser("status", help="只读查看本机状态")
    return parser


def main() -> None:
    options = _parser().parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    try:
        if options.command == "status":
            _status(options)
        else:
            asyncio.run(_run(options))
    except ConfigError as error:
        raise SystemExit(str(error)) from None
    except KeyboardInterrupt:
        pass

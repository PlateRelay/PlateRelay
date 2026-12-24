"""The install scripts, run for real against a small package whose Python is the one running the tests.

What belongs to the system (systemd, users) is replaced by stand-ins. A complete package on a real system is
tested by the `installer` workflow.
"""

from __future__ import annotations

import asyncio
import hashlib
import io
import os
import shutil
import sys
import tarfile
from pathlib import Path

import pytest
from aiohttp import web
from fake_panel import ENROLL_TOKEN, SECOND_TOKEN

pty = pytest.importorskip("pty", reason="uses a Unix terminal", exc_type=ImportError)

DEPLOY = Path(__file__).resolve().parents[1] / "deploy"
SRC = Path(__file__).resolve().parents[1] / "src"
PWSH = shutil.which("pwsh")

pytestmark = pytest.mark.skipif(sys.platform != "linux", reason="uses Linux stand-ins")

SYSTEMCTL = """#!/bin/sh
# The service "runs" while the file active exists; broken-<version> makes that version exit at once
state=$PLATERELAY_TEST_PREFIX
echo "$*" >>"$state/systemctl.log"
for word in "$@"; do case $word in start | restart | stop | disable | is-active) action=$word ;; esac; done
case ${action:-} in
    start | restart) if [ -e "$state/broken-$(cat "$state/opt/daemon/app/VERSION")" ]; then rm -f "$state/active"; else touch "$state/active"; fi ;;
    stop | disable) rm -f "$state/active" ;;
    is-active) [ -e "$state/active" ] ;;
esac
"""


class Release:
    """Publishes versions of the package and the scripts, like a download source does."""

    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.requests: list[tuple[str, str | None]] = []
        self.url = ""

    def publish(self, version: str, *, works: bool = True) -> Path:
        target = self.folder / f"v{version}"
        target.mkdir(parents=True)
        run = f'exec "{sys.executable}" "$@"' if works else "echo 'ImportError: no module' >&2; exit 1"
        # -I would ignore PYTHONPATH, so it is dropped here
        python = f'#!/bin/sh\n[ "$1" = -I ] && shift\nif [ "$1" = -c ]; then echo 3.12.13; exit; fi\nexport PYTHONPATH="{SRC}"\n{run}\n'
        checksums = {}
        for platform in ("linux-x86_64", "linux-aarch64", "windows-x86_64"):
            package = target / f"platerelay-daemon-{version}-{platform}.tar.gz"
            with tarfile.open(package, "w:gz") as archive:
                for name, content, mode in (
                    ("app/python/bin/python3", python, 0o755), ("app/packages/padding", os.urandom(300_000).hex(), 0o644),
                    ("app/VERSION", version + "\n", 0o644), ("app/start.bat", "@echo off\r\n", 0o644),
                ):
                    member = tarfile.TarInfo(name)
                    member.size, member.mode = len(content), mode
                    archive.addfile(member, io.BytesIO(content.encode()))
            checksums[platform] = hashlib.sha256(package.read_bytes()).hexdigest()
        for script in ("install.sh", "install.ps1"):
            text = (DEPLOY / script).read_text(encoding="ascii" if script.endswith("ps1") else "utf-8").replace("@VERSION@", version).replace("@SOURCE@", self.url)
            for platform, checksum in checksums.items():
                text = text.replace(f"@SHA256_{platform}@", checksum)
            (target / script).write_text(text, encoding="utf-8")
        return target

    async def serve(self, request: web.Request) -> web.StreamResponse:
        self.requests.append((request.method, request.headers.get("Range")))
        path = self.folder / request.match_info["path"]
        return web.FileResponse(path) if path.is_file() else web.Response(status=404)


@pytest.fixture
async def release(tmp_path):
    release = Release(tmp_path / "release")
    app = web.Application()
    app.add_routes([web.get("/{path:.*}", release.serve)])
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    release.url = f"http://127.0.0.1:{site._server.sockets[0].getsockname()[1]}"
    yield release
    await runner.cleanup()


class System:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.directory = root / "opt"
        self.home = self.directory / "daemon"
        tools = root / "tools"
        tools.mkdir(parents=True)
        for name, text in {"systemctl": SYSTEMCTL, "id": "#!/bin/sh\necho 0\n", "chown": "#!/bin/sh\n", "userdel": "#!/bin/sh\n"}.items():
            (tools / name).write_text(text, encoding="utf-8")
            (tools / name).chmod(0o755)
        self.environment = {
            **{key: value for key, value in os.environ.items() if not key.startswith("PLATERELAY_") and key not in ("NO_COLOR", "WT_SESSION")},
            "PATH": f"{tools}:{os.environ['PATH']}", "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8", "TERM": "xterm",
            "PLATERELAY_TEST_PREFIX": str(root), "PLATERELAY_TEST_ANY_SYSTEM": "1", "PLATERELAY_DEV_INSECURE": "1",
        }

    @property
    def active(self) -> bool:
        return (self.root / "active").exists()

    async def run(self, *command: object, answer: str | None = None) -> tuple[int, str]:
        """With an answer, the command runs in a terminal of its own and the answer is typed there."""
        arguments = [str(part) for part in command]
        if answer is None:
            process = await asyncio.create_subprocess_exec(
                *arguments, env=self.environment, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT, start_new_session=True,
            )
            out, _ = await asyncio.wait_for(process.communicate(), 60)
            assert process.returncode is not None
            return process.returncode, out.decode()
        return await asyncio.to_thread(self._run_in_terminal, arguments, answer)

    def _run_in_terminal(self, arguments: list[str], answer: str) -> tuple[int, str]:
        pid, terminal = pty.fork()
        if pid == 0:
            os.execvpe(arguments[0], arguments, self.environment)
        out, answered = b"", False
        while True:
            try:
                chunk = os.read(terminal, 65536)
            except OSError:
                break
            if not chunk:
                break
            out += chunk
            if not answered and b"[y/N]" in out:
                answered = True
                os.write(terminal, answer.encode() + b"\n")
        _, status = os.waitpid(pid, 0)
        return os.waitstatus_to_exitcode(status), out.decode()


@pytest.fixture
def system(tmp_path):
    return System(tmp_path / "system")


def install_sh(folder: Path, system: System, panel, token: str = ENROLL_TOKEN) -> list[object]:
    return ["sh", folder / "install.sh", "--panel", panel.url, "--token", token, "--name", "Work shop", "--dir", system.directory]


async def test_install_then_replace_the_key(panel, release, system):
    folder = release.publish("0.1.0")
    code, out = await system.run(*install_sh(folder, system, panel))
    assert code == 0, out
    marks = [line.split()[1] for line in out.splitlines() if line.startswith(" ✔")]
    assert marks == ["Download", "Verify", "Python", "Packages", "Enroll", "Service"]
    assert "Name         Work shop\nFingerprint  " in out
    assert system.active and len(panel.daemons) == 1
    assert ENROLL_TOKEN not in out
    for path in system.root.rglob("*"):
        assert not path.is_file() or ENROLL_TOKEN.encode() not in path.read_bytes()
    unit = (system.root / "etc/systemd/system/platerelay-daemon.service").read_text(encoding="utf-8")
    assert f'ExecStart="{system.home}/bin/platerelay" run' in unit and "RestartPreventExitStatus=2" in unit
    command = system.root / "usr/local/bin/platerelay"
    assert "Start with" in (await system.run(command, "status"))[1]  # reaches the installed program with the right directory

    config = system.home / "config" / "config.toml"
    config.write_text(config.read_text(encoding="utf-8") + "# mine\n", encoding="utf-8")
    [panel.rekeying] = panel.daemons
    release.requests.clear()
    code, out = await system.run(*install_sh(folder, system, panel, SECOND_TOKEN))
    assert code == 0, out
    assert "already downloaded" in out and "New key" in out and "Config and printer access codes were kept." in out
    assert not release.requests
    assert "# mine" in config.read_text(encoding="utf-8")


async def test_a_used_token_leaves_the_installed_daemon_running(panel, release, system):
    folder = release.publish("0.1.0")
    await system.run(*install_sh(folder, system, panel))
    key = (system.home / "data/keys/daemon.key").read_bytes()
    code, out = await system.run(*install_sh(folder, system, panel, "pre_" + "Z" * 43))
    assert code == 1
    assert " ✘ New key    failed: token is invalid, expired or already used\n              Generate a new install command in the panel." in out
    assert system.active and (system.home / "app/VERSION").exists()
    assert (system.home / "data/keys/daemon.key").read_bytes() == key


async def test_an_interrupted_download_continues_and_a_wrong_file_is_refused(panel, release, system):
    folder = release.publish("0.1.0")
    package = next(folder.glob(f"*linux-{os.uname().machine}.tar.gz"))
    content = package.read_bytes()
    partial = system.home / "downloads" / (package.name + ".part")
    partial.parent.mkdir(parents=True)
    partial.write_bytes(content[:100_000])
    code, out = await system.run(*install_sh(folder, system, panel))
    assert code == 0, out
    assert ("GET", "bytes=100000-") in release.requests

    shutil.rmtree(system.directory)
    package.write_bytes(content[:-1] + b"?")
    code, out = await system.run(*install_sh(folder, system, panel))
    assert code == 1 and "✘ Verify     failed: the file is not the published one" in out
    assert not partial.exists() and not (system.home / "app").exists()

    package.unlink()
    code, out = await system.run(*install_sh(folder, system, panel))
    assert code == 1 and "✘ Download   failed: HTTP 404" in out and "run the command again to resume the download." in out


async def test_upgrade_and_roll_back(panel, release, system):
    await system.run(*install_sh(release.publish("0.1.0"), system, panel))
    script = release.publish("0.2.0") / "install.sh"
    command = system.root / "usr/local/bin/platerelay"
    code, out = await system.run(command, "upgrade", "--version", "0.2.0", "--sha256", "0" * 64)
    assert code == 2 and "is not the published one, not upgraded" in out

    checksum = hashlib.sha256(script.read_bytes()).hexdigest()
    code, out = await system.run(command, "upgrade", "--version", "0.2.0", "--sha256", checksum)
    assert code == 0, out
    assert "Upgrading PlateRelay Daemon 0.1.0 to 0.2.0" in out and "✔ Restart    done" in out
    version = system.home / "app/VERSION"
    assert version.read_text(encoding="utf-8") == "0.2.0\n" and system.active

    release.publish("0.3.0")
    (system.root / "broken-0.3.0").touch()
    code, out = await system.run(command, "upgrade", "--version", "0.3.0")
    assert code == 1
    assert "✘ Restart    failed: the daemon exited after starting\n              Rolled back to 0.2.0. The daemon is running." in out
    assert version.read_text(encoding="utf-8") == "0.2.0\n" and system.active

    release.publish("0.4.0", works=False)
    code, out = await system.run(command, "upgrade", "--version", "0.4.0")
    assert code == 1 and "failed: the new version does not run on this computer" in out
    assert version.read_text(encoding="utf-8") == "0.2.0\n" and system.active

    code, out = await system.run(command, "upgrade", "--version", "9.9.9")
    assert code == 2 and "cannot download version 9.9.9" in out


async def test_uninstall_asks_first_and_keeps_data_unless_told(panel, release, system):
    folder = release.publish("0.1.0")
    await system.run(*install_sh(folder, system, panel))
    command = system.root / "usr/local/bin/platerelay"
    code, out = await system.run(command, "uninstall")
    assert code == 2 and "cannot ask for confirmation without a terminal" in out and system.active
    code, out = await system.run(command, "uninstall", answer="n")
    assert code == 0 and "Nothing was changed." in out and system.active

    code, out = await system.run(command, "uninstall", answer="y")
    assert code == 0 and "[+] Uninstalling 3/3" in out and f"Data kept in {system.home}" in out
    assert not system.active and not command.exists() and not (system.home / "app").exists()
    assert (system.home / "data/keys/daemon.key").exists()

    [panel.rekeying] = panel.daemons
    await system.run(*install_sh(folder, system, panel, SECOND_TOKEN))
    code, out = await system.run(command, "uninstall", "--purge", answer="y")
    assert code == 0, out
    assert "access codes of 0 printers" in out and 'Delete "Work shop" in the panel as well.' in out
    assert not system.directory.exists()


@pytest.mark.skipif(PWSH is None, reason="needs PowerShell")
async def test_the_windows_script(panel, release, system):
    folder = release.publish("0.1.0")
    assert PWSH is not None
    script = [PWSH, "-NoProfile", "-File", folder / "install.ps1", "-Dir", system.directory]
    options = ["-Panel", panel.url, "-Token", ENROLL_TOKEN, "-Name", "Work shop"]
    code, out = await system.run(*script, *options)
    assert code == 0, out
    assert [line.split()[1] for line in out.splitlines() if line.startswith(" OK")] == ["Download", "Verify", "Python", "Packages", "Enroll"]
    assert "Name         Work shop\nFingerprint  " in out and len(panel.daemons) == 1
    assert ENROLL_TOKEN not in out

    code, out = await system.run(*script, *options[:3], "pre_" + "Z" * 43)
    assert code == 1 and "FAIL New key    failed: token is invalid, expired or already used" in out
    assert (system.home / "app/VERSION").exists()

    release.publish("0.2.0")
    installed = [PWSH, "-NoProfile", "-File", system.home / "bin/install.ps1"]
    code, out = await system.run(*installed, "upgrade", "--version", "0.2.0", "--dir", system.directory)
    assert code == 0, out
    assert "Upgrading PlateRelay Daemon 0.1.0 to 0.2.0" in out and "Upgraded." in out
    assert (system.home / "app/VERSION").read_text(encoding="utf-8") == "0.2.0\n"

    release.publish("0.4.0", works=False)
    code, out = await system.run(*installed, "upgrade", "--version", "0.4.0", "--dir", system.directory)
    assert code == 1 and "the new version does not run on this computer" in out
    assert (system.home / "app/VERSION").read_text(encoding="utf-8") == "0.2.0\n"

    code, out = await system.run(*installed, "uninstall", "--purge", "--dir", system.directory)
    assert code == 2 and "cannot ask for confirmation" in out
    code, out = await system.run(*installed, "uninstall", "--purge", "--dir", system.directory, answer="y")
    assert code == 0 and "Local data deleted." in out, out
    assert not system.directory.exists()

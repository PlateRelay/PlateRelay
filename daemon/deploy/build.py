"""Builds the release files: one package per platform, and the install scripts with the checksums of those packages.

    uv run --project daemon python daemon/deploy/build.py --out dist [--platform linux-x86_64 ...]

A package holds everything the daemon needs, so installing only unpacks files:

    app/VERSION
    app/python/     a relocatable Python
    app/packages/   the daemon and its dependencies, as locked in uv.lock

Every platform can be built on any computer: nothing is compiled here.
"""

from __future__ import annotations

import argparse
import hashlib
import shutil
import subprocess
import tarfile
import tempfile
import tomllib
from dataclasses import dataclass
from pathlib import Path

DAEMON = Path(__file__).resolve().parents[1]
PYTHON_VERSION = "3.12.13"
DEFAULT_SOURCE = "https://github.com/PlateRelay/PlateRelay/releases/download"


@dataclass(frozen=True)
class Platform:
    python: str  # uv's name for the Python build
    wheels: str  # uv's name for the platform of the wheels
    library: str  # where that Python keeps its library

    @property
    def windows(self) -> bool:
        return "windows" in self.python


PLATFORMS = {
    "linux-x86_64": Platform("linux-x86_64-gnu", "x86_64-manylinux_2_28", "lib/python3.12"),
    "linux-aarch64": Platform("linux-aarch64-gnu", "aarch64-manylinux_2_28", "lib/python3.12"),
    "windows-x86_64": Platform("windows-x86_64-none", "x86_64-pc-windows-msvc", "Lib"),
}
# Parts of Python the daemon never uses
UNUSED = ("test", "idlelib", "tkinter", "turtledemo", "lib2to3", "ensurepip", "site-packages")


def version() -> str:
    return tomllib.loads((DAEMON / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]


def run(*command: str | Path) -> None:
    subprocess.run([str(part) for part in command], check=True)


def build_python(app: Path, platform: Platform, work: Path) -> None:
    run("uv", "python", "install", "--quiet", "--no-bin", "--install-dir", work / "python", f"cpython-{PYTHON_VERSION}-{platform.python}")
    [found] = [path for path in (work / "python").iterdir() if path.name == f"cpython-{PYTHON_VERSION}-{platform.python}"]
    shutil.move(found, app / "python")
    library = app / "python" / platform.library
    for name in UNUSED:
        shutil.rmtree(library / name, ignore_errors=True)
    for name in ("include", "share", "tcl", "libs"):
        shutil.rmtree(app / "python" / name, ignore_errors=True)
    if not platform.windows:
        # The interpreter contains all of Python itself; these are for programs that embed it, and for tkinter
        for pattern in ("libpython*", "libtcl*", "libtk*", "tcl*", "tk*", "itcl*", "thread*", "pkgconfig"):
            for path in (app / "python" / "lib").glob(pattern):
                shutil.rmtree(path) if path.is_dir() and not path.is_symlink() else path.unlink()
    # Python finds the packages next to it, wherever the whole directory is moved
    site = library / "site-packages"
    site.mkdir()
    (site / "platerelay.pth").write_text(("../" * len(site.relative_to(app).parts)) + "packages\n", encoding="utf-8")


def build_packages(app: Path, platform: Platform, work: Path) -> None:
    requirements = work / "requirements.txt"
    run("uv", "export", "--quiet", "--project", DAEMON, "--locked", "--no-dev", "--no-emit-project", "--output-file", requirements)
    packages = app / "packages"
    run(
        "uv", "pip", "install", "--quiet", "--target", packages, "--python-platform", platform.wheels, "--python-version", "3.12",
        "--only-binary", ":all:", "--require-hashes", "--requirement", requirements,
    )
    shutil.rmtree(packages / "bin", ignore_errors=True)
    # Only the daemon itself: the simulated printer is for development
    shutil.copytree(DAEMON / "src" / "platerelay_daemon", packages / "platerelay_daemon", ignore=shutil.ignore_patterns("__pycache__"))
    # The service cannot write next to the program, so compiled files are part of the package
    run("uv", "run", "--quiet", "--no-project", "--python", "3.12", "python", "-m", "compileall", "-q", "--invalidation-mode", "unchecked-hash", packages)


def build(name: str, out: Path) -> Path:
    platform = PLATFORMS[name]
    with tempfile.TemporaryDirectory() as temporary:
        work = Path(temporary)
        app = work / "app"
        app.mkdir()
        (app / "VERSION").write_text(version() + "\n", encoding="utf-8")
        build_python(app, platform, work)
        build_packages(app, platform, work)
        if platform.windows:
            batch = (DAEMON / "deploy" / "start.bat").read_text(encoding="ascii")
            (app / "start.bat").write_text(batch, encoding="ascii", newline="\r\n")
        package = out / f"platerelay-daemon-{version()}-{name}.tar.gz"
        with tarfile.open(package, "w:gz", compresslevel=9) as archive:
            archive.add(app, "app", filter=_without_owner)
    return package


def _without_owner(member: tarfile.TarInfo) -> tarfile.TarInfo:
    member.uid = member.gid = 0
    member.uname = member.gname = "root"
    return member


def write_scripts(out: Path, checksums: dict[str, str], source: str) -> None:
    """The scripts of a release install exactly that release: its version and checksums are written into them."""
    for script in ("install.sh", "install.ps1"):
        # Windows PowerShell 5.1 misreads anything but ASCII
        encoding = "ascii" if script.endswith(".ps1") else "utf-8"
        text = (DAEMON / "deploy" / script).read_text(encoding=encoding)
        values = {"@VERSION@": version(), "@SOURCE@": source}
        values.update({f"@SHA256_{name}@": checksums.get(name, "") for name in PLATFORMS})
        for placeholder, value in values.items():
            if placeholder in text:
                text = text.replace(placeholder, value)
        (out / script).write_text(text, encoding=encoding, newline="\n")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the daemon packages and install scripts")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--platform", choices=PLATFORMS, action="append", help="may be repeated; all by default")
    parser.add_argument("--source", default=DEFAULT_SOURCE, help="where the files will be published; v<version>/ is added to it")
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    checksums = {}
    for name in options.platform or PLATFORMS:
        package = build(name, options.out)
        checksums[name] = hashlib.sha256(package.read_bytes()).hexdigest()
        print(f"{checksums[name]}  {package.name}  {package.stat().st_size / 1e6:.1f} MB")
    write_scripts(options.out, checksums, options.source)
    names = sorted(path for path in options.out.iterdir() if path.name != "SHA256SUMS")
    (options.out / "SHA256SUMS").write_text("".join(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}\n" for path in names), encoding="ascii")


if __name__ == "__main__":
    main()

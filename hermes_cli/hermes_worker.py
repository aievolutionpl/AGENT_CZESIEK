"""Install and inspect the opt-in upstream Hermes worker used by delegate_task.

The worker has its own Python, gateway, model configuration and session store.
Only the desktop fork's trusted delegation config can select it.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.request import Request, urlopen

RELEASE = "v1.0.4"
COMMIT = "3158e0779add50282a6fa69e16e4eb2a26a9a623"
REPO = "NousResearch/hermes-agent"


def _locations() -> tuple[Path, Path]:
    from hermes_constants import get_hermes_home
    home = Path(get_hermes_home()).resolve()
    return home / f"hermes-{RELEASE}", home / "hermes-worker-home"


def _verified_release(root: Path) -> None:
    try:
        sha = subprocess.check_output(
            ["git", "-C", str(root), "rev-parse", "--verify", "HEAD"],
            encoding="utf-8", errors="replace", timeout=10, stderr=subprocess.DEVNULL,
        ).strip()
    except (OSError, subprocess.SubprocessError) as exc:
        raise ValueError("Hermes worker missing. Run python -m hermes_cli.hermes_worker install.") from exc
    if sha != COMMIT:
        raise ValueError(f"Unexpected Hermes worker checkout. Expected {RELEASE} ({COMMIT[:12]}).")


def worker_command() -> tuple[str, list[str]]:
    root, profile = _locations()
    _verified_release(root)
    python = root / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        raise ValueError("Missing worker environment. Run python -m hermes_cli.hermes_worker install.")
    return str(python), ["-I", str(Path(__file__).resolve()), "_serve", str(profile)]


def _serve(profile: Path, flags: list[str]) -> None:
    # Invoked via the worker interpreter in isolated mode. Do not import the
    # fork here or hand the parent's keys, socket routes or approval flags to it.
    allowed = {"PATH", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SYSTEMROOT",
               "WINDIR", "PATHEXT", "COMSPEC", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL",
               "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMDATA", "SYSTEMDRIVE", "XDG_RUNTIME_DIR"}
    for key in list(os.environ):
        if key.upper() not in allowed:
            del os.environ[key]
    profile.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.environ["HERMES_HOME"] = str(profile)
    os.chdir(profile)
    from acp_adapter.entry import main
    sys.argv = ["hermes-acp", *flags]
    main()


def install() -> None:
    root, _ = _locations()
    if not root.exists():
        subprocess.run(["git", "clone", "--depth=1", "--single-branch", "--branch", RELEASE,
                        f"https://github.com/{REPO}.git", str(root)], check=True)
    _verified_release(root)
    subprocess.run(["uv", "sync", "--frozen", "--no-dev", "--extra", "acp", "--python", "3.14"],
                   cwd=root, check=True, env={k: v for k, v in os.environ.items()
                                             if k not in {"UV_PROJECT_ENVIRONMENT", "VIRTUAL_ENV"}})


def latest_release() -> str:
    request = Request(f"https://api.github.com/repos/{REPO}/releases/latest",
                      headers={"Accept": "application/vnd.github+json"})
    with urlopen(request, timeout=10) as response:
        data = json.loads(response.read(512 * 1024))
    tag = data.get("tag_name") if isinstance(data, dict) else None
    if not isinstance(tag, str) or not tag.startswith("v") or not all(x.isdigit() for x in tag[1:].split(".")):
        raise ValueError("Unexpected GitHub release metadata")
    return tag


def set_enabled(enabled: bool) -> None:
    """Change only a previously unpinned route, preserving the user's budgets."""
    from hermes_cli.config import read_raw_config, save_config

    raw = read_raw_config()
    route = raw.get("delegation", {})
    if not isinstance(route, dict):
        raise ValueError("Invalid delegation configuration.")
    if enabled:
        if route.get("provider") not in (None, "", "hermes-acp") or any(
            route.get(key) for key in ("base_url", "api_key", "command", "args", "request_overrides", "model")
        ):
            raise ValueError("Existing delegation route preserved. Review delegation in config.yaml first.")
        if route.get("provider") == "hermes-acp":
            return
        route["provider"] = "hermes-acp"
    elif route.get("provider") == "hermes-acp":
        del route["provider"]
    else:
        return
    raw["delegation"] = route
    save_config(raw)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["install", "status", "setup", "check-update", "enable", "disable"])
    action = parser.parse_args().action
    if action == "disable":
        set_enabled(False)
        return
    if action == "check-update":
        latest = latest_release()
        print(json.dumps({"tested": RELEASE, "latest": latest, "matches": latest == RELEASE}))
        return
    if action == "install":
        install()
    command, args = worker_command()
    subprocess.run([command, *args, "--check"], timeout=90, check=True)
    reported = subprocess.check_output(
        [command, *args, "--version"], encoding="utf-8", errors="replace", timeout=30,
    ).strip()
    if reported != RELEASE[1:]:
        raise ValueError(f"Hermes ACP reported an unexpected version, expected {RELEASE}.")
    print(f"Hermes ACP {reported} ({COMMIT[:12]})")
    if action == "setup":
        subprocess.run([command, *args, "--setup"], check=True)
    if action == "enable":
        set_enabled(True)
    from hermes_cli.config import read_raw_config
    route = read_raw_config().get("delegation") or {}
    print("Hermes ACP delegation:", "enabled" if route.get("provider") == "hermes-acp" else "disabled")


if __name__ == "__main__":
    if sys.argv[1:2] == ["_serve"]:
        _serve(Path(sys.argv[2]), sys.argv[3:])
    else:
        try:
            main()
        except (OSError, subprocess.SubprocessError, ValueError) as exc:
            sys.exit(str(exc))

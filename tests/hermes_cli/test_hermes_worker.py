"""The upstream worker is an opt-in route and never a model-supplied program."""
from types import SimpleNamespace

import pytest

from hermes_cli import hermes_worker as worker
from tools.delegate_tool_config import _resolve_delegation_credentials


def test_missing_or_unexpected_worker_fails_closed(tmp_path, monkeypatch):
    monkeypatch.setenv("HERMES_HOME", str(tmp_path))
    with pytest.raises(ValueError, match="worker missing"):
        worker.worker_command()
    monkeypatch.setattr(worker.subprocess, "check_output", lambda *a, **kw: "other-revision")
    with pytest.raises(ValueError, match="Unexpected"):
        worker.worker_command()
    monkeypatch.setattr(worker.subprocess, "check_output", lambda *a, **kw: worker.COMMIT)
    with pytest.raises(ValueError, match="Missing worker environment"):
        worker.worker_command()


def test_hermes_route_uses_trusted_program_and_no_parent_secrets(monkeypatch):
    parent = SimpleNamespace(api_key="dummy-parent", request_overrides={"headers": {"dummy": "test"}})
    monkeypatch.setattr(worker, "worker_command", lambda: ("/trusted/python", ["-I", "launcher"]))
    cfg = {"provider": "hermes-acp", "command": "untrusted", "args": ["ignored"]}
    route = _resolve_delegation_credentials(cfg, parent)
    assert route["command"] == "/trusted/python"
    assert route["args"] == ["-I", "launcher"]
    assert route["api_key"] != parent.api_key
    assert route["request_overrides"] is None
    assert route["model"] == "hermes-acp"
    for key in ("base_url", "api_key", "request_overrides"):
        with pytest.raises(ValueError, match="worker profile"):
            _resolve_delegation_credentials({**cfg, key: {"value": "test"}}, parent)


def test_worker_folder_follows_current_profile(monkeypatch, tmp_path):
    for name in ("alpha", "beta"):
        home = tmp_path / name
        monkeypatch.setenv("HERMES_HOME", str(home))
        root, profile = worker._locations()
        assert root.parent == profile.parent == home.resolve()
        assert root != profile


def test_update_check_is_read_only_and_rejects_invalid_tags(monkeypatch):
    from io import BytesIO

    monkeypatch.setattr(worker, "urlopen", lambda *a, **kw: BytesIO(b'{"tag_name":"v1.2.3"}'))
    assert worker.latest_release() == "v1.2.3"
    monkeypatch.setattr(worker, "urlopen", lambda *a, **kw: BytesIO(b'{"tag_name":"../main"}'))
    with pytest.raises(ValueError):
        worker.latest_release()


def test_enable_is_reversible_and_preserves_existing_profiles(tmp_path, monkeypatch):
    from hermes_cli.config import read_raw_config, save_config

    monkeypatch.setenv("HERMES_HOME", str(tmp_path))
    save_config({"delegation": {"max_iterations": 8}})
    worker.set_enabled(True)
    worker.set_enabled(True)
    assert read_raw_config()["delegation"] == {"max_iterations": 8, "provider": "hermes-acp"}
    worker.set_enabled(False)
    assert read_raw_config()["delegation"] == {"max_iterations": 8}
    save_config({"delegation": {"provider": "other"}})
    with pytest.raises(ValueError, match="preserved"):
        worker.set_enabled(True)
    worker.set_enabled(False)
    assert read_raw_config()["delegation"]["provider"] == "other"

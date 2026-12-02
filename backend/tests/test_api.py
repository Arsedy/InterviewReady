from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("LOCAL_AI_URL", "http://127.0.0.1:19999")
    monkeypatch.delenv("EXTERNAL_AI_URL", raising=False)
    monkeypatch.delenv("AI_TARGET", raising=False)
    monkeypatch.delenv("AI_PROVIDER", raising=False)
    monkeypatch.delenv("AI_API_KEY", raising=False)
    return TestClient(app)


def test_health_and_ai_settings_local_and_external(client: TestClient, tmp_path: Path) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    bad = client.put("/api/settings", json={"local_ai_url": "ftp://invalid"})
    assert bad.status_code == 400

    # External target requires external_ai_url
    missing_ext = client.put("/api/settings", json={"ai_target": "external", "external_ai_url": ""})
    assert missing_ext.status_code == 400

    # Configure external vLLM / OpenAI-compatible endpoint with API key
    updated = client.put(
        "/api/settings",
        json={
            "ai_provider": "openai_compatible",
            "ai_target": "external",
            "local_ai_url": "http://host.docker.internal:11434",
            "external_ai_url": "https://vllm.example.internal:8000/v1",
            "ai_model": "Qwen/Qwen2.5-Coder-7B-Instruct",
            "ai_api_key": "sk-local-test-secret",
            "autosave": False,
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["ai_provider"] == "openai_compatible"
    assert body["ai_target"] == "external"
    assert body["active_ai_url"] == "https://vllm.example.internal:8000/v1"
    assert body["ai_model"] == "Qwen/Qwen2.5-Coder-7B-Instruct"
    assert body["has_api_key"] is True
    assert body["autosave"] is False

    # Verify secret key is NOT leaked into settings.json
    settings_raw = (tmp_path / "settings.json").read_text(encoding="utf-8")
    assert "sk-local-test-secret" not in settings_raw
    assert (tmp_path / ".ai_key").exists()


def test_dsa_crud_and_python_runner(client: TestClient, tmp_path: Path) -> None:
    created = client.post(
        "/api/dsa",
        json={
            "title": "Binary Search",
            "category": "Binary Search",
            "difficulty": "easy",
            "tags": ["binary-search"],
        },
    )
    assert created.status_code == 201
    pid = created.json()["id"]
    assert pid == "binary-search"
    assert (tmp_path / "dsa" / "problems" / "binary-search.md").exists()
    assert (tmp_path / "dsa" / "solutions" / "binary-search.py").exists()

    save_sol = client.put(
        f"/api/dsa/{pid}/solution",
        json={"code": "print(2 + 2)\n", "ext": "py"},
    )
    assert save_sol.status_code == 200

    patch_meta = client.patch(f"/api/dsa/{pid}", json={"status": "solved"})
    assert patch_meta.status_code == 200
    assert patch_meta.json()["status"] == "solved"
    assert patch_meta.json()["last_practiced"] is not None

    run_res = client.post("/api/dsa/run", json={"code": "print('hello local')"})
    assert run_res.status_code == 200
    body = run_res.json()
    assert body["exit_code"] == 0
    assert body["stdout"].strip() == "hello local"
    assert body["timed_out"] is False


def test_system_design_crud_and_offline_ai_graceful(client: TestClient, tmp_path: Path) -> None:
    created = client.post(
        "/api/system-design",
        json={"title": "Chat System", "difficulty": "medium", "tags": ["websockets"]},
    )
    assert created.status_code == 201
    did = created.json()["id"]
    assert (tmp_path / "system-design" / "notes" / f"{did}.md").exists()

    status_res = client.get("/api/ai/status")
    assert status_res.status_code == 200
    assert status_res.json()["online"] is False

    rec_res = client.post("/api/ai/recommend")
    assert rec_res.status_code == 200
    assert rec_res.json()["source"] == "local_fallback"
    assert "Chat System" in rec_res.json()["content"]

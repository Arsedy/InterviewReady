from __future__ import annotations

import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:19999")
    return TestClient(app)


def test_health_and_settings_local_enforcement(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    bad = client.put("/api/settings", json={"ollama_base_url": "https://api.openai.com"})
    assert bad.status_code == 400
    assert "local-only" in bad.json()["detail"].lower()

    good = client.put("/api/settings", json={"ollama_model": "llama3.1:8b", "autosave": False})
    assert good.status_code == 200
    assert good.json()["ollama_model"] == "llama3.1:8b"
    assert good.json()["autosave"] is False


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


def test_system_design_crud_and_offline_ollama_graceful(client: TestClient, tmp_path: Path) -> None:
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

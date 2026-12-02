from __future__ import annotations

import json
import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")


def get_data_dir() -> Path:
    env_dir = os.getenv("DATA_DIR")
    if env_dir:
        candidate = Path(env_dir)
        if not candidate.is_absolute():
            candidate = (BACKEND_DIR / candidate).resolve()
        return candidate
    return (REPO_ROOT / "data").resolve()


def get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def validate_local_ollama_url(url: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Ollama URL must start with http:// or https://")
    host = (parsed.hostname or "").lower()
    if host not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError(
            "Strict local-only privacy: Ollama URL must target localhost, 127.0.0.1, or ::1."
        )
    return url.strip().rstrip("/")


def get_default_settings() -> dict:
    return {
        "ollama_base_url": validate_local_ollama_url(
            os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
        ),
        "ollama_model": os.getenv("OLLAMA_MODEL", "qwen2.5:7b").strip() or "qwen2.5:7b",
        "default_language": "py",
        "autosave": True,
    }


def load_settings(data_dir: Path | None = None) -> dict:
    root = data_dir or get_data_dir()
    defaults = get_default_settings()
    settings_path = root / "settings.json"
    if not settings_path.exists():
        return defaults
    try:
        stored = json.loads(settings_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return defaults
    merged = {**defaults, **{k: v for k, v in stored.items() if v is not None}}
    try:
        merged["ollama_base_url"] = validate_local_ollama_url(merged["ollama_base_url"])
    except ValueError:
        merged["ollama_base_url"] = defaults["ollama_base_url"]
    return merged


def save_settings(new_settings: dict, data_dir: Path | None = None) -> dict:
    root = data_dir or get_data_dir()
    root.mkdir(parents=True, exist_ok=True)
    current = load_settings(root)
    updated = {**current, **new_settings}
    updated["ollama_base_url"] = validate_local_ollama_url(updated["ollama_base_url"])
    updated["ollama_model"] = str(updated["ollama_model"]).strip() or current["ollama_model"]

    settings_path = root / "settings.json"
    tmp_path = settings_path.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(updated, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(settings_path)
    return updated

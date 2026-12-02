from __future__ import annotations

import json
import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent

# Load root .env first, then backend/.env (without overwriting existing container env vars)
load_dotenv(REPO_ROOT / ".env")
load_dotenv(BACKEND_DIR / ".env")

VALID_PROVIDERS = {"ollama", "openai_compatible"}
VALID_TARGETS = {"local", "external"}


def get_data_dir() -> Path:
    env_dir = os.getenv("DATA_DIR")
    if env_dir:
        candidate = Path(env_dir)
        if not candidate.is_absolute():
            candidate = (BACKEND_DIR / candidate).resolve()
        return candidate
    return (REPO_ROOT / "data").resolve()


def get_cors_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def validate_http_url(url: str, *, allow_empty: bool = False) -> str:
    cleaned = url.strip()
    if not cleaned:
        if allow_empty:
            return ""
        raise ValueError("URL cannot be empty.")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("URL must be a valid http:// or https:// address.")
    return cleaned.rstrip("/")


def get_ai_api_key(data_dir: Path | None = None) -> str:
    """Read optional API key from env or gitignored local secret file (never settings.json)."""
    env_key = os.getenv("AI_API_KEY", "").strip()
    root = data_dir or get_data_dir()
    secret_path = root / ".ai_key"
    if secret_path.exists():
        try:
            stored_key = secret_path.read_text(encoding="utf-8").strip()
            if stored_key:
                return stored_key
        except OSError:
            pass
    return env_key


def save_ai_api_key(api_key: str, data_dir: Path | None = None) -> None:
    root = data_dir or get_data_dir()
    root.mkdir(parents=True, exist_ok=True)
    secret_path = root / ".ai_key"
    cleaned = api_key.strip()
    if not cleaned:
        if secret_path.exists():
            secret_path.unlink()
        return
    secret_path.write_text(cleaned + "\n", encoding="utf-8")


def get_default_settings() -> dict:
    local_url_raw = (
        os.getenv("LOCAL_AI_URL")
        or os.getenv("OLLAMA_BASE_URL")
        or "http://localhost:11434"
    )
    external_url_raw = os.getenv("EXTERNAL_AI_URL", "")
    provider = (os.getenv("AI_PROVIDER") or "ollama").strip().lower()
    if provider not in VALID_PROVIDERS:
        provider = "ollama"

    explicit_target = (os.getenv("AI_TARGET") or "").strip().lower()
    if explicit_target in VALID_TARGETS:
        target = explicit_target
    else:
        target = "external" if external_url_raw.strip() else "local"

    model = (
        os.getenv("AI_MODEL")
        or os.getenv("OLLAMA_MODEL")
        or "qwen2.5:7b"
    ).strip() or "qwen2.5:7b"

    return {
        "ai_provider": provider,
        "ai_target": target,
        "local_ai_url": validate_http_url(local_url_raw),
        "external_ai_url": validate_http_url(external_url_raw, allow_empty=True),
        "ai_model": model,
        "default_language": "py",
        "autosave": True,
    }


def _apply_legacy_aliases(settings: dict) -> dict:
    """Keep legacy fields hydrated while normalizing the modern schema."""
    normalized = {**settings}
    if "ollama_base_url" in normalized and "local_ai_url" not in normalized:
        normalized["local_ai_url"] = normalized["ollama_base_url"]
    if "ollama_model" in normalized and "ai_model" not in normalized:
        normalized["ai_model"] = normalized["ollama_model"]
    return normalized


def resolve_active_ai_url(settings: dict) -> str:
    if settings.get("ai_target") == "external" and settings.get("external_ai_url"):
        return settings["external_ai_url"]
    return settings["local_ai_url"]


def load_settings(data_dir: Path | None = None) -> dict:
    root = data_dir or get_data_dir()
    defaults = get_default_settings()
    settings_path = root / "settings.json"
    stored: dict = {}
    if settings_path.exists():
        try:
            raw = json.loads(settings_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                stored = _apply_legacy_aliases(raw)
        except (OSError, json.JSONDecodeError):
            stored = {}

    merged = {**defaults, **{k: v for k, v in stored.items() if v is not None}}

    # Container / explicit runtime env overrides for URLs if stored still has default localhost
    env_local = os.getenv("LOCAL_AI_URL", "").strip()
    if env_local and stored.get("local_ai_url") in {None, "", "http://localhost:11434"}:
        merged["local_ai_url"] = env_local
    env_external = os.getenv("EXTERNAL_AI_URL", "").strip()
    if env_external and not stored.get("external_ai_url"):
        merged["external_ai_url"] = env_external
        if not stored.get("ai_target") or stored.get("ai_target") == "local":
            if (os.getenv("AI_TARGET") or "").strip().lower() != "local":
                merged["ai_target"] = "external"

    if merged.get("ai_provider") not in VALID_PROVIDERS:
        merged["ai_provider"] = defaults["ai_provider"]
    if merged.get("ai_target") not in VALID_TARGETS:
        merged["ai_target"] = defaults["ai_target"]

    try:
        merged["local_ai_url"] = validate_http_url(str(merged["local_ai_url"]))
    except ValueError:
        merged["local_ai_url"] = defaults["local_ai_url"]

    try:
        merged["external_ai_url"] = validate_http_url(
            str(merged.get("external_ai_url", "")), allow_empty=True
        )
    except ValueError:
        merged["external_ai_url"] = defaults["external_ai_url"]

    merged["ai_model"] = str(merged.get("ai_model") or defaults["ai_model"]).strip() or defaults["ai_model"]

    # Provide clean read-only computed fields for frontend & legacy clients
    active_url = resolve_active_ai_url(merged)
    return {
        "ai_provider": merged["ai_provider"],
        "ai_target": merged["ai_target"],
        "local_ai_url": merged["local_ai_url"],
        "external_ai_url": merged["external_ai_url"],
        "active_ai_url": active_url,
        "ai_model": merged["ai_model"],
        "has_api_key": bool(get_ai_api_key(root)),
        "default_language": merged.get("default_language", "py"),
        "autosave": bool(merged.get("autosave", True)),
        # Legacy aliases kept for compatibility
        "ollama_base_url": active_url,
        "ollama_model": merged["ai_model"],
    }


def save_settings(new_settings: dict, data_dir: Path | None = None) -> dict:
    root = data_dir or get_data_dir()
    root.mkdir(parents=True, exist_ok=True)
    current = load_settings(root)

    incoming = _apply_legacy_aliases(new_settings)
    if "ai_api_key" in incoming and incoming["ai_api_key"] is not None:
        save_ai_api_key(str(incoming["ai_api_key"]), root)

    provider = incoming.get("ai_provider", current["ai_provider"])
    if provider not in VALID_PROVIDERS:
        raise ValueError(f"Unsupported AI provider: {provider!r}")

    target = incoming.get("ai_target", current["ai_target"])
    if target not in VALID_TARGETS:
        raise ValueError(f"Unsupported AI target: {target!r}")

    local_ai_url = validate_http_url(str(incoming.get("local_ai_url", current["local_ai_url"])))
    external_ai_url = validate_http_url(
        str(incoming.get("external_ai_url", current["external_ai_url"])),
        allow_empty=True,
    )
    if target == "external" and not external_ai_url:
        raise ValueError("Provide an External AI URL before switching the active target to External.")

    ai_model = str(incoming.get("ai_model", current["ai_model"])).strip()
    if not ai_model:
        raise ValueError("Model name cannot be empty.")

    persisted = {
        "ai_provider": provider,
        "ai_target": target,
        "local_ai_url": local_ai_url,
        "external_ai_url": external_ai_url,
        "ai_model": ai_model,
        "default_language": incoming.get("default_language", current["default_language"]),
        "autosave": bool(incoming.get("autosave", current["autosave"])),
    }

    settings_path = root / "settings.json"
    tmp_path = settings_path.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(persisted, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(settings_path)
    return load_settings(root)

from __future__ import annotations

import httpx

from .config import load_settings, validate_local_ollama_url


class OllamaUnavailableError(RuntimeError):
    """Raised when the local Ollama server cannot be reached or fails."""


async def check_ollama_status() -> dict:
    settings = load_settings()
    base_url = validate_local_ollama_url(settings["ollama_base_url"])
    active_model = settings["ollama_model"]

    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            resp = await client.get(f"{base_url}/api/tags")
            resp.raise_for_status()
            payload = resp.json()
            models = [m.get("name", "") for m in payload.get("models", []) if m.get("name")]
            return {
                "online": True,
                "base_url": base_url,
                "active_model": active_model,
                "available_models": models,
                "error": None,
            }
    except (httpx.HTTPError, ValueError) as exc:
        return {
            "online": False,
            "base_url": base_url,
            "active_model": active_model,
            "available_models": [],
            "error": (
                f"Ollama is unreachable at {base_url}. "
                f"Start Ollama locally (e.g., `ollama serve`) to enable local AI features. ({exc.__class__.__name__})"
            ),
        }


async def chat_with_ollama(system_prompt: str, user_prompt: str, temperature: float = 0.35) -> tuple[str, str]:
    settings = load_settings()
    base_url = validate_local_ollama_url(settings["ollama_base_url"])
    model = settings["ollama_model"]

    payload = {
        "model": model,
        "stream": False,
        "options": {"temperature": temperature},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(f"{base_url}/api/chat", json=payload)
            if resp.status_code == 404:
                raise OllamaUnavailableError(
                    f"Model `{model}` was not found in local Ollama at {base_url}. "
                    f"Run `ollama pull {model}` or pick an installed model in Settings."
                )
            resp.raise_for_status()
            data = resp.json()
            content = data.get("message", {}).get("content", "").strip()
            if not content:
                raise OllamaUnavailableError("Ollama returned an empty response.")
            return content, model
    except OllamaUnavailableError:
        raise
    except httpx.ConnectError as exc:
        raise OllamaUnavailableError(
            f"Ollama is offline at {base_url}. Start Ollama locally with `ollama serve`."
        ) from exc
    except httpx.TimeoutException as exc:
        raise OllamaUnavailableError(
            f"Local Ollama model `{model}` timed out after 120 seconds."
        ) from exc
    except httpx.HTTPError as exc:
        raise OllamaUnavailableError(f"Local Ollama request failed: {exc}") from exc

from __future__ import annotations

import httpx

from .config import get_ai_api_key, load_settings


class OllamaUnavailableError(RuntimeError):
    """Raised when the configured AI service (Ollama, vLLM, or OpenAI-compatible) is unreachable or fails."""


def _build_headers(api_key: str) -> dict[str, str]:
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    return headers


def _normalize_openai_base(base_url: str) -> str:
    cleaned = base_url.rstrip("/")
    if cleaned.endswith("/v1"):
        return cleaned
    return f"{cleaned}/v1"


async def check_ollama_status() -> dict:
    settings = load_settings()
    provider = settings["ai_provider"]
    target = settings["ai_target"]
    base_url = settings["active_ai_url"]
    active_model = settings["ai_model"]
    headers = _build_headers(get_ai_api_key())

    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            if provider == "openai_compatible":
                v1_base = _normalize_openai_base(base_url)
                resp = await client.get(f"{v1_base}/models", headers=headers)
                resp.raise_for_status()
                payload = resp.json()
                models = [
                    m.get("id", "")
                    for m in payload.get("data", [])
                    if isinstance(m, dict) and m.get("id")
                ]
            else:
                resp = await client.get(f"{base_url}/api/tags", headers=headers)
                resp.raise_for_status()
                payload = resp.json()
                models = [
                    m.get("name", "")
                    for m in payload.get("models", [])
                    if isinstance(m, dict) and m.get("name")
                ]

            return {
                "online": True,
                "provider": provider,
                "target": target,
                "base_url": base_url,
                "active_model": active_model,
                "available_models": models,
                "error": None,
            }
    except (httpx.HTTPError, ValueError) as exc:
        provider_label = "OpenAI-compatible / vLLM" if provider == "openai_compatible" else "Ollama"
        return {
            "online": False,
            "provider": provider,
            "target": target,
            "base_url": base_url,
            "active_model": active_model,
            "available_models": [],
            "error": (
                f"{provider_label} is unreachable at {base_url}. "
                f"Start your AI service or update the URL in Settings/.env. ({exc.__class__.__name__})"
            ),
        }


async def chat_with_ollama(
    system_prompt: str, user_prompt: str, temperature: float = 0.35
) -> tuple[str, str, str]:
    settings = load_settings()
    provider = settings["ai_provider"]
    base_url = settings["active_ai_url"]
    model = settings["ai_model"]
    headers = _build_headers(get_ai_api_key())

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            if provider == "openai_compatible":
                v1_base = _normalize_openai_base(base_url)
                resp = await client.post(
                    f"{v1_base}/chat/completions",
                    headers=headers,
                    json={
                        "model": model,
                        "temperature": temperature,
                        "messages": messages,
                    },
                )
                if resp.status_code == 404:
                    raise OllamaUnavailableError(
                        f"Model `{model}` or chat endpoint was not found at {v1_base}."
                    )
                resp.raise_for_status()
                data = resp.json()
                choices = data.get("choices") or []
                content = (
                    choices[0].get("message", {}).get("content", "").strip()
                    if choices
                    else ""
                )
                if not content:
                    raise OllamaUnavailableError("AI service returned an empty response.")
                return content, model, "openai_compatible"

            resp = await client.post(
                f"{base_url}/api/chat",
                headers=headers,
                json={
                    "model": model,
                    "stream": False,
                    "options": {"temperature": temperature},
                    "messages": messages,
                },
            )
            if resp.status_code == 404:
                raise OllamaUnavailableError(
                    f"Model `{model}` was not found in Ollama at {base_url}. "
                    f"Run `ollama pull {model}` or select an installed model in Settings."
                )
            resp.raise_for_status()
            data = resp.json()
            content = data.get("message", {}).get("content", "").strip()
            if not content:
                raise OllamaUnavailableError("Ollama returned an empty response.")
            return content, model, "ollama"
    except OllamaUnavailableError:
        raise
    except httpx.ConnectError as exc:
        raise OllamaUnavailableError(
            f"AI service is unreachable at {base_url}. Check that Ollama/vLLM is running and reachable."
        ) from exc
    except httpx.TimeoutException as exc:
        raise OllamaUnavailableError(
            f"AI model `{model}` at {base_url} timed out after 120 seconds."
        ) from exc
    except httpx.HTTPError as exc:
        raise OllamaUnavailableError(f"AI request failed: {exc}") from exc

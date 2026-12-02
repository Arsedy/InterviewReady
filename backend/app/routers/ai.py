from __future__ import annotations

import json
import re

from fastapi import APIRouter, HTTPException

from ..models import (
    AiTextResponse,
    GenerateDesignRequest,
    HintRequest,
    OllamaStatusResponse,
    ReviewRequest,
    SystemDesignDetail,
)
from ..ollama_client import OllamaUnavailableError, chat_with_ollama, check_ollama_status
from ..storage import LocalFileStore, default_design_markdown

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _store() -> LocalFileStore:
    return LocalFileStore()


def _heuristic_recommendation(dsa_items: list[dict], design_items: list[dict]) -> str:
    review_dsa = [p for p in dsa_items if p.get("status") == "review"]
    todo_dsa = [p for p in dsa_items if p.get("status") == "todo"]
    todo_design = [d for d in design_items if d.get("status") != "solved"]

    lines = ["### Local Study Queue (Offline Fallback)", ""]
    if review_dsa:
        top = review_dsa[0]
        lines.append(
            f"1. **Review first:** **{top['title']}** ({top['category']}, {top['difficulty']}) — marked for review."
        )
    if todo_dsa:
        top = todo_dsa[0]
        lines.append(
            f"2. **Next unsolved problem:** **{top['title']}** ({top['category']}, {top['difficulty']}) — builds coverage in `{top['category']}`."
        )
    if todo_design:
        top = todo_design[0]
        lines.append(
            f"3. **System design drill:** **{top['title']}** ({top['difficulty']}) — practice capacity estimation and trade-offs."
        )
    if len(lines) == 2:
        lines.append("Every tracked problem and design is marked solved. Add a new topic or revisit an older solved item.")
    return "\n".join(lines)


@router.get("/status", response_model=OllamaStatusResponse)
async def ollama_status() -> dict:
    return await check_ollama_status()


@router.post("/recommend", response_model=AiTextResponse)
async def recommend_next() -> dict:
    store = _store()
    dsa_items = store.list_dsa()
    design_items = store.list_designs()

    system_prompt = (
        "You are a concise, practical technical interview coach. "
        "Analyze the user's local DSA and System Design progress JSON and recommend exactly what to study next. "
        "Prioritize items marked 'review', weak categories with low completion, and natural difficulty progression. "
        "Keep the answer under 180 words in clean Markdown with concrete next steps."
    )
    user_prompt = (
        "Here is my current local progress:\n\n"
        f"DSA Problems:\n```json\n{json.dumps(dsa_items, indent=2)}\n```\n\n"
        f"System Design Topics:\n```json\n{json.dumps(design_items, indent=2)}\n```\n\n"
        "What should I work on next and why?"
    )

    try:
        content, model, source = await chat_with_ollama(system_prompt, user_prompt, temperature=0.3)
        return {"content": content, "model": model, "source": source, "offline_notice": None}
    except OllamaUnavailableError as exc:
        fallback = _heuristic_recommendation(dsa_items, design_items)
        return {
            "content": fallback,
            "model": "local-heuristic",
            "source": "local_fallback",
            "offline_notice": str(exc),
        }


@router.post("/hint", response_model=AiTextResponse)
async def get_hint(payload: HintRequest) -> dict:
    store = _store()
    if payload.mode == "dsa":
        item = store.get_dsa(payload.item_id)
        if not item:
            raise HTTPException(status_code=404, detail=f"Problem '{payload.item_id}' not found.")
        level_guidance = {
            1: "Give a subtle conceptual nudge about the core pattern or invariant. Do NOT mention code or exact data structure steps.",
            2: "Explain the key data structure or algorithm strategy and why it beats brute force. Do NOT write the full code.",
            3: "Outline the step-by-step algorithm and key edge cases clearly, still without dumping a complete copy-paste solution.",
        }[payload.level]
        system_prompt = (
            "You are a disciplined DSA interview mentor giving progressive hints. "
            "Never spoil the complete final code. Keep hints sharp, under 160 words, in Markdown."
        )
        user_prompt = (
            f"Problem:\n{item['markdown']}\n\n"
            f"Candidate's current code:\n```\n{payload.current_work or item['solution_code']}\n```\n\n"
            f"Hint level requested: {payload.level} of 3.\n"
            f"Instruction: {level_guidance}"
        )
    else:
        item = store.get_design(payload.item_id)
        if not item:
            raise HTTPException(status_code=404, detail=f"Design '{payload.item_id}' not found.")
        level_guidance = {
            1: "Ask 2-3 probing clarifying questions or point out one overlooked requirement/bottleneck.",
            2: "Suggest the primary architectural pattern or storage/caching trade-off to explore next.",
            3: "Give concrete scaling calculations, partitioning strategy, and failure-handling considerations.",
        }[payload.level]
        system_prompt = (
            "You are a staff engineer mentoring system design interviews. "
            "Give focused, progressive guidance without rewriting the entire document. Keep under 180 words."
        )
        user_prompt = (
            f"Design notes:\n{payload.current_work or item['markdown']}\n\n"
            f"Hint level requested: {payload.level} of 3.\n"
            f"Instruction: {level_guidance}"
        )

    try:
        content, model, source = await chat_with_ollama(system_prompt, user_prompt, temperature=0.35)
        return {"content": content, "model": model, "source": source, "offline_notice": None}
    except OllamaUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/review", response_model=AiTextResponse)
async def review_work(payload: ReviewRequest) -> dict:
    store = _store()
    if payload.mode == "dsa":
        item = store.get_dsa(payload.item_id)
        if not item:
            raise HTTPException(status_code=404, detail=f"Problem '{payload.item_id}' not found.")
        system_prompt = (
            "You are a senior algorithms interviewer reviewing a candidate's solution. "
            "Evaluate: (1) Correctness & edge cases, (2) Time and space complexity, "
            "(3) Code clarity and possible optimizations. Be direct, concrete, and concise in Markdown."
        )
        user_prompt = (
            f"Problem:\n{item['markdown']}\n\n"
            f"Candidate's solution:\n```\n{payload.current_work or item['solution_code']}\n```"
        )
    else:
        item = store.get_design(payload.item_id)
        if not item:
            raise HTTPException(status_code=404, detail=f"Design '{payload.item_id}' not found.")
        system_prompt = (
            "You are a principal distributed systems engineer reviewing a system design document. "
            "Evaluate: (1) Missing requirements or math gaps, (2) Primary scalability bottlenecks and single points of failure, "
            "(3) Concrete trade-off improvements. Be direct, practical, and concise in Markdown."
        )
        user_prompt = f"System design document:\n{payload.current_work or item['markdown']}"

    try:
        content, model, source = await chat_with_ollama(system_prompt, user_prompt, temperature=0.3)
        return {"content": content, "model": model, "source": source, "offline_notice": None}
    except OllamaUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _extract_json_block(raw: str) -> dict | None:
    match = re.search(r"\{[\s\S]*\}", raw)
    if not match:
        return None
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        return None


@router.post("/generate-design", response_model=SystemDesignDetail, status_code=201)
async def generate_design_prompt(payload: GenerateDesignRequest) -> dict:
    store = _store()
    existing_titles = [d["title"] for d in store.list_designs()]
    focus_clause = (
        f"Focus on this area or domain: {payload.focus.strip()}."
        if payload.focus.strip()
        else "Pick a realistic, high-value production distributed systems interview prompt."
    )

    system_prompt = (
        "You generate realistic system design interview prompts. "
        "Respond ONLY with valid JSON containing keys: "
        '"title" (string), "difficulty" ("easy"|"medium"|"hard"), '
        '"tags" (array of 3-5 lowercase kebab-case strings), and '
        '"markdown" (string with a complete Markdown prompt containing headings: '
        "## 1. Functional Requirements, ## 2. Non-Functional Requirements, "
        "## 3. Capacity Estimation, ## 4. API Design, "
        "## 5. High-Level Architecture, ## 6. Trade-offs & Deep Dive). "
        "Leave clear prompts/questions in sections 3-6 for the engineer to think through, plus realistic scale numbers."
    )
    user_prompt = (
        f"Difficulty: {payload.difficulty}.\n"
        f"{focus_clause}\n"
        f"Avoid duplicating these existing topics: {', '.join(existing_titles) or 'none'}."
    )

    try:
        raw, _model, _source = await chat_with_ollama(system_prompt, user_prompt, temperature=0.6)
    except OllamaUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    parsed = _extract_json_block(raw)
    if parsed and isinstance(parsed.get("title"), str) and parsed["title"].strip():
        title = parsed["title"].strip()[:120]
        diff = parsed.get("difficulty", payload.difficulty)
        if diff not in {"easy", "medium", "hard"}:
            diff = payload.difficulty
        tags = [str(t).strip().lower() for t in parsed.get("tags", []) if str(t).strip()][:6]
        markdown = parsed.get("markdown")
        if not isinstance(markdown, str) or not markdown.strip():
            markdown = default_design_markdown(title)
    else:
        # Fallback if the local model returned plain Markdown instead of strict JSON
        heading_match = re.search(r"^#\s+(.+)$", raw, re.MULTILINE)
        title = (heading_match.group(1).strip() if heading_match else (payload.focus.strip() or "Distributed System Scenario"))[:120]
        diff = payload.difficulty
        tags = ["generated", diff]
        markdown = raw if raw.strip().startswith("#") else f"# {title}\n\n{raw}"

    return store.create_design(title=title, difficulty=diff, tags=tags, markdown=markdown)

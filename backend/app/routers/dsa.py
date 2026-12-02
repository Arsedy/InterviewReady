from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..code_runner import run_python_snippet
from ..models import (
    DsaCreateRequest,
    DsaProblemDetail,
    DsaProblemMeta,
    DsaSaveMarkdownRequest,
    DsaSaveSolutionRequest,
    DsaUpdateMetaRequest,
    RunCodeRequest,
    RunCodeResponse,
)
from ..storage import LocalFileStore

router = APIRouter(prefix="/api/dsa", tags=["dsa"])


def _store() -> LocalFileStore:
    return LocalFileStore()


@router.get("", response_model=list[DsaProblemMeta])
def list_problems() -> list[dict]:
    return _store().list_dsa()


@router.post("", response_model=DsaProblemDetail, status_code=201)
def create_problem(payload: DsaCreateRequest) -> dict:
    try:
        return _store().create_dsa(
            title=payload.title,
            category=payload.category,
            difficulty=payload.difficulty,
            tags=payload.tags,
            solution_ext=payload.solution_ext,
            markdown=payload.markdown,
            solution_code=payload.solution_code,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/run", response_model=RunCodeResponse)
def run_code(payload: RunCodeRequest) -> dict:
    return run_python_snippet(payload.code, timeout_seconds=payload.timeout_seconds)


@router.get("/{problem_id}", response_model=DsaProblemDetail)
def get_problem(problem_id: str) -> dict:
    try:
        item = _store().get_dsa(problem_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not item:
        raise HTTPException(status_code=404, detail=f"Problem '{problem_id}' not found.")
    return item


@router.patch("/{problem_id}", response_model=DsaProblemMeta)
def update_problem_meta(problem_id: str, payload: DsaUpdateMetaRequest) -> dict:
    try:
        updated = _store().update_dsa_meta(
            problem_id, payload.model_dump(exclude_unset=True)
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail=f"Problem '{problem_id}' not found.")
    return updated


@router.put("/{problem_id}/markdown")
def save_problem_markdown(problem_id: str, payload: DsaSaveMarkdownRequest) -> dict:
    try:
        ok = _store().save_dsa_markdown(problem_id, payload.markdown)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not ok:
        raise HTTPException(status_code=404, detail=f"Problem '{problem_id}' not found.")
    return {"saved": True, "id": problem_id}


@router.put("/{problem_id}/solution", response_model=DsaProblemMeta)
def save_problem_solution(problem_id: str, payload: DsaSaveSolutionRequest) -> dict:
    try:
        updated = _store().save_dsa_solution(problem_id, payload.code, ext=payload.ext)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail=f"Problem '{problem_id}' not found.")
    return updated


@router.delete("/{problem_id}")
def delete_problem(problem_id: str) -> dict:
    try:
        ok = _store().delete_dsa(problem_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not ok:
        raise HTTPException(status_code=404, detail=f"Problem '{problem_id}' not found.")
    return {"deleted": True, "id": problem_id}

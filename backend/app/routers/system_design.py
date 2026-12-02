from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import (
    SystemDesignCreateRequest,
    SystemDesignDetail,
    SystemDesignMeta,
    SystemDesignSaveNotesRequest,
    SystemDesignUpdateMetaRequest,
)
from ..storage import LocalFileStore

router = APIRouter(prefix="/api/system-design", tags=["system-design"])


def _store() -> LocalFileStore:
    return LocalFileStore()


@router.get("", response_model=list[SystemDesignMeta])
def list_designs() -> list[dict]:
    return _store().list_designs()


@router.post("", response_model=SystemDesignDetail, status_code=201)
def create_design(payload: SystemDesignCreateRequest) -> dict:
    try:
        return _store().create_design(
            title=payload.title,
            difficulty=payload.difficulty,
            tags=payload.tags,
            markdown=payload.markdown,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/{design_id}", response_model=SystemDesignDetail)
def get_design(design_id: str) -> dict:
    try:
        item = _store().get_design(design_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not item:
        raise HTTPException(status_code=404, detail=f"Design '{design_id}' not found.")
    return item


@router.patch("/{design_id}", response_model=SystemDesignMeta)
def update_design_meta(design_id: str, payload: SystemDesignUpdateMetaRequest) -> dict:
    try:
        updated = _store().update_design_meta(
            design_id, payload.model_dump(exclude_unset=True)
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail=f"Design '{design_id}' not found.")
    return updated


@router.put("/{design_id}/notes")
def save_design_notes(design_id: str, payload: SystemDesignSaveNotesRequest) -> dict:
    try:
        ok = _store().save_design_notes(design_id, payload.markdown)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not ok:
        raise HTTPException(status_code=404, detail=f"Design '{design_id}' not found.")
    return {"saved": True, "id": design_id}


@router.delete("/{design_id}")
def delete_design(design_id: str) -> dict:
    try:
        ok = _store().delete_design(design_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not ok:
        raise HTTPException(status_code=404, detail=f"Design '{design_id}' not found.")
    return {"deleted": True, "id": design_id}

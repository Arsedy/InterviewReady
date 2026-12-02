from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..config import load_settings, save_settings
from ..models import SettingsModel, SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("", response_model=SettingsModel)
def get_settings() -> dict:
    return load_settings()


@router.put("", response_model=SettingsModel)
def update_settings(payload: SettingsUpdateRequest) -> dict:
    updates = payload.model_dump(exclude_unset=True)
    try:
        return save_settings(updates)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

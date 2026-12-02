from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Difficulty = Literal["easy", "medium", "hard"]
Status = Literal["todo", "solved", "review"]
AllowedExt = Literal["py", "ts", "js", "cpp", "java", "go", "rs"]
AiProvider = Literal["ollama", "openai_compatible"]
AiTarget = Literal["local", "external"]


class DsaProblemMeta(BaseModel):
    id: str
    title: str
    category: str
    difficulty: Difficulty
    status: Status = "todo"
    last_practiced: str | None = None
    tags: list[str] = Field(default_factory=list)
    solution_ext: AllowedExt = "py"


class DsaProblemDetail(DsaProblemMeta):
    markdown: str
    solution_code: str


class DsaCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    difficulty: Difficulty = "medium"
    tags: list[str] = Field(default_factory=list)
    solution_ext: AllowedExt = "py"
    markdown: str | None = None
    solution_code: str | None = None


class DsaUpdateMetaRequest(BaseModel):
    title: str | None = None
    category: str | None = None
    difficulty: Difficulty | None = None
    status: Status | None = None
    last_practiced: str | None = None
    tags: list[str] | None = None
    solution_ext: AllowedExt | None = None


class DsaSaveMarkdownRequest(BaseModel):
    markdown: str


class DsaSaveSolutionRequest(BaseModel):
    code: str
    ext: AllowedExt | None = None


class RunCodeRequest(BaseModel):
    code: str
    timeout_seconds: float = Field(default=5.0, ge=0.5, le=10.0)


class RunCodeResponse(BaseModel):
    exit_code: int
    stdout: str
    stderr: str
    timed_out: bool
    duration_ms: int


class SystemDesignMeta(BaseModel):
    id: str
    title: str
    difficulty: Difficulty
    status: Status = "todo"
    last_practiced: str | None = None
    tags: list[str] = Field(default_factory=list)


class SystemDesignDetail(SystemDesignMeta):
    markdown: str


class SystemDesignCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    difficulty: Difficulty = "medium"
    tags: list[str] = Field(default_factory=list)
    markdown: str | None = None


class SystemDesignUpdateMetaRequest(BaseModel):
    title: str | None = None
    difficulty: Difficulty | None = None
    status: Status | None = None
    last_practiced: str | None = None
    tags: list[str] | None = None


class SystemDesignSaveNotesRequest(BaseModel):
    markdown: str


class SettingsModel(BaseModel):
    ai_provider: AiProvider = "ollama"
    ai_target: AiTarget = "local"
    local_ai_url: str
    external_ai_url: str = ""
    active_ai_url: str
    ai_model: str
    has_api_key: bool = False
    default_language: AllowedExt = "py"
    autosave: bool = True
    # Legacy aliases for backwards compatibility
    ollama_base_url: str
    ollama_model: str


class SettingsUpdateRequest(BaseModel):
    ai_provider: AiProvider | None = None
    ai_target: AiTarget | None = None
    local_ai_url: str | None = None
    external_ai_url: str | None = None
    ai_model: str | None = None
    ai_api_key: str | None = None
    default_language: AllowedExt | None = None
    autosave: bool | None = None
    # Legacy aliases
    ollama_base_url: str | None = None
    ollama_model: str | None = None


class OllamaStatusResponse(BaseModel):
    online: bool
    provider: AiProvider = "ollama"
    target: AiTarget = "local"
    base_url: str
    active_model: str
    available_models: list[str] = Field(default_factory=list)
    error: str | None = None


class HintRequest(BaseModel):
    mode: Literal["dsa", "system_design"]
    item_id: str
    level: Literal[1, 2, 3] = 1
    current_work: str = ""


class ReviewRequest(BaseModel):
    mode: Literal["dsa", "system_design"]
    item_id: str
    current_work: str = ""


class GenerateDesignRequest(BaseModel):
    focus: str = Field(default="", max_length=200)
    difficulty: Difficulty = "medium"


class AiTextResponse(BaseModel):
    content: str
    model: str
    source: Literal["ollama", "openai_compatible", "local_fallback"] = "ollama"
    offline_notice: str | None = None

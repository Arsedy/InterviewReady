export type Difficulty = "easy" | "medium" | "hard";
export type Status = "todo" | "solved" | "review";
export type AllowedExt = "py" | "ts" | "js" | "cpp" | "java" | "go" | "rs";
export type AiProvider = "ollama" | "openai_compatible";
export type AiTarget = "local" | "external";

export interface DsaProblemMeta {
  id: string;
  title: string;
  category: string;
  difficulty: Difficulty;
  status: Status;
  last_practiced: string | null;
  tags: string[];
  solution_ext: AllowedExt;
}

export interface DsaProblemDetail extends DsaProblemMeta {
  markdown: string;
  solution_code: string;
}

export interface RunCodeResponse {
  exit_code: number;
  stdout: string;
  stderr: string;
  timed_out: boolean;
  duration_ms: number;
}

export interface SystemDesignMeta {
  id: string;
  title: string;
  difficulty: Difficulty;
  status: Status;
  last_practiced: string | null;
  tags: string[];
}

export interface SystemDesignDetail extends SystemDesignMeta {
  markdown: string;
}

export interface SettingsModel {
  ai_provider: AiProvider;
  ai_target: AiTarget;
  local_ai_url: string;
  external_ai_url: string;
  active_ai_url: string;
  ai_model: string;
  has_api_key: boolean;
  default_language: AllowedExt;
  autosave: boolean;
  ollama_base_url: string;
  ollama_model: string;
}

export interface SettingsUpdatePayload {
  ai_provider?: AiProvider;
  ai_target?: AiTarget;
  local_ai_url?: string;
  external_ai_url?: string;
  ai_model?: string;
  ai_api_key?: string;
  default_language?: AllowedExt;
  autosave?: boolean;
}

export interface OllamaStatusResponse {
  online: boolean;
  provider: AiProvider;
  target: AiTarget;
  base_url: string;
  active_model: string;
  available_models: string[];
  error: string | null;
}

export interface AiTextResponse {
  content: string;
  model: string;
  source: "ollama" | "openai_compatible" | "local_fallback";
  offline_notice: string | null;
}

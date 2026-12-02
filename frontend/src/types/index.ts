export type Difficulty = "easy" | "medium" | "hard";
export type Status = "todo" | "solved" | "review";
export type AllowedExt = "py" | "ts" | "js" | "cpp" | "java" | "go" | "rs";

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
  ollama_base_url: string;
  ollama_model: string;
  default_language: AllowedExt;
  autosave: boolean;
}

export interface OllamaStatusResponse {
  online: boolean;
  base_url: string;
  active_model: string;
  available_models: string[];
  error: string | null;
}

export interface AiTextResponse {
  content: string;
  model: string;
  source: "ollama" | "local_fallback";
  offline_notice: string | null;
}

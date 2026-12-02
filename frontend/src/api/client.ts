import type {
  AiTextResponse,
  AllowedExt,
  Difficulty,
  DsaProblemDetail,
  DsaProblemMeta,
  OllamaStatusResponse,
  RunCodeResponse,
  SettingsModel,
  SettingsUpdatePayload,
  Status,
  SystemDesignDetail,
  SystemDesignMeta,
} from "../types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // keep fallback message
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}

export const api = {
  // DSA
  listDsa: () => request<DsaProblemMeta[]>("/api/dsa"),
  getDsa: (id: string) => request<DsaProblemDetail>(`/api/dsa/${encodeURIComponent(id)}`),
  createDsa: (payload: {
    title: string;
    category: string;
    difficulty: Difficulty;
    tags: string[];
    solution_ext: AllowedExt;
  }) =>
    request<DsaProblemDetail>("/api/dsa", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDsaMeta: (
    id: string,
    payload: Partial<{
      title: string;
      category: string;
      difficulty: Difficulty;
      status: Status;
      tags: string[];
      solution_ext: AllowedExt;
    }>
  ) =>
    request<DsaProblemMeta>(`/api/dsa/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  saveDsaMarkdown: (id: string, markdown: string) =>
    request<{ saved: boolean }>(`/api/dsa/${encodeURIComponent(id)}/markdown`, {
      method: "PUT",
      body: JSON.stringify({ markdown }),
    }),
  saveDsaSolution: (id: string, code: string, ext: AllowedExt) =>
    request<DsaProblemMeta>(`/api/dsa/${encodeURIComponent(id)}/solution`, {
      method: "PUT",
      body: JSON.stringify({ code, ext }),
    }),
  deleteDsa: (id: string) =>
    request<{ deleted: boolean }>(`/api/dsa/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  runPython: (code: string) =>
    request<RunCodeResponse>("/api/dsa/run", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  // System Design
  listDesigns: () => request<SystemDesignMeta[]>("/api/system-design"),
  getDesign: (id: string) =>
    request<SystemDesignDetail>(`/api/system-design/${encodeURIComponent(id)}`),
  createDesign: (payload: { title: string; difficulty: Difficulty; tags: string[] }) =>
    request<SystemDesignDetail>("/api/system-design", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDesignMeta: (
    id: string,
    payload: Partial<{
      title: string;
      difficulty: Difficulty;
      status: Status;
      tags: string[];
    }>
  ) =>
    request<SystemDesignMeta>(`/api/system-design/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  saveDesignNotes: (id: string, markdown: string) =>
    request<{ saved: boolean }>(`/api/system-design/${encodeURIComponent(id)}/notes`, {
      method: "PUT",
      body: JSON.stringify({ markdown }),
    }),
  deleteDesign: (id: string) =>
    request<{ deleted: boolean }>(`/api/system-design/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // Settings
  getSettings: () => request<SettingsModel>("/api/settings"),
  updateSettings: (payload: SettingsUpdatePayload) =>
    request<SettingsModel>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Local AI (Ollama)
  getOllamaStatus: () => request<OllamaStatusResponse>("/api/ai/status"),
  recommendNext: () =>
    request<AiTextResponse>("/api/ai/recommend", {
      method: "POST",
    }),
  requestHint: (payload: {
    mode: "dsa" | "system_design";
    item_id: string;
    level: 1 | 2 | 3;
    current_work: string;
  }) =>
    request<AiTextResponse>("/api/ai/hint", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  requestReview: (payload: {
    mode: "dsa" | "system_design";
    item_id: string;
    current_work: string;
  }) =>
    request<AiTextResponse>("/api/ai/review", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  generateDesign: (payload: { focus: string; difficulty: Difficulty }) =>
    request<SystemDesignDetail>("/api/ai/generate-design", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

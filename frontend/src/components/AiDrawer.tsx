import { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { api } from "../api/client";
import type { OllamaStatusResponse } from "../types";
import { MarkdownView } from "./MarkdownView";

interface AiDrawerProps {
  open: boolean;
  onClose: () => void;
  mode: "dsa" | "system_design";
  itemId: string;
  itemTitle: string;
  currentWork: string;
  ollamaStatus: OllamaStatusResponse | null;
  onOpenSettings: () => void;
}

export function AiDrawer({
  open,
  onClose,
  mode,
  itemId,
  itemTitle,
  currentWork,
  ollamaStatus,
  onOpenSettings,
}: AiDrawerProps) {
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [responseTitle, setResponseTitle] = useState<string | null>(null);
  const [responseBody, setResponseBody] = useState<string | null>(null);
  const [responseModel, setResponseModel] = useState<string | null>(null);

  if (!open) return null;

  const handleHint = async (level: 1 | 2 | 3) => {
    setLoadingLabel(`Generating Hint ${level}...`);
    setError(null);
    try {
      const res = await api.requestHint({
        mode,
        item_id: itemId,
        level,
        current_work: currentWork,
      });
      setResponseTitle(`Hint ${level} of 3`);
      setResponseBody(res.content);
      setResponseModel(res.model);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach local Ollama.");
    } finally {
      setLoadingLabel(null);
    }
  };

  const handleReview = async () => {
    setLoadingLabel(mode === "dsa" ? "Reviewing solution..." : "Reviewing architecture...");
    setError(null);
    try {
      const res = await api.requestReview({
        mode,
        item_id: itemId,
        current_work: currentWork,
      });
      setResponseTitle(mode === "dsa" ? "Code & Complexity Review" : "Architecture & Trade-off Review");
      setResponseBody(res.content);
      setResponseModel(res.model);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach local Ollama.");
    } finally {
      setLoadingLabel(null);
    }
  };

  const isOffline = ollamaStatus !== null && !ollamaStatus.online;

  return (
    <aside
      aria-label="Local AI Coach"
      className="w-full sm:w-[420px] shrink-0 border-l border-rule bg-surface flex flex-col h-full"
    >
      <div className="px-4 py-3 border-b border-rule flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-cobalt shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink truncate">Local AI Coach</h2>
            <p className="text-xs text-ink-muted truncate">{itemTitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI coach"
          className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-paper"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-rule space-y-3 bg-paper/60">
        {isOffline && (
          <div className="p-3 rounded-[4px] border border-ochre/30 bg-ochre-soft text-xs text-ink space-y-1.5">
            <p className="font-medium text-ochre">Local Ollama is offline</p>
            <p className="text-ink-muted leading-relaxed">
              Start Ollama locally with <code className="font-mono text-[11px]">ollama serve</code>{" "}
              at <code className="font-mono text-[11px]">{ollamaStatus.base_url}</code>, or adjust
              the model in settings.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-cobalt font-medium hover:underline"
            >
              Open settings
            </button>
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">
            Progressive hints (no full spoilers)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as const).map((level) => (
              <button
                key={level}
                type="button"
                disabled={loadingLabel !== null}
                onClick={() => handleHint(level)}
                className="px-2.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:border-cobalt hover:text-cobalt disabled:opacity-50 transition-colors"
              >
                Hint {level}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={loadingLabel !== null}
          onClick={handleReview}
          className="w-full px-3 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover disabled:opacity-50 transition-colors"
        >
          {mode === "dsa"
            ? "Review code for complexity and edge cases"
            : "Review design for bottlenecks and trade-offs"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loadingLabel && (
          <div className="flex items-center gap-2.5 text-sm text-ink-muted py-6">
            <Loader2 className="w-4 h-4 animate-spin text-cobalt" />
            <span>{loadingLabel}</span>
          </div>
        )}

        {error && !loadingLabel && (
          <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson leading-relaxed">
            {error}
          </div>
        )}

        {!loadingLabel && !error && responseBody && (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-rule">
              <span className="text-xs font-semibold text-ink">{responseTitle}</span>
              {responseModel && (
                <span className="text-[11px] text-ink-muted">{responseModel}</span>
              )}
            </div>
            <MarkdownView content={responseBody} />
          </div>
        )}

        {!loadingLabel && !error && !responseBody && (
          <div className="py-8 text-sm text-ink-muted leading-relaxed">
            Request a progressive hint when stuck, or run a review on your current draft. All
            prompts stay on your machine via local Ollama.
          </div>
        )}
      </div>
    </aside>
  );
}

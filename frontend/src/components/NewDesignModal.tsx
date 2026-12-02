import { useEffect, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { api } from "../api/client";
import type { Difficulty, OllamaStatusResponse, SystemDesignDetail } from "../types";

interface NewDesignModalProps {
  open: boolean;
  initialMode: "manual" | "ai";
  onClose: () => void;
  ollamaStatus: OllamaStatusResponse | null;
  onCreated: (design: SystemDesignDetail) => void;
}

export function NewDesignModal({
  open,
  initialMode,
  onClose,
  ollamaStatus,
  onCreated,
}: NewDesignModalProps) {
  const [mode, setMode] = useState<"manual" | "ai">(initialMode);
  const [title, setTitle] = useState("");
  const [focus, setFocus] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [tagsRaw, setTagsRaw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const isOffline = ollamaStatus !== null && !ollamaStatus.online;

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createDesign({
        title: title.trim(),
        difficulty,
        tags: tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setTitle("");
      setTagsRaw("");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create topic.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.generateDesign({
        focus: focus.trim(),
        difficulty,
      });
      setFocus("");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate prompt with Ollama.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-design-title"
      className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-surface border border-rule-strong rounded-[6px] overflow-hidden">
        <div className="px-5 py-4 border-b border-rule flex items-center justify-between">
          <h2 id="new-design-title" className="text-base font-semibold text-ink">
            New system design scenario
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-paper"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 border border-rule rounded-[4px] p-0.5 bg-paper text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("manual");
                setError(null);
              }}
              className={`py-1.5 rounded-[3px] transition-colors ${
                mode === "manual" ? "bg-surface text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              Blank template
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("ai");
                setError(null);
              }}
              className={`py-1.5 rounded-[3px] inline-flex items-center justify-center gap-1.5 transition-colors ${
                mode === "ai" ? "bg-surface text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-cobalt" />
              Generate with Ollama
            </button>
          </div>
        </div>

        {mode === "manual" ? (
          <form onSubmit={handleManualSubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="design-title" className="block text-xs font-medium text-ink mb-1.5">
                Topic title
              </label>
              <input
                id="design-title"
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Real-time Collaborative Document Editor"
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
            </div>

            <div>
              <label htmlFor="design-diff" className="block text-xs font-medium text-ink mb-1.5">
                Difficulty
              </label>
              <select
                id="design-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div>
              <label htmlFor="design-tags" className="block text-xs font-medium text-ink mb-1.5">
                Tags (comma separated)
              </label>
              <input
                id="design-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="crdt, websockets, storage"
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
            </div>

            <div className="pt-3 border-t border-rule flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create topic"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleGenerate} className="p-5 space-y-4">
            {isOffline && (
              <div className="p-3 rounded-[4px] border border-ochre/30 bg-ochre-soft text-xs text-ochre leading-relaxed">
                Ollama is offline at {ollamaStatus.base_url}. Start Ollama locally to generate
                prompts, or switch to Blank template.
              </div>
            )}

            {error && (
              <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="design-focus" className="block text-xs font-medium text-ink mb-1.5">
                Optional focus area or domain
              </label>
              <input
                id="design-focus"
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g., event streaming, geospatial search, or leave blank"
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
            </div>

            <div>
              <label htmlFor="ai-design-diff" className="block text-xs font-medium text-ink mb-1.5">
                Target difficulty
              </label>
              <select
                id="ai-design-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">
              Ollama generates a realistic scenario with requirements, scale targets, and deep-dive
              prompts, saved straight to <code className="font-mono">/data/system-design/notes/</code>.
            </p>

            <div className="pt-3 border-t border-rule flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isOffline}
                className="px-4 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {submitting ? "Generating..." : "Generate prompt"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

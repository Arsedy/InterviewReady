import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Save, Sparkles, Trash2 } from "lucide-react";
import { api } from "../api/client";
import type { OllamaStatusResponse, Status, SystemDesignDetail } from "../types";
import { DifficultyBadge, StatusSelect } from "../components/Badges";
import { MarkdownView } from "../components/MarkdownView";
import { AiDrawer } from "../components/AiDrawer";

interface SystemDesignWorkspaceProps {
  designId: string;
  autosave: boolean;
  ollamaStatus: OllamaStatusResponse | null;
  onBack: () => void;
  onMetaUpdated: () => void;
  onDeleted: () => void;
  onOpenSettings: () => void;
}

export function SystemDesignWorkspace({
  designId,
  autosave,
  ollamaStatus,
  onBack,
  onMetaUpdated,
  onDeleted,
  onOpenSettings,
}: SystemDesignWorkspaceProps) {
  const [design, setDesign] = useState<SystemDesignDetail | null>(null);
  const [markdown, setMarkdown] = useState("");
  const [viewMode, setViewMode] = useState<"split" | "write" | "preview">("split");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving">("saved");
  const [aiOpen, setAiOpen] = useState(false);

  const autosaveTimer = useRef<number | null>(null);
  const isHydrating = useRef(true);

  useEffect(() => {
    let active = true;
    isHydrating.current = true;
    setLoading(true);
    setError(null);

    api
      .getDesign(designId)
      .then((data) => {
        if (!active) return;
        setDesign(data);
        setMarkdown(data.markdown);
        setSaveState("saved");
        window.setTimeout(() => {
          isHydrating.current = false;
        }, 0);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load system design notes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [designId]);

  const persistNotes = useCallback(
    async (nextMarkdown: string) => {
      setSaveState("saving");
      try {
        await api.saveDesignNotes(designId, nextMarkdown);
        setSaveState("saved");
        onMetaUpdated();
      } catch {
        setSaveState("dirty");
      }
    },
    [designId, onMetaUpdated]
  );

  const scheduleAutosave = useCallback(
    (nextMarkdown: string) => {
      if (isHydrating.current) return;
      setSaveState("dirty");
      if (!autosave) return;
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
      autosaveTimer.current = window.setTimeout(() => {
        void persistNotes(nextMarkdown);
      }, 900);
    },
    [autosave, persistNotes]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void persistNotes(markdown);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [markdown, persistNotes]);

  const handleStatusChange = async (next: Status) => {
    if (!design) return;
    const updated = await api.updateDesignMeta(design.id, { status: next });
    setDesign((prev) => (prev ? { ...prev, ...updated } : prev));
    onMetaUpdated();
  };

  const handleDelete = async () => {
    if (!design) return;
    const confirmed = window.confirm(
      `Delete "${design.title}" and its Markdown file from /data/system-design/notes?`
    );
    if (!confirmed) return;
    await api.deleteDesign(design.id);
    onDeleted();
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-ink-muted gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-cobalt" />
        Loading design workspace...
      </div>
    );
  }

  if (error || !design) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6">
        <p className="text-sm text-crimson">{error ?? "Scenario not found."}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink"
        >
          Back to System Design
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="h-12 shrink-0 bg-surface border-b border-rule px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            System Design
          </button>
          <span className="h-4 w-px bg-rule shrink-0" aria-hidden="true" />
          <h1 className="text-sm font-semibold text-ink truncate">{design.title}</h1>
          <DifficultyBadge difficulty={design.difficulty} />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center border border-rule rounded-[4px] bg-paper p-0.5 text-xs font-medium">
            {(["split", "write", "preview"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-2 py-1 rounded-[3px] capitalize transition-colors ${
                  viewMode === mode ? "bg-surface text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <StatusSelect
            value={design.status}
            ariaLabel="Design status"
            onChange={handleStatusChange}
          />

          <button
            type="button"
            onClick={() => void persistNotes(markdown)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:border-rule-strong inline-flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            {saveState === "saving" ? "Saving..." : saveState === "dirty" ? "Save" : "Saved"}
          </button>

          <button
            type="button"
            onClick={() => setAiOpen((prev) => !prev)}
            className={`px-3 py-1.5 text-xs font-medium rounded-[4px] border inline-flex items-center gap-1.5 transition-colors ${
              aiOpen
                ? "border-cobalt bg-cobalt-soft text-cobalt"
                : "border-rule bg-surface text-ink hover:border-cobalt hover:text-cobalt"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Coach
          </button>

          <button
            type="button"
            onClick={handleDelete}
            aria-label="Delete scenario"
            title="Delete scenario from local /data"
            className="p-1.5 rounded-[4px] border border-rule text-ink-muted hover:text-crimson hover:border-crimson/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div
          className={`flex-1 grid min-h-0 min-w-0 ${
            viewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {viewMode !== "preview" && (
            <section
              className={`flex flex-col min-h-0 bg-surface ${
                viewMode === "split" ? "border-b lg:border-b-0 lg:border-r border-rule" : ""
              }`}
            >
              <div className="h-9 shrink-0 px-4 border-b border-rule bg-paper/70 flex items-center justify-between text-xs text-ink-muted">
                <span className="font-medium text-ink">Markdown editor</span>
                <span className="font-mono text-[11px]">notes/{design.id}.md</span>
              </div>
              <textarea
                aria-label="System design Markdown notes"
                value={markdown}
                onChange={(e) => {
                  const val = e.target.value;
                  setMarkdown(val);
                  scheduleAutosave(val);
                }}
                spellCheck={false}
                className="flex-1 w-full p-5 font-mono text-[13px] leading-relaxed text-ink bg-surface resize-none border-0 focus:outline-none"
              />
            </section>
          )}

          {viewMode !== "write" && (
            <section className="flex flex-col min-h-0 bg-surface">
              <div className="h-9 shrink-0 px-4 border-b border-rule bg-paper/70 flex items-center justify-between text-xs text-ink-muted">
                <span className="font-medium text-ink">Live preview</span>
                <span>Structured architecture doc</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <MarkdownView content={markdown} />
              </div>
            </section>
          )}
        </div>

        <AiDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          mode="system_design"
          itemId={design.id}
          itemTitle={design.title}
          currentWork={markdown}
          ollamaStatus={ollamaStatus}
          onOpenSettings={onOpenSettings}
        />
      </div>
    </div>
  );
}

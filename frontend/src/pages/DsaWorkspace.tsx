import { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import {
  ArrowLeft,
  Loader2,
  Moon,
  Play,
  Save,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { api } from "../api/client";
import type {
  AllowedExt,
  DsaProblemDetail,
  OllamaStatusResponse,
  RunCodeResponse,
  Status,
} from "../types";
import { DifficultyBadge, StatusSelect } from "../components/Badges";
import { MarkdownView } from "../components/MarkdownView";
import { AiDrawer } from "../components/AiDrawer";

interface DsaWorkspaceProps {
  problemId: string;
  autosave: boolean;
  ollamaStatus: OllamaStatusResponse | null;
  onBack: () => void;
  onMetaUpdated: () => void;
  onDeleted: () => void;
  onOpenSettings: () => void;
}

const EXT_TO_MONACO: Record<AllowedExt, string> = {
  py: "python",
  ts: "typescript",
  js: "javascript",
  cpp: "cpp",
  java: "java",
  go: "go",
  rs: "rust",
};

const LANGUAGES: { ext: AllowedExt; label: string }[] = [
  { ext: "py", label: "Python" },
  { ext: "ts", label: "TypeScript" },
  { ext: "js", label: "JavaScript" },
  { ext: "cpp", label: "C++" },
  { ext: "java", label: "Java" },
  { ext: "go", label: "Go" },
  { ext: "rs", label: "Rust" },
];

export function DsaWorkspace({
  problemId,
  autosave,
  ollamaStatus,
  onBack,
  onMetaUpdated,
  onDeleted,
  onOpenSettings,
}: DsaWorkspaceProps) {
  const [problem, setProblem] = useState<DsaProblemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [markdown, setMarkdown] = useState("");
  const [code, setCode] = useState("");
  const [ext, setExt] = useState<AllowedExt>("py");
  const [leftTab, setLeftTab] = useState<"read" | "edit">("read");
  const [editorTheme, setEditorTheme] = useState<"vs" | "vs-dark">("vs");

  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving">("saved");
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunCodeResponse | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const autosaveTimer = useRef<number | null>(null);
  const isHydrating = useRef(true);

  useEffect(() => {
    let active = true;
    isHydrating.current = true;
    setLoading(true);
    setError(null);
    setRunResult(null);

    api
      .getDsa(problemId)
      .then((data) => {
        if (!active) return;
        setProblem(data);
        setMarkdown(data.markdown);
        setCode(data.solution_code);
        setExt(data.solution_ext);
        setSaveState("saved");
        window.setTimeout(() => {
          isHydrating.current = false;
        }, 0);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load problem.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [problemId]);

  const persistAll = useCallback(
    async (nextCode: string, nextMarkdown: string, nextExt: AllowedExt) => {
      setSaveState("saving");
      try {
        await Promise.all([
          api.saveDsaSolution(problemId, nextCode, nextExt),
          api.saveDsaMarkdown(problemId, nextMarkdown),
        ]);
        setSaveState("saved");
        onMetaUpdated();
      } catch {
        setSaveState("dirty");
      }
    },
    [problemId, onMetaUpdated]
  );

  const scheduleAutosave = useCallback(
    (nextCode: string, nextMarkdown: string, nextExt: AllowedExt) => {
      if (isHydrating.current) return;
      setSaveState("dirty");
      if (!autosave) return;
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
      autosaveTimer.current = window.setTimeout(() => {
        void persistAll(nextCode, nextMarkdown, nextExt);
      }, 900);
    },
    [autosave, persistAll]
  );

  // Cmd/Ctrl+S manual save shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void persistAll(code, markdown, ext);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [code, markdown, ext, persistAll]);

  const handleStatusChange = async (next: Status) => {
    if (!problem) return;
    const updated = await api.updateDsaMeta(problem.id, { status: next });
    setProblem((prev) => (prev ? { ...prev, ...updated } : prev));
    onMetaUpdated();
  };

  const handleRunPython = async () => {
    setRunning(true);
    try {
      await persistAll(code, markdown, ext);
      const res = await api.runPython(code);
      setRunResult(res);
    } catch (err) {
      setRunResult({
        exit_code: -1,
        stdout: "",
        stderr: err instanceof Error ? err.message : "Execution failed.",
        timed_out: false,
        duration_ms: 0,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleDelete = async () => {
    if (!problem) return;
    const confirmed = window.confirm(
      `Delete "${problem.title}" and its local Markdown/solution files from /data/dsa?`
    );
    if (!confirmed) return;
    await api.deleteDsa(problem.id);
    onDeleted();
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-ink-muted gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-cobalt" />
        Loading problem workspace...
      </div>
    );
  }

  if (error || !problem) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6">
        <p className="text-sm text-crimson">{error ?? "Problem not found."}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink"
        >
          Back to DSA
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Workspace Header Bar */}
      <div className="h-12 shrink-0 bg-surface border-b border-rule px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            DSA
          </button>
          <span className="h-4 w-px bg-rule shrink-0" aria-hidden="true" />
          <h1 className="text-sm font-semibold text-ink truncate">{problem.title}</h1>
          <DifficultyBadge difficulty={problem.difficulty} />
          <span className="hidden md:inline text-xs text-ink-muted">{problem.category}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <StatusSelect
            value={problem.status}
            ariaLabel="Problem status"
            onChange={handleStatusChange}
          />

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
            aria-label="Delete problem"
            title="Delete problem from local /data"
            className="p-1.5 rounded-[4px] border border-rule text-ink-muted hover:text-crimson hover:border-crimson/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Workspace + Optional AI Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 min-w-0">
          {/* Left Pane: Markdown Statement & Personal Notes */}
          <section className="lg:col-span-5 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-rule bg-surface">
            <div className="h-10 shrink-0 px-3 border-b border-rule bg-paper/70 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLeftTab("read")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-[3px] transition-colors ${
                    leftTab === "read"
                      ? "bg-surface text-ink border border-rule"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Description & Notes
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab("edit")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-[3px] transition-colors ${
                    leftTab === "edit"
                      ? "bg-surface text-ink border border-rule"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Edit Markdown
                </button>
              </div>
              <span className="text-[11px] font-mono text-ink-muted truncate">
                problems/{problem.id}.md
              </span>
            </div>

            {leftTab === "read" ? (
              <div className="flex-1 overflow-y-auto p-5">
                <MarkdownView content={markdown} />
              </div>
            ) : (
              <textarea
                aria-label="Problem Markdown and personal notes"
                value={markdown}
                onChange={(e) => {
                  const val = e.target.value;
                  setMarkdown(val);
                  scheduleAutosave(code, val, ext);
                }}
                spellCheck={false}
                className="flex-1 w-full p-4 font-mono text-xs leading-relaxed text-ink bg-surface resize-none border-0 focus:outline-none"
              />
            )}
          </section>

          {/* Right Pane: Monaco Code Editor + Local Python Runner */}
          <section className="lg:col-span-7 flex flex-col min-h-0 bg-surface">
            <div className="h-10 shrink-0 px-3 border-b border-rule bg-paper/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Solution language"
                  value={ext}
                  onChange={(e) => {
                    const nextExt = e.target.value as AllowedExt;
                    setExt(nextExt);
                    scheduleAutosave(code, markdown, nextExt);
                  }}
                  className="text-xs font-medium bg-surface border border-rule rounded-[3px] px-2 py-1 text-ink"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.ext} value={l.ext}>
                      {l.label} (.{l.ext})
                    </option>
                  ))}
                </select>

                <span className="text-[11px] text-ink-muted">
                  {saveState === "saving"
                    ? "Saving..."
                    : saveState === "dirty"
                    ? "Unsaved changes"
                    : "Saved"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditorTheme((t) => (t === "vs" ? "vs-dark" : "vs"))}
                  aria-label="Toggle editor theme"
                  title="Toggle light/dark editor theme"
                  className="p-1.5 rounded-[3px] border border-rule bg-surface text-ink-muted hover:text-ink"
                >
                  {editorTheme === "vs" ? (
                    <Moon className="w-3.5 h-3.5" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void persistAll(code, markdown, ext)}
                  className="px-2.5 py-1 text-xs font-medium rounded-[3px] border border-rule bg-surface text-ink hover:border-rule-strong inline-flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>

                {ext === "py" && (
                  <button
                    type="button"
                    disabled={running}
                    onClick={handleRunPython}
                    className="px-2.5 py-1 text-xs font-medium rounded-[3px] bg-cobalt text-white hover:bg-cobalt-hover disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    {running ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    Run Python
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-[260px]">
              <Editor
                height="100%"
                language={EXT_TO_MONACO[ext]}
                theme={editorTheme}
                value={code}
                onChange={(val) => {
                  const next = val ?? "";
                  setCode(next);
                  scheduleAutosave(next, markdown, ext);
                }}
                options={{
                  fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                  fontSize: 13.5,
                  lineHeight: 22,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 4,
                  padding: { top: 14, bottom: 14 },
                  renderLineHighlight: "line",
                }}
              />
            </div>

            {/* Local Python Subprocess Output Console */}
            {runResult && (
              <div className="h-44 shrink-0 border-t border-rule bg-paper flex flex-col">
                <div className="px-3 py-1.5 border-b border-rule flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        runResult.exit_code === 0 ? "text-teal" : "text-crimson"
                      }`}
                    >
                      {runResult.timed_out
                        ? "Timed out"
                        : runResult.exit_code === 0
                        ? "Execution passed (exit 0)"
                        : `Execution failed (exit ${runResult.exit_code})`}
                    </span>
                    <span className="text-ink-muted tabular-nums">
                      {runResult.duration_ms} ms
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRunResult(null)}
                    className="text-ink-muted hover:text-ink"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed space-y-2">
                  {runResult.stdout && (
                    <pre className="whitespace-pre-wrap text-ink">{runResult.stdout}</pre>
                  )}
                  {runResult.stderr && (
                    <pre className="whitespace-pre-wrap text-crimson">{runResult.stderr}</pre>
                  )}
                  {!runResult.stdout && !runResult.stderr && (
                    <span className="text-ink-muted">No output produced.</span>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        <AiDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          mode="dsa"
          itemId={problem.id}
          itemTitle={problem.title}
          currentWork={code}
          ollamaStatus={ollamaStatus}
          onOpenSettings={onOpenSettings}
        />
      </div>
    </div>
  );
}

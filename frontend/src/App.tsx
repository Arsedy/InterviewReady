import { useCallback, useEffect, useState } from "react";
import { api } from "./api/client";
import type {
  DsaProblemMeta,
  OllamaStatusResponse,
  SettingsModel,
  Status,
  SystemDesignMeta,
} from "./types";
import { ShellHeader, type ActiveSection } from "./components/ShellHeader";
import { SettingsModal } from "./components/SettingsModal";
import { NewDsaModal } from "./components/NewDsaModal";
import { NewDesignModal } from "./components/NewDesignModal";
import { DsaDashboard } from "./pages/DsaDashboard";
import { DsaWorkspace } from "./pages/DsaWorkspace";
import { SystemDesignDashboard } from "./pages/SystemDesignDashboard";
import { SystemDesignWorkspace } from "./pages/SystemDesignWorkspace";

const DEFAULT_SETTINGS: SettingsModel = {
  ai_provider: "ollama",
  ai_target: "local",
  local_ai_url: "http://localhost:11434",
  external_ai_url: "",
  active_ai_url: "http://localhost:11434",
  ai_model: "qwen2.5:7b",
  has_api_key: false,
  default_language: "py",
  autosave: true,
  ollama_base_url: "http://localhost:11434",
  ollama_model: "qwen2.5:7b",
};

export function App() {
  const [section, setSection] = useState<ActiveSection>("dsa");
  const [activeProblemId, setActiveProblemId] = useState<string | null>(null);
  const [activeDesignId, setActiveDesignId] = useState<string | null>(null);

  const [problems, setProblems] = useState<DsaProblemMeta[]>([]);
  const [designs, setDesigns] = useState<SystemDesignMeta[]>([]);
  const [settings, setSettings] = useState<SettingsModel>(DEFAULT_SETTINGS);
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatusResponse | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newDsaOpen, setNewDsaOpen] = useState(false);
  const [newDesignModal, setNewDesignModal] = useState<{ open: boolean; mode: "manual" | "ai" }>({
    open: false,
    mode: "manual",
  });

  const refreshDsa = useCallback(async () => {
    const list = await api.listDsa();
    setProblems(list);
  }, []);

  const refreshDesigns = useCallback(async () => {
    const list = await api.listDesigns();
    setDesigns(list);
  }, []);

  const refreshOllama = useCallback(async () => {
    try {
      const status = await api.getOllamaStatus();
      setOllamaStatus(status);
    } catch {
      setOllamaStatus(null);
    }
  }, []);

  useEffect(() => {
    Promise.all([api.listDsa(), api.listDesigns(), api.getSettings()])
      .then(([dsaList, designList, cfg]) => {
        setProblems(dsaList);
        setDesigns(designList);
        setSettings(cfg);
        setBootError(null);
      })
      .catch((err) => {
        setBootError(
          err instanceof Error
            ? `Cannot reach local FastAPI backend: ${err.message}`
            : "Cannot reach local FastAPI backend on http://127.0.0.1:8000."
        );
      });

    void refreshOllama();
  }, [refreshOllama]);

  const handleSelectSection = (next: ActiveSection) => {
    setSection(next);
    setActiveProblemId(null);
    setActiveDesignId(null);
  };

  const handleDsaStatusChange = async (id: string, status: Status) => {
    const updated = await api.updateDsaMeta(id, { status });
    setProblems((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleDesignStatusChange = async (id: string, status: Status) => {
    const updated = await api.updateDesignMeta(id, { status });
    setDesigns((prev) => prev.map((d) => (d.id === id ? updated : d)));
  };

  const existingCategories = Array.from(new Set(problems.map((p) => p.category)));

  return (
    <div className="h-full flex flex-col bg-paper text-ink">
      <ShellHeader
        activeSection={section}
        onSelectSection={handleSelectSection}
        ollamaStatus={ollamaStatus}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {bootError && (
        <div className="bg-crimson-soft border-b border-crimson/30 px-5 py-2.5 text-xs text-crimson">
          {bootError} — Start the Python server in <code className="font-mono">/backend</code>{" "}
          with <code className="font-mono">uvicorn app.main:app --reload</code>.
        </div>
      )}

      {section === "dsa" && activeProblemId ? (
        <DsaWorkspace
          problemId={activeProblemId}
          autosave={settings.autosave}
          ollamaStatus={ollamaStatus}
          onBack={() => setActiveProblemId(null)}
          onMetaUpdated={() => void refreshDsa()}
          onDeleted={() => {
            setActiveProblemId(null);
            void refreshDsa();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : section === "dsa" ? (
        <DsaDashboard
          problems={problems}
          onOpenProblem={(id) => setActiveProblemId(id)}
          onStatusChange={(id, next) => void handleDsaStatusChange(id, next)}
          onOpenNewModal={() => setNewDsaOpen(true)}
        />
      ) : activeDesignId ? (
        <SystemDesignWorkspace
          designId={activeDesignId}
          autosave={settings.autosave}
          ollamaStatus={ollamaStatus}
          onBack={() => setActiveDesignId(null)}
          onMetaUpdated={() => void refreshDesigns()}
          onDeleted={() => {
            setActiveDesignId(null);
            void refreshDesigns();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <SystemDesignDashboard
          designs={designs}
          onOpenDesign={(id) => setActiveDesignId(id)}
          onStatusChange={(id, next) => void handleDesignStatusChange(id, next)}
          onOpenNewModal={(mode) => setNewDesignModal({ open: true, mode })}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        ollamaStatus={ollamaStatus}
        onSaved={(nextSettings, nextStatus) => {
          setSettings(nextSettings);
          setOllamaStatus(nextStatus);
        }}
      />

      <NewDsaModal
        open={newDsaOpen}
        onClose={() => setNewDsaOpen(false)}
        existingCategories={existingCategories}
        defaultExt={settings.default_language}
        onCreated={(created) => {
          void refreshDsa();
          setActiveProblemId(created.id);
        }}
      />

      <NewDesignModal
        open={newDesignModal.open}
        initialMode={newDesignModal.mode}
        onClose={() => setNewDesignModal((prev) => ({ ...prev, open: false }))}
        ollamaStatus={ollamaStatus}
        onCreated={(created) => {
          void refreshDesigns();
          setActiveDesignId(created.id);
        }}
      />
    </div>
  );
}

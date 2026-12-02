import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { api } from "../api/client";
import type { AllowedExt, OllamaStatusResponse, SettingsModel } from "../types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: SettingsModel;
  ollamaStatus: OllamaStatusResponse | null;
  onSaved: (settings: SettingsModel, status: OllamaStatusResponse) => void;
}

const LANGUAGES: { value: AllowedExt; label: string }[] = [
  { value: "py", label: "Python (.py)" },
  { value: "ts", label: "TypeScript (.ts)" },
  { value: "js", label: "JavaScript (.js)" },
  { value: "cpp", label: "C++ (.cpp)" },
  { value: "java", label: "Java (.java)" },
  { value: "go", label: "Go (.go)" },
  { value: "rs", label: "Rust (.rs)" },
];

export function SettingsModal({
  open,
  onClose,
  settings,
  ollamaStatus,
  onSaved,
}: SettingsModalProps) {
  const [baseUrl, setBaseUrl] = useState(settings.ollama_base_url);
  const [model, setModel] = useState(settings.ollama_model);
  const [defaultLang, setDefaultLang] = useState<AllowedExt>(settings.default_language);
  const [autosave, setAutosave] = useState(settings.autosave);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [liveStatus, setLiveStatus] = useState<OllamaStatusResponse | null>(ollamaStatus);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setBaseUrl(settings.ollama_base_url);
      setModel(settings.ollama_model);
      setDefaultLang(settings.default_language);
      setAutosave(settings.autosave);
      setLiveStatus(ollamaStatus);
      setError(null);
    }
  }, [open, settings, ollamaStatus]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateSettings({
        ollama_base_url: baseUrl.trim(),
        ollama_model: model.trim(),
        default_language: defaultLang,
        autosave,
      });
      const status = await api.getOllamaStatus();
      setLiveStatus(status);
      onSaved(updated, status);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    try {
      await api.updateSettings({
        ollama_base_url: baseUrl.trim(),
        ollama_model: model.trim(),
      });
      const status = await api.getOllamaStatus();
      setLiveStatus(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection check failed.");
    } finally {
      setTesting(false);
    }
  };

  const detectedModels = liveStatus?.available_models ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-surface border border-rule-strong rounded-[6px] overflow-hidden">
        <div className="px-5 py-4 border-b border-rule flex items-center justify-between">
          <div>
            <h2 id="settings-title" className="text-base font-semibold text-ink">
              Local workbench settings
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Saved directly to <code className="font-mono">/data/settings.json</code>. Zero cloud calls.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-[4px] text-ink-muted hover:text-ink hover:bg-paper"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="ollama-url" className="block text-xs font-medium text-ink mb-1.5">
              Local Ollama URL
            </label>
            <div className="flex gap-2">
              <input
                id="ollama-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://localhost:11434"
                required
                className="flex-1 px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="px-3 py-2 text-xs font-medium border border-rule rounded-[4px] bg-paper text-ink hover:border-rule-strong disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} />
                Test
              </button>
            </div>
            <p className="text-xs text-ink-muted mt-1">
              Restricted to <code className="font-mono">localhost</code> or{" "}
              <code className="font-mono">127.0.0.1</code> for privacy.
            </p>
          </div>

          <div
            className={`p-3 rounded-[4px] border text-xs ${
              liveStatus?.online
                ? "border-teal/30 bg-teal-soft text-teal"
                : "border-rule bg-paper text-ink-muted"
            }`}
          >
            {liveStatus?.online ? (
              <span>
                Connected to Ollama ({detectedModels.length} local{" "}
                {detectedModels.length === 1 ? "model" : "models"} found).
              </span>
            ) : (
              <span>{liveStatus?.error ?? "Ollama status not checked yet."}</span>
            )}
          </div>

          <div>
            <label htmlFor="ollama-model" className="block text-xs font-medium text-ink mb-1.5">
              Ollama model name
            </label>
            <input
              id="ollama-model"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="qwen2.5:7b"
              required
              className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
            />
            {detectedModels.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {detectedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModel(m)}
                    className={`px-2 py-0.5 text-xs rounded-[3px] border transition-colors ${
                      model === m
                        ? "border-cobalt bg-cobalt-soft text-cobalt font-medium"
                        : "border-rule bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label htmlFor="default-lang" className="block text-xs font-medium text-ink mb-1.5">
                Default solution language
              </label>
              <select
                id="default-lang"
                value={defaultLang}
                onChange={(e) => setDefaultLang(e.target.value as AllowedExt)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autosave}
                  onChange={(e) => setAutosave(e.target.checked)}
                  className="w-4 h-4 accent-cobalt"
                />
                <span>Autosave code and notes</span>
              </label>
            </div>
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
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

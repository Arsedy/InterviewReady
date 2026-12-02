import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { api } from "../api/client";
import type {
  AiProvider,
  AiTarget,
  AllowedExt,
  OllamaStatusResponse,
  SettingsModel,
} from "../types";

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
  const [provider, setProvider] = useState<AiProvider>(settings.ai_provider);
  const [target, setTarget] = useState<AiTarget>(settings.ai_target);
  const [localUrl, setLocalUrl] = useState(settings.local_ai_url);
  const [externalUrl, setExternalUrl] = useState(settings.external_ai_url);
  const [model, setModel] = useState(settings.ai_model);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [defaultLang, setDefaultLang] = useState<AllowedExt>(settings.default_language);
  const [autosave, setAutosave] = useState(settings.autosave);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [liveStatus, setLiveStatus] = useState<OllamaStatusResponse | null>(ollamaStatus);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProvider(settings.ai_provider);
      setTarget(settings.ai_target);
      setLocalUrl(settings.local_ai_url);
      setExternalUrl(settings.external_ai_url);
      setModel(settings.ai_model);
      setApiKeyInput("");
      setDefaultLang(settings.default_language);
      setAutosave(settings.autosave);
      setLiveStatus(ollamaStatus);
      setError(null);
    }
  }, [open, settings, ollamaStatus]);

  if (!open) return null;

  const buildPayload = () => ({
    ai_provider: provider,
    ai_target: target,
    local_ai_url: localUrl.trim(),
    external_ai_url: externalUrl.trim(),
    ai_model: model.trim(),
    ...(apiKeyInput.trim() ? { ai_api_key: apiKeyInput.trim() } : {}),
    default_language: defaultLang,
    autosave,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateSettings(buildPayload());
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
      const updated = await api.updateSettings(buildPayload());
      const status = await api.getOllamaStatus();
      setLiveStatus(status);
      onSaved(updated, status);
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
      <div className="w-full max-w-xl bg-surface border border-rule-strong rounded-[6px] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-rule flex items-center justify-between shrink-0">
          <div>
            <h2 id="settings-title" className="text-base font-semibold text-ink">
              Workbench & AI settings
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Connect to local Ollama, Docker host services, vLLM, or an external OpenAI-compatible
              endpoint.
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

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-provider" className="block text-xs font-medium text-ink mb-1.5">
                AI API protocol
              </label>
              <select
                id="ai-provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value as AiProvider)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                <option value="ollama">Ollama native (/api/chat)</option>
                <option value="openai_compatible">vLLM / OpenAI-compatible (/v1)</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-target" className="block text-xs font-medium text-ink mb-1.5">
                Active connection
              </label>
              <select
                id="ai-target"
                value={target}
                onChange={(e) => setTarget(e.target.value as AiTarget)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                <option value="local">Local AI link</option>
                <option value="external">External AI link</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="local-ai-url" className="block text-xs font-medium text-ink mb-1.5">
              Local AI URL (native or Docker host)
            </label>
            <input
              id="local-ai-url"
              type="url"
              value={localUrl}
              onChange={(e) => setLocalUrl(e.target.value)}
              placeholder="http://host.docker.internal:11434"
              required
              className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink font-mono text-xs"
            />
            <p className="text-xs text-ink-muted mt-1">
              Use <code className="font-mono">http://host.docker.internal:11434</code> in Docker, or{" "}
              <code className="font-mono">http://localhost:11434</code> when running natively.
            </p>
          </div>

          <div>
            <label htmlFor="external-ai-url" className="block text-xs font-medium text-ink mb-1.5">
              External AI URL (remote Ollama, vLLM, or OpenAI-compatible service)
            </label>
            <input
              id="external-ai-url"
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="http://192.168.1.50:8000/v1 or https://your-vllm-host/v1"
              className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-[4px] border border-rule bg-paper">
            <div className="text-xs min-w-0">
              {liveStatus?.online ? (
                <span className="text-teal font-medium">
                  Connected to {liveStatus.base_url} ({detectedModels.length}{" "}
                  {detectedModels.length === 1 ? "model" : "models"} available)
                </span>
              ) : (
                <span className="text-ink-muted">
                  {liveStatus?.error ?? "Not checked yet."}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-3 py-1.5 text-xs font-medium border border-rule rounded-[4px] bg-surface text-ink hover:border-cobalt hover:text-cobalt disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} />
              Test connection
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-model" className="block text-xs font-medium text-ink mb-1.5">
                Model name / ID
              </label>
              <input
                id="ai-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="qwen2.5:7b"
                required
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
            </div>

            <div>
              <label htmlFor="ai-api-key" className="block text-xs font-medium text-ink mb-1.5">
                API key (optional, stored outside Git)
              </label>
              <input
                id="ai-api-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={settings.has_api_key ? "Key configured (leave blank to keep)" : "Not set"}
                autoComplete="off"
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
            </div>
          </div>

          {detectedModels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-rule">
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

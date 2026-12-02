import { Settings } from "lucide-react";
import type { OllamaStatusResponse } from "../types";

export type ActiveSection = "dsa" | "system-design";

interface ShellHeaderProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  ollamaStatus: OllamaStatusResponse | null;
  onOpenSettings: () => void;
}

export function ShellHeader({
  activeSection,
  onSelectSection,
  ollamaStatus,
  onOpenSettings,
}: ShellHeaderProps) {
  const isOnline = ollamaStatus?.online ?? false;
  const modelLabel = ollamaStatus?.active_model ?? "AI model";
  const providerName =
    ollamaStatus?.provider === "openai_compatible" ? "vLLM / API" : "Ollama";

  return (
    <header className="h-14 shrink-0 bg-surface border-b border-rule px-5 flex items-center justify-between gap-4">
      <div className="flex items-center gap-7 min-w-0">
        <button
          type="button"
          onClick={() => onSelectSection("dsa")}
          className="flex items-center gap-2.5 text-left group"
        >
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-[4px] bg-cobalt text-white font-bold text-xs flex items-center justify-center tracking-tight"
          >
            IR
          </span>
          <span className="font-semibold text-[15px] tracking-tight text-ink">
            InterviewReady
          </span>
        </button>

        <nav aria-label="Primary workspaces" className="flex items-center gap-1 h-14">
          <button
            type="button"
            onClick={() => onSelectSection("dsa")}
            className={`h-full px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSection === "dsa"
                ? "border-cobalt text-ink"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            Algorithms & Data Structures
          </button>
          <button
            type="button"
            onClick={() => onSelectSection("system-design")}
            className={`h-full px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSection === "system-design"
                ? "border-cobalt text-ink"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            System Design
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          title={
            isOnline
              ? `Connected to ${providerName} (${ollamaStatus?.target}) at ${ollamaStatus?.base_url}`
              : ollamaStatus?.error ?? "Checking AI service status"
          }
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] border text-xs font-medium transition-colors ${
            isOnline
              ? "border-teal/30 bg-teal-soft text-teal"
              : "border-rule bg-paper text-ink-muted hover:border-rule-strong"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full ${isOnline ? "bg-teal" : "bg-ochre"}`}
          />
          <span>
            {isOnline ? `${providerName} online (${modelLabel})` : `${providerName} offline`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="p-2 rounded-[4px] border border-rule bg-surface text-ink-muted hover:text-ink hover:border-rule-strong transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

import { useMemo, useState } from "react";
import { Plus, Search, Sparkles } from "lucide-react";
import type { Difficulty, Status, SystemDesignMeta } from "../types";
import { DifficultyBadge, StatusSelect } from "../components/Badges";

interface SystemDesignDashboardProps {
  designs: SystemDesignMeta[];
  onOpenDesign: (id: string) => void;
  onStatusChange: (id: string, status: Status) => void;
  onOpenNewModal: (mode: "manual" | "ai") => void;
}

export function SystemDesignDashboard({
  designs,
  onOpenDesign,
  onStatusChange,
  onOpenNewModal,
}: SystemDesignDashboardProps) {
  const [query, setQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | Difficulty>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");

  const totalCount = designs.length;
  const solvedCount = designs.filter((d) => d.status === "solved").length;
  const reviewCount = designs.filter((d) => d.status === "review").length;
  const overallPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return designs.filter((d) => {
      if (difficultyFilter !== "all" && d.difficulty !== difficultyFilter) return false;
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [designs, query, difficultyFilter, statusFilter]);

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-5 py-7 space-y-6">
        <section className="bg-surface border border-rule rounded-[6px] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-ink">System Design</h1>
              <p className="text-sm text-ink-muted tabular-nums">
                {solvedCount} of {totalCount} completed ({overallPct}%)
                {reviewCount > 0 ? `, ${reviewCount} marked for review` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenNewModal("ai")}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:border-cobalt hover:text-cobalt inline-flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-cobalt" />
                Generate with Ollama
              </button>

              <button
                type="button"
                onClick={() => onOpenNewModal("manual")}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New topic
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="System design completion"
            className="mt-4 h-2 w-full bg-paper border border-rule rounded-[2px] overflow-hidden"
          >
            <div
              className="h-full bg-cobalt transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </section>

        <section className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scenarios or architecture tags..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-surface border border-rule rounded-[4px] text-ink placeholder:text-ink-muted/70"
            />
          </div>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as "all" | Difficulty)}
            className="px-3 py-2 text-sm bg-surface border border-rule rounded-[4px] text-ink"
          >
            <option value="all">All difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | Status)}
            className="px-3 py-2 text-sm bg-surface border border-rule rounded-[4px] text-ink"
          >
            <option value="all">All statuses</option>
            <option value="todo">Todo</option>
            <option value="review">Review</option>
            <option value="solved">Solved</option>
          </select>
        </section>

        {filtered.length === 0 ? (
          <div className="bg-surface border border-rule rounded-[6px] p-10 text-center space-y-2">
            <p className="text-sm font-medium text-ink">No system design topics match</p>
            <p className="text-xs text-ink-muted">
              Create a blank template or generate a realistic scenario locally with Ollama.
            </p>
          </div>
        ) : (
          <section className="bg-surface border border-rule rounded-[6px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-rule bg-paper/70 text-xs font-medium text-ink-muted">
                    <th className="py-2.5 pl-4 pr-3 w-28">Status</th>
                    <th className="py-2.5 px-3">Scenario</th>
                    <th className="py-2.5 px-3 w-28">Difficulty</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Focus tags</th>
                    <th className="py-2.5 pl-3 pr-4 w-32 text-right">Last practiced</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule text-sm">
                  {filtered.map((design) => (
                    <tr key={design.id} className="hover:bg-paper/60 transition-colors">
                      <td className="py-3 pl-4 pr-3">
                        <StatusSelect
                          value={design.status}
                          ariaLabel={`Status for ${design.title}`}
                          onChange={(next) => onStatusChange(design.id, next)}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenDesign(design.id)}
                          className="font-medium text-ink hover:text-cobalt text-left"
                        >
                          {design.title}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <DifficultyBadge difficulty={design.difficulty} />
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {design.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.5 text-[11px] bg-paper border border-rule rounded-[3px] text-ink-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right text-xs text-ink-muted tabular-nums">
                        {design.last_practiced ?? "Never"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

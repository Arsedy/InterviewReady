import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { api } from "../api/client";
import type { AiTextResponse, Difficulty, DsaProblemMeta, Status } from "../types";
import { DifficultyBadge, StatusSelect } from "../components/Badges";
import { MarkdownView } from "../components/MarkdownView";

interface DsaDashboardProps {
  problems: DsaProblemMeta[];
  onOpenProblem: (id: string) => void;
  onStatusChange: (id: string, status: Status) => void;
  onOpenNewModal: () => void;
}

export function DsaDashboard({
  problems,
  onOpenProblem,
  onStatusChange,
  onOpenNewModal,
}: DsaDashboardProps) {
  const [query, setQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | Difficulty>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [recommending, setRecommending] = useState(false);
  const [recommendation, setRecommendation] = useState<AiTextResponse | null>(null);
  const [recError, setRecError] = useState<string | null>(null);

  const totalCount = problems.length;
  const solvedCount = problems.filter((p) => p.status === "solved").length;
  const reviewCount = problems.filter((p) => p.status === "review").length;
  const overallPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return problems.filter((p) => {
      if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [problems, query, difficultyFilter, statusFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, DsaProblemMeta[]>();
    for (const item of filtered) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleRecommend = async () => {
    setRecommending(true);
    setRecError(null);
    try {
      const res = await api.recommendNext();
      setRecommendation(res);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : "Could not load recommendation.");
    } finally {
      setRecommending(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-5 py-7 space-y-6">
        {/* Workbench Summary Strip */}
        <section className="bg-surface border border-rule rounded-[6px] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-ink">
                Algorithms & Data Structures
              </h1>
              <p className="text-sm text-ink-muted tabular-nums">
                {solvedCount} of {totalCount} solved ({overallPct}%)
                {reviewCount > 0 ? `, ${reviewCount} marked for review` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRecommend}
                disabled={recommending}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] border border-rule bg-surface text-ink hover:border-cobalt hover:text-cobalt disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
              >
                {recommending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cobalt" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-cobalt" />
                )}
                Suggest next problem
              </button>

              <button
                type="button"
                onClick={onOpenNewModal}
                className="px-3.5 py-2 text-xs font-medium rounded-[4px] bg-cobalt text-white hover:bg-cobalt-hover inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add problem
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall DSA completion"
            className="mt-4 h-2 w-full bg-paper border border-rule rounded-[2px] overflow-hidden"
          >
            <div
              className="h-full bg-cobalt transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </section>

        {/* Smart Recommender Panel */}
        {recError && (
          <div className="p-4 rounded-[6px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
            {recError}
          </div>
        )}

        {recommendation && (
          <section className="bg-surface border border-cobalt/35 rounded-[6px] p-5 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-ink">Recommended next step</h2>
                <p className="text-xs text-ink-muted">
                  {recommendation.source !== "local_fallback"
                    ? `Generated by ${recommendation.model}`
                    : "AI service is offline — generated from local index.json rules"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecommendation(null)}
                aria-label="Dismiss recommendation"
                className="p-1 rounded-[4px] text-ink-muted hover:text-ink hover:bg-paper"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recommendation.offline_notice && (
              <p className="text-xs text-ochre bg-ochre-soft border border-ochre/25 rounded-[4px] px-3 py-2">
                {recommendation.offline_notice}
              </p>
            )}

            <MarkdownView content={recommendation.content} />
          </section>
        )}

        {/* Filter Bar */}
        <section className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, pattern, or tag..."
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

        {/* Pattern Groups Ledger */}
        {grouped.length === 0 ? (
          <div className="bg-surface border border-rule rounded-[6px] p-10 text-center space-y-2">
            <p className="text-sm font-medium text-ink">No matching problems found</p>
            <p className="text-xs text-ink-muted">
              Clear your filters or add a new problem to your local <code className="font-mono">/data/dsa</code> folder.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.map(([category, items]) => {
              const catSolved = items.filter((i) => i.status === "solved").length;
              const catPct = Math.round((catSolved / items.length) * 100);
              const isCollapsed = collapsed[category] ?? false;

              return (
                <section
                  key={category}
                  className="bg-surface border border-rule rounded-[6px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => ({ ...prev, [category]: !prev[category] }))
                    }
                    className="w-full px-4 py-3 bg-paper/70 border-b border-rule flex items-center justify-between gap-4 text-left hover:bg-paper transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
                      )}
                      <h2 className="text-sm font-semibold text-ink truncate">{category}</h2>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-ink-muted tabular-nums">
                        {catSolved} / {items.length} solved
                      </span>
                      <div className="w-24 h-1.5 bg-rule/70 rounded-[2px] overflow-hidden">
                        <div
                          className="h-full bg-cobalt"
                          style={{ width: `${catPct}%` }}
                        />
                      </div>
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-rule text-xs font-medium text-ink-muted">
                            <th className="py-2.5 pl-4 pr-3 w-28">Status</th>
                            <th className="py-2.5 px-3">Problem</th>
                            <th className="py-2.5 px-3 w-28">Difficulty</th>
                            <th className="py-2.5 px-3 hidden md:table-cell">Tags</th>
                            <th className="py-2.5 pl-3 pr-4 w-32 text-right">Last practiced</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rule text-sm">
                          {items.map((problem) => (
                            <tr
                              key={problem.id}
                              className="hover:bg-paper/60 transition-colors"
                            >
                              <td className="py-2.5 pl-4 pr-3">
                                <StatusSelect
                                  value={problem.status}
                                  ariaLabel={`Status for ${problem.title}`}
                                  onChange={(next) => onStatusChange(problem.id, next)}
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  onClick={() => onOpenProblem(problem.id)}
                                  className="font-medium text-ink hover:text-cobalt text-left"
                                >
                                  {problem.title}
                                </button>
                              </td>
                              <td className="py-2.5 px-3">
                                <DifficultyBadge difficulty={problem.difficulty} />
                              </td>
                              <td className="py-2.5 px-3 hidden md:table-cell">
                                <div className="flex flex-wrap gap-1">
                                  {problem.tags.slice(0, 3).map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-1.5 py-0.5 text-[11px] bg-paper border border-rule rounded-[3px] text-ink-muted"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 pl-3 pr-4 text-right text-xs text-ink-muted tabular-nums">
                                {problem.last_practiced ?? "Never"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

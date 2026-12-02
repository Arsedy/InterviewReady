import { useState } from "react";
import { X } from "lucide-react";
import { api } from "../api/client";
import type { AllowedExt, Difficulty, DsaProblemDetail } from "../types";

interface NewDsaModalProps {
  open: boolean;
  onClose: () => void;
  existingCategories: string[];
  defaultExt: AllowedExt;
  onCreated: (problem: DsaProblemDetail) => void;
}

const DEFAULT_PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Stack",
  "Binary Search",
  "Linked List",
  "Trees",
  "Graphs",
  "Dynamic Programming",
];

export function NewDsaModal({
  open,
  onClose,
  existingCategories,
  defaultExt,
  onCreated,
}: NewDsaModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Arrays & Hashing");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [tagsRaw, setTagsRaw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const suggestions = Array.from(new Set([...existingCategories, ...DEFAULT_PATTERNS]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createDsa({
        title: title.trim(),
        category: category.trim() || "General",
        difficulty,
        tags: tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        solution_ext: defaultExt,
      });
      setTitle("");
      setTagsRaw("");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create problem.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-dsa-title"
      className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-surface border border-rule-strong rounded-[6px] overflow-hidden">
        <div className="px-5 py-4 border-b border-rule flex items-center justify-between">
          <h2 id="new-dsa-title" className="text-base font-semibold text-ink">
            Add DSA problem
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-[4px] border border-crimson/30 bg-crimson-soft text-xs text-crimson">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="dsa-title" className="block text-xs font-medium text-ink mb-1.5">
              Problem title
            </label>
            <input
              id="dsa-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Trapping Rain Water"
              className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="dsa-category" className="block text-xs font-medium text-ink mb-1.5">
                Pattern / category
              </label>
              <input
                id="dsa-category"
                list="dsa-categories"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              />
              <datalist id="dsa-categories">
                {suggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="dsa-difficulty" className="block text-xs font-medium text-ink mb-1.5">
                Difficulty
              </label>
              <select
                id="dsa-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full px-3 py-2 text-sm border border-rule rounded-[4px] bg-surface text-ink"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="dsa-tags" className="block text-xs font-medium text-ink mb-1.5">
              Tags (comma separated)
            </label>
            <input
              id="dsa-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="two-pointers, monotonic-stack"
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
              {submitting ? "Creating..." : "Create problem"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

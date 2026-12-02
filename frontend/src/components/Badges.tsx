import type { Difficulty, Status } from "../types";

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const styles: Record<Difficulty, string> = {
    easy: "text-teal bg-teal-soft border-teal/25",
    medium: "text-ochre bg-ochre-soft border-ochre/25",
    hard: "text-crimson bg-crimson-soft border-crimson/25",
  };
  const label: Record<Difficulty, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-[3px] border ${styles[difficulty]}`}
    >
      {label[difficulty]}
    </span>
  );
}

export function StatusSelect({
  value,
  onChange,
  ariaLabel = "Status",
}: {
  value: Status;
  onChange: (next: Status) => void;
  ariaLabel?: string;
}) {
  const tone: Record<Status, string> = {
    solved: "text-teal border-teal/35 bg-teal-soft",
    review: "text-ochre border-ochre/35 bg-ochre-soft",
    todo: "text-ink-muted border-rule bg-surface",
  };

  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value as Status)}
      className={`text-xs font-medium rounded-[3px] border px-2 py-1 cursor-pointer transition-colors ${tone[value]}`}
    >
      <option value="todo">Todo</option>
      <option value="review">Review</option>
      <option value="solved">Solved</option>
    </select>
  );
}

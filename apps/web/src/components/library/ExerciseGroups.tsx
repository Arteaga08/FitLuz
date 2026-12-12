import type { ExerciseDto } from "@app/shared";
import type { ReactNode } from "react";

type Group = { name: string; items: ExerciseDto[] };

// The API sends the exercises ordered by category, so each category is one run of neighbours.
const groupByCategory = (items: ExerciseDto[]): Group[] =>
  items.reduce<Group[]>((groups, exercise) => {
    const last = groups[groups.length - 1];
    if (last && last.name === exercise.categoryName) last.items.push(exercise);
    else groups.push({ name: exercise.categoryName, items: [exercise] });
    return groups;
  }, []);

type ExerciseGroupsProps = {
  items: ExerciseDto[];
  label?: string;
  busy?: boolean;
  /** Off when a single category is already named above the list. */
  headings?: boolean;
  // Wraps each category: the library draws it as a panel, the picker leaves it bare.
  groupClassName?: string;
  renderItem: (exercise: ExerciseDto) => ReactNode;
};

const ExerciseGroups = ({
  items,
  label,
  busy,
  headings = true,
  groupClassName,
  renderItem,
}: ExerciseGroupsProps) => (
  <div aria-label={label} aria-busy={busy} className="flex flex-col gap-4">
    {groupByCategory(items).map((group) => (
      <section
        key={group.name}
        aria-label={group.name}
        className="flex flex-col gap-1.5"
      >
        {headings && (
          <h3 className="px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">
            {group.name}
          </h3>
        )}
        <ul className={`divide-y divide-border ${groupClassName ?? ""}`}>
          {group.items.map(renderItem)}
        </ul>
      </section>
    ))}
  </div>
);

export { ExerciseGroups, groupByCategory };

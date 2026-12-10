'use client';

import type { LibraryTermDto } from '@app/shared';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { Checkbox } from '@/components/ui/Checkbox';
import { fieldBox } from '@/components/ui/fieldClasses';
import { Select } from '@/components/ui/Select';
import { LIBRARY_SEARCH_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import type { Filters } from './useExerciseList';

type ExerciseFiltersProps = {
  search: string;
  onSearch: (value: string) => void;
  filters: Filters;
  onFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  categories: LibraryTermDto[];
  equipment: LibraryTermDto[];
  /** What sits on the same row as "Ver archivados", at the right. */
  children: ReactNode;
};

const text = messages.library.exercises;
// The listbox treats an empty value as "nothing picked", so "all of them" needs a word of its own.
const ALL = 'all';

const toOptions = (all: string, terms: LibraryTermDto[]) => [
  { value: ALL, label: all },
  ...terms.filter((term) => term.active).map((term) => ({ value: term.id, label: term.name })),
];

const ExerciseFilters = ({ search, onSearch, filters, onFilter, categories, equipment, children }: ExerciseFiltersProps) => (
  <>
    <div className="flex flex-wrap gap-3">
      <div className="relative min-w-[220px] flex-1">
        <MagnifyingGlassIcon
          weight="bold"
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          aria-label={text.search}
          placeholder={text.search}
          maxLength={LIBRARY_SEARCH_MAX}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          className={`${fieldBox} h-11 pl-10`}
        />
      </div>
      <div className="min-w-[140px] flex-1 sm:w-[200px] sm:flex-none">
        <Select
          label={text.category}
          hideLabel
          options={toOptions(text.allCategories, categories)}
          value={filters.categoryId || ALL}
          onChange={(value) => onFilter('categoryId', value === ALL ? '' : value)}
        />
      </div>
      <div className="min-w-[140px] flex-1 sm:w-[200px] sm:flex-none">
        <Select
          label={text.equipment}
          hideLabel
          options={toOptions(text.allEquipment, equipment)}
          value={filters.equipmentId || ALL}
          onChange={(value) => onFilter('equipmentId', value === ALL ? '' : value)}
        />
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Checkbox checked={filters.includeArchived} onChange={(event) => onFilter('includeArchived', event.target.checked)}>
        {text.showArchived}
      </Checkbox>
      <div className="ml-auto">{children}</div>
    </div>
  </>
);

export { ExerciseFilters };

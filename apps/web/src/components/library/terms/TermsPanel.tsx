'use client';

import type { LibraryTermDto } from '@app/shared';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { exercisesApi } from '@/lib/api/exercises';
import { categoriesApi, equipmentApi } from '@/lib/api/libraryTerms';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { AddTermForm } from './AddTermForm';
import { RenameTermRow } from './RenameTermRow';
import { TermRow } from './TermRow';

type TermKind = 'categories' | 'equipment';

type TermsPanelProps = { kind: TermKind; terms: LibraryTermDto[]; revision: number; onChanged: () => void };

const text = messages.library.terms;
const sources = {
  categories: { api: categoriesApi, key: 'categoryId' },
  equipment: { api: equipmentApi, key: 'equipmentId' },
} as const;

const TermsPanel = ({ kind, terms, revision, onChanged }: TermsPanelProps) => {
  const { api, key } = sources[kind];
  const [renaming, setRenaming] = useState<string | null>(null);
  const exercises = useResource('exercise-counts', exercisesApi.all, String(revision));

  const countOf = (id: string) => exercises.data?.filter((exercise) => exercise[key] === id).length;

  return (
    <div className="flex flex-col gap-3">
      <AddTermForm placeholder={text[kind].placeholder} create={api.create} onAdded={onChanged} />
      {exercises.error && <LoadError message={exercises.error} onRetry={exercises.retry} />}
      <ul aria-label={text[kind].list} className="divide-y divide-border">
        {terms.map((term) =>
          term.id === renaming ? (
            <RenameTermRow
              key={term.id}
              term={term}
              rename={(name) => api.update(term.id, { name })}
              onRenamed={() => {
                setRenaming(null);
                onChanged();
              }}
              onCancel={() => setRenaming(null)}
            />
          ) : (
            <TermRow
              key={term.id}
              term={term}
              count={countOf(term.id)}
              onRename={() => setRenaming(term.id)}
              toggle={() => api.update(term.id, { active: !term.active })}
              onToggled={onChanged}
            />
          ),
        )}
      </ul>
    </div>
  );
};

export { TermsPanel };
export type { TermKind };

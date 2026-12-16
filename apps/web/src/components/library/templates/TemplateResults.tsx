'use client';

import { ClipboardTextIcon } from '@/components/icons/glyphs/ClipboardTextIcon';
import { MagnifyingGlassIcon } from '@/components/icons/glyphs/MagnifyingGlassIcon';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import type { TemplateItem } from '@/lib/api/templates';
import { messages } from '@/lib/messages/es-MX';
import { TemplateRow } from './TemplateRow';
import type { useTemplateList } from './useTemplateList';

const text = messages.library.templates;

type TemplateResultsProps = {
  list: ReturnType<typeof useTemplateList>;
  onOpen: (item: TemplateItem) => void;
  /** What the empty list says, when it is not the one of the library. */
  emptyText?: string;
  /** Creates the first one, only where she can. */
  onCreate?: () => void;
};

// What a list of templates shows in each state: shared by the library and the picker of the plan.
const TemplateResults = ({ list, onOpen, emptyText = text.empty, onCreate }: TemplateResultsProps) => {
  const { data, error } = list;

  if (!data && error) return <LoadError message={error} onRetry={list.retry} />;
  if (!data) {
    return (
      <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-2">
        {[1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-[68px]" />
        ))}
      </div>
    );
  }
  if (data.items.length === 0 && !error) {
    return (
      <EmptyState
        icon={list.narrowed ? MagnifyingGlassIcon : ClipboardTextIcon}
        text={list.narrowed ? text.noMatch : emptyText}
        action={list.narrowed || !onCreate ? undefined : { label: messages.common.createFirst, onClick: onCreate }}
      />
    );
  }
  return (
    <>
      <ul aria-label={text.list} aria-busy={list.stale} className="divide-y divide-border overflow-hidden rounded-panel bg-surface">
        {data.items.map((item) => (
          <TemplateRow key={item.dto.id} item={item} onOpen={() => onOpen(item)} />
        ))}
      </ul>
      {error ? (
        <LoadError message={error} onRetry={list.retry} />
      ) : (
        data.items.length < data.total && (
          <Button variant="secondary" className="self-center" loading={list.loadingMore} loadingText={text.loadingMore} onClick={list.showMore}>
            {text.more}
          </Button>
        )
      )}
    </>
  );
};

export { TemplateResults };

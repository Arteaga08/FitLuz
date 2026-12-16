'use client';

import { ArchiveIcon } from '@/components/icons/glyphs/ArchiveIcon';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { calendarApi } from '@/lib/api/calendar';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { sortedLabels } from '@/lib/settings/labelForm';
import { LabelEditor } from './LabelEditor';
import { PanelLoading } from './PanelLoading';

const text = messages.settings.labels;

// Archived labels stay in the list: events that already have one keep painting with it.
const LabelsPanel = () => {
  const notify = useToast();
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const { data, error, retry } = useResource('settings-labels', calendarApi.labels, String(version));

  if (!data) return error ? <LoadError message={error} onRetry={retry} /> : <PanelLoading label={text.loading} />;

  const done = (notice: string) => {
    setEditing(null);
    setVersion((current) => current + 1);
    notify(notice);
  };

  return (
    <div className="flex flex-col gap-2">
      {sortedLabels(data).map((label) =>
        editing === label.id ? (
          <LabelEditor key={label.id} label={label} labels={data} onDone={done} onCancel={() => setEditing(null)} />
        ) : (
          <button
            key={label.id}
            type="button"
            aria-label={label.active ? text.edit(label.name) : `${text.edit(label.name)}, ${text.archived}`}
            onClick={() => setEditing(label.id)}
            className="flex min-h-11 items-center gap-3 rounded-control border border-border px-3 text-left hover:bg-raised"
          >
            <span aria-hidden="true" style={{ backgroundColor: label.color }} className="size-3.5 shrink-0 rounded-full" />
            <span className={`flex-1 ${label.active ? '' : 'text-muted'}`}>{label.name}</span>
            {!label.active && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold text-muted">
                <ArchiveIcon weight="bold" size={14} aria-hidden="true" />
                {text.archived}
              </span>
            )}
            <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" className="text-muted" />
          </button>
        ),
      )}
      {editing === 'new' ? (
        <LabelEditor labels={data} onDone={done} onCancel={() => setEditing(null)} />
      ) : (
        <div>
          <Button variant="secondary" onClick={() => setEditing('new')}>
            <PlusIcon weight="bold" size={18} aria-hidden="true" />
            {text.new}
          </Button>
        </div>
      )}
    </div>
  );
};

export { LabelsPanel };

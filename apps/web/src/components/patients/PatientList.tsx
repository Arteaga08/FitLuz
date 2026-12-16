'use client';

import { MagnifyingGlassIcon } from '@/components/icons/glyphs/MagnifyingGlassIcon';
import { UserPlusIcon } from '@/components/icons/glyphs/UserPlusIcon';
import { UsersIcon } from '@/components/icons/glyphs/UsersIcon';
import { useHeaderSubtitle } from '@/components/shell/headerSubtitle';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { fieldBox } from '@/components/ui/fieldClasses';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { LoadError } from './LoadError';
import { PatientRow } from './PatientRow';
import { usePatientActions } from './PatientsProvider';
import { usePatientList } from './usePatientList';

const text = messages.patients;
const statuses = [
  { value: 'active', label: text.active },
  { value: 'inactive', label: text.inactive },
] as const;

const PatientList = () => {
  const { openFile, openNewPatient, revision } = usePatientActions();
  const list = usePatientList(revision);
  const tags = useResource('tags', patientsApi.tags);
  const tagNames = new Map((tags.data ?? []).map((tag) => [tag.id, tag.name]));
  // The blank keeps the header at its height until there is a count.
  useHeaderSubtitle(list.count ? text.count[list.count.status](list.count.total) : '\u00a0');

  const { data, error } = list;
  // The message belongs to what is on screen, which may still be the previous filter.
  const emptyText = data?.term ? text.noMatch : data?.status === 'inactive' ? text.emptyInactive : text.emptyActive;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <MagnifyingGlassIcon
          weight="bold"
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          aria-label={text.search}
          placeholder={text.searchPlaceholder}
          maxLength={100}
          value={list.search}
          onChange={(event) => list.setSearch(event.target.value)}
          className={`${fieldBox} h-11 pl-10`}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label={text.filter} options={statuses} value={list.status} onChange={list.setStatus} />
        <Button onClick={openNewPatient}>
          <UserPlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.new}
        </Button>
      </div>

      {!data && error ? (
        <LoadError message={error} onRetry={list.retry} />
      ) : !data ? (
        <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-[68px]" />
          ))}
        </div>
      ) : data.items.length === 0 && !error ? (
        <EmptyState
          icon={UsersIcon}
          text={emptyText}
          action={
            data.term || data.status === 'inactive'
              ? undefined
              : { label: messages.common.createFirst, onClick: openNewPatient }
          }
        />
      ) : (
        <>
          <ul
            aria-label={text.list}
            aria-busy={list.stale}
            className="divide-y divide-border overflow-hidden rounded-panel bg-surface"
          >
            {data.items.map((patient) => (
              <PatientRow
                key={patient.id}
                patient={patient}
                tagNames={patient.tagIds.flatMap((id) => tagNames.get(id) ?? [])}
                onOpen={() => openFile(patient.id)}
              />
            ))}
          </ul>
          {error ? (
            <LoadError message={error} onRetry={list.retry} />
          ) : list.moreError ? (
            <LoadError message={list.moreError} onRetry={list.showMore} />
          ) : data.items.length < data.total && (
            <Button
              variant="secondary"
              className="self-center"
              loading={list.loadingMore}
              loadingText={text.loadingMore}
              onClick={list.showMore}
            >
              {text.more}
            </Button>
          )}
        </>
      )}
    </div>
  );
};

export { PatientList };

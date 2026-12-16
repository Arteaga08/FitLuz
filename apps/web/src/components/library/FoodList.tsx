'use client';

import type { FoodDto } from '@app/shared';
import { ForkKnifeIcon } from '@/components/icons/glyphs/ForkKnifeIcon';
import { MagnifyingGlassIcon } from '@/components/icons/glyphs/MagnifyingGlassIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';
import { FoodDialog, type FoodTarget } from './FoodDialog';
import { FoodRow } from './FoodRow';
import { SearchBox } from './SearchBox';
import { useFoodList } from './useFoodList';

const text = messages.library.foods;

const FoodList = () => {
  // Goes up after every change, so the list is read again.
  const [revision, setRevision] = useState(0);
  const list = useFoodList(revision);
  const [target, setTarget] = useState<FoodTarget>(null);
  const { data, error } = list;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex">
        <SearchBox label={text.search} value={list.search} onChange={list.setSearch} />
      </div>
      <Button className="w-full" onClick={() => setTarget('new')}>
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {text.new}
      </Button>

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
          icon={list.narrowed ? MagnifyingGlassIcon : ForkKnifeIcon}
          text={list.narrowed ? text.noMatch : text.empty}
          action={list.narrowed ? undefined : { label: messages.common.createFirst, onClick: () => setTarget('new') }}
        />
      ) : (
        <>
          <ul
            aria-label={text.list}
            aria-busy={list.stale}
            className="divide-y divide-border overflow-hidden rounded-panel bg-surface"
          >
            {data.items.map((food: FoodDto) => (
              <FoodRow key={food.id} food={food} onOpen={() => setTarget(food)} />
            ))}
          </ul>
          {error ? (
            <LoadError message={error} onRetry={list.retry} />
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

      <FoodDialog target={target} onChanged={() => setRevision((value) => value + 1)} onClose={() => setTarget(null)} />
    </div>
  );
};

export { FoodList };

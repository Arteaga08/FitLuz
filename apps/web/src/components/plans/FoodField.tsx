'use client';

import { useState } from 'react';
import { useDebouncedSearch } from '@/components/library/useDebouncedSearch';
import { Combobox } from '@/components/ui/Combobox';
import { foodsApi } from '@/lib/api/foods';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';
import { FOOD_NAME_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';

type FoodFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string | undefined;
};

// A food of the library, or any other text. If the search fails, she just types.
const FoodField = ({ value, onChange, ...props }: FoodFieldProps) => {
  const [open, setOpen] = useState(false);
  const { setSearch, term } = useDebouncedSearch();
  // A day has many of these fields: only the open one asks the API.
  const found = useResource(open ? `foods:${term}` : '', async () => (open ? foodsApi.list({ search: term, page: 1 }) : null));
  // The list stays on screen while the next search loads.
  const data = useLastLoaded(found.data, found.error);
  const suggestions = (data?.items ?? []).map((food) => ({ id: food.id, label: food.name, hint: food.defaultPortion }));

  return (
    <Combobox
      {...props}
      value={value}
      placeholder={messages.dietEditor.foodPlaceholder}
      maxLength={FOOD_NAME_MAX}
      suggestions={suggestions}
      onOpenChange={(next) => {
        setOpen(next);
        // Rows are reused when one is removed: a closed field keeps no search of its own.
        if (!next) setSearch('');
      }}
      onChange={(next) => {
        setSearch(next);
        onChange(next);
      }}
    />
  );
};

export { FoodField };

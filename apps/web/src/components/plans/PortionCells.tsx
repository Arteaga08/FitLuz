'use client';

import { useState } from 'react';
import { fieldBox } from '@/components/ui/fieldClasses';
import { Select } from '@/components/ui/Select';
import { PORTION_AMOUNT_MAX } from '@/lib/library/limits';
import { formatPortion, parsePortion, UNITS, type PortionUnit } from '@/lib/library/portion';
import { messages } from '@/lib/messages/es-MX';

type PortionCellsProps = { row: number; value: string; onChange: (portion: string) => void };

const text = messages.dietEditor;
const units = messages.library.food;
// The listbox treats an empty value as "nothing picked", so "no measure" needs a word of its own.
const NONE = 'none';
const options = [{ value: NONE, label: units.noUnit }, ...UNITS.map(({ id }) => ({ value: id, label: units.units[id] }))];

// A measure alone says nothing yet, so there is no portion until there is an amount.
const toText = (amount: string, unit: PortionUnit) => (amount.trim() ? formatPortion(amount, unit) : '');

// How much and of what, kept as the one text the plan stores ("2 tazas"). Two cells of the row of its food.
const PortionCells = ({ row, value, onChange }: PortionCellsProps) => {
  const [parts, setParts] = useState(() => parsePortion(value));

  // The row now shows another portion, as when the one above is removed. Compared this way, so a space being typed stays.
  if (toText(parts.amount, parts.unit) !== value) setParts(parsePortion(value));

  const set = (amount: string, unit: PortionUnit) => {
    setParts({ amount, unit });
    onChange(toText(amount, unit));
  };

  return (
    <>
      <input
        aria-label={text.amountOf(row)}
        placeholder={text.amount}
        maxLength={PORTION_AMOUNT_MAX}
        autoComplete="off"
        value={parts.amount}
        onChange={(event) => set(event.target.value, parts.unit)}
        className={`${fieldBox} h-11 min-w-0 !px-2 text-center`}
      />
      <div className="min-w-0">
        <Select
          label={text.unitOf(row)}
          hideLabel
          placeholder={text.unit}
          options={options}
          value={parts.unit}
          onChange={(unit) => set(parts.amount, unit === NONE ? '' : (unit as PortionUnit))}
        />
      </div>
    </>
  );
};

export { PortionCells };

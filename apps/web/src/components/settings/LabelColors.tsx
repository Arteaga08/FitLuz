'use client';

import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import type { CSSProperties } from 'react';
import { getBrandColors } from '@/lib/brand/brandColors';
import { LABEL_COLORS } from '@/lib/settings/labelForm';
import { messages } from '@/lib/messages/es-MX';

type LabelColorsProps = { value: string; onChange: (color: string) => void };

const LabelColors = ({ value, onChange }: LabelColorsProps) => (
  <fieldset className="flex flex-wrap gap-2">
    <legend className="mb-1.5 p-0 text-[0.8125rem] font-semibold">{messages.settings.labels.color}</legend>
    {LABEL_COLORS.map(({ name, color }) => {
      const pressed = value.toLowerCase() === color.toLowerCase();
      return (
        <button
          key={color}
          type="button"
          aria-pressed={pressed}
          onClick={() => onChange(color)}
          style={{ '--c': color, '--on': getBrandColors(color)?.onBrand ?? '#fff' } as CSSProperties}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-border py-0 pr-3.5 pl-2 text-sm font-semibold aria-pressed:border-(--c)"
        >
          <span className="grid size-[26px] place-items-center rounded-full bg-(--c)">
            {pressed && <CheckIcon weight="bold" size={16} aria-hidden="true" className="text-(--on)" />}
          </span>
          {name}
        </button>
      );
    })}
  </fieldset>
);

export { LabelColors };

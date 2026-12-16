'use client';

import type { ThemeId } from '@app/shared';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import type { CSSProperties } from 'react';
import { getBrandColors } from '@/lib/brand/brandColors';
import { swatchesFor, THEME_SURFACES } from '@/lib/brand/swatches';
import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.color;

type Option = { key: string; label: string; color: string | null; fill: string; on: string };

// The theme's own brand first, then the colors that stand out on that theme.
const optionsFor = (themeId: ThemeId): Option[] => {
  const theme = THEME_SURFACES[themeId];
  return [
    { key: '', label: text.theme, color: null, fill: theme.brand, on: theme.onBrand },
    ...swatchesFor(themeId).map(({ name, color }) => ({
      key: color,
      label: name,
      color,
      fill: color,
      on: getBrandColors(color)!.onBrand,
    })),
  ];
};

type ColorFieldProps = { value: string | null; theme: ThemeId; onChange: (color: string | null) => void };

const ColorField = ({ value, theme, onChange }: ColorFieldProps) => (
  <fieldset className="flex flex-wrap gap-2">
    <legend className="mb-1.5 p-0 text-[0.8125rem] font-semibold">{text.legend}</legend>
    {optionsFor(theme).map(({ key, label, color, fill, on }) => {
      const pressed = (value?.toLowerCase() ?? null) === (color?.toLowerCase() ?? null);
      return (
        <button
          key={key}
          type="button"
          aria-pressed={pressed}
          onClick={() => onChange(color)}
          style={{ '--c': fill, '--on': on } as CSSProperties}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-border py-0 pr-3.5 pl-2 text-sm font-semibold aria-pressed:border-(--c)"
        >
          <span className="grid size-[26px] place-items-center rounded-full bg-(--c)">
            {pressed && <CheckIcon weight="bold" size={16} aria-hidden="true" className="text-(--on)" />}
          </span>
          {label}
        </button>
      );
    })}
  </fieldset>
);

export { ColorField };

'use client';

import type { ThemeId } from '@app/shared';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import type { CSSProperties } from 'react';
import { THEME_PREVIEWS } from '@/lib/brand/themes';
import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.theme;

type ThemePickerProps = { value: ThemeId; onChange: (theme: ThemeId) => void };

const ThemePicker = ({ value, onChange }: ThemePickerProps) => (
  <fieldset className="grid grid-cols-3 gap-2">
    <legend className="mb-1.5 p-0 text-[0.8125rem] font-semibold">{text.legend}</legend>
    {THEME_PREVIEWS.map(({ id, paper, ink, line, brand, corner }) => {
      const name = text.names[id];
      return (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={text.choose(name)}
          onClick={() => onChange(id)}
          style={{ '--p': paper, '--k': ink, '--l': line, '--b': brand, '--cr': corner } as CSSProperties}
          className="flex flex-col gap-1.5 rounded-control border-[1.5px] border-border p-2 text-left aria-pressed:border-brand-strong aria-pressed:shadow-[inset_0_0_0_1px_var(--brand-strong)]"
        >
          <span aria-hidden="true" className="flex flex-col gap-1.5 rounded-lg border border-(--l) bg-(--p) p-2.5 text-(--k)">
            <b className="font-display text-[1.35rem] leading-none">Aa</b>
            <span className="block h-3 rounded-(--cr) bg-(--b)" />
          </span>
          <span className="flex items-center gap-1.5 text-[0.8125rem] font-semibold">
            {value === id && <CheckIcon weight="bold" size={14} aria-hidden="true" />}
            {name}
          </span>
        </button>
      );
    })}
  </fieldset>
);

export { ThemePicker };

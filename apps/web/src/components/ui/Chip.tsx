import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { InfoIcon } from '@/components/icons/glyphs/InfoIcon';
import { WarningCircleIcon } from '@/components/icons/glyphs/WarningCircleIcon';
import { WarningIcon } from '@/components/icons/glyphs/WarningIcon';
import type { Tone } from '@/lib/patients/libraryAccess';

// A state is always an icon and a word, never color alone.
const looks = {
  ok: { icon: CheckCircleIcon, classes: 'text-success' },
  warn: { icon: WarningIcon, classes: 'text-warning' },
  bad: { icon: WarningCircleIcon, classes: 'text-error' },
  neutral: { icon: InfoIcon, classes: 'text-pending' },
} as const;

const Chip = ({ tone = 'neutral', children }: { tone?: Tone; children: string }) => {
  const { icon: IconComponent, classes } = looks[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold ${classes}`}>
      <IconComponent weight="bold" size={14} aria-hidden="true" className="shrink-0" />
      {children}
    </span>
  );
};

export { Chip };

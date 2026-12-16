import { CaretLeftIcon } from '@/components/icons/glyphs/CaretLeftIcon';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';

const arrow = 'grid size-11 shrink-0 place-items-center rounded-control border-[1.5px] border-border bg-surface hover:enabled:bg-raised disabled:opacity-45';

type WeekArrowProps = { direction: 'previous' | 'next'; label: string; disabled: boolean; onClick: () => void };

// The arrows that move between weeks, in Semana of the patient and of the owner.
const WeekArrow = ({ direction, label, disabled, onClick }: WeekArrowProps) => {
  const Icon = direction === 'previous' ? CaretLeftIcon : CaretRightIcon;
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={arrow}>
      <Icon weight="bold" size={16} aria-hidden="true" />
    </button>
  );
};

export { WeekArrow };

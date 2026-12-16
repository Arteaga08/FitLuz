import { MagnifyingGlassIcon } from '@/components/icons/glyphs/MagnifyingGlassIcon';
import { fieldBox } from '@/components/ui/fieldClasses';
import { LIBRARY_SEARCH_MAX } from '@/lib/library/limits';

type SearchBoxProps = { label: string; value: string; onChange: (value: string) => void };

const SearchBox = ({ label, value, onChange }: SearchBoxProps) => (
  <div className="relative min-w-[220px] flex-1">
    <MagnifyingGlassIcon
      weight="bold"
      size={18}
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
    />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      maxLength={LIBRARY_SEARCH_MAX}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${fieldBox} h-11 pl-10`}
    />
  </div>
);

export { SearchBox };

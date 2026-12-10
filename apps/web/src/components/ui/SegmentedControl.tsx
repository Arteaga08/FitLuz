type SegmentedControlProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

const SegmentedControl = <T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) => (
  <div role="group" aria-label={label} className="inline-flex rounded-control bg-surface p-1">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className="h-9 rounded-[10px] px-4 text-sm font-semibold text-muted aria-pressed:bg-raised aria-pressed:text-ink"
      >
        {option.label}
      </button>
    ))}
  </div>
);

export { SegmentedControl };

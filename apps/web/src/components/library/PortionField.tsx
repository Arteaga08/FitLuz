import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { PORTION_AMOUNT_MAX } from '@/lib/library/limits';
import { UNITS, type PortionProblem, type PortionUnit } from '@/lib/library/portion';
import { messages } from '@/lib/messages/es-MX';

type PortionFieldProps = {
  amount: string;
  unit: PortionUnit;
  problem: PortionProblem | null;
  onAmount: (value: string) => void;
  onUnit: (value: PortionUnit) => void;
};

const text = messages.library.food;
// The listbox treats an empty value as "nothing picked", so "no measure" needs a word of its own.
const NONE = 'none';
const options = [{ value: NONE, label: text.noUnit }, ...UNITS.map(({ id }) => ({ value: id, label: text.units[id] }))];

const PortionField = ({ amount, unit, problem, onAmount, onUnit }: PortionFieldProps) => (
  <fieldset>
    <legend className="mb-2 text-[0.8125rem] font-semibold">{text.portion}</legend>
    <div className="grid grid-cols-2 items-start gap-3">
      <TextField
        label={text.amount}
        placeholder={text.amountPlaceholder}
        maxLength={PORTION_AMOUNT_MAX}
        autoComplete="off"
        value={amount}
        error={problem === 'missingAmount' || problem === 'notNumber' ? text.portionErrors[problem] : undefined}
        onChange={(event) => onAmount(event.target.value)}
      />
      <Select
        label={text.unit}
        options={options}
        value={unit}
        error={problem === 'missingUnit' ? text.portionErrors.missingUnit : undefined}
        onChange={(value) => onUnit(value === NONE ? '' : (value as PortionUnit))}
      />
    </div>
  </fieldset>
);

export { PortionField };

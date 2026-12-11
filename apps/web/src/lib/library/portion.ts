// The API keeps a portion as one text ("2 tazas"). Here it is split into how much and of what.
const UNITS = [
  { id: 'cup', one: 'taza', many: 'tazas' },
  { id: 'gram', one: 'g', many: 'g' },
  { id: 'milliliter', one: 'ml', many: 'ml' },
  { id: 'piece', one: 'pieza', many: 'piezas' },
  { id: 'spoon', one: 'cucharada', many: 'cucharadas' },
  { id: 'teaspoon', one: 'cucharadita', many: 'cucharaditas' },
  { id: 'slice', one: 'rebanada', many: 'rebanadas' },
] as const;

type PortionUnit = (typeof UNITS)[number]['id'] | '';
type PortionProblem = 'missingAmount' | 'notNumber' | 'missingUnit';

// 2, 1.5, 1,5, 1/2 or 1 1/2.
const AMOUNT = /^(?:\d+(?:[.,]\d+)?|(?:(\d+) )?(\d+)\/([1-9]\d*))$/;

const isNumber = (amount: string) => AMOUNT.test(amount);

const toNumber = (amount: string) => {
  const [, whole = '0', top, bottom] = AMOUNT.exec(amount) ?? [];
  return top ? Number(whole) + Number(top) / Number(bottom) : Number(amount.replace(',', '.'));
};

const formatPortion = (amount: string, unit: PortionUnit) => {
  const value = amount.trim();
  const found = UNITS.find((item) => item.id === unit);
  if (!found) return value;
  return `${value} ${toNumber(value) > 1 ? found.many : found.one}`;
};

const parsePortion = (portion: string): { amount: string; unit: PortionUnit } => {
  const cut = portion.lastIndexOf(' ');
  const amount = portion.slice(0, cut);
  const word = portion.slice(cut + 1);
  const found = UNITS.find((item) => item.one === word || item.many === word);
  return cut > 0 && found && isNumber(amount) ? { amount, unit: found.id } : { amount: portion, unit: '' };
};

const checkPortion = (amount: string, unit: PortionUnit): PortionProblem | null => {
  const value = amount.trim();
  if (!unit) return isNumber(value) ? 'missingUnit' : null;
  if (!value) return 'missingAmount';
  return isNumber(value) ? null : 'notNumber';
};

export { checkPortion, formatPortion, parsePortion, UNITS };
export type { PortionProblem, PortionUnit };

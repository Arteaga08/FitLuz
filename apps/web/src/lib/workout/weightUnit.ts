// The server keeps every weight in kilos. The unit is only how she reads and types it: the draft stays in kilos.
type WeightUnit = 'kg' | 'lb';

const LB_PER_KG = 2.20462;
const MAX_WEIGHT_KG = 1000;
const MAX_WEIGHT_LB = Math.floor(MAX_WEIGHT_KG * LB_PER_KG);

const round = (value: number, decimals: number): number => Math.round(value * 10 ** decimals) / 10 ** decimals;

/** Kilos in the draft ("20.41") as she reads them in her unit ("45"); empty stays empty. */
const toDisplay = (kg: string, unit: WeightUnit): string => {
  if (unit === 'kg' || kg === '') return kg;
  return String(round(Number(kg) * LB_PER_KG, 1));
};

/** What she typed in her unit as the kilos of the draft; null when it is not a weight (a keystroke to ignore). */
const toKilos = (typed: string, unit: WeightUnit): string | null => {
  const normal = typed.replace(',', '.');
  if (normal === '') return '';
  if (unit === 'kg') return null;
  if (!/^\d{1,4}(\.\d?)?$/.test(normal) || Number(normal) > MAX_WEIGHT_LB) return null;
  return String(round(Number(normal) / LB_PER_KG, 2));
};

/** The typed text is kept as she writes it while the cell has the focus, so "4" on the way to "45" is not rewritten. */
const isTypedWeight = (typed: string, unit: WeightUnit): boolean => {
  const normal = typed.replace(',', '.');
  const pattern = unit === 'kg' ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,4}(\.\d?)?$/;
  return pattern.test(normal) && Number(normal || 0) <= (unit === 'kg' ? MAX_WEIGHT_KG : MAX_WEIGHT_LB);
};

/** A weight kept in kilos as she reads it in her unit: "30 kg" or "66.1 lb". */
const formatWeight = (kg: number, unit: WeightUnit): string =>
  unit === 'kg' ? `${kg.toLocaleString('es-MX')} kg` : `${round(kg * LB_PER_KG, 1).toLocaleString('es-MX')} lb`;

export { formatWeight, isTypedWeight, toDisplay, toKilos };
export type { WeightUnit };

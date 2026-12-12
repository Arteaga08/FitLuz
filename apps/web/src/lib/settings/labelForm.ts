import type { CalendarLabelDto } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';

const LABEL_NAME_MAX = 40;
const DEFAULT_LABEL_COLOR = '#6B7280';

const text = messages.settings.labels;

// Colors she can pick for a label; the API accepts any hex, but these are the ones that read well on every theme.
const LABEL_COLORS = [
  { name: text.colors.blue, color: '#2563EB' },
  { name: text.colors.green, color: '#16A34A' },
  { name: text.colors.purple, color: '#9333EA' },
  { name: text.colors.orange, color: '#EA580C' },
  { name: text.colors.gray, color: DEFAULT_LABEL_COLOR },
  { name: text.colors.pink, color: '#DB2777' },
  { name: text.colors.teal, color: '#0891B2' },
  { name: text.colors.yellow, color: '#CA8A04' },
  { name: text.colors.red, color: '#DC2626' },
] as const;

/** What is wrong with the name, in her words; undefined when it is fine. `editingId` is the label being renamed. */
const labelNameProblem = (name: string, labels: CalendarLabelDto[], editingId?: string): string | undefined => {
  const clean = name.trim();
  if (clean === '') return text.missingName;
  if (clean.length > LABEL_NAME_MAX) return text.nameTooLong;
  const taken = labels.some((label) => label.id !== editingId && label.name.trim().toLowerCase() === clean.toLowerCase());
  return taken ? text.taken : undefined;
};

/** Active ones first; each group keeps the order the API gave. */
const sortedLabels = (labels: CalendarLabelDto[]): CalendarLabelDto[] => [
  ...labels.filter((label) => label.active),
  ...labels.filter((label) => !label.active),
];

export { DEFAULT_LABEL_COLOR, LABEL_COLORS, LABEL_NAME_MAX, labelNameProblem, sortedLabels };

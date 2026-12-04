import type { parseListQuery } from '../utils/listQuery';
import { escapeRegex } from '../utils/listQuery';
import { normalizeText } from '../utils/normalizeText';

type ParsedPatientQuery = Pick<ReturnType<typeof parseListQuery>, 'filters' | 'search'>;

// Search matches the accent-free name key or the phone digits; the user's text is always regex-escaped.
const buildPatientFilter = ({ filters, search }: ParsedPatientQuery): Record<string, unknown> => {
  const filter: Record<string, unknown> = {};
  if (filters.status) filter.status = filters.status;
  if (filters.tagId) filter.tagIds = filters.tagId;
  if (search) {
    const byName = { searchName: new RegExp(escapeRegex(normalizeText(search))) };
    const phoneText = search.replace(/[\s\-()]/g, '');
    filter.$or = phoneText ? [byName, { phone: new RegExp(escapeRegex(phoneText)) }] : [byName];
  }
  return filter;
};

export { buildPatientFilter };

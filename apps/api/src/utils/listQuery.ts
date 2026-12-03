import type { PaginationMeta } from '@app/shared';

type ListQueryOptions = {
  allowedSort: readonly string[];
  allowedFilters: readonly string[];
  defaultSort: string;
  defaultLimit?: number;
  maxLimit?: number;
};

type ParsedListQuery = {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  search?: string;
  filters: Record<string, string>;
};

const MAX_SEARCH_LENGTH = 100;

const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

const parsePositiveInt = (raw: unknown, fallback: number): number => {
  const text = asString(raw);
  if (text === undefined || !/^\d+$/.test(text)) return fallback;
  const value = Number(text);
  return value >= 1 ? value : fallback;
};

const parseSort = (raw: unknown, allowed: readonly string[], fallback: string): Record<string, 1 | -1> => {
  const candidate = asString(raw) ?? fallback;
  const field = candidate.replace(/^-/, '');
  const resolved = allowed.includes(field) ? candidate : fallback;
  const direction: 1 | -1 = resolved.startsWith('-') ? -1 : 1;
  return { [resolved.replace(/^-/, '')]: direction };
};

// Escapes regex metacharacters so user text can never become a pattern (anti NoSQL/ReDoS).
const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One parser for every admin listing: pagination, allowlisted sort and filters, and search.
const parseListQuery = (query: Record<string, unknown>, options: ListQueryOptions): ParsedListQuery => {
  const { allowedSort, allowedFilters, defaultSort, defaultLimit = 20, maxLimit = 100 } = options;
  const page = parsePositiveInt(query.page, 1);
  const limit = Math.min(parsePositiveInt(query.limit, defaultLimit), maxLimit);

  const filters: Record<string, string> = {};
  for (const key of allowedFilters) {
    const value = asString(query[key])?.trim();
    if (value) filters[key] = value;
  }

  const parsed: ParsedListQuery = {
    page,
    limit,
    skip: (page - 1) * limit,
    sort: parseSort(query.sort, allowedSort, defaultSort),
    filters,
  };
  const search = asString(query.search)?.trim().slice(0, MAX_SEARCH_LENGTH);
  if (search) parsed.search = search;
  return parsed;
};

const buildMeta = (total: number, page: number, limit: number): PaginationMeta => ({
  total,
  page,
  limit,
  pages: Math.ceil(total / limit),
});

export { buildMeta, escapeRegex, parseListQuery };
export type { ListQueryOptions, ParsedListQuery };

import { describe, expect, it } from 'vitest';
import { buildMeta, escapeRegex, parseListQuery } from '../../src/utils/listQuery';

const options = {
  allowedSort: ['createdAt', 'lastName'],
  allowedFilters: ['status', 'tag'],
  defaultSort: '-createdAt',
};

describe('parseListQuery', () => {
  it('applies defaults when the query is empty', () => {
    expect(parseListQuery({}, options)).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
      sort: { createdAt: -1 },
      filters: {},
    });
  });

  it('parses page, limit and computes skip', () => {
    const parsed = parseListQuery({ page: '3', limit: '10' }, options);
    expect(parsed).toMatchObject({ page: 3, limit: 10, skip: 20 });
  });

  it('clamps the limit and ignores invalid numbers', () => {
    expect(parseListQuery({ limit: '1000' }, options).limit).toBe(100);
    expect(parseListQuery({ limit: '-5', page: 'abc' }, options)).toMatchObject({ limit: 20, page: 1 });
    expect(parseListQuery({ page: '0' }, options).page).toBe(1);
  });

  it('accepts only allowlisted sort fields, with an optional minus for descending', () => {
    expect(parseListQuery({ sort: 'lastName' }, options).sort).toEqual({ lastName: 1 });
    expect(parseListQuery({ sort: '-lastName' }, options).sort).toEqual({ lastName: -1 });
    expect(parseListQuery({ sort: 'password' }, options).sort).toEqual({ createdAt: -1 });
  });

  it('keeps only allowlisted, plain-string filters (no operators)', () => {
    const parsed = parseListQuery(
      { status: 'active', tag: { $ne: 'x' }, other: 'y', 'status ': 'z' } as Record<string, unknown>,
      options,
    );
    expect(parsed.filters).toEqual({ status: 'active' });
  });

  it('trims and caps the search text and drops it when empty', () => {
    expect(parseListQuery({ search: '  ana  ' }, options).search).toBe('ana');
    expect(parseListQuery({ search: '   ' }, options).search).toBeUndefined();
    expect(parseListQuery({ search: 'x'.repeat(500) }, options).search).toHaveLength(100);
    expect(parseListQuery({ search: ['a', 'b'] } as Record<string, unknown>, options).search).toBeUndefined();
  });
});

describe('escapeRegex', () => {
  it('escapes regex metacharacters so user text cannot form a pattern', () => {
    expect(escapeRegex('a.b*c(d)[e]')).toBe('a\\.b\\*c\\(d\\)\\[e\\]');
    expect(new RegExp(escapeRegex('.*')).test('abc')).toBe(false);
  });
});

describe('buildMeta', () => {
  it('computes the page count', () => {
    expect(buildMeta(45, 2, 20)).toEqual({ total: 45, page: 2, limit: 20, pages: 3 });
    expect(buildMeta(0, 1, 20)).toEqual({ total: 0, page: 1, limit: 20, pages: 0 });
  });
});

import { describe, expect, it } from 'vitest';
import { noticeProblem } from './noticeForm';

describe('noticeProblem', () => {
  it('needs at least 50 characters, spaces around do not count', () => {
    expect(noticeProblem(`  ${'a'.repeat(49)}  `)).toContain('50');
    expect(noticeProblem('a'.repeat(50))).toBeUndefined();
  });
  it('accepts up to 50 000 characters', () => {
    expect(noticeProblem('a'.repeat(50_000))).toBeUndefined();
    expect(noticeProblem('a'.repeat(50_001))).toContain('50 000');
  });
});

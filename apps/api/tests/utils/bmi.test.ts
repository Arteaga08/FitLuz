import { describe, expect, it } from 'vitest';
import { computeBmi } from '../../src/utils/bmi';

describe('computeBmi', () => {
  it('computes weight / height² with one decimal', () => {
    expect(computeBmi(70, 170)).toBe(24.2);
    expect(computeBmi(95.5, 180)).toBe(29.5);
  });

  it('rounds half up at one decimal', () => {
    // 72.0 / 1.7² = 24.913… ; 24.25 case: 70.08 / (1.7)² = 24.2491… -> 24.2
    expect(computeBmi(70.08, 170)).toBe(24.2);
    expect(computeBmi(70.1, 170)).toBe(24.3);
  });

  it('accepts decimal heights', () => {
    expect(computeBmi(60, 162.5)).toBe(22.7);
  });

  it.each([
    [0, 170],
    [-5, 170],
    [70, 0],
    [70, -170],
    [Number.NaN, 170],
    [70, Number.NaN],
    [Number.POSITIVE_INFINITY, 170],
    [70, Number.POSITIVE_INFINITY],
  ])('throws for weight %s and height %s', (weight, height) => {
    expect(() => computeBmi(weight, height)).toThrow();
  });
});

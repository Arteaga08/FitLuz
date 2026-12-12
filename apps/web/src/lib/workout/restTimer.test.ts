import { describe, expect, it } from 'vitest';
import { DEFAULT_REST_SECONDS, adjustSeconds, formatClock, restFor } from './restTimer';

describe('restTimer', () => {
  it('writes minutes and seconds', () => {
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(5)).toBe('0:05');
    expect(formatClock(0)).toBe('0:00');
  });

  it('uses the rest of the exercise, or 90 s when the plan says nothing', () => {
    expect(restFor(60)).toBe(60);
    expect(restFor(null)).toBe(DEFAULT_REST_SECONDS);
    expect(restFor(0)).toBe(0);
  });

  it('moves in steps of 15 s and never below 0', () => {
    expect(adjustSeconds(90, 15)).toBe(105);
    expect(adjustSeconds(10, -15)).toBe(0);
  });
});

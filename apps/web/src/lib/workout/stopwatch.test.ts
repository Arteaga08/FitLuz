import { describe, expect, it } from 'vitest';
import { adjustedAfter, elapsedSeconds } from './stopwatch';

describe('stopwatch', () => {
  it('counts whole seconds from the start', () => {
    expect(elapsedSeconds(0, 1_000, 1_000)).toBe(0);
    expect(elapsedSeconds(0, 1_000, 46_900)).toBe(45);
  });

  it('adds the hand adjustment to the running time', () => {
    const adjusted = adjustedAfter(0, 1_000, 31_000, 15);
    expect(elapsedSeconds(adjusted, 1_000, 31_000)).toBe(45);
    expect(elapsedSeconds(adjusted, 1_000, 41_000)).toBe(55);
  });

  it('never goes below zero when taking 15 s away', () => {
    const adjusted = adjustedAfter(0, 1_000, 6_000, -15);
    expect(elapsedSeconds(adjusted, 1_000, 6_000)).toBe(0);
    expect(elapsedSeconds(adjusted, 1_000, 16_000)).toBe(10);
  });

  it('stops at two hours', () => {
    expect(elapsedSeconds(0, 0, 8_000_000)).toBe(7200);
    expect(elapsedSeconds(adjustedAfter(0, 0, 7_195_000, 15), 0, 7_195_000)).toBe(7200);
  });
});

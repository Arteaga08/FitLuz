import { describe, expect, it } from 'vitest';
import { formatWeight, isTypedWeight, toDisplay, toKilos } from './weightUnit';

describe('weight in pounds', () => {
  it('shows kilos as they are and pounds with one decimal at most', () => {
    expect(toDisplay('20.41', 'kg')).toBe('20.41');
    expect(toDisplay('20.41', 'lb')).toBe('45');
    expect(toDisplay('', 'lb')).toBe('');
  });

  it('turns what she types in pounds into the kilos of the draft', () => {
    expect(toKilos('45', 'lb')).toBe('20.41');
    expect(toKilos('', 'lb')).toBe('');
    expect(toKilos('abc', 'lb')).toBeNull();
    expect(toKilos('5000', 'lb')).toBeNull();
  });

  it('lets her type a half-written number', () => {
    expect(isTypedWeight('4', 'lb')).toBe(true);
    expect(isTypedWeight('45.', 'lb')).toBe(true);
    expect(isTypedWeight('45.55', 'lb')).toBe(false);
    expect(isTypedWeight('45,25', 'kg')).toBe(true);
  });
});

describe('a weight written for reading', () => {
  it('keeps kilos as they are and converts to pounds with one decimal', () => {
    expect(formatWeight(30, 'kg')).toBe('30 kg');
    expect(formatWeight(30, 'lb')).toBe('66.1 lb');
    expect(formatWeight(0, 'lb')).toBe('0 lb');
  });
});

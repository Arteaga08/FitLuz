import { describe, expect, it } from 'vitest';
import { checkPortion, formatPortion, parsePortion } from './portion';

describe('formatPortion', () => {
  it('uses the plural only above one', () => {
    expect(formatPortion('1/2', 'cup')).toBe('1/2 taza');
    expect(formatPortion('1', 'piece')).toBe('1 pieza');
    expect(formatPortion('2', 'piece')).toBe('2 piezas');
    expect(formatPortion('1 1/2', 'cup')).toBe('1 1/2 tazas');
    expect(formatPortion('1,5', 'spoon')).toBe('1,5 cucharadas');
    expect(formatPortion('200', 'gram')).toBe('200 g');
  });

  it('keeps free text and an empty portion as they are', () => {
    expect(formatPortion(' al gusto ', '')).toBe('al gusto');
    expect(formatPortion('', '')).toBe('');
  });
});

describe('parsePortion', () => {
  it('splits what it knows', () => {
    expect(parsePortion('2 tazas')).toEqual({ amount: '2', unit: 'cup' });
    expect(parsePortion('1 1/2 taza')).toEqual({ amount: '1 1/2', unit: 'cup' });
    expect(parsePortion('150 ml')).toEqual({ amount: '150', unit: 'milliliter' });
  });

  it('leaves anything else whole, so saving does not change it', () => {
    expect(parsePortion('al gusto')).toEqual({ amount: 'al gusto', unit: '' });
    expect(parsePortion('un puño')).toEqual({ amount: 'un puño', unit: '' });
    expect(parsePortion('media taza')).toEqual({ amount: 'media taza', unit: '' });
  });
});

describe('checkPortion', () => {
  it('wants the number and the measure together', () => {
    expect(checkPortion('', 'cup')).toBe('missingAmount');
    expect(checkPortion('media', 'cup')).toBe('notNumber');
    expect(checkPortion('1/0', 'cup')).toBe('notNumber');
    expect(checkPortion('2', '')).toBe('missingUnit');
    expect(checkPortion('al gusto', '')).toBeNull();
    expect(checkPortion('', '')).toBeNull();
    expect(checkPortion('1/2', 'cup')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { amountOf, formatDuration, parseDuration, unitOf } from './duration';

describe('formatDuration', () => {
  it('tells seconds and minutes apart', () => {
    expect(formatDuration(45)).toBe('45 s');
    expect(formatDuration(60)).toBe('1 min');
    expect(formatDuration(300)).toBe('5 min');
    expect(formatDuration(90)).toBe('1 min 30 s');
  });
});

describe('parseDuration', () => {
  it('reads the number in the chosen unit', () => {
    expect(parseDuration('45', 'seg')).toBe(45);
    expect(parseDuration('2', 'min')).toBe(120);
    expect(parseDuration('1.5', 'min')).toBe(90);
    expect(parseDuration('1,5', 'min')).toBe(90);
  });

  it('gives null for empty, invalid or beyond two hours', () => {
    for (const input of ['', ' ', 'abc', '-5', '1:30', '7201', '1.5']) expect(parseDuration(input, 'seg'), input).toBeNull();
    expect(parseDuration('121', 'min')).toBeNull();
    expect(parseDuration('7200', 'seg')).toBe(7200);
    expect(parseDuration('120', 'min')).toBe(7200);
  });
});

describe('unitOf and amountOf', () => {
  it('shows whole minutes as minutes and the rest as seconds', () => {
    expect(unitOf(120)).toBe('min');
    expect(unitOf(90)).toBe('seg');
    expect(unitOf(30)).toBe('seg');
    expect(unitOf(null)).toBe('seg');
    expect(amountOf(120, 'min')).toBe('2');
    expect(amountOf(90, 'seg')).toBe('90');
    expect(amountOf(null, 'seg')).toBe('');
  });
});

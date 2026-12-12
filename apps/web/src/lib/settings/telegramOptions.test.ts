import { describe, expect, it } from 'vitest';
import { hourOptions, leadOptions, telegramView } from './telegramOptions';

describe('telegramOptions', () => {
  it('offers the 24 hours, from 00:00 to 23:00', () => {
    const hours = hourOptions();
    expect(hours).toHaveLength(24);
    expect(hours[0]).toEqual({ value: '0', label: '00:00' });
    expect(hours[23]).toEqual({ value: '23', label: '23:00' });
  });
  it('keeps a saved lead time that is not one of the usual ones', () => {
    expect(leadOptions(30).map((option) => option.value)).toEqual(['5', '10', '15', '30', '45', '60', '90', '120']);
    expect(leadOptions(20).map((option) => option.value)).toEqual(['5', '10', '15', '20', '30', '45', '60', '90', '120']);
  });
  it('tells the three states apart', () => {
    expect(telegramView({ configured: false, linked: false })).toBe('off');
    expect(telegramView({ configured: true, linked: false })).toBe('unlinked');
    expect(telegramView({ configured: true, linked: true })).toBe('linked');
  });
});

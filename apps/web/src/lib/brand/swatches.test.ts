import { describe, expect, it } from 'vitest';
import { BRAND_SWATCHES, swatchesFor } from './swatches';

describe('swatchesFor', () => {
  it.each(['ultravioleta', 'carmin', 'tiza'] as const)('offers every color on %s', (theme) => {
    expect(swatchesFor(theme).map(({ name }) => name)).toEqual(BRAND_SWATCHES.map(({ name }) => name));
  });

  it('offers every color on the default theme', () => {
    expect(swatchesFor('ultravioleta').map(({ name }) => name)).toEqual(BRAND_SWATCHES.map(({ name }) => name));
  });

  it.each(['ultravioleta', 'carmin', 'tiza'] as const)('leaves out a color that would not stand out from %s', (theme) => {
    const dark = { name: 'Marino', color: '#1B1B3A' };
    expect(swatchesFor(theme, [...BRAND_SWATCHES, dark]).map(({ name }) => name)).not.toContain('Marino');
  });

});

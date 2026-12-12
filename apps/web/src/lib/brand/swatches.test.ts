import { describe, expect, it } from 'vitest';
import { BRAND_SWATCHES, swatchesFor } from './swatches';

describe('swatchesFor', () => {
  it('offers every color on the default theme', () => {
    expect(swatchesFor('ultravioleta').map(({ name }) => name)).toEqual(BRAND_SWATCHES.map(({ name }) => name));
  });

  it('leaves out a color that would not stand out from the page', () => {
    const dark = { name: 'Marino', color: '#1B1B3A' };
    expect(swatchesFor('ultravioleta', [...BRAND_SWATCHES, dark]).map(({ name }) => name)).not.toContain('Marino');
  });

});

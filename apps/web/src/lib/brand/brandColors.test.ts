import { describe, expect, it } from 'vitest';
import { brandCss, getBrandColors, ON_BRAND_DARK, ON_BRAND_LIGHT } from './brandColors';

describe('getBrandColors', () => {
  it.each(['#1d3fbf', '#9f1239', '#000000', '#4c1d95'])('puts light text on %s and darkens it on hover', (color) => {
    expect(getBrandColors(color)).toEqual({ brand: color, onBrand: ON_BRAND_LIGHT, hoverBase: 'black' });
  });

  it.each(['#b794f6', '#facc15', '#ffffff', '#38bdf8'])('puts dark text on %s and lightens it on hover', (color) => {
    expect(getBrandColors(color)).toEqual({ brand: color, onBrand: ON_BRAND_DARK, hoverBase: 'white' });
  });

  it.each([null, '', 'red', '#fff', '#12345g', '#123456;}body{display:none'])('keeps the theme color for %s', (value) => {
    expect(getBrandColors(value)).toBeNull();
    expect(brandCss(value)).toBeNull();
  });
});

describe('brandCss', () => {
  it('overrides the three brand tokens above the theme', () => {
    expect(brandCss('#9F1239')).toBe(
      `html[data-theme]{--brand:#9F1239;--on-brand:${ON_BRAND_LIGHT};--brand-hover-base:black}`,
    );
  });
});

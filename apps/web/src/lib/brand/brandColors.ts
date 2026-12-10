// The only color that changes per client is the brand. Its text color and hover direction are computed here
// (DESIGN.md, "La regla del texto sobre marca").
type BrandColors = { brand: string; onBrand: string; hoverBase: 'white' | 'black' };

const ON_BRAND_LIGHT = 'oklch(98.5% 0.003 260)';
const ON_BRAND_DARK = 'oklch(16% 0.012 260)';

// Relative luminance of both text colors: they are almost neutral, so it is their OKLCH lightness cubed.
const LIGHT_LUMINANCE = 0.985 ** 3;
const DARK_LUMINANCE = 0.16 ** 3;

// Same rule as the API. Anything else never reaches the stylesheet.
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const toLinear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => toLinear(parseInt(hex.slice(start, start + 2), 16)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const getBrandColors = (color: string | null): BrandColors | null => {
  if (!color || !HEX_COLOR.test(color)) return null;
  const base = luminance(color);
  const light = contrast(base, LIGHT_LUMINANCE) > contrast(base, DARK_LUMINANCE);
  return light
    ? { brand: color, onBrand: ON_BRAND_LIGHT, hoverBase: 'black' }
    : { brand: color, onBrand: ON_BRAND_DARK, hoverBase: 'white' };
};

// The derived tokens are declared on <html>, so the override has to live there too.
const brandCss = (color: string | null): string | null => {
  const colors = getBrandColors(color);
  if (!colors) return null;
  return `html[data-theme]{--brand:${colors.brand};--on-brand:${colors.onBrand};--brand-hover-base:${colors.hoverBase}}`;
};

export { brandCss, getBrandColors, ON_BRAND_DARK, ON_BRAND_LIGHT };
export type { BrandColors };

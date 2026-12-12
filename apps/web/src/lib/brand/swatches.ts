import { getBrandColors } from './brandColors';

// Brand colors she can pick on top of the theme. Each one is checked against the page of the active theme.
const BRAND_SWATCHES = [
  { name: 'Violeta', color: '#B793FF' },
  { name: 'Azul', color: '#175EE8' },
  { name: 'Carmín', color: '#D40237' },
  { name: 'Rosa', color: '#FB7CBD' },
  { name: 'Naranja', color: '#F98F3A' },
  { name: 'Cian', color: '#52CFF3' },
] as const;

type Swatch = { name: string; color: string };

// The card background a brand color sits on (--surface), and the theme's own brand, in OKLCH.
const THEME_SURFACES = {
  ultravioleta: {
    surface: { l: 0.205, c: 0.05, h: 285 },
    brand: 'oklch(74% 0.155 298)',
    onBrand: 'oklch(16% 0.012 260)',
    hoverBase: 'white',
  },
  carmin: {
    surface: { l: 0.19, c: 0.01, h: 20 },
    brand: 'oklch(55% 0.22 20)',
    onBrand: 'oklch(98.5% 0.003 260)',
    hoverBase: 'black',
  },
  tiza: {
    surface: { l: 0.165, c: 0.004, h: 250 },
    brand: 'oklch(93% 0.012 85)',
    onBrand: 'oklch(16% 0.012 260)',
    hoverBase: 'white',
  },
} as const;

type ThemeKey = keyof typeof THEME_SURFACES;

const MIN_CONTRAST = 3;

const toLinear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const hexLuminance = (hex: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => toLinear(parseInt(hex.slice(start, start + 2), 16)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

// OKLCH to linear sRGB (Björn Ottosson's matrices), then the usual relative luminance.
const oklchLuminance = ({ l, c, h }: { l: number; c: number; h: number }) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const red = 4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short;
  const green = -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short;
  const blue = -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return 0.2126 * clamp(red) + 0.7152 * clamp(green) + 0.0722 * clamp(blue);
};

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const swatchesFor = (theme: ThemeKey, palette: readonly Swatch[] = BRAND_SWATCHES): Swatch[] => {
  const page = oklchLuminance(THEME_SURFACES[theme].surface);
  return palette.filter(({ color }) => getBrandColors(color) && contrast(hexLuminance(color), page) >= MIN_CONTRAST);
};

export { BRAND_SWATCHES, swatchesFor, THEME_SURFACES };
export type { Swatch, ThemeKey };

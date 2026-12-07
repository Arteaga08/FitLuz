import { DISPLAY_FONT, TEXT_FONT } from './fonts';

// Design "A · Marcador". Sizes are written in the px of the mockup and converted to PDF points.
const px = (value: number): number => value * 0.75;

const COLORS = {
  paper: '#fdfdfc',
  ink: '#15191c',
  muted: '#55606a',
  rule: '#d5d9dd',
  tint: '#eef0f2',
  white: '#ffffff',
};

// No lineHeight here on purpose: inherited by the page number text, it makes react-pdf fail on long documents.
const page = {
  backgroundColor: COLORS.paper,
  color: COLORS.ink,
  fontFamily: TEXT_FONT,
  fontSize: px(13),
  paddingBottom: px(52),
};

const display = (size: number, weight: 600 | 700 = 700) => ({
  fontFamily: DISPLAY_FONT,
  fontWeight: weight,
  fontSize: px(size),
  lineHeight: 1.1,
});

const bold = { fontWeight: 600 } as const;

// Text on the practitioner's color: white or ink, whichever reads better.
const textOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.0594 ? COLORS.white : COLORS.ink;
};

export { COLORS, bold, display, page, px, textOn };

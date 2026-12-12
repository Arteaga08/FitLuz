import type { ThemeId } from '@app/shared';

// What the picker draws for each theme: page, ink, line, brand and corner. Same values as app/tokens.css.
type ThemePreview = { id: ThemeId; paper: string; ink: string; line: string; brand: string; corner: string };

const THEME_PREVIEWS: readonly ThemePreview[] = [
  { id: 'ultravioleta', paper: 'oklch(15% 0.035 285)', ink: 'oklch(96% 0.012 290)', line: 'oklch(37% 0.07 285)', brand: 'oklch(74% 0.155 298)', corner: '14px' },
  { id: 'carmin', paper: 'oklch(14% 0.008 20)', ink: 'oklch(96% 0.006 40)', line: 'oklch(35% 0.018 20)', brand: 'oklch(55% 0.22 20)', corner: '4px' },
  { id: 'tiza', paper: 'oklch(16.5% 0.004 250)', ink: 'oklch(95% 0.006 85)', line: 'oklch(37% 0.008 250)', brand: 'oklch(93% 0.012 85)', corner: '3px' },
];

export { THEME_PREVIEWS };
export type { ThemePreview };

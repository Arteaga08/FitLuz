'use client';

import type { ThemeId } from '@app/shared';
import { useEffect } from 'react';
import { getBrandColors } from '@/lib/brand/brandColors';
import { THEME_SURFACES } from '@/lib/brand/swatches';

const PROPS = ['--brand', '--on-brand', '--brand-hover-base'] as const;

// Shows the color she is choosing on the whole panel, on top of the theme she is choosing.
// Closing the dialog puts back what is saved.
const useBrandPreview = (color: string | null, themeId: ThemeId) => {
  useEffect(() => {
    const root = document.documentElement;
    const chosen = getBrandColors(color);
    const theme = THEME_SURFACES[themeId];
    const values = chosen
      ? [chosen.brand, chosen.onBrand, chosen.hoverBase]
      : [theme.brand, theme.onBrand, theme.hoverBase];
    PROPS.forEach((prop, index) => root.style.setProperty(prop, values[index]!));
    return () => PROPS.forEach((prop) => root.style.removeProperty(prop));
  }, [color, themeId]);
};

export { useBrandPreview };

'use client';

import type { ThemeId } from '@app/shared';
import { useEffect } from 'react';

// The shell marks the saved theme on an element (see OwnerShell). While she chooses, that mark shows her pick;
// closing the dialog puts back what is saved.
const useThemePreview = (theme: ThemeId) => {
  useEffect(() => {
    const marker = document.querySelector<HTMLElement>('[data-owner-theme]');
    if (!marker) return;
    const saved = marker.dataset.ownerTheme;
    marker.dataset.ownerTheme = theme;
    return () => {
      if (saved) marker.dataset.ownerTheme = saved;
    };
  }, [theme]);
};

export { useThemePreview };

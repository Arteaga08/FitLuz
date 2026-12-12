import type { ThemeId } from '@app/shared';

// The panel looks. The visual definition of each one lives in the web app.
const THEMES: readonly ThemeId[] = ['ultravioleta', 'carmin', 'tiza'];
const DEFAULT_THEME: ThemeId = 'ultravioleta';

export { DEFAULT_THEME, THEMES };

import { Font } from '@react-pdf/renderer';
import { join } from 'node:path';

// Bundled with the app (SIL OFL, see the folder): rendering never depends on the network.
// Two levels up works from src/pdf and from dist/pdf alike.
const FONT_DIR = join(__dirname, '..', '..', 'assets', 'fonts');
const TEXT_FONT = 'Barlow';
const DISPLAY_FONT = 'BarlowCondensed';
const LONG_WORD = 18;

const file = (name: string): string => join(FONT_DIR, name);

Font.register({
  family: TEXT_FONT,
  fonts: [
    { src: file('Barlow-Regular.ttf'), fontWeight: 400 },
    { src: file('Barlow-SemiBold.ttf'), fontWeight: 600 },
  ],
});
Font.register({
  family: DISPLAY_FONT,
  fonts: [
    { src: file('BarlowCondensed-SemiBold.ttf'), fontWeight: 600 },
    { src: file('BarlowCondensed-Bold.ttf'), fontWeight: 700 },
  ],
});

// The default hyphenation is English: Spanish words are kept whole, and only absurdly long ones are cut.
Font.registerHyphenationCallback((word) =>
  word.length > LONG_WORD ? (word.match(new RegExp(`.{1,${LONG_WORD}}`, 'g')) as string[]) : [word],
);

export { DISPLAY_FONT, TEXT_FONT };

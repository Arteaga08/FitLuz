// react-pdf cannot measure before drawing: widths are estimated from the average letter of the font.
// Sizes and widths are in the px of the theme.

type WordBox = { width: number; size: number; minSize: number; charWidth: number };

const NAME_SIZES = [54, 44, 36, 28, 22] as const;
// The name column of the patient header, and the tallest a name may be for page 1 to stay on one sheet.
const NAME_WIDTH = 418;
const NAME_HEIGHT = 121;
const NAME_CHAR_WIDTH = 0.4;
const NAME_LINE_HEIGHT = 1.1;

const longestWord = (text: string): number => Math.max(1, ...text.split(/\s+/).map((word) => word.length));

// For narrow columns: a long word first gets a smaller letter, and is only cut when that is not enough.
const fitWord = (text: string, { width, size, minSize, charWidth }: WordBox) => {
  const fitted = Math.floor((width / (longestWord(text) * charWidth)) * 10) / 10;
  const maxChars = Math.max(1, Math.floor(width / (minSize * charWidth)));
  return {
    size: Math.min(size, Math.max(minSize, fitted)),
    split: (word: string): string[] =>
      word.length > maxChars ? (word.match(new RegExp(`.{1,${maxChars}}`, 'g')) as string[]) : [word],
  };
};

const fitsHeader = (name: string, size: number): boolean => {
  const perLine = Math.floor(NAME_WIDTH / (size * NAME_CHAR_WIDTH));
  // Wrapped word by word, as the page does it.
  let lines = 1;
  let used = 0;
  for (const word of name.trim().split(/\s+/)) {
    if (used > 0 && used + 1 + word.length > perLine) {
      lines += 1;
      used = word.length;
    } else {
      used += (used > 0 ? 1 : 0) + word.length;
    }
  }
  return longestWord(name) <= perLine && lines * size * NAME_LINE_HEIGHT <= NAME_HEIGHT;
};

const fitName = (name: string): number => NAME_SIZES.find((size) => fitsHeader(name, size)) ?? (NAME_SIZES.at(-1) as number);

export { fitName, fitWord };

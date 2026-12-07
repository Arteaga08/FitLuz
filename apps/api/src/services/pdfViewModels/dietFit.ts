// Fits the weekly diet on one landscape letter sheet by sharing the height between rows and, when the
// text needs it, using a smaller letter. react-pdf cannot measure before drawing, so heights are estimated.

type Cell = { items: string[]; notes: string };
type FittedRows<Row> = { fontSize: number; rows: (Row & { minHeight: number })[] };

// All in PDF points except the font sizes and minHeight, which use the px of the theme.
const PT_PER_PX = 0.75;
const FONT_SIZES = [11.5, 10.5, 9.5] as const;
const ROOMY_ROW_PX = 124;
// Sheet height minus the band, the day header and the footer, with a little slack.
const ROWS_HEIGHT = 450;
const CELL_WIDTH = 85;
const CELL_PADDING = 13;
const ITEM_GAP = 3.75;
const LINE_HEIGHT = 1.2;
const CHAR_WIDTH = 0.47;
const NOTES_CHARS_PER_LINE = 135;
const NOTES_LINE = 11.7;
const NOTES_MARGIN = 10.5;

const textHeight = (text: string, size: number): number =>
  Math.ceil(text.length / Math.floor(CELL_WIDTH / (size * CHAR_WIDTH))) * size * LINE_HEIGHT;

const cellHeight = ({ items, notes }: Cell, size: number): number =>
  items.reduce((total, item) => total + textHeight(item, size) + ITEM_GAP, 0) + (notes ? textHeight(notes, size) : 0);

// A row is as tall as its tallest day, and never shorter than its two-line label.
const rowHeight = (cells: Cell[], size: number): number =>
  Math.max(40, ...cells.map((cell) => cellHeight(cell, size) + CELL_PADDING));

const notesHeight = (notes: string): number =>
  notes ? NOTES_MARGIN + Math.ceil(notes.length / NOTES_CHARS_PER_LINE) * NOTES_LINE : 0;

const fitRows = <Row extends { cells: Cell[] }>(rows: Row[], notes: string): FittedRows<Row> => {
  const available = ROWS_HEIGHT - notesHeight(notes);
  for (const fontSize of FONT_SIZES) {
    const heights = rows.map((row) => rowHeight(row.cells, fontSize * PT_PER_PX));
    const spare = available - heights.reduce((total, height) => total + height, 0);
    if (spare < 0) continue;
    const share = spare / Math.max(1, rows.length);
    return {
      fontSize,
      rows: rows.map((row, index) => ({
        ...row,
        minHeight: Math.min(ROOMY_ROW_PX, Math.floor(((heights[index] as number) + share) / PT_PER_PX)),
      })),
    };
  }
  // Too much for one sheet at a readable size: normal letter, as many sheets as it takes.
  return { fontSize: FONT_SIZES[0], rows: rows.map((row) => ({ ...row, minHeight: ROOMY_ROW_PX })) };
};

export { fitRows };

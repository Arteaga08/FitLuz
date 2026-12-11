// Fits the weekly diet on one landscape letter sheet by sharing the height between the days and, when the
// text needs it, using a smaller letter. react-pdf cannot measure before drawing, so heights are estimated.

type Cell = { items: string[]; notes: string };
type FittedRows<Row> = { fontSize: number; rows: (Row & { minHeight: number })[] };

// All in PDF points except the font sizes and minHeight, which use the px of the theme.
const PT_PER_PX = 0.75;
const FONT_SIZES = [11.5, 10.5, 9.5] as const;
const ROOMY_ROW_PX = 124;
// Sheet height minus the band, the day header and the footer, with a little slack.
const ROWS_HEIGHT = 450;
// Sheet width left for the meal columns, after the margins and the day column.
const MEALS_WIDTH = 669;
const CELL_SIDES = 10.5;
const CELL_PADDING = 13;
const ITEM_GAP = 3.75;
const LINE_HEIGHT = 1.2;
const CHAR_WIDTH = 0.47;
const NOTES_CHARS_PER_LINE = 135;
const NOTES_LINE = 11.7;
const NOTES_MARGIN = 10.5;

// The meal columns share the width equally.
const cellWidth = (columns: number): number => MEALS_WIDTH / Math.max(1, columns) - CELL_SIDES;

const textHeight = (text: string, size: number, width: number): number =>
  Math.ceil(text.length / Math.floor(width / (size * CHAR_WIDTH))) * size * LINE_HEIGHT;

const cellHeight = ({ items, notes }: Cell, size: number, width: number): number =>
  items.reduce((total, item) => total + textHeight(item, size, width) + ITEM_GAP, 0) +
  (notes ? textHeight(notes, size, width) : 0);

// A row is as tall as its tallest meal, and never shorter than a two-line day label.
const rowHeight = (cells: Cell[], size: number): number =>
  Math.max(40, ...cells.map((cell) => cellHeight(cell, size, cellWidth(cells.length)) + CELL_PADDING));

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

export { cellWidth, fitRows };

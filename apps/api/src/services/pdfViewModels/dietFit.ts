// Fits the weekly diet on one landscape letter sheet by sharing the height between the days and, when the
// text needs it, using a smaller letter. react-pdf cannot measure before drawing, so heights are estimated.

type Cell = { dish?: string; items: string[]; notes: string };
type FittedRows<Row> = { fontSize: number; rows: (Row & { minHeight: number })[] };

// All in PDF points except the font sizes and minHeight, which use the px of the theme.
const PT_PER_PX = 0.75;
const FONT_SIZES = [11.5, 10.5, 9.5, 8.5] as const;
const ROOMY_ROW_PX = 124;
// Sheet height minus the band, the meal titles and the footer, with a little slack.
const ROWS_HEIGHT = 495;
// Sheet width left for the meal columns, after the margins and the day column.
const MEALS_WIDTH = 682;
// A column with little or nothing to say still has to hold its title.
const MIN_COLUMN = 76;
const SHORT_LINE = 20;
const CELL_SIDES = 9;
const CELL_PADDING = 8;
const ITEM_GAP = 1;
const LINE_HEIGHT = 1.2;
const CHAR_WIDTH = 0.47;
const DISH_CHAR_WIDTH = 0.5;
const NOTES_CHARS_PER_LINE = 135;
const NOTES_LINE = 11.7;
const NOTES_MARGIN = 10.5;

// How much a cell has to say; every line takes room even when it is short.
const weightOf = ({ dish, items, notes }: Cell): number =>
  [dish ?? '', ...items, notes].filter(Boolean).reduce((total, line) => total + Math.max(SHORT_LINE, line.length), 0);

// The meals with more text get wider columns, so the week is shorter.
const columnWidths = (rows: readonly { cells: Cell[] }[]): number[] => {
  const columns = rows[0]?.cells.length ?? 0;
  if (columns === 0) return [];
  const weights = Array.from({ length: columns }, (_, index) => Math.max(...rows.map((row) => weightOf(row.cells[index] as Cell))));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const base = Math.min(MIN_COLUMN, MEALS_WIDTH / columns);
  const spare = MEALS_WIDTH - base * columns;
  return weights.map((weight) => base + spare * (total ? weight / total : 1 / columns));
};

const textHeight = (text: string, size: number, width: number, charWidth = CHAR_WIDTH): number =>
  Math.ceil(text.length / Math.max(1, Math.floor(width / (size * charWidth)))) * size * LINE_HEIGHT;

const cellHeight = ({ dish, items, notes }: Cell, size: number, width: number): number =>
  (dish ? textHeight(dish, size, width, DISH_CHAR_WIDTH) : 0) +
  items.reduce((total, item) => total + textHeight(item, size, width) + ITEM_GAP, 0) +
  (notes ? textHeight(notes, size, width) : 0);

// A row is as tall as its tallest meal, and never shorter than a two-line day label.
const rowHeight = (cells: Cell[], size: number, widths: number[]): number =>
  Math.max(28, ...cells.map((cell, index) => cellHeight(cell, size, (widths[index] as number) - CELL_SIDES) + CELL_PADDING));

const notesHeight = (notes: string): number =>
  notes ? NOTES_MARGIN + Math.ceil(notes.length / NOTES_CHARS_PER_LINE) * NOTES_LINE : 0;

const fitRows = <Row extends { cells: Cell[] }>(rows: Row[], notes: string, widths: number[]): FittedRows<Row> => {
  const available = ROWS_HEIGHT - notesHeight(notes);
  for (const fontSize of FONT_SIZES) {
    const heights = rows.map((row) => rowHeight(row.cells, fontSize * PT_PER_PX, widths));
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

export { CELL_SIDES, columnWidths, fitRows };

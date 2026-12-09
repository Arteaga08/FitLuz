// Fits the weekly routine on one landscape letter sheet by tightening the exercises step by step.
// react-pdf cannot measure before drawing, so heights are estimated.

type Exercise = { name: string; equipment: string; volume: string; detail: string; notes: string };
type Day = { title: string; exercises: Exercise[] };
type Change = { when: string; summary: string };
// `scale` multiplies the letter, `padding` is in the px of the theme, and a compact exercise
// writes its equipment on the same line as the sets.
type RoutineLayout = { scale: number; padding: number; compact: boolean };

// All in PDF points unless said otherwise.
const PT_PER_PX = 0.75;
const LAYOUTS: readonly RoutineLayout[] = [
  { scale: 1, padding: 8, compact: false },
  { scale: 0.9, padding: 5, compact: false },
  { scale: 0.9, padding: 3, compact: true },
  { scale: 0.82, padding: 3, compact: true },
];
// Sheet height minus the band and the footer, with a little slack.
const GRID_HEIGHT = 476;
const GRID_WIDTH = 720;
const REST_WIDTH = 54;
const CELL_PADDING = 9;
const CHAR_WIDTH = 0.47;
const LINE_HEIGHT = 1.2;
const DISPLAY_LINE_HEIGHT = 1.1;
// Font sizes of the exercise, in theme px.
const NAME_PX = 13;
const TEXT_PX = 11.5;
const VOLUME_PX = 20;
const CHANGES_CHARS_PER_LINE = 140;
const CHANGES_LINE = 11.7;
const CHANGES_SPACE = 34;

const linesOf = (text: string, size: number, width: number): number =>
  Math.ceil(text.length / Math.floor(width / (size * CHAR_WIDTH)));

const exerciseHeight = (exercise: Exercise, width: number, { scale, padding, compact }: RoutineLayout): number => {
  const block = (text: string, px: number): number => {
    const size = px * PT_PER_PX * scale;
    return linesOf(text, size, width) * size * LINE_HEIGHT;
  };
  // Mixed sets can wrap over several lines.
  const volumeSize = VOLUME_PX * PT_PER_PX * scale;
  const volume = linesOf(exercise.volume, volumeSize, width) * volumeSize * DISPLAY_LINE_HEIGHT;
  return (
    block(exercise.name, NAME_PX) +
    (compact ? 0 : block(exercise.equipment, TEXT_PX)) +
    volume +
    (exercise.detail ? block(exercise.detail, TEXT_PX) : 0) +
    (exercise.notes ? block(exercise.notes, TEXT_PX) : 0) +
    padding * 2 * PT_PER_PX +
    0.75
  );
};

// Rest days are narrow, so training columns share what is left.
const columnWidth = (days: Day[]): number => {
  const training = days.filter((day) => day.exercises.length > 0).length;
  if (training === 0) return GRID_WIDTH / days.length - CELL_PADDING;
  return (GRID_WIDTH - REST_WIDTH * (days.length - training)) / training - CELL_PADDING;
};

// The day header grows when a session title needs more than one line.
const headerHeight = (days: Day[], width: number): number => {
  const size = 12 * PT_PER_PX;
  const titleLines = Math.max(1, ...days.filter((day) => day.exercises.length > 0).map((day) => linesOf(day.title, size, width)));
  return 36 + (titleLines - 1) * size * LINE_HEIGHT;
};

const changesHeight = (changes: Change[]): number =>
  changes.length === 0
    ? 0
    : CHANGES_SPACE +
      changes.reduce((total, { when, summary }) => total + Math.ceil((when.length + summary.length + 2) / CHANGES_CHARS_PER_LINE), 0) *
        CHANGES_LINE;

const fitRoutine = (days: Day[], changes: Change[]): RoutineLayout => {
  const width = columnWidth(days);
  const available = GRID_HEIGHT - headerHeight(days, width) - changesHeight(changes);
  const rowCount = Math.max(0, ...days.map((day) => day.exercises.length));
  const fits = (layout: RoutineLayout): boolean => {
    let used = 0;
    for (let row = 0; row < rowCount; row += 1) {
      const exercises = days.flatMap((day) => day.exercises[row] ?? []);
      used += Math.max(...exercises.map((exercise) => exerciseHeight(exercise, width, layout)));
    }
    return used <= available;
  };
  // Too much for one sheet at a readable size: normal layout, as many sheets as it takes.
  return LAYOUTS.find(fits) ?? (LAYOUTS[0] as RoutineLayout);
};

export { fitRoutine };
export type { RoutineLayout };

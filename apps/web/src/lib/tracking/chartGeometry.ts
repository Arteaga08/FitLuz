import type { SeriesPoint } from '@app/shared';

// Where each point of the line goes, in the units of the drawing.
const PAD = { top: 28, bottom: 30, side: 28 };
const MAX_VALUE_LABELS = 7;
// Closer than this, two labels would run into each other.
const VALUE_ROOM = { x: 40, y: 16 };
const DATE_ROOM = 54;

type Size = { width: number; height: number };
type ChartPoint = SeriesPoint & { x: number; y: number; showValue: boolean; showDate: boolean };

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** `series` oldest first, as the API sends it. */
const chartGeometry = (series: readonly SeriesPoint[], { width, height }: Size) => {
  const values = series.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const first = dayNumber(series[0]?.date ?? '2000-01-01');
  const days = dayNumber(series.at(-1)?.date ?? '2000-01-01') - first;
  const plot = { width: width - PAD.side * 2, height: height - PAD.top - PAD.bottom };

  const last = series.length - 1;
  const points: ChartPoint[] = series.map((point) => ({
    ...point,
    x: PAD.side + (days ? ((dayNumber(point.date) - first) / days) * plot.width : plot.width / 2),
    y: PAD.top + (max === min ? plot.height / 2 : ((max - point.value) / (max - min)) * plot.height),
    showValue: false,
    showDate: false,
  }));

  // In order of importance. Many points: only these four carry their number.
  const marked = [last, 0, values.indexOf(max), values.indexOf(min)];
  const wanted = series.length > MAX_VALUE_LABELS ? marked : [...marked, ...series.keys()];
  for (const index of wanted) {
    const point = points[index];
    // The first may also be the highest: it is looked at once.
    if (!point || point.showValue) continue;
    point.showValue = !points.some(
      (other) => other.showValue && Math.abs(other.x - point.x) < VALUE_ROOM.x && Math.abs(other.y - point.y) < VALUE_ROOM.y,
    );
  }

  // Counted from the newest, which always shows.
  let taken = Infinity;
  for (let index = last; index >= 0; index -= 1) {
    const point = points[index]!;
    point.showDate = taken - point.x >= DATE_ROOM;
    if (point.showDate) taken = point.x;
  }

  return { points, guides: [0, 0.5, 1].map((part) => PAD.top + plot.height * part) };
};

export { chartGeometry };
export type { ChartPoint };

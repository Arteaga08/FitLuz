import type { WorkoutLogDto } from '@app/shared';
import { FlagCheckeredIcon } from '@/components/icons/glyphs/FlagCheckeredIcon';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { formatTime } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { formatWeight, type WeightUnit } from '@/lib/workout/weightUnit';

const text = messages.workout.summary;

type Stat = { label: string; value: string };

type DoneLog = Pick<WorkoutLogDto, 'summary' | 'startedAt' | 'finishedAt'>;

const statsOf = ({ summary, startedAt, finishedAt }: DoneLog, unit: WeightUnit): Stat[] => {
  const { setCount, volumeKg, timeMinutes, volumeDiffKg, progressedCount, durationMinutes, exercises } = summary;
  const diff = volumeDiffKg === null ? '—' : `${volumeDiffKg >= 0 ? '+' : '−'}${formatWeight(Math.abs(volumeDiffKg), unit)}`;
  return [
    { label: text.started, value: startedAt ? formatTime(startedAt) : '—' },
    { label: text.finished, value: finishedAt ? formatTime(finishedAt) : '—' },
    { label: text.duration, value: durationMinutes === null ? '—' : `${durationMinutes} ${text.minutes}` },
    { label: text.sets, value: String(setCount) },
    // Time exercises add no weight: their minutes are shown apart, and the weight only when there was some.
    ...(volumeKg > 0 || timeMinutes === 0 ? [{ label: text.volume, value: formatWeight(volumeKg, unit) }] : []),
    ...(timeMinutes > 0 ? [{ label: text.time, value: `${timeMinutes.toLocaleString('es-MX')} ${text.minutes}` }] : []),
    ...(volumeKg > 0 || timeMinutes === 0 ? [{ label: text.versus, value: diff }] : []),
    { label: text.progressed, value: text.of(progressedCount, exercises.length) },
  ];
};

type SessionDoneDialogProps = { log: DoneLog | null; open: boolean; unit: WeightUnit; onClose: () => void };

// Start and end are the first and last ✓, set by the server: nobody types them.
const SessionDoneDialog = ({ log, open, unit, onClose }: SessionDoneDialogProps) => (
  <Dialog open={open && log !== null} onClose={onClose} title={text.title}>
    {log && (
      <div className="flex flex-col gap-4">
        <FlagCheckeredIcon weight="bold" size={32} aria-hidden="true" className="text-success" />
        <dl className="grid grid-cols-2 gap-3">
          {statsOf(log, unit).map((stat) => (
            <div key={stat.label} className="rounded-control bg-raised px-3 py-2.5">
              <dt className="text-[0.8125rem] text-muted">{stat.label}</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <Button data-autofocus onClick={onClose} className="w-full">
          {text.close}
        </Button>
      </div>
    )}
  </Dialog>
);

export { SessionDoneDialog };

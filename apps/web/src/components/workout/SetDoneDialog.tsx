import type { ExerciseProgress, PreviousSet } from '@app/shared';
import { ConfettiIcon, EqualsIcon, FlagCheckeredIcon, PlusIcon, TrendDownIcon, TrendUpIcon, WhatsappLogoIcon } from '@phosphor-icons/react/ssr';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { formatDuration } from '@/lib/library/duration';
import { messages } from '@/lib/messages/es-MX';
import { exerciseOutcome, setChangeView, type SetChangeView } from '@/lib/workout/outcome';
import { formatWeight, type WeightUnit } from '@/lib/workout/weightUnit';
import { setLabels, type ExerciseDraft, type SetDraft } from '@/lib/workout/sessionDraft';
import { videoUrl } from '@/lib/workout/workoutWhatsApp';

const text = messages.workout.setDone;

const CHANGE_ICONS = { up: TrendUpIcon, same: EqualsIcon, down: TrendDownIcon, extra: PlusIcon, none: null } as const;
const CHANGE_CLASSES = { up: 'text-success', down: 'text-warning', same: '', extra: '', none: 'text-muted' } as const;

const measures = ({ reps, weightKg, durationSeconds, rir }: PreviousSet, unit: WeightUnit): string => {
  const main = [reps, weightKg === undefined ? undefined : formatWeight(weightKg, unit), durationSeconds === undefined ? undefined : formatDuration(durationSeconds)]
    .filter((part) => part !== undefined)
    .join(' × ');
  return rir === undefined ? main : `${main} · ${text.rir(rir)}`;
};

const today = (set: SetDraft): PreviousSet => ({
  ...(set.reps === '' ? {} : { reps: Number(set.reps) }),
  ...(set.weightKg === '' ? {} : { weightKg: Number(set.weightKg) }),
  ...(set.measure === 'time' && set.durationSeconds !== null ? { durationSeconds: set.durationSeconds } : {}),
  ...(set.rir === '' ? {} : { rir: Number(set.rir) }),
});

const ChangeCell = ({ view }: { view: SetChangeView }) => {
  const Icon = CHANGE_ICONS[view.tone];
  return (
    <td className={`whitespace-nowrap font-semibold ${CHANGE_CLASSES[view.tone]}`}>
      {Icon && <Icon weight="bold" size={14} aria-hidden="true" className="mr-1 inline" />}
      {view.label}
    </td>
  );
};

type SetDoneDialogProps = {
  exercise: ExerciseDraft | null;
  progress: ExerciseProgress | undefined;
  /** The day she trained (YYYY-MM-DD), for the message of the video. */
  day: string;
  /** The patient can send the video to her nutritionist; the owner has nobody to send it to. */
  video?: boolean;
  /** The unit she trains with: the weights are kept in kilos. */
  unit: WeightUnit;
  onClose: () => void;
};

// Opens by itself when the last set of an exercise is ticked and the server has answered how it went.
const SetDoneDialog = ({ exercise, progress, day, video = true, unit, onClose }: SetDoneDialogProps) => {
  const outcome = exerciseOutcome(progress?.result ?? null);
  const labels = exercise ? setLabels(exercise) : [];
  const rows = (exercise?.sets ?? []).flatMap((set, index) => {
    const entry = progress?.sets.find((item) => item.setId === set.id);
    return entry && entry.change !== null ? [{ label: labels[index] ?? '', set, entry }] : [];
  });

  return (
    <Dialog open={exercise !== null} onClose={onClose} title={text.title} narrow={false}>
      {exercise && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            {outcome.kind === 'progressed' ? (
              <ConfettiIcon weight="bold" size={32} aria-hidden="true" className="shrink-0 text-success" />
            ) : (
              <FlagCheckeredIcon weight="bold" size={32} aria-hidden="true" className="shrink-0 text-success" />
            )}
            <p>
              <span className="font-semibold">{exercise.name}.</span> {outcome.headline}
            </p>
          </div>
          {rows.length > 0 && (
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1.5 font-normal">{text.versus.set}</th>
                  <th className="font-normal">{text.versus.before}</th>
                  <th className="font-normal">{text.versus.today}</th>
                  <th className="font-normal">{text.versus.change}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ label, set, entry }) => (
                  <tr key={entry.setId}>
                    <td className="py-1.5">{label}</td>
                    <td className="text-muted">{entry.previous ? measures(entry.previous, unit) : '—'}</td>
                    <td>{measures(today(set), unit)}</td>
                    <ChangeCell view={setChangeView(entry.change)} />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="flex flex-col gap-2">
            {video && (
              <a href={videoUrl(exercise.name, day)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'w-full')}>
                <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />
                {text.video}
              </a>
            )}
            <Button data-autofocus onClick={onClose} className="w-full">
              {text.next}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};

export { SetDoneDialog };

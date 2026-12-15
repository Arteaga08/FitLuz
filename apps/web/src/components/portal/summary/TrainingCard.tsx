import type { PortalTraining } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';
import { useWeightUnit } from '@/components/workout/useWeightUnit';
import { encouragement } from '@/lib/workout/encouragement';
import { formatWeight } from '@/lib/workout/weightUnit';
import { DataList } from './DataList';

const text = messages.summary;
const numbers = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });

const TrainingCard = ({ training }: { training: PortalTraining }) => {
  const { workouts, exercisesCompared, exercisesProgressed, volumeKg, timeMinutes } = training;
  const { unit } = useWeightUnit();
  const note = encouragement(training);
  const rows = [
    { label: text.workouts, value: String(workouts) },
    ...(exercisesCompared > 0 ? [{ label: text.progressed, value: text.progressedOf(exercisesProgressed, exercisesCompared) }] : []),
    ...(volumeKg > 0 ? [{ label: text.volume, value: formatWeight(volumeKg, unit) }] : []),
    // The minutes of the timed exercises only show when there are some.
    ...(timeMinutes > 0 ? [{ label: text.minutes, value: `${numbers.format(timeMinutes)} min` }] : []),
  ];

  return (
    <section className="flex flex-col gap-3 rounded-panel bg-surface p-[18px]">
      <div>
        <h2 className="font-display text-lg font-semibold">{text.training}</h2>
        <p className="text-[0.8125rem] text-muted">{text.trainingRange}</p>
      </div>
      <DataList rows={rows} />
      {note && <p className="rounded-control bg-raised px-3 py-2.5 text-[0.9375rem]">{note}</p>}
    </section>
  );
};

export { TrainingCard };

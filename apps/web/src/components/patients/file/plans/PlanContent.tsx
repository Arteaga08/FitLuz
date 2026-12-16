import type { DietContent, DietMeal, RoutineContent, RoutineExercise, Weekday } from '@app/shared';
import { CaretDownIcon } from '@/components/icons/glyphs/CaretDownIcon';
import type { ReactNode } from 'react';
import { dayName } from '@/components/plans/DayPicker';
import { formatDuration } from '@/lib/library/duration';
import { messages } from '@/lib/messages/es-MX';

const text = messages.plans.viewer;
const muted = 'text-[0.8125rem] text-muted';
const line = 'flex items-baseline justify-between gap-3 py-1';

const ExerciseText = ({ exercise }: { exercise: RoutineExercise }) => (
  <div className="py-3">
    <h4 className="font-semibold break-words">{exercise.nameSnapshot}</h4>
    {exercise.series.map((set, index) => (
      <p key={index} className={line}>
        <span>{text.set(index + 1, messages.routineEditor.setTypes[set.type])}</span>
        <span className="text-right font-semibold">
          {exercise.measure === 'time'
            ? set.durationSeconds === null
              ? ''
              : formatDuration(set.durationSeconds)
            : [set.reps && text.reps(set.reps), set.load].filter(Boolean).join(' · ')}
        </span>
      </p>
    ))}
    {exercise.rest !== null && <p className={muted}>{text.rest(exercise.rest)}</p>}
    {exercise.notes && <p className={`${muted} break-words`}>{exercise.notes}</p>}
  </div>
);

const MealText = ({ meal }: { meal: DietMeal }) => (
  <div className="py-3">
    <h4 className="font-semibold break-words">{meal.name}</h4>
    {meal.dish && <p className="font-semibold break-words">{meal.dish}</p>}
    {meal.items.map((item, index) => (
      <p key={index} className={line}>
        <span className="min-w-0 break-words">{item.foodName}</span>
        <span className="text-right text-muted">{item.portion}</span>
      </p>
    ))}
    {meal.notes && <p className={`${muted} break-words`}>{meal.notes}</p>}
  </div>
);

type DayGroupProps = { day: Weekday; title?: string; open: boolean; children: ReactNode };

const DayGroup = ({ day, title, open, children }: DayGroupProps) => (
  <details open={open} className="group">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1">{title ? `${dayName(day)} · ${title}` : dayName(day)}</span>
      <CaretDownIcon weight="bold" size={18} aria-hidden="true" className="text-muted group-open:rotate-180" />
    </summary>
    <div className="divide-y divide-border">{children}</div>
  </details>
);

const RoutineText = ({ routine }: { routine: RoutineContent }) =>
  routine.baseWeek.length ? (
    <div className="divide-y divide-border">
      {routine.baseWeek.map((day, position) => (
        <DayGroup key={day.weekday} day={day.weekday} title={day.title} open={position === 0}>
          {day.exercises.map((exercise, index) => (
            <ExerciseText key={index} exercise={exercise} />
          ))}
        </DayGroup>
      ))}
    </div>
  ) : (
    <p className={`${muted} py-3 text-center`}>{text.noRoutine}</p>
  );

const DietText = ({ diet }: { diet: DietContent }) => (
  <>
    {diet.days.length ? (
      <div className="divide-y divide-border">
        {diet.days.map((day, position) => (
          <DayGroup key={day.weekday} day={day.weekday} open={position === 0}>
            {day.meals.map((meal, index) => (
              <MealText key={index} meal={meal} />
            ))}
          </DayGroup>
        ))}
      </div>
    ) : (
      <p className={`${muted} py-3 text-center`}>{text.noDiet}</p>
    )}
    {diet.notes && <p className="break-words whitespace-pre-line text-muted">{diet.notes}</p>}
  </>
);

export { DietText, RoutineText };

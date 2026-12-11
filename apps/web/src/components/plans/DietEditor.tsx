'use client';

import type { Weekday } from '@app/shared';
import { useEffect, useRef, useState } from 'react';
import { TextArea } from '@/components/ui/TextArea';
import { DIET_NOTES_MAX, MAX_MEALS_PER_DAY } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { dietReducer, type DietAction, type DietDraft } from '@/lib/plans/dietDraft';
import type { DietProblem } from '@/lib/plans/dietProblem';
import { WEEKDAYS } from '@/lib/plans/weekdays';
import { DayHeader } from './DayHeader';
import { DayPicker } from './DayPicker';
import { MealBlock } from './MealBlock';
import { WideButton } from './WideButton';

type DietEditorProps = {
  value: DietDraft;
  onChange: (value: DietDraft) => void;
  /** What stopped the save: its day is shown and its field takes the focus. */
  problem: DietProblem | null;
};

const text = messages.dietEditor;
const hasMeals = (value: DietDraft, day: Weekday) => Boolean(value.days[day]?.meals.length);

const DietEditor = ({ value, onChange, problem }: DietEditorProps) => {
  const [day, setDay] = useState<Weekday>(() => problem?.day ?? WEEKDAYS.find((item) => hasMeals(value, item)) ?? 'mon');
  const [seen, setSeen] = useState(problem);
  const root = useRef<HTMLDivElement>(null);
  const dispatch = (action: DietAction) => onChange(dietReducer(value, action));
  const meals = value.days[day]?.meals ?? [];
  const full = meals.length >= MAX_MEALS_PER_DAY;

  if (problem !== seen) {
    setSeen(problem);
    if (problem) setDay(problem.day);
  }

  useEffect(() => {
    if (problem) root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [problem]);

  return (
    <div ref={root} className="flex flex-col gap-4">
      <DayPicker value={day} filled={WEEKDAYS.filter((item) => hasMeals(value, item))} onChange={setDay} />
      <DayHeader day={day} onClear={value.days[day] ? () => dispatch({ day, type: 'clearDay' }) : undefined} />
      {meals.length ? (
        <ul className="divide-y divide-border">
          {meals.map((meal, index) => (
            <MealBlock
              // The day is part of the key, so an open list does not follow to another day.
              key={`${day}-${index}`}
              day={day}
              index={index}
              meal={meal}
              problem={problem?.day === day && problem.meal === index ? problem : undefined}
              dispatch={dispatch}
            />
          ))}
        </ul>
      ) : (
        <p className="py-3 text-center text-[0.8125rem] text-muted">{text.noMeals}</p>
      )}
      <WideButton outlined disabled={full} onClick={() => dispatch({ day, type: 'addMeal' })}>
        {text.addMeal}
      </WideButton>
      {full && <p className="text-center text-[0.8125rem] text-muted">{text.maxMeals(MAX_MEALS_PER_DAY)}</p>}
      <TextArea
        label={text.notes}
        maxLength={DIET_NOTES_MAX}
        value={value.notes}
        onChange={(event) => dispatch({ type: 'setNotes', notes: event.target.value })}
      />
    </div>
  );
};

export { DietEditor };

'use client';

import type { PortalWeekDto } from '@app/shared';
import { BarbellIcon, MoonIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadError } from '@/components/patients/LoadError';
import { WorkoutSession } from '@/components/workout/WorkoutSession';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { ChooseSessionDialog } from './ChooseSessionDialog';

const text = messages.today;

const Notice = ({ icon: Icon, title, children }: { icon: typeof MoonIcon; title: string; children: string }) => (
  <>
    <h1 className="mb-4 font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{text.title}</h1>
    <div className="flex flex-col items-center gap-2.5 rounded-panel bg-surface px-5 py-12 text-center">
      <Icon weight="bold" size={32} aria-hidden="true" className="text-brand-strong" />
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="max-w-[40ch] text-muted">{children}</p>
    </div>
  </>
);

// The week and the log of today load apart: the log of a day is asked for by the date the server says is today.
const TodayDay = ({ week }: { week: PortalWeekDto }) => {
  const [reloads, setReloads] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  // A session picked over one that already has ticks: it waits for her to confirm.
  const [replacing, setReplacing] = useState<string | null>(null);
  const log = useResource(`portal-log-${week.today}-${reloads}`, () => portalApi.workoutLog(week.today));

  if (log.error) return <LoadError message={log.error} onRetry={log.retry} />;
  if (log.data === undefined) return <PageSkeleton />;

  const saved = log.data;
  const withSession = week.week.days.filter((day) => day.session !== null);
  const todays = withSession.find((day) => day.date === week.today);
  // What she picked wins; then what she already logged today; then what the plan says for today.
  const sessionDay = chosen ?? saved?.sessionDay ?? todays?.date ?? null;

  // One log per day: another session over one with ticks replaces it, so she is asked first.
  const hasTicks = saved?.exercises.some((exercise) => exercise.sets.some((set) => set.done)) ?? false;
  const choose = (date: string) => {
    setChoosing(false);
    if (date === sessionDay) return;
    if (hasTicks) setReplacing(date);
    else setChosen(date);
  };
  const chooser = (
    <>
      <ChooseSessionDialog open={choosing} days={withSession} today={week.today} onChoose={choose} onClose={() => setChoosing(false)} />
      <ConfirmDialog
        open={replacing !== null}
        title={text.replace.title}
        text={text.replace.text}
        confirm={text.replace.confirm}
        dismiss={text.replace.dismiss}
        busyText={text.replace.confirm}
        busy={false}
        error=""
        onConfirm={() => {
          setChosen(replacing);
          setReplacing(null);
        }}
        onClose={() => setReplacing(null)}
      />
    </>
  );

  if (sessionDay === null) {
    return (
      <>
        <Notice icon={MoonIcon} title={text.rest.title}>
          {text.rest.text}
        </Notice>
        {withSession.length > 0 && (
          <Button className="mt-3 w-full" onClick={() => setChoosing(true)}>
            {text.rest.choose}
          </Button>
        )}
        {chooser}
      </>
    );
  }

  const day = week.week.days.find((item) => item.date === sessionDay);
  const sameSession = saved !== null && saved.sessionDay === sessionDay;

  return (
    <>
      <WorkoutSession
        // Another session or a reload starts the screen over.
        key={`${sessionDay}-${reloads}`}
        date={week.today}
        sessionDay={sessionDay}
        session={day?.session ?? null}
        log={sameSession ? saved : null}
        version={saved?.version ?? 0}
        onChangeSession={withSession.length > 1 ? () => setChoosing(true) : undefined}
        onReload={() => {
          setChosen(null);
          setReloads((value) => value + 1);
        }}
      />
      {chooser}
    </>
  );
};

const TodayPage = () => {
  const week = useResource('portal-week', portalApi.week);

  if (week.error) return <LoadError message={week.error} onRetry={week.retry} />;
  if (week.data === undefined) return <PageSkeleton />;
  if (week.data === null) {
    return (
      <Notice icon={BarbellIcon} title={text.noPlan.title}>
        {text.noPlan.text}
      </Notice>
    );
  }
  return <TodayDay week={week.data} />;
};

export { TodayPage };

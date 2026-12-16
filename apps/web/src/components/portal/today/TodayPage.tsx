'use client';

import type { PortalWeekDto } from '@app/shared';
import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { MoonIcon } from '@/components/icons/glyphs/MoonIcon';
import { useState } from 'react';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/patients/LoadError';
import { WorkoutSession } from '@/components/workout/WorkoutSession';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { ChooseSessionDialog } from './ChooseSessionDialog';
import { TodaySessions } from './TodaySessions';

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

// The week and the logs of today load apart: the logs are asked for by the date the server says is today.
const TodayDay = ({ week }: { week: PortalWeekDto }) => {
  const [reloads, setReloads] = useState(0);
  // The session open now, by the day of the plan it belongs to.
  const [open, setOpen] = useState<string | null>(null);
  // She came back to the list: with one card it would otherwise open by itself.
  const [listing, setListing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const logs = useResource(`portal-logs-${week.today}-${reloads}`, () => portalApi.workoutLogs(week.today, week.today));

  if (logs.error) return <LoadError message={logs.error} onRetry={logs.retry} />;
  if (logs.data === undefined) return <PageSkeleton />;

  const withSession = week.week.days.filter((day) => day.session !== null);
  const todays = withSession.find((day) => day.date === week.today);
  // In the order they were started (the server answers newest first), then the planned one nobody started.
  const started = [...logs.data].reverse().map((log) => ({ sessionDay: log.sessionDay, log }));
  const cards = [...started, ...(todays && !started.some((card) => card.sessionDay === todays.date) ? [{ sessionDay: todays.date, log: null }] : [])];
  const taken = new Set([...cards.map((card) => card.sessionDay), ...(open ? [open] : [])]);
  const remaining = withSession.filter((day) => !taken.has(day.date));

  const openDay = open ?? (cards.length === 1 && !listing ? cards[0]!.sessionDay : null);
  const choose = (date: string) => {
    setChoosing(false);
    setOpen(date);
  };
  const chooser = (
    <ChooseSessionDialog open={choosing} days={remaining} today={week.today} onChoose={choose} onClose={() => setChoosing(false)} />
  );

  if (openDay === null) {
    if (cards.length === 0) {
      return (
        <>
          <Notice icon={MoonIcon} title={text.rest.title}>
            {text.rest.text}
          </Notice>
          {remaining.length > 0 && (
            <Button className="mt-3 w-full" onClick={() => setChoosing(true)}>
              {text.rest.choose}
            </Button>
          )}
          {chooser}
        </>
      );
    }
    return (
      <>
        <TodaySessions
          cards={cards}
          days={week.week.days}
          today={week.today}
          onOpen={setOpen}
          onAdd={remaining.length > 0 ? () => setChoosing(true) : undefined}
        />
        {chooser}
      </>
    );
  }

  const day = week.week.days.find((item) => item.date === openDay);
  const log = logs.data.find((item) => item.sessionDay === openDay) ?? null;

  return (
    <>
      <WorkoutSession
        // Another session or a reload starts the screen over.
        key={`${openDay}-${reloads}`}
        date={week.today}
        sessionDay={openDay}
        session={day?.session ?? null}
        log={log}
        save={(body) => portalApi.saveWorkoutLog(week.today, openDay, body)}
        onBack={
          cards.length > 1 || remaining.length > 0
            ? () => {
                setOpen(null);
                setListing(true);
                setReloads((value) => value + 1);
              }
            : undefined
        }
        onReload={() => setReloads((value) => value + 1)}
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

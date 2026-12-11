'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useSyncExternalStore } from 'react';
import { AGENDA_VIEWS, isCalendarDay, type AgendaView } from '@/lib/agenda/range';

const PHONE = '(max-width: 760px)';

const subscribe = (change: () => void) => {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener?.('change', change);
  return () => query?.removeEventListener?.('change', change);
};

const isPhoneNow = () => window.matchMedia?.(PHONE).matches === true;

// The view and the day live in the address, so a reload or a shared link shows the same thing.
const useAgendaParams = (today: string) => {
  const params = useSearchParams();
  const isPhone = useSyncExternalStore(subscribe, isPhoneNow, () => false);

  const asked = AGENDA_VIEWS.find((item) => item === params.get('vista'));
  const fallback: AgendaView = isPhone ? 'dia' : 'semana';
  // A week does not fit on a phone.
  const view: AgendaView = isPhone && asked === 'semana' ? 'dia' : (asked ?? fallback);
  const askedDay = params.get('dia');
  const day = isCalendarDay(askedDay) ? askedDay : today;

  const go = useCallback((changes: { vista?: AgendaView; dia?: string | null }) => {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, '', url);
  }, []);

  const views = isPhone ? AGENDA_VIEWS.filter((item) => item !== 'semana') : AGENDA_VIEWS;

  return { view, day, views, go };
};

export { useAgendaParams };

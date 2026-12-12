import type { CalendarEventDto } from '@app/shared';
import { appointmentActions } from '@/lib/agenda/appointmentActions';

type HomeAction = { main: 'confirm' | 'attended' | null; whatsapp: boolean };

/** One main step per appointment; everything else is in its detail. */
const homeActions = (event: CalendarEventDto, now: Date): HomeAction => {
  const allowed = appointmentActions(event, now);
  const main = (['confirm', 'attended'] as const).find((action) => allowed.includes(action)) ?? null;
  // Cancelling is only possible while the visit is still ahead, and that is when a reminder makes sense.
  return { main, whatsapp: allowed.includes('cancel') };
};

/** Both are calendar days (YYYY-MM-DD). */
const daysLeft = (endDate: string, today: string) => Math.round((Date.parse(endDate) - Date.parse(today)) / 86_400_000);

export { daysLeft, homeActions };

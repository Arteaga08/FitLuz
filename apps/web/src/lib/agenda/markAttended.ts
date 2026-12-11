import type { CalendarEventDto } from '@app/shared';
import { calendarApi } from '@/lib/api/calendar';

type AttendedApi = Pick<typeof calendarApi, 'setStatus' | 'setPayment'>;

// Two requests: if only the payment fails, the appointment stays attended and just the payment is tried again.
const markAttended = async (id: string, paid: boolean, api: AttendedApi = calendarApi) => {
  const event: CalendarEventDto = await api.setStatus(id, 'attended');
  if (!paid) return { event, paymentFailed: false };
  try {
    return { event: await api.setPayment(id, 'paid'), paymentFailed: false };
  } catch {
    return { event, paymentFailed: true };
  }
};

export { markAttended };

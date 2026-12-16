import type { PortalAppointment } from '@app/shared';
import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { formatInstantWeekday, formatTime } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

const text = messages.summary;

type AppointmentCardProps = { title: string; appointment: PortalAppointment | null; empty: string; showStatus: boolean };

const AppointmentCard = ({ title, appointment, empty, showStatus }: AppointmentCardProps) => {
  const day = appointment && formatInstantWeekday(appointment.startAt);
  const detail = appointment && [appointment.labelName, showStatus ? messages.agenda.status[appointment.status] : null].filter(Boolean).join(' · ');

  return (
    <section className="flex flex-col gap-1 rounded-panel bg-surface p-[18px]">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {appointment ? (
        <>
          <p className="inline-flex items-center gap-2 font-semibold">
            <CalendarBlankIcon weight="bold" size={18} aria-hidden="true" />
            {appointment.allDay ? text.allDayAt(day!) : `${day}, ${formatTime(appointment.startAt)}`}
          </p>
          {detail && <p className="text-[0.8125rem] text-muted">{detail}</p>}
        </>
      ) : (
        <p className="text-muted">{empty}</p>
      )}
    </section>
  );
};

export { AppointmentCard };

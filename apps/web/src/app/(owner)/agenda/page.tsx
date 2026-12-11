import type { Metadata } from 'next';
import { AgendaView } from '@/components/agenda/AgendaView';
import { ownerSections } from '@/components/shell/sections';

const metadata: Metadata = { title: ownerSections.calendar.title };

const CalendarPage = () => <AgendaView />;

export { metadata };
export default CalendarPage;

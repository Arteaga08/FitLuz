import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { BooksIcon } from '@/components/icons/glyphs/BooksIcon';
import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { ClockCounterClockwiseIcon } from '@/components/icons/glyphs/ClockCounterClockwiseIcon';
import { ForkKnifeIcon } from '@/components/icons/glyphs/ForkKnifeIcon';
import { HouseIcon } from '@/components/icons/glyphs/HouseIcon';
import { UserIcon } from '@/components/icons/glyphs/UserIcon';
import { UsersIcon } from '@/components/icons/glyphs/UsersIcon';
import type { Icon } from '@/components/icons/IconBase';
import { messages } from '@/lib/messages/es-MX';

type Section = { href: string; label: string; title: string; empty: string; icon: Icon };

const owner = messages.owner.sections;
const patient = messages.patient.sections;

const ownerSections = {
  home: { href: '/inicio', icon: HouseIcon, ...owner.home },
  patients: { href: '/pacientes', icon: UsersIcon, ...owner.patients },
  calendar: { href: '/agenda', icon: CalendarBlankIcon, ...owner.calendar },
  log: { href: '/libreta', icon: BarbellIcon, ...owner.log },
  library: { href: '/biblioteca', icon: BooksIcon, ...owner.library },
} satisfies Record<string, Section>;

const patientSections = {
  today: { href: '/mi-libreta', icon: BarbellIcon, ...patient.today },
  week: { href: '/mi-libreta/semana', icon: CalendarBlankIcon, ...patient.week },
  history: { href: '/mi-libreta/historial', icon: ClockCounterClockwiseIcon, ...patient.history },
  plan: { href: '/mi-libreta/plan', icon: ForkKnifeIcon, ...patient.plan },
  summary: { href: '/mi-libreta/resumen', icon: UserIcon, ...patient.summary },
} satisfies Record<string, Section>;

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export { isCurrent, ownerSections, patientSections };
export type { Section };

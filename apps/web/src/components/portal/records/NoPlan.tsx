import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { messages } from '@/lib/messages/es-MX';

type Notice = { title: string; text: string };

// She has no active plan yet: a notice under the title of the section (the one of Hoy unless told otherwise).
const NoPlan = ({ title, notice = messages.today.noPlan }: { title: string; notice?: Notice }) => (
  <>
    <h1 className="mb-4 font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{title}</h1>
    <div className="flex flex-col items-center gap-2.5 rounded-panel bg-surface px-5 py-12 text-center">
      <BarbellIcon weight="bold" size={32} aria-hidden="true" className="text-brand-strong" />
      <h2 className="font-display text-xl font-semibold">{notice.title}</h2>
      <p className="max-w-[40ch] text-muted">{notice.text}</p>
    </div>
  </>
);

export { NoPlan };

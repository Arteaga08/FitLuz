import { BarbellIcon } from '@phosphor-icons/react/ssr';
import { messages } from '@/lib/messages/es-MX';

const text = messages.today.noPlan;

// She has no active plan yet: the same notice as Hoy, under the title of the section.
const NoPlan = ({ title }: { title: string }) => (
  <>
    <h1 className="mb-4 font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{title}</h1>
    <div className="flex flex-col items-center gap-2.5 rounded-panel bg-surface px-5 py-12 text-center">
      <BarbellIcon weight="bold" size={32} aria-hidden="true" className="text-brand-strong" />
      <h2 className="font-display text-xl font-semibold">{text.title}</h2>
      <p className="max-w-[40ch] text-muted">{text.text}</p>
    </div>
  </>
);

export { NoPlan };

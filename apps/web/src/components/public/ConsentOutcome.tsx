import type { Icon } from '@/components/icons/IconBase';

const ConsentOutcome = ({ icon: IconComponent, title, text }: { icon: Icon; title: string; text: string }) => (
  <div className="flex animate-enter flex-col items-center gap-3 rounded-panel bg-surface px-5 py-12 text-center">
    <IconComponent weight="bold" size={40} aria-hidden="true" className="text-brand-strong" />
    <h1 className="font-display text-2xl font-semibold">{title}</h1>
    <p className="max-w-[40ch] text-muted">{text}</p>
  </div>
);

export { ConsentOutcome };

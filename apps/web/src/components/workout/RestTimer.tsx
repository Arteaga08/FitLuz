import { messages } from '@/lib/messages/es-MX';
import { formatClock } from '@/lib/workout/restTimer';
import type { useRestTimer } from './useRestTimer';

const text = messages.workout.timer;
const LABELS = { idle: text.idle, running: text.running, done: text.done } as const;

type RestTimerProps = { timer: ReturnType<typeof useRestTimer> };

// Sticks to the bottom of the training window. It starts with each ✓ and only the label is announced, not every second.
const RestTimer = ({ timer }: RestTimerProps) => (
  <div
    className={`sticky bottom-0 flex items-center gap-2 rounded-full border bg-chrome px-2.5 py-2 shadow-dialog ${
      timer.phase === 'running' ? 'border-brand' : 'border-border'
    }`}
  >
    <button
      type="button"
      aria-label={text.lessAria}
      onClick={() => timer.adjust(-1)}
      className="h-11 rounded-control px-3 text-sm font-semibold hover:bg-raised"
    >
      {text.less}
    </button>
    <div className="flex flex-1 flex-col items-center leading-tight">
      <span aria-live="polite" className="text-[0.8125rem] text-muted">
        {LABELS[timer.phase]}
      </span>
      <output
        aria-label={text.aria}
        className={`font-display text-[1.75rem] font-bold tabular-nums ${timer.phase === 'running' ? 'text-brand-strong' : ''}`}
      >
        {formatClock(timer.seconds)}
      </output>
      {timer.phase === 'running' && (
        <button type="button" onClick={timer.skip} className="h-11 rounded-control px-3 text-[0.8125rem] font-semibold text-brand-strong hover:bg-raised">
          {text.skip}
        </button>
      )}
    </div>
    <button
      type="button"
      aria-label={text.moreAria}
      onClick={() => timer.adjust(1)}
      className="h-11 rounded-control px-3 text-sm font-semibold hover:bg-raised"
    >
      {text.more}
    </button>
  </div>
);

export { RestTimer };

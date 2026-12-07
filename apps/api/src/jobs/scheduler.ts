import type { Logger } from '../config/logger';

type ScheduledJob = { name: string; run: (now: Date) => Promise<unknown> };
type SchedulerDeps = { jobs: readonly ScheduledJob[]; intervalMs: number; logger: Pick<Logger, 'error'> };

// In-memory timer: it assumes a single API replica (the atomic claims still prevent duplicates).
const startScheduler = ({ jobs, intervalMs, logger }: SchedulerDeps): { stop: () => void } => {
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) return;
    running = true;
    for (const job of jobs) {
      try {
        await job.run(new Date());
      } catch (error) {
        logger.error({ job: job.name, errorName: error instanceof Error ? error.name : 'Unknown' }, 'Scheduled job failed');
      }
    }
    running = false;
  };

  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return { stop: () => clearInterval(timer) };
};

export { startScheduler };
export type { ScheduledJob };

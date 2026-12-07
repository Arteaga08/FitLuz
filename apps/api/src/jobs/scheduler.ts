import type { Logger } from '../config/logger';

type ScheduledJob = { name: string; run: (now: Date) => Promise<unknown> };
type SchedulerDeps = { jobs: readonly ScheduledJob[]; intervalMs: number; logger: Pick<Logger, 'error'> };

// In-memory timer: it assumes a single API replica (the atomic claims still prevent duplicates).
const startScheduler = ({ jobs, intervalMs, logger }: SchedulerDeps): { stop: () => Promise<void> } => {
  let current: Promise<void> | null = null;

  const runJobs = async (): Promise<void> => {
    for (const job of jobs) {
      try {
        await job.run(new Date());
      } catch (error) {
        logger.error({ job: job.name, errorName: error instanceof Error ? error.name : 'Unknown' }, 'Scheduled job failed');
      }
    }
  };

  const tick = (): void => {
    if (current) return;
    current = runJobs().finally(() => (current = null));
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  // Resolves once the tick in progress ends: shutting down between a claim and its send would lose the notice.
  const stop = async (): Promise<void> => {
    clearInterval(timer);
    await current;
  };
  return { stop };
};

export { startScheduler };
export type { ScheduledJob };

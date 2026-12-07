import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startScheduler } from '../../src/jobs/scheduler';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const logger = () => ({ error: vi.fn() });

describe('startScheduler', () => {
  it('runs every job on each interval with the current time', async () => {
    vi.setSystemTime(new Date('2026-12-07T12:00:00Z'));
    const first = vi.fn(async () => undefined);
    const second = vi.fn(async () => undefined);
    const scheduler = startScheduler({ jobs: [{ name: 'a', run: first }, { name: 'b', run: second }], intervalMs: 60_000, logger: logger() });
    expect(first).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(first).toHaveBeenCalledWith(new Date('2026-12-07T12:01:00Z'));
    expect(second).toHaveBeenCalledTimes(1);
    scheduler.stop();
  });

  it('skips a tick while the previous one is still running', async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const scheduler = startScheduler({ jobs: [{ name: 'slow', run }], intervalMs: 1000, logger: logger() });
    await vi.advanceTimersByTimeAsync(3000);
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });

  it('stop() waits for the tick in progress', async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const scheduler = startScheduler({ jobs: [{ name: 'slow', run }], intervalMs: 1000, logger: logger() });
    await vi.advanceTimersByTimeAsync(1000);
    let stopped = false;
    const stopping = scheduler.stop().then(() => (stopped = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);
    finish();
    await stopping;
    expect(stopped).toBe(true);
  });

  it('logs the name of a failing job and keeps going, until stopped', async () => {
    const log = logger();
    const failing = vi.fn(async () => Promise.reject(new TypeError('secret detail')));
    const other = vi.fn(async () => undefined);
    const scheduler = startScheduler({ jobs: [{ name: 'bad', run: failing }, { name: 'good', run: other }], intervalMs: 1000, logger: log });
    await vi.advanceTimersByTimeAsync(2000);
    expect(other).toHaveBeenCalledTimes(2);
    expect(log.error).toHaveBeenCalledWith({ job: 'bad', errorName: 'TypeError' }, 'Scheduled job failed');
    expect(JSON.stringify(log.error.mock.calls)).not.toContain('secret detail');
    scheduler.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(failing).toHaveBeenCalledTimes(2);
  });
});

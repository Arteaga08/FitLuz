import { describe, expect, it, vi } from 'vitest';
import { connectWithRetry } from '../../src/config/db';

const noSleep = () => Promise.resolve();

describe('connectWithRetry', () => {
  it('resolves on the first success without retrying', async () => {
    const connect = vi.fn().mockResolvedValue(undefined);
    await connectWithRetry(connect, { retries: 3, baseDelayMs: 10, sleep: noSleep });
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('retries with exponential backoff until it succeeds', async () => {
    const connect = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue(undefined);
    const delays: number[] = [];
    await connectWithRetry(connect, {
      retries: 5,
      baseDelayMs: 100,
      sleep: noSleep,
      onRetry: (_attempt, delayMs) => delays.push(delayMs),
    });
    expect(connect).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([100, 200]);
  });

  it('throws the last error after exhausting the retries', async () => {
    const connect = vi.fn().mockRejectedValue(new Error('still down'));
    await expect(connectWithRetry(connect, { retries: 2, baseDelayMs: 1, sleep: noSleep })).rejects.toThrow('still down');
    expect(connect).toHaveBeenCalledTimes(3);
  });
});

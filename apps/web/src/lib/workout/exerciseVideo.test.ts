import type { WorkoutVideoDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { isAvailable, isBusy, offersWhatsApp, videoOfEntry, withVideo, withoutVideo } from './exerciseVideo';

const video = (overrides: Partial<WorkoutVideoDto>): WorkoutVideoDto => ({
  id: 'v1',
  entryId: 'e1',
  status: 'ready',
  readyAt: '2026-12-15T10:00:00.000Z',
  expiresAt: '2026-12-29T10:00:00.000Z',
  ...overrides,
});

describe('exerciseVideo', () => {
  it('offers WhatsApp from the second failure on, and only then', () => {
    expect(offersWhatsApp({ phase: 'failed', message: 'x', failures: 1 })).toBe(false);
    expect(offersWhatsApp({ phase: 'failed', message: 'x', failures: 2 })).toBe(true);
    expect(offersWhatsApp({ phase: 'uploading', percent: 10 })).toBe(false);
  });

  it('says busy while preparing, uploading or confirming', () => {
    expect(isBusy({ phase: 'preparing' })).toBe(true);
    expect(isBusy({ phase: 'uploading', percent: 3 })).toBe(true);
    expect(isBusy({ phase: 'confirming' })).toBe(true);
    expect(isBusy({ phase: 'idle' })).toBe(false);
    expect(isBusy({ phase: 'failed', message: 'x', failures: 1 })).toBe(false);
  });

  it('a video is available while ready and before it runs out', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(isAvailable(video({}), now)).toBe(true);
    expect(isAvailable(video({ expiresAt: '2026-12-19T00:00:00.000Z' }), now)).toBe(false);
    expect(isAvailable(video({ status: 'expired' }), now)).toBe(false);
  });

  it('picks the ready video of an exercise, else the last one that was there', () => {
    const gone = video({ id: 'old', status: 'expired', readyAt: '2026-12-01T10:00:00.000Z' });
    const ready = video({ id: 'new' });
    expect(videoOfEntry([gone, ready], 'e1')?.id).toBe('new');
    expect(videoOfEntry([gone], 'e1')?.id).toBe('old');
    expect(videoOfEntry([gone, ready], 'other')).toBeNull();
    expect(videoOfEntry([ready], undefined)).toBeNull();
  });

  it('keeps one video per exercise when a new one is kept, and drops one by id', () => {
    const list = withVideo([video({ id: 'a' }), video({ id: 'b', entryId: 'e2' })], video({ id: 'c' }));
    expect(list.map((item) => item.id).sort()).toEqual(['b', 'c']);
    expect(withoutVideo(list, 'b').map((item) => item.id)).toEqual(['c']);
  });
});

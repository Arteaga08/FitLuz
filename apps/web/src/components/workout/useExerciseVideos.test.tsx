import type { WorkoutVideoDto } from '@app/shared';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { portalVideosApi } from '@/lib/api/workoutVideos';
import { messages } from '@/lib/messages/es-MX';
import type { SessionLog } from '@/lib/workout/sessionDraft';
import { VideoUploadError, putVideo } from '@/lib/workout/videoUpload';
import { useExerciseVideos } from './useExerciseVideos';

vi.mock('@/lib/api/workoutVideos', () => ({ portalVideosApi: { requestUpload: vi.fn(), confirm: vi.fn(), readUrl: vi.fn(), remove: vi.fn() } }));
vi.mock('@/lib/workout/videoUpload', async (original) => ({ ...(await original<typeof import('@/lib/workout/videoUpload')>()), putVideo: vi.fn() }));

const api = vi.mocked(portalVideosApi);
const put = vi.mocked(putVideo);
const text = messages.workout.videos;

const log = { id: 'log1', exercises: [{ id: 'e0' }, { id: 'e1' }] } as unknown as SessionLog;
const kept: WorkoutVideoDto = { id: 'v1', entryId: 'e1', status: 'ready', readyAt: '2026-12-15T10:00:00.000Z', expiresAt: '2026-12-29T10:00:00.000Z' };
const recorded = { blob: new Blob(['video']), mimeType: 'video/mp4' };

const setup = (ensureSaved = vi.fn().mockResolvedValue(log)) => ({ ensureSaved, ...renderHook(() => useExerciseVideos({ initial: [], ensureSaved })) });

beforeEach(() => {
  vi.clearAllMocks();
  api.requestUpload.mockResolvedValue({ videoId: 'v1', uploadUrl: 'https://bucket/put', expiresAt: '2026-12-15T10:10:00.000Z' });
  api.confirm.mockResolvedValue(kept);
  put.mockResolvedValue(undefined);
});

describe('useExerciseVideos', () => {
  it('saves, asks for a place, uploads and confirms; then the exercise has its video', async () => {
    const { result } = setup();
    act(() => result.current.upload(1, recorded));
    await waitFor(() => expect(result.current.videos).toEqual([kept]));
    expect(api.requestUpload).toHaveBeenCalledWith('log1', { entryId: 'e1', contentType: 'video/mp4', sizeBytes: recorded.blob.size });
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://bucket/put', contentType: 'video/mp4' }));
    expect(api.confirm).toHaveBeenCalledWith('v1');
    expect(result.current.uploads[1]).toEqual({ phase: 'idle' });
  });

  it('shows the progress while it goes up', async () => {
    let finish: () => void = () => undefined;
    put.mockImplementation(({ onProgress }) => {
      onProgress(40);
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    const { result } = setup();
    act(() => result.current.upload(0, recorded));
    await waitFor(() => expect(result.current.uploads[0]).toEqual({ phase: 'uploading', percent: 40 }));
    await act(async () => finish());
    await waitFor(() => expect(result.current.uploads[0]).toEqual({ phase: 'idle' }));
  });

  it('fails in plain words, counts the failures and retries with the same video', async () => {
    put.mockRejectedValueOnce(new VideoUploadError('network')).mockRejectedValueOnce(new VideoUploadError('refused'));
    const { result } = setup();
    act(() => result.current.upload(1, recorded));
    await waitFor(() => expect(result.current.uploads[1]).toEqual({ phase: 'failed', message: text.failed, failures: 1 }));
    act(() => result.current.retry(1));
    await waitFor(() => expect(result.current.uploads[1]).toMatchObject({ phase: 'failed', failures: 2 }));
    act(() => result.current.retry(1));
    await waitFor(() => expect(result.current.videos).toEqual([kept]));
    expect(put).toHaveBeenCalledTimes(3);
    expect(put.mock.calls.every(([call]) => call.blob === recorded.blob)).toBe(true);
  });

  it('shows what the API says when it refuses with a readable 4xx, and a plain failure for a server error', async () => {
    api.requestUpload.mockRejectedValueOnce(new ApiError('Llegaste al límite de videos de hoy.', 429)).mockRejectedValueOnce(new ApiError('boom', 500));
    const { result } = setup();
    act(() => result.current.upload(0, recorded));
    await waitFor(() => expect(result.current.uploads[0]).toMatchObject({ message: 'Llegaste al límite de videos de hoy.' }));
    act(() => result.current.retry(0));
    await waitFor(() => expect(result.current.uploads[0]).toMatchObject({ message: text.failed, failures: 2 }));
  });

  it('says so when the session could not be saved first, and asks for nothing', async () => {
    const { result } = setup(vi.fn().mockResolvedValue(null));
    act(() => result.current.upload(0, recorded));
    await waitFor(() => expect(result.current.uploads[0]).toMatchObject({ phase: 'failed', message: text.saveFirst }));
    expect(api.requestUpload).not.toHaveBeenCalled();
  });

  it('cancel aborts the upload and leaves nothing behind', async () => {
    let signal: AbortSignal | undefined;
    put.mockImplementation((options) => {
      signal = options.signal;
      return new Promise<void>((_, reject) => options.signal.addEventListener('abort', () => reject(new VideoUploadError('aborted'))));
    });
    const { result } = setup();
    act(() => result.current.upload(0, recorded));
    await waitFor(() => expect(result.current.uploads[0]).toMatchObject({ phase: 'uploading' }));
    act(() => result.current.cancel(0));
    expect(signal?.aborted).toBe(true);
    await waitFor(() => expect(result.current.uploads[0]).toEqual({ phase: 'idle' }));
    expect(api.confirm).not.toHaveBeenCalled();
    expect(result.current.videos).toEqual([]);
  });

  it('removes a video from the list once the API deleted it, and throws when it did not', async () => {
    const { result } = renderHook(() => useExerciseVideos({ initial: [kept], ensureSaved: vi.fn() }));
    api.remove.mockRejectedValueOnce(new ApiError('x', 500));
    await expect(act(() => result.current.remove('v1'))).rejects.toBeInstanceOf(ApiError);
    expect(result.current.videos).toEqual([kept]);
    api.remove.mockResolvedValueOnce(undefined);
    await act(() => result.current.remove('v1'));
    expect(result.current.videos).toEqual([]);
  });
});

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVideoRecorder } from './useVideoRecorder';

class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static isTypeSupported = vi.fn((type: string) => type === 'video/mp4');
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  options: MediaRecorderOptions;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: MediaStream, options: MediaRecorderOptions) {
    this.options = options;
    this.mimeType = options.mimeType ?? '';
    FakeRecorder.instances.push(this);
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['frames'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

const track = () => ({ stop: vi.fn() });
const fakeStream = () => {
  const tracks = [track(), track()];
  return { tracks, stream: { getTracks: () => tracks } as unknown as MediaStream };
};

let getUserMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecorder.instances = [];
  FakeRecorder.isTypeSupported.mockImplementation((type: string) => type === 'video/mp4');
  getUserMedia = vi.fn();
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  URL.createObjectURL = vi.fn(() => 'blob:video');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const opened = async () => {
  const camera = fakeStream();
  getUserMedia.mockResolvedValue(camera.stream);
  const hook = renderHook(() => useVideoRecorder());
  await act(async () => {
    await hook.result.current.open();
  });
  return { ...hook, camera };
};

describe('useVideoRecorder', () => {
  it('asks for the rear camera at 720p and becomes ready', async () => {
    const { result } = await opened();
    expect(result.current.status).toBe('ready');
    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({ video: expect.objectContaining({ facingMode: { ideal: 'environment' }, height: { ideal: 720 } }) }),
    );
  });

  it('counts 3-2-1 and then records with a capped bitrate', async () => {
    const { result } = await opened();
    act(() => result.current.begin());
    expect(result.current.status).toBe('countdown');
    expect(result.current.countdown).toBe(3);
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current.countdown).toBe(2);
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current.countdown).toBe(1);
    expect(FakeRecorder.instances).toHaveLength(0);
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current.status).toBe('recording');
    expect(FakeRecorder.instances[0]?.options).toMatchObject({ mimeType: 'video/mp4', videoBitsPerSecond: 2_500_000 });
    expect(FakeRecorder.instances[0]?.options).not.toHaveProperty('audioBitsPerSecond');
  });

  it('can leave the countdown without recording', async () => {
    const { result } = await opened();
    act(() => result.current.begin());
    act(() => result.current.cancelCountdown());
    act(() => void vi.advanceTimersByTime(5000));
    expect(result.current.status).toBe('ready');
    expect(FakeRecorder.instances).toHaveLength(0);
  });

  it('stops by hand, keeps the video and turns the camera off', async () => {
    const { result, camera } = await opened();
    act(() => result.current.begin());
    act(() => void vi.advanceTimersByTime(3000));
    act(() => void vi.advanceTimersByTime(12_000));
    expect(result.current.seconds).toBe(12);
    act(() => result.current.stop());
    expect(result.current.status).toBe('review');
    expect(result.current.video).toMatchObject({ mimeType: 'video/mp4', durationSeconds: 12, url: 'blob:video' });
    expect(result.current.limitReached).toBe(false);
    camera.tracks.forEach((item) => expect(item.stop).toHaveBeenCalled());
  });

  it('cuts by itself at 60 seconds', async () => {
    const { result } = await opened();
    act(() => result.current.begin());
    act(() => void vi.advanceTimersByTime(3000));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(result.current.status).toBe('review');
    expect(result.current.limitReached).toBe(true);
    expect(result.current.video?.durationSeconds).toBe(60);
  });

  it('records webm without its codecs in the type when mp4 is not supported', async () => {
    FakeRecorder.isTypeSupported.mockImplementation((type: string) => type.startsWith('video/webm'));
    const { result } = await opened();
    act(() => result.current.begin());
    act(() => void vi.advanceTimersByTime(3000));
    act(() => result.current.stop());
    expect(result.current.video?.mimeType).toBe('video/webm');
  });

  it('repeat throws the video away and opens the camera again', async () => {
    const { result } = await opened();
    act(() => result.current.begin());
    act(() => void vi.advanceTimersByTime(3000));
    act(() => result.current.stop());
    getUserMedia.mockResolvedValue(fakeStream().stream);
    await act(async () => {
      await result.current.repeat();
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:video');
    expect(result.current.video).toBeNull();
    expect(result.current.status).toBe('ready');
  });

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no-camera'],
    ['AbortError', 'failed'],
  ])('maps %s to %s', async (name, status) => {
    getUserMedia.mockRejectedValue(new DOMException('x', name));
    const { result } = renderHook(() => useVideoRecorder());
    await act(async () => {
      await result.current.open();
    });
    expect(result.current.status).toBe(status);
  });

  it('is unsupported without MediaRecorder or getUserMedia (plain http)', async () => {
    vi.stubGlobal('MediaRecorder', undefined);
    const { result } = renderHook(() => useVideoRecorder());
    await act(async () => {
      await result.current.open();
    });
    expect(result.current.status).toBe('unsupported');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('turns the camera off when closed, even while the permission was being asked', async () => {
    const late = fakeStream();
    let resolve!: (stream: MediaStream) => void;
    getUserMedia.mockReturnValue(new Promise<MediaStream>((done) => (resolve = done)));
    const { result } = renderHook(() => useVideoRecorder());
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.open();
    });
    act(() => result.current.close());
    await act(async () => {
      resolve(late.stream);
      await pending;
    });
    late.tracks.forEach((item) => expect(item.stop).toHaveBeenCalled());
    expect(result.current.status).toBe('idle');
  });

  it('turns the camera off when it unmounts', async () => {
    const { unmount, camera } = await opened();
    unmount();
    camera.tracks.forEach((item) => expect(item.stop).toHaveBeenCalled());
  });
});

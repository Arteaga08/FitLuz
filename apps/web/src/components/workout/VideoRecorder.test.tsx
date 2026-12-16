import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/lib/messages/es-MX';
import { VideoRecorder } from './VideoRecorder';

const text = messages.workout.recorder;

class FakeRecorder {
  static isTypeSupported = () => true;
  state = 'inactive';
  mimeType = 'video/mp4';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['x']) });
    this.onstop?.();
  }
}

let getUserMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  URL.createObjectURL = vi.fn(() => 'blob:video');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => vi.unstubAllGlobals());

describe('VideoRecorder', () => {
  it('records, then offers Usar and Repetir; Usar hands the video over', async () => {
    const onUse = vi.fn();
    render(<VideoRecorder open onUse={onUse} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole('button', { name: text.start }));
    expect(await screen.findByLabelText(text.countdownAria(3))).toBeInTheDocument();
    await act(async () => {
      await new Promise((done) => setTimeout(done, 3300));
    });
    await userEvent.click(await screen.findByRole('button', { name: text.stop }));
    expect(screen.getByRole('button', { name: text.repeat })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: text.use }));
    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ mimeType: 'video/mp4', url: 'blob:video' }));
  });

  it('says in plain words when the camera has no permission, and lets her try again', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('x', 'NotAllowedError'));
    render(<VideoRecorder open onUse={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByText(text.denied)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: text.retry }));
    expect(await screen.findByRole('button', { name: text.start })).toBeInTheDocument();
  });

  it('explains when the browser cannot record', async () => {
    vi.stubGlobal('MediaRecorder', undefined);
    render(<VideoRecorder open onUse={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByText(text.unsupported)).toBeInTheDocument();
  });

  it('does not open the camera while closed', () => {
    render(<VideoRecorder open={false} onUse={vi.fn()} onClose={vi.fn()} />);
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});

import type { WorkoutVideoDto } from '@app/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { messages } from '@/lib/messages/es-MX';
import type { UploadState } from '@/lib/workout/exerciseVideo';
import { ExerciseVideo } from './ExerciseVideo';

const text = messages.workout.videos;
const kept: WorkoutVideoDto = { id: 'v1', entryId: 'e1', status: 'ready', readyAt: '2026-12-15T10:00:00.000Z', expiresAt: '2099-01-01T00:00:00.000Z' };

const setup = (props: { video?: WorkoutVideoDto | null; upload?: UploadState; onRemove?: (id: string) => Promise<void> } = {}) => {
  const handlers = { onRecord: vi.fn(), onCancel: vi.fn(), onRetry: vi.fn(), onPlay: vi.fn(), onRemove: props.onRemove ?? vi.fn().mockResolvedValue(undefined) };
  render(<ExerciseVideo video={props.video ?? null} upload={props.upload ?? { phase: 'idle' }} whatsappHref="https://wa.me/?text=hola" {...handlers} />);
  return { user: userEvent.setup(), ...handlers };
};

describe('ExerciseVideo', () => {
  it('offers to record when there is no video', async () => {
    const { user, onRecord } = setup();
    await user.click(screen.getByRole('button', { name: text.record }));
    expect(onRecord).toHaveBeenCalled();
  });

  it('shows the progress with Cancelar while it goes up', async () => {
    const { user, onCancel } = setup({ upload: { phase: 'uploading', percent: 40 } });
    expect(screen.getByText(text.uploading(40))).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: text.progressAria })).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByRole('button', { name: text.record })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.cancel }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('cannot be cancelled while it is being saved at the end', () => {
    setup({ upload: { phase: 'confirming' } });
    expect(screen.getByText(text.confirming)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: text.cancel })).not.toBeInTheDocument();
  });

  it('after one failure: the error next to it and Reintentar, still no WhatsApp', async () => {
    const { user, onRetry } = setup({ upload: { phase: 'failed', message: text.failed, failures: 1 } });
    expect(screen.getByRole('alert')).toHaveTextContent(text.failed);
    expect(screen.queryByRole('link', { name: text.whatsapp })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.retry }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('after two failures it also offers WhatsApp as the other way', () => {
    setup({ upload: { phase: 'failed', message: text.failed, failures: 2 } });
    const whatsapp = screen.getByRole('link', { name: text.whatsapp });
    expect(whatsapp).toHaveAttribute('href', 'https://wa.me/?text=hola');
    expect(screen.getByText(text.whatsappHint)).toBeInTheDocument();
  });

  it('with a video: watch it, or replace it by recording again', async () => {
    const { user, onPlay, onRecord } = setup({ video: kept });
    expect(screen.getByText(text.saved)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.view }));
    expect(onPlay).toHaveBeenCalledWith('v1');
    await user.click(screen.getByRole('button', { name: text.replace }));
    expect(onRecord).toHaveBeenCalled();
  });

  it('asks before deleting and keeps the video with a plain message when it fails', async () => {
    const onRemove = vi.fn().mockRejectedValue(new Error('boom'));
    const { user } = setup({ video: kept, onRemove });
    await user.click(screen.getByRole('button', { name: text.remove }));
    expect(onRemove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: text.deleteConfirm }));
    expect(onRemove).toHaveBeenCalledWith('v1');
    expect(await screen.findByText(text.deleteError)).toBeInTheDocument();
  });

  it('a video that already ran out is not offered: she can record a new one', () => {
    setup({ video: { ...kept, expiresAt: '2020-01-01T00:00:00.000Z' } });
    expect(screen.queryByText(text.saved)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.record })).toBeInTheDocument();
  });
});

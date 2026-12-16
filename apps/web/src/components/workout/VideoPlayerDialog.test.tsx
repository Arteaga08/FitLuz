import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { portalVideosApi } from '@/lib/api/workoutVideos';
import { messages } from '@/lib/messages/es-MX';
import { VideoPlayerDialog } from './VideoPlayerDialog';

vi.mock('@/lib/api/workoutVideos', () => ({ portalVideosApi: { requestUpload: vi.fn(), confirm: vi.fn(), readUrl: vi.fn(), remove: vi.fn() } }));

const readUrl = vi.mocked(portalVideosApi.readUrl);
const text = messages.workout.videos;
const link = (name: string) => ({ url: `https://bucket.example/${name}`, expiresAt: '2026-12-15T10:10:00.000Z' });

beforeEach(() => vi.resetAllMocks());

describe('VideoPlayerDialog', () => {
  it('asks for the link only when it opens, and plays it', async () => {
    readUrl.mockResolvedValue(link('one'));
    const { rerender } = render(<VideoPlayerDialog videoId={null} onClose={vi.fn()} />);
    expect(readUrl).not.toHaveBeenCalled();

    rerender(<VideoPlayerDialog videoId="v1" onClose={vi.fn()} />);

    const player = await screen.findByLabelText(text.playerLabel);
    expect(player).toHaveAttribute('src', 'https://bucket.example/one');
    expect(player).toHaveAttribute('crossorigin', 'anonymous');
    expect(readUrl).toHaveBeenCalledWith('v1');
  });

  it('renews the link once when the browser cannot play it, then says so in plain words', async () => {
    readUrl.mockResolvedValueOnce(link('one')).mockResolvedValueOnce(link('two'));
    render(<VideoPlayerDialog videoId="v1" onClose={vi.fn()} />);

    fireEvent.error(await screen.findByLabelText(text.playerLabel));
    await waitFor(() => expect(screen.getByLabelText(text.playerLabel)).toHaveAttribute('src', 'https://bucket.example/two'));
    expect(readUrl).toHaveBeenCalledTimes(2);

    fireEvent.error(screen.getByLabelText(text.playerLabel));
    expect(await screen.findByText(text.playerError)).toBeInTheDocument();
    expect(readUrl).toHaveBeenCalledTimes(2);
  });

  it('says the video is no longer there when the API says it is gone', async () => {
    readUrl.mockRejectedValue(new ApiError('Ese video ya no está disponible.', 404));
    render(<VideoPlayerDialog videoId="v1" onClose={vi.fn()} />);

    expect(await screen.findByText(text.gone)).toBeInTheDocument();
    expect(screen.queryByLabelText(text.playerLabel)).not.toBeInTheDocument();
  });

  it('lets her try again when the link could not be asked for', async () => {
    readUrl.mockRejectedValueOnce(new ApiError('boom', 500)).mockResolvedValueOnce(link('one'));
    render(<VideoPlayerDialog videoId="v1" onClose={vi.fn()} />);

    expect(await screen.findByText(text.playerError)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: messages.common.retry }));

    expect(await screen.findByLabelText(text.playerLabel)).toHaveAttribute('src', 'https://bucket.example/one');
  });
});

import type { WorkoutLogDto, WorkoutVideoDto } from '@app/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { FileLog } from './FileLog';

const summary = {
  setCount: 1,
  volumeKg: 400,
  timeMinutes: 0,
  previousVolumeKg: null,
  volumeDiffKg: null,
  progressedCount: 0,
  durationMinutes: null,
  exercises: [],
};

const logOf = (version: number, extra: Partial<WorkoutLogDto> = {}): WorkoutLogDto => ({
  videos: [],
  id: 'l1',
  date: '2026-12-07',
  sessionDay: '2026-12-07',
  version,
  updatedAt: '2026-12-07T18:00:00.000Z',
  startedAt: null,
  finishedAt: null,
  sessionTitle: 'Pierna',
  summary,
  exercises: [
    {
      id: 'x1',
      exerciseId: 'ex1',
      nameSnapshot: 'Sentadilla con barra',
      measure: 'reps_weight',
      sets: [
        { id: 's1', type: 'working', extra: false, done: true, reps: 10, weightKg: 40, rir: 3 },
        { id: 's2', type: 'working', extra: false, done: true, reps: 8, weightKg: 45, note: 'Me molestó la rodilla' },
      ],
    },
  ],
  ...extra,
});

type Call = { method: string; path: string; body: Record<string, unknown> };
let calls: Call[] = [];
let serve: (call: Call) => Response;

beforeEach(() => {
  calls = [];
  serve = (call) => (call.method === 'GET' ? success([logOf(2)]) : success(logOf(3)));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const call: Call = {
        method: init.method ?? 'GET',
        path: new URL(input, 'http://localhost').pathname.replace('/api/v1/patients/a1/workout-logs', ''),
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      };
      calls.push(call);
      return serve(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const show = () => {
  render(
    <ToastProvider>
      <FileLog patientId="a1" />
    </ToastProvider>,
  );
  return userEvent.setup();
};

describe('the log in the file', () => {
  it('shows the sets the patient ticked, with her notes', async () => {
    show();

    expect(await screen.findByText('Sentadilla con barra')).toBeInTheDocument();
    expect(screen.getByText(/10 × 40 kg · RER 3/)).toBeInTheDocument();
    expect(screen.getByText(/Me molestó la rodilla/)).toBeInTheDocument();
  });

  it('says so when there is nothing in the last 30 days', async () => {
    serve = () => success([]);
    show();

    expect(await screen.findByText(/Todavía no hay entrenamientos/)).toBeInTheDocument();
  });

  it('keeps the save closed until there is something to say, then sends the version', async () => {
    const user = show();
    const save = await screen.findByRole('button', { name: 'Guardar comentarios' });
    expect(save).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: 'Tu comentario de la serie 2' }), 'Baja un poco');
    await user.type(screen.getByRole('textbox', { name: 'Tu comentario del ejercicio' }), 'Buen trabajo');
    await user.click(save);

    const put = calls.find((call) => call.method === 'PUT')!;
    expect(put.path).toBe('/l1/comments');
    expect(put.body).toEqual({
      version: 2,
      comments: [
        { exerciseIndex: 0, setIndex: null, coachComment: 'Buen trabajo' },
        { exerciseIndex: 0, setIndex: 1, coachComment: 'Baja un poco' },
      ],
    });
    expect(await screen.findByRole('button', { name: 'Guardar comentarios' })).toBeDisabled();
  });

  it('shows the 409 next to the button, keeps what she typed and loads again', async () => {
    serve = (call) =>
      call.method === 'PUT'
        ? failure(409, 'La libreta cambió mientras la editabas; recarga e intenta de nuevo.')
        : success([logOf(call.path === '' && calls.length > 2 ? 4 : 2)]);
    const user = show();
    const box = await screen.findByRole('textbox', { name: 'Tu comentario del ejercicio' });

    await user.type(box, 'Buen trabajo');
    await user.click(screen.getByRole('button', { name: 'Guardar comentarios' }));

    expect(await screen.findByText(/La libreta cambió mientras la editabas/)).toBeInTheDocument();
    expect(box).toHaveValue('Buen trabajo');
    expect(calls.filter((call) => call.method === 'GET').length).toBeGreaterThan(1);
  });
});

const video = (extra: Partial<WorkoutVideoDto> = {}): WorkoutVideoDto => ({
  id: 'v1',
  entryId: 'x1',
  status: 'ready',
  readyAt: '2026-12-07T18:05:00.000Z',
  expiresAt: '2099-12-21T18:05:00.000Z',
  ...extra,
});

const serveVideos = (videos: WorkoutVideoDto[]) => {
  serve = (call) =>
    call.path.includes('workout-videos')
      ? success({ url: 'https://bucket.example/one', expiresAt: '2026-12-07T18:15:00.000Z' })
      : success([logOf(2, { videos })]);
};

describe('the video of an exercise in the file', () => {
  it('marks the session that has one and asks for the link only when she opens it', async () => {
    serveVideos([video()]);
    const user = show();

    expect(await screen.findByText('1 video')).toBeInTheDocument();
    expect(calls.some((call) => call.path.includes('workout-videos'))).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Ver video' }));

    expect(await screen.findByLabelText('Reproductor del video')).toHaveAttribute('src', 'https://bucket.example/one');
    expect(screen.getByRole('heading', { name: 'Su video · Sentadilla con barra' })).toBeInTheDocument();
    expect(calls.map((call) => call.path)).toContain('/api/v1/patients/a1/workout-videos/v1/url');
  });

  it('says the video is gone once it expired, without a way to play it', async () => {
    serveVideos([video({ status: 'expired' })]);
    show();

    expect(await screen.findByText('El video ya no está disponible.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver video' })).not.toBeInTheDocument();
    expect(screen.queryByText('1 video')).not.toBeInTheDocument();
  });

  it('shows nothing about video when the exercise has none', async () => {
    show();

    await screen.findByText('Sentadilla con barra');
    expect(screen.queryByRole('button', { name: 'Ver video' })).not.toBeInTheDocument();
    expect(screen.queryByText(/video/i)).not.toBeInTheDocument();
  });
});

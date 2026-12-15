import type { WorkoutExercise, WorkoutLogDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { groupByDay, logsOn, sessionTimes, setsLine } from './logDays';

const summary = { setCount: 0, volumeKg: 0, timeMinutes: 0, previousVolumeKg: null, volumeDiffKg: null, progressedCount: 0, durationMinutes: null, exercises: [] };
const log = (id: string, date: string, extra: Partial<WorkoutLogDto> = {}): WorkoutLogDto => ({
  videos: [],
  id,
  date,
  sessionDay: date,
  version: 1,
  updatedAt: '2026-12-08T17:00:00.000Z',
  startedAt: null,
  finishedAt: null,
  sessionTitle: id,
  exercises: [],
  summary,
  ...extra,
});

// The server answers newest first.
const fromServer = [log('late', '2026-12-08'), log('early', '2026-12-08'), log('old', '2026-12-05')];

describe('groupByDay', () => {
  it('keeps the days newest first and puts the sessions of a day in the order they were started', () => {
    const days = groupByDay(fromServer);
    expect(days.map((day) => day.date)).toEqual(['2026-12-08', '2026-12-05']);
    expect(days[0]!.logs.map((item) => item.id)).toEqual(['early', 'late']);
  });

  it('is empty without logs', () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe('logsOn', () => {
  it('reads every log of the day in the order they were started', () => {
    expect(logsOn(fromServer, '2026-12-08').map((item) => item.id)).toEqual(['early', 'late']);
    expect(logsOn(fromServer, '2026-12-06')).toEqual([]);
  });

  it('does not change the list it reads', () => {
    logsOn(fromServer, '2026-12-08');
    expect(fromServer.map((item) => item.id)).toEqual(['late', 'early', 'old']);
  });
});

describe('sessionTimes', () => {
  // 17:05 and 17:57 in Mexico City (UTC-6).
  const times = { startedAt: '2026-12-08T23:05:00.000Z', finishedAt: '2026-12-08T23:57:00.000Z' };

  it('tells the start, the end and the minutes', () => {
    expect(sessionTimes({ ...times, summary: { ...summary, durationMinutes: 52 } })).toBe('17:05 a 17:57 · 52 min');
  });

  it('writes an hour and its minutes from sixty on', () => {
    expect(sessionTimes({ ...times, summary: { ...summary, durationMinutes: 64 } })).toBe('17:05 a 17:57 · 1 h 4 min');
    expect(sessionTimes({ ...times, summary: { ...summary, durationMinutes: 60 } })).toBe('17:05 a 17:57 · 1 h');
  });

  it('leaves the minutes out when there are none', () => {
    expect(sessionTimes({ ...times, summary })).toBe('17:05 a 17:57');
  });

  it('is null when no set was ticked', () => {
    expect(sessionTimes({ startedAt: null, finishedAt: null, summary })).toBeNull();
  });
});

describe('setsLine', () => {
  const set = (done: boolean, extra: Partial<WorkoutExercise['sets'][number]>) => ({ id: 's', type: 'working' as const, extra: false, done, ...extra });

  it('lists the reps and the weight of the sets she did', () => {
    const exercise = { measure: 'reps_weight' as const, sets: [set(true, { reps: 10, weightKg: 30 }), set(true, { reps: 9, weightKg: 27.5 }), set(false, { reps: 8, weightKg: 30 })] };
    expect(setsLine(exercise)).toBe('10 × 30 kg, 9 × 27.5 kg');
  });

  it('writes the weights in pounds when she trains in pounds', () => {
    const exercise = { measure: 'reps_weight' as const, sets: [set(true, { reps: 10, weightKg: 30 })] };
    expect(setsLine(exercise, 'lb')).toBe('10 × 66.1 lb');
  });

  it('lists only the reps of a bodyweight set', () => {
    expect(setsLine({ measure: 'reps_weight', sets: [set(true, { reps: 15 })] })).toBe('15');
  });

  it('lists the time of a timed exercise', () => {
    expect(setsLine({ measure: 'time', sets: [set(true, { durationSeconds: 45 }), set(true, { durationSeconds: 90 })] })).toBe('45 s, 1 min 30 s');
  });

  it('is empty when no set was done', () => {
    expect(setsLine({ measure: 'reps_weight', sets: [set(false, { reps: 10 })] })).toBe('');
  });
});

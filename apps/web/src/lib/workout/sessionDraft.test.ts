import type { RoutineSession, WorkoutLogDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import {
  anyDone,
  applySaved,
  buildDraft,
  exerciseFinished,
  incompleteCount,
  missingCells,
  planLine,
  sanitizeReps,
  sanitizeRir,
  sanitizeWeight,
  sessionComplete,
  sessionReducer,
  setComplete,
  setLabels,
  toSaveBody,
} from './sessionDraft';

const EX_ID = 'a'.repeat(24);
const session: RoutineSession = {
  title: 'Pierna',
  exercises: [
    {
      exerciseId: EX_ID,
      nameSnapshot: 'Sentadilla con barra',
      categoryNameSnapshot: 'Pierna',
      equipmentNameSnapshot: 'Barra',
      measure: 'reps_weight' as const,
      rest: 90,
      notes: 'Baja hasta donde la rodilla no moleste.',
      series: [
        { type: 'warmup', reps: '10', load: '20', durationSeconds: null },
        { type: 'working', reps: '10', load: '45', durationSeconds: null },
        { type: 'working', reps: '8-12', load: 'banda roja', durationSeconds: null },
      ],
    },
  ],
};

const log = (overrides: Partial<WorkoutLogDto> = {}): WorkoutLogDto => ({
  videos: [],
  id: 'log1',
  date: '2026-12-08',
  sessionDay: '2026-12-08',
  version: 3,
  updatedAt: '2026-12-08T17:00:00.000Z',
  startedAt: null,
  finishedAt: null,
  summary: { setCount: 0, volumeKg: 0, timeMinutes: 0, previousVolumeKg: null, volumeDiffKg: null, progressedCount: 0, durationMinutes: null, exercises: [] },
  sessionTitle: 'Pierna',
  exercises: [
    {
      id: 'e1e1e1e1e1e1e1e1',
      exerciseId: EX_ID,
      nameSnapshot: 'Sentadilla con barra',
      measure: 'reps_weight',
      coachComment: 'Quédate en 40 kg.',
      sets: [
        { id: 's1s1s1s1s1s1s1s1', type: 'warmup', extra: false, done: true, reps: 10, weightKg: 20 },
        { id: 's2s2s2s2s2s2s2s2', type: 'working', extra: false, done: false },
        { id: 's3s3s3s3s3s3s3s3', type: 'working', extra: false, done: false },
      ],
    },
  ],
  ...overrides,
});

describe('buildDraft from the plan', () => {
  const draft = buildDraft({ sessionDay: '2026-12-08', session, log: null });

  it('has one set per set of the plan, in order, with the types of the plan', () => {
    expect(draft.version).toBe(0);
    expect(draft.exercises[0]!.sets.map((set) => set.type)).toEqual(['warmup', 'working', 'working']);
    expect(draft.exercises[0]!.sets.every((set) => !set.done && !set.extra)).toBe(true);
  });

  it('offers numbers of the plan as suggestions and keeps free text as a hint', () => {
    const [first, , third] = draft.exercises[0]!.sets;
    expect(first).toMatchObject({ reps: '10', weightKg: '20', edited: false });
    expect(third).toMatchObject({ reps: '', weightKg: '', hintReps: '8-12', hintLoad: 'banda roja' });
  });
});

describe('buildDraft from a saved log', () => {
  const draft = buildDraft({ sessionDay: '2026-12-08', session, log: log() });

  it('keeps the version, ids, ticks and the comment of the coach', () => {
    expect(draft.version).toBe(3);
    const [exercise] = draft.exercises;
    expect(exercise).toMatchObject({ id: 'e1e1e1e1e1e1e1e1', coachComment: 'Quédate en 40 kg.', rest: 90 });
    expect(exercise!.sets[0]).toMatchObject({ id: 's1s1s1s1s1s1s1s1', done: true, reps: '10', weightKg: '20', edited: true });
  });

  it('keeps suggesting the plan on sets that have nothing yet', () => {
    expect(draft.exercises[0]!.sets[1]).toMatchObject({ reps: '10', weightKg: '45', edited: false });
  });

  it('adds the exercises of the plan that the log does not have', () => {
    const other = { ...session.exercises[0]!, exerciseId: 'b'.repeat(24), nameSnapshot: 'Zancadas' };
    const next = buildDraft({ sessionDay: '2026-12-08', session: { ...session, exercises: [...session.exercises, other] }, log: log() });
    expect(next.exercises.map((exercise) => exercise.name)).toEqual(['Sentadilla con barra', 'Zancadas']);
  });

  it('works without the plan of that day (it only has what was logged)', () => {
    const next = buildDraft({ sessionDay: '2026-12-08', session: null, log: log() });
    expect(next.exercises[0]).toMatchObject({ rest: null, planSets: [] });
  });
});

describe('sessionReducer', () => {
  const start = () => buildDraft({ sessionDay: '2026-12-08', session, log: null });

  it('types a value and marks the set as edited', () => {
    const next = sessionReducer(start(), { type: 'setField', exercise: 0, set: 1, field: 'reps', value: '12' });
    expect(next.exercises[0]!.sets[1]).toMatchObject({ reps: '12', edited: true });
  });

  it('ignores a keystroke that is not a valid value', () => {
    const state = start();
    expect(sessionReducer(state, { type: 'setField', exercise: 0, set: 1, field: 'rir', value: '9' })).toBe(state);
    expect(sessionReducer(state, { type: 'setField', exercise: 0, set: 1, field: 'weightKg', value: '4x' })).toBe(state);
  });

  it('ticks and unticks a set', () => {
    const ticked = sessionReducer(start(), { type: 'toggleDone', exercise: 0, set: 0 });
    expect(ticked.exercises[0]!.sets[0]!.done).toBe(true);
    expect(sessionReducer(ticked, { type: 'toggleDone', exercise: 0, set: 0 }).exercises[0]!.sets[0]!.done).toBe(false);
  });

  it('adds an extra set that copies the last one, and removes only extras', () => {
    const added = sessionReducer(start(), { type: 'addSet', exercise: 0 });
    const sets = added.exercises[0]!.sets;
    expect(sets).toHaveLength(4);
    expect(sets[3]).toMatchObject({ extra: true, type: 'working', done: false });
    const removed = sessionReducer(added, { type: 'removeExtraSet', exercise: 0 });
    expect(removed.exercises[0]!.sets).toHaveLength(3);
    expect(sessionReducer(removed, { type: 'removeExtraSet', exercise: 0 })).toBe(removed);
  });

  it('never removes an extra set that the coach commented on', () => {
    const state = sessionReducer(start(), { type: 'addSet', exercise: 0 });
    state.exercises[0]!.sets[3]!.coachComment = 'Bien';
    expect(sessionReducer(state, { type: 'removeExtraSet', exercise: 0 })).toBe(state);
  });

  it('keeps the notes', () => {
    const noted = sessionReducer(start(), { type: 'setSetNote', exercise: 0, set: 1, note: 'Me molestó' });
    expect(noted.exercises[0]!.sets[1]!.note).toBe('Me molestó');
    expect(sessionReducer(noted, { type: 'setExerciseNote', exercise: 0, note: 'Subir peso' }).exercises[0]!.note).toBe('Subir peso');
  });
});

describe('exerciseFinished', () => {
  it('is true only when every set is ticked', () => {
    let state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    expect(exerciseFinished(state.exercises[0]!)).toBe(false);
    for (const set of [0, 1, 2]) state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set });
    expect(exerciseFinished(state.exercises[0]!)).toBe(true);
  });
});

describe('toSaveBody', () => {
  it('sends the version, the day, and the ids that exist', () => {
    const body = toSaveBody(buildDraft({ sessionDay: '2026-12-08', session, log: log() }));
    expect(body).toMatchObject({ version: 3 });
    // The session travels in the URL, not in the body.
    expect(body).not.toHaveProperty('sessionDay');
    expect(body.exercises[0]).toMatchObject({ id: 'e1e1e1e1e1e1e1e1', exerciseId: EX_ID });
    expect(body.exercises[0]!.sets[0]).toEqual({ id: 's1s1s1s1s1s1s1s1', done: true, reps: 10, weightKg: 20 });
  });

  it('does not send suggestions the patient never touched or ticked', () => {
    const body = toSaveBody(buildDraft({ sessionDay: '2026-12-08', session, log: null }));
    expect(body.exercises[0]!.sets[1]).toEqual({ done: false });
  });

  it('sends what she typed, and the suggestion of a set she ticked', () => {
    let state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set: 1 });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 1, field: 'rir', value: '2' });
    state = sessionReducer(state, { type: 'setSetNote', exercise: 0, set: 1, note: ' Pesada ' });
    expect(toSaveBody(state).exercises[0]!.sets[1]).toEqual({ done: true, reps: 10, weightKg: 45, rir: 2, note: 'Pesada' });
  });

  it('sends the decimal weight with a point', () => {
    let state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 2, field: 'weightKg', value: '42,5' });
    expect(toSaveBody(state).exercises[0]!.sets[2]).toMatchObject({ weightKg: 42.5 });
  });
});

describe('applySaved', () => {
  it('takes ids, version, type and comments from the server and keeps what she is typing', () => {
    let state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 1, field: 'reps', value: '11' });
    const saved = applySaved(state, log({ version: 1 }));
    expect(saved.version).toBe(1);
    expect(saved.exercises[0]).toMatchObject({ id: 'e1e1e1e1e1e1e1e1', coachComment: 'Quédate en 40 kg.' });
    expect(saved.exercises[0]!.sets[1]).toMatchObject({ id: 's2s2s2s2s2s2s2s2', reps: '11', done: false });
  });
});

describe('sanitizers', () => {
  it('reps: digits only, up to 1000', () => {
    expect(sanitizeReps('12')).toBe('12');
    expect(sanitizeReps('1a2')).toBeNull();
    expect(sanitizeReps('1001')).toBeNull();
    expect(sanitizeReps('')).toBe('');
  });

  it('weight: up to two decimals, comma or point, up to 1000', () => {
    expect(sanitizeWeight('42,5')).toBe('42.5');
    expect(sanitizeWeight('42.55')).toBe('42.55');
    expect(sanitizeWeight('42.555')).toBeNull();
    expect(sanitizeWeight('1000.5')).toBeNull();
    expect(sanitizeWeight('4x')).toBeNull();
  });

  it('rir: a single digit from 0 to 5', () => {
    expect(sanitizeRir('5')).toBe('5');
    expect(sanitizeRir('6')).toBeNull();
    expect(sanitizeRir('12')).toBeNull();
  });
});

describe('planLine', () => {
  it('summarizes warm-ups, working sets, load and rest', () => {
    const [exercise] = buildDraft({ sessionDay: '2026-12-08', session: { title: 'x', exercises: [{ ...session.exercises[0]!, series: [
      { type: 'warmup', reps: '10', load: '20', durationSeconds: null },
      { type: 'working', reps: '10', load: '45', durationSeconds: null },
      { type: 'working', reps: '10', load: '45', durationSeconds: null },
    ] }] }, log: null }).exercises;
    expect(planLine(exercise!)).toBe('1 de aprox. + 2 × 10 · 45 kg · 90 s');
  });

  it('leaves out what the plan does not say', () => {
    const [exercise] = buildDraft({ sessionDay: '2026-12-08', session: { title: 'x', exercises: [{ ...session.exercises[0]!, rest: null, series: [{ type: 'working', reps: '', load: '', durationSeconds: null }] }] }, log: null }).exercises;
    expect(planLine(exercise!)).toBe('1 serie');
  });
});

describe('setLabels and anyDone', () => {
  it('numbers the normal sets and names the others', () => {
    const state = buildDraft({
      sessionDay: '2026-12-08',
      session: { title: 'x', exercises: [{ ...session.exercises[0]!, series: [
        { type: 'warmup', reps: '', load: '', durationSeconds: null },
        { type: 'working', reps: '', load: '', durationSeconds: null },
        { type: 'working', reps: '', load: '', durationSeconds: null },
        { type: 'failure', reps: '', load: '', durationSeconds: null },
        { type: 'drop', reps: '', load: '', durationSeconds: null },
      ] }] },
      log: null,
    });
    expect(setLabels(state.exercises[0]!)).toEqual(['Aprox.', '1', '2', 'Fallo', 'Drop']);
  });

  it('knows when something was ticked', () => {
    const state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    expect(anyDone(state)).toBe(false);
    expect(anyDone(sessionReducer(state, { type: 'toggleDone', exercise: 0, set: 0 }))).toBe(true);
  });
});

describe('a day that can be finished', () => {
  const start = () => buildDraft({ sessionDay: '2026-12-08', session, log: null });

  it('needs every set ticked, with reps, weight and RER', () => {
    let state = start();
    expect(incompleteCount(state)).toBe(3);
    expect(sessionComplete(state)).toBe(false);
    // Ticked, but the RER is missing: not complete.
    for (const set of [0, 1, 2]) state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set });
    expect(sessionComplete(state)).toBe(false);
  });

  it('does not count a suggestion as typed: free-text targets still ask for numbers', () => {
    let state = start();
    for (const set of [0, 1, 2]) {
      state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set });
      state = sessionReducer(state, { type: 'setField', exercise: 0, set, field: 'rir', value: '2' });
    }
    // The third set of the plan says "8-12" and "banda roja": there is no number to take.
    expect(incompleteCount(state)).toBe(1);
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 2, field: 'reps', value: '10' });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 2, field: 'weightKg', value: '30' });
    expect(sessionComplete(state)).toBe(true);
  });
});

describe('the cells that are missing', () => {
  it('names the set and what it lacks, in the order of the screen', () => {
    let state = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set: 0 });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 0, field: 'rir', value: '2' });
    const missing = missingCells(state);
    // The first set is complete (the suggestion of the plan fills reps and weight); the others lack RER and ✓, and the third its numbers.
    expect(missing.map(({ set }) => set)).toEqual([1, 2]);
    expect(missing[0]?.parts).toEqual(['rir', 'done']);
    expect(missing[1]?.parts).toEqual(['reps', 'weight', 'rir', 'done']);
    expect(missing.length).toBe(incompleteCount(state));
  });
});

describe('a time exercise', () => {
  const plank: RoutineSession = {
    title: 'Core',
    exercises: [
      {
        ...session.exercises[0]!,
        exerciseId: 'c'.repeat(24),
        nameSnapshot: 'Plancha',
        measure: 'time',
        series: [
          { type: 'working', reps: '', load: '', durationSeconds: 45 },
          { type: 'working', reps: '', load: '', durationSeconds: 45 },
        ],
      },
    ],
  };
  const start = () => buildDraft({ sessionDay: '2026-12-08', session: plank, log: null });

  it('suggests the target time of the plan and no reps or weight', () => {
    expect(start().exercises[0]!.sets[0]).toMatchObject({ measure: 'time', durationSeconds: 45, reps: '', weightKg: '', edited: false });
    expect(planLine(start().exercises[0]!)).toBe('2 × 45 s · desc. 90 s'.replace('desc. ', ''));
  });

  it('sends the duration and RER, never reps or weight, once the set is ticked', () => {
    let state = sessionReducer(start(), { type: 'setDuration', exercise: 0, set: 0, seconds: 50 });
    state = sessionReducer(state, { type: 'setField', exercise: 0, set: 0, field: 'rir', value: '2' });
    state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set: 0 });
    expect(toSaveBody(state).exercises[0]!.sets[0]).toEqual({ done: true, durationSeconds: 50, rir: 2 });
  });

  it('counts a ticked time set as complete without RER, but a reps set still needs it', () => {
    let state = sessionReducer(start(), { type: 'setDuration', exercise: 0, set: 0, seconds: 50 });
    state = sessionReducer(state, { type: 'toggleDone', exercise: 0, set: 0 });
    expect(setComplete(state.exercises[0]!.sets[0]!)).toBe(true);
    expect(missingCells(state)[0]?.parts ?? []).not.toContain('rir');
    expect(toSaveBody(state).exercises[0]!.sets[0]).toEqual({ done: true, durationSeconds: 50 });
  });

  it('does not send the suggestion nobody touched', () => {
    expect(toSaveBody(start()).exercises[0]!.sets[0]).toEqual({ done: false });
  });

  it('asks only for the tick and the time, not for reps, weight or RER, to count a set as complete', () => {
    const state = sessionReducer(start(), { type: 'toggleDone', exercise: 0, set: 0 });
    expect(incompleteCount(state)).toBe(1);
  });

  it('reads the saved duration and keeps the measure of the log', () => {
    const saved = log({
      exercises: [
        {
          id: 'e1e1e1e1e1e1e1e1',
          exerciseId: 'c'.repeat(24),
          nameSnapshot: 'Plancha',
          measure: 'time',
          sets: [{ id: 's1s1s1s1s1s1s1s1', type: 'working', extra: false, done: true, durationSeconds: 60, rir: 1 }],
        },
      ],
    });
    const draft = buildDraft({ sessionDay: '2026-12-08', session: plank, log: saved });
    expect(draft.exercises[0]!.sets[0]).toMatchObject({ measure: 'time', durationSeconds: 60, edited: true, rir: '1' });
  });

  it('adds an extra set that is a time set too', () => {
    const state = sessionReducer(start(), { type: 'addSet', exercise: 0 });
    expect(state.exercises[0]!.sets[2]).toMatchObject({ measure: 'time', extra: true, durationSeconds: 45 });
  });
});

describe('owner session', () => {
  const ownerLog = (): Parameters<typeof buildDraft>[0]['log'] => ({
    ...log(),
    exercises: [
      {
        id: 'entry-planned',
        exerciseId: EX_ID,
        nameSnapshot: 'Sentadilla con barra',
        measure: 'reps_weight',
        extra: false,
        sets: [
          { id: 's1', type: 'warmup', extra: false, done: true, reps: 10, weightKg: 20 },
          { id: 's2', type: 'working', extra: false, done: false },
          { id: 's3', type: 'drop', extra: true, done: false },
        ],
      },
      {
        id: 'entry-extra',
        exerciseId: 'b'.repeat(24),
        nameSnapshot: 'Hip thrust',
        measure: 'reps_weight',
        extra: true,
        sets: [
          { id: 's4', type: 'working', extra: false, done: false },
          { id: 's5', type: 'failure', extra: false, done: false },
        ],
      },
    ],
  });

  it('reads an exercise added for the day as one without a plan, and keeps the ones of the routine apart', () => {
    const draft = buildDraft({ sessionDay: '2026-12-08', session, log: ownerLog() });
    expect(draft.exercises.map((exercise) => exercise.extra)).toEqual([false, true]);
    expect(planLine(draft.exercises[1]!)).toBe('Extra de hoy');
    expect(draft.exercises[1]?.planSets).toEqual([]);
    expect(draft.exercises[0]?.planSets).toHaveLength(3);
  });

  it('adds an exercise for the day with three empty sets, after the others', () => {
    const start = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    const next = sessionReducer(start, { type: 'addExercise', added: { exerciseId: 'c'.repeat(24), name: 'Zancadas', measure: 'reps_weight' } });
    expect(next.exercises).toHaveLength(2);
    const added = next.exercises[1]!;
    expect(added).toMatchObject({ name: 'Zancadas', extra: true, rest: null });
    expect(added.sets).toHaveLength(3);
    expect(added.sets.every((set) => set.type === 'working' && !set.done && set.reps === '')).toBe(true);
  });

  it('adds a set of the type she picks, at the end, and sends the type', () => {
    const start = buildDraft({ sessionDay: '2026-12-08', session, log: null });
    const next = sessionReducer(start, { type: 'addSet', exercise: 0, setType: 'drop' });
    expect(next.exercises[0]?.sets.at(-1)).toMatchObject({ type: 'drop', extra: true });
    expect(setLabels(next.exercises[0]!).at(-1)).toBe('Drop');
    expect(toSaveBody(next, true).exercises[0]?.sets.at(-1)).toMatchObject({ type: 'drop' });
    // The patient's body has no type: her plan says it.
    expect(toSaveBody(next).exercises[0]?.sets.at(-1)).not.toHaveProperty('type');
  });

  it('removes an exercise of the day only while nothing is ticked in it, and never leaves the session empty', () => {
    const draft = buildDraft({ sessionDay: '2026-12-08', session, log: ownerLog() });
    expect(sessionReducer(draft, { type: 'removeExercise', exercise: 0 })).toBe(draft);
    const without = sessionReducer(draft, { type: 'removeExercise', exercise: 1 });
    expect(without.exercises.map((exercise) => exercise.name)).toEqual(['Sentadilla con barra']);
    const ticked = sessionReducer(draft, { type: 'toggleDone', exercise: 1, set: 0 });
    expect(sessionReducer(ticked, { type: 'removeExercise', exercise: 1 })).toBe(ticked);
    const alone = sessionReducer(buildDraft({ sessionDay: '2026-12-08', session: { title: 'x', exercises: [] }, log: null }), {
      type: 'addExercise',
      added: { exerciseId: 'c'.repeat(24), name: 'Zancadas', measure: 'reps_weight' },
    });
    expect(sessionReducer(alone, { type: 'removeExercise', exercise: 0 })).toBe(alone);
  });

  it('lets her take the sets of an exercise of the day away one by one, but not the first', () => {
    let draft = buildDraft({ sessionDay: '2026-12-08', session, log: ownerLog() });
    draft = sessionReducer(draft, { type: 'removeExtraSet', exercise: 1 });
    expect(draft.exercises[1]?.sets).toHaveLength(1);
    expect(sessionReducer(draft, { type: 'removeExtraSet', exercise: 1 })).toBe(draft);
  });
});

import type { ExerciseDto, PatientDetail, PlanDetail } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { messages } from '@/lib/messages/es-MX';
import { failure, success } from '@/test/apiResponses';
import { PlansTab } from './PlansTab';

const text = messages.plans.editor;
const routine = messages.routineEditor;
const patient = { id: 'a1', firstName: 'Ana' } as PatientDetail;

const detail: PlanDetail = {
  id: '3',
  patientId: 'a1',
  title: 'Fase 3',
  startDate: '2026-12-14',
  endDate: '2027-01-10',
  status: 'draft',
  weekCount: 4,
  isExpired: false,
  copiedFromPlanId: null,
  createdAt: '2026-12-01T12:00:00.000Z',
  routine: {
    baseWeek: [
      {
        weekday: 'tue',
        title: 'Pierna',
        exercises: [
          {
            exerciseId: 'old',
            nameSnapshot: 'Prensa',
            categoryNameSnapshot: 'Pierna',
            equipmentNameSnapshot: 'Máquina',
            measure: 'reps_weight' as const,
            series: [{ type: 'working', reps: '10', load: '40 kg', durationSeconds: null }],
            rest: 90,
            notes: '',
          },
        ],
      },
    ],
    overrides: [],
  },
  diet: { days: [], notes: 'Agua' },
  templateRefs: { routineTemplateId: null, dietTemplateId: null },
};

const exercise = (id: string, name: string, active = true, measure: ExerciseDto['measure'] = 'reps_weight'): ExerciseDto => ({
  id,
  name,
  categoryId: 'c',
  categoryName: 'Pierna',
  equipmentId: 'e',
  equipmentName: 'Barra',
  measure,
  imageUrl: null,
  isCustom: true,
  active,
});

let patches: Record<string, unknown>[] = [];
let requested: string[] = [];

const serve = (onPatch: () => Response = () => success(detail)) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const path = input.replace('/api/v1', '');
      requested.push(path);
      if (init.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return onPatch();
      }
      if (path.startsWith('/exercise-categories')) return success([{ id: 'c', name: 'Pierna', active: true, isCustom: true }]);
      if (path.startsWith('/exercise-equipment')) return success([]);
      if (path.startsWith('/exercises')) {
        const items = path.includes('includeArchived')
          ? [exercise('old', 'Prensa', false), exercise('new', 'Sentadilla'), exercise('plank', 'Plancha', true, 'time')]
          : [exercise('new', 'Sentadilla'), exercise('plank', 'Plancha', true, 'time')];
        return success(items);
      }
      return success(path === '/plans/3' ? detail : [detail]);
    }),
  );
};

const open = async () => {
  render(
    <ToastProvider>
      <PlansTab patient={patient} />
    </ToastProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: messages.plans.editNamed('Fase 3') }));
  const dialog = screen.getByRole('dialog', { name: text.title });
  await within(dialog).findByDisplayValue('Fase 3');
  return { user, dialog };
};

beforeEach(() => {
  patches = [];
  requested = [];
  serve();
});

afterEach(() => vi.unstubAllGlobals());

describe('plan editor', () => {
  it('opens on the first day with content and marks an archived exercise', async () => {
    const { dialog } = await open();
    expect(within(dialog).getByDisplayValue('Pierna')).toBeInTheDocument();
    expect(await within(dialog).findByText(routine.archived)).toBeInTheDocument();
    expect(within(dialog).getByText(text.draftHint)).toBeInTheDocument();
  });

  it('adds an exercise from the library and saves ids only, keeping the diet', async () => {
    const { user, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: routine.addExercise }));
    await user.click(await screen.findByRole('button', { name: /Pierna/ }));
    await user.click(await screen.findByRole('button', { name: routine.picker.add('Sentadilla') }));
    await user.type(within(dialog).getAllByLabelText(routine.repsOf(1))[1]!, '12');
    await user.click(within(dialog).getByRole('button', { name: text.save }));
    expect(await screen.findByText(text.saved)).toBeInTheDocument();
    expect(patches[0]).toMatchObject({
      routine: {
        baseWeek: [
          {
            weekday: 'tue',
            exercises: [
              { exerciseId: 'old', rest: 90 },
              { exerciseId: 'new', rest: null, series: [{ type: 'working', reps: '12', load: '', durationSeconds: null }] },
            ],
          },
        ],
      },
      diet: { days: [], notes: 'Agua' },
    });
    expect(screen.queryByRole('dialog', { name: text.title })).not.toBeInTheDocument();
  });

  it('shows one time field per set for a time exercise and saves the seconds', async () => {
    const { user, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: routine.addExercise }));
    await user.click(await screen.findByRole('button', { name: /Pierna/ }));
    await user.click(await screen.findByRole('button', { name: routine.picker.add('Plancha') }));
    // The old exercise keeps its reps and weight; the new one has a time field instead.
    expect(within(dialog).getAllByLabelText(routine.repsOf(1))).toHaveLength(1);
    await user.type(within(dialog).getByLabelText(routine.durationOf(1)), '45');
    await user.click(within(dialog).getByRole('button', { name: 'min' }));
    expect(within(dialog).getByLabelText(routine.durationOf(1))).toHaveValue('45');
    await user.click(within(dialog).getByRole('button', { name: 'seg' }));
    await user.clear(within(dialog).getByLabelText(routine.durationOf(1)));
    await user.type(within(dialog).getByLabelText(routine.durationOf(1)), '1.5');
    await user.click(within(dialog).getByRole('button', { name: 'min' }));
    await user.click(within(dialog).getByRole('button', { name: text.save }));
    expect(await screen.findByText(text.saved)).toBeInTheDocument();
    expect(patches[0]).toMatchObject({
      routine: { baseWeek: [{ exercises: [{ exerciseId: 'old' }, { exerciseId: 'plank', series: [{ type: 'working', reps: '', load: '', durationSeconds: 90 }] }] }] },
    });
  });

  it('shows why it could not save, next to the button, and stays open', async () => {
    serve(() => failure(400, 'Algún ejercicio ya no existe.'));
    const { user, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: text.save }));
    expect(await within(dialog).findByText('Algún ejercicio ya no existe.')).toBeInTheDocument();
  });

  it('asks before leaving with changes, with Cancel, the X or Escape', async () => {
    const { user, dialog } = await open();
    await user.type(within(dialog).getByLabelText(messages.plans.form.name), ' bis');
    const asked = () => screen.getByRole('dialog', { name: text.discard.title });
    for (const leave of [
      () => user.click(within(dialog).getByRole('button', { name: messages.common.cancel })),
      () => user.click(within(dialog).getByRole('button', { name: messages.common.close })),
      () => user.keyboard('{Escape}'),
    ]) {
      await leave();
      await user.click(within(asked()).getByRole('button', { name: messages.common.cancel }));
      expect(within(dialog).getByDisplayValue('Fase 3 bis')).toBeInTheDocument();
    }
    await user.click(within(dialog).getByRole('button', { name: messages.common.close }));
    await user.click(within(asked()).getByRole('button', { name: text.discard.confirm }));
    expect(screen.queryByRole('dialog', { name: text.title })).not.toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('closes without asking when nothing changed', async () => {
    const { user, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: messages.common.cancel }));
    expect(screen.queryByRole('dialog', { name: text.title })).not.toBeInTheDocument();
  });

  it('opens the editor of a new draft right after creating it', async () => {
    render(
      <ToastProvider>
        <PlansTab patient={patient} />
      </ToastProvider>,
    );
    const user = userEvent.setup();
    vi.mocked(fetch).mockImplementationOnce(async () => success([]));
    await user.click(await screen.findByRole('button', { name: messages.plans.new }));
    await user.type(screen.getByLabelText(messages.plans.form.name), 'Fase 3');
    vi.mocked(fetch).mockImplementationOnce(async () => success(detail));
    await user.click(screen.getByRole('button', { name: messages.plans.form.create }));
    expect(await screen.findByRole('dialog', { name: text.title })).toBeInTheDocument();
  });
});

describe('applying a template', () => {
  const apply = messages.plans.applyTemplate;
  const template = {
    id: 'rt1',
    name: 'Fuerza 3 días',
    baseWeek: [{ weekday: 'fri', title: 'Espalda', exercises: [] }],
  };
  let applied: unknown[] = [];

  beforeEach(() => {
    applied = [];
    const base = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit) => {
        const path = input.replace('/api/v1', '');
        if (path.startsWith('/routine-templates')) {
          return new Response(
            JSON.stringify({ status: 'success', message: 'OK', data: [template], meta: { total: 1, page: 1, limit: 20, pages: 1 } }),
          );
        }
        if (path === '/plans/3/apply-template') {
          applied.push(JSON.parse(String(init.body)));
          return success({ ...detail, routine: { baseWeek: template.baseWeek, overrides: [] } });
        }
        return base(input, init);
      }),
    );
  });

  it('replaces the routine after she confirms and shows what the API gave back', async () => {
    const { user, dialog } = await open();

    await user.click(within(dialog).getByRole('button', { name: text.applyRoutine }));
    await user.click(await screen.findByRole('button', { name: /Fuerza 3 días/ }));
    expect(screen.getByText(apply.confirm.routine)).toBeInTheDocument();
    expect(applied).toEqual([]);
    await user.click(screen.getByRole('button', { name: apply.confirm.confirm }));

    expect(await screen.findByText(apply.done)).toBeInTheDocument();
    expect(applied).toEqual([{ kind: 'routine', templateId: 'rt1' }]);
    expect(await within(dialog).findByDisplayValue('Espalda')).toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue('Pierna')).not.toBeInTheDocument();
  });

  it('warns that what was not saved is lost', async () => {
    const { user, dialog } = await open();
    await user.type(within(dialog).getByDisplayValue('Fase 3'), ' B');

    await user.click(within(dialog).getByRole('button', { name: text.applyRoutine }));
    await user.click(await screen.findByRole('button', { name: /Fuerza 3 días/ }));

    expect(screen.getByText(new RegExp(apply.confirm.dirty.trim()))).toBeInTheDocument();
  });

  it('offers the diet templates in the diet section', async () => {
    const { user, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: text.diet }));

    expect(within(dialog).getByRole('button', { name: text.applyDiet })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: text.applyRoutine })).not.toBeInTheDocument();
  });
});

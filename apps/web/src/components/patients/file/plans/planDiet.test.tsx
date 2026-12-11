import type { PatientDetail, PlanDetail, PlanSummary } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { saveFile } from '@/lib/files/saveFile';
import { messages } from '@/lib/messages/es-MX';
import { failure, success } from '@/test/apiResponses';
import { PlansTab } from './PlansTab';

vi.mock('@/lib/files/saveFile', () => ({ saveFile: vi.fn() }));

const text = messages.plans;
const diet = messages.dietEditor;
const patient = { id: 'a1', firstName: 'Ana', phone: '' } as PatientDetail;

const summary = (id: string, status: PlanSummary['status']): PlanSummary => ({
  id,
  patientId: 'a1',
  title: `Fase ${id}`,
  startDate: '2026-11-16',
  endDate: '2026-12-12',
  status,
  weekCount: 4,
  isExpired: false,
  copiedFromPlanId: null,
  createdAt: '2026-11-16T12:00:00.000Z',
});

const detail = (id: string, status: PlanSummary['status']): PlanDetail => ({
  ...summary(id, status),
  routine: { baseWeek: [], overrides: [] },
  diet: {
    days: status === 'archived' ? [{ weekday: 'mon', meals: [{ name: 'Cena', notes: '', items: [{ foodName: 'Atún', portion: '1 lata' }] }] }] : [],
    notes: '',
  },
  templateRefs: { routineTemplateId: null, dietTemplateId: null },
});

let patches: Record<string, unknown>[] = [];
let pdf: () => Response = () => new Response('pdf');

beforeEach(() => {
  patches = [];
  pdf = () => new Response('pdf');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const path = input.replace('/api/v1', '');
      if (init.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return success(detail('3', 'draft'));
      }
      if (path.endsWith('/pdf')) return pdf();
      if (path.startsWith('/foods')) return success([{ id: 'f1', name: 'Avena', defaultPortion: '1 taza' }]);
      if (path.startsWith('/exercises')) return success([]);
      if (path === '/plans/3') return success(detail('3', 'draft'));
      if (path === '/plans/1') return success(detail('1', 'archived'));
      return success([summary('2', 'active'), summary('3', 'draft'), summary('1', 'archived')]);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const show = () => {
  render(
    <ToastProvider>
      <PlansTab patient={patient} />
    </ToastProvider>,
  );
  return userEvent.setup();
};

const openDiet = async () => {
  const user = show();
  await user.click(await screen.findByRole('button', { name: text.editNamed('Fase 3') }));
  const dialog = screen.getByRole('dialog', { name: text.editor.title });
  await within(dialog).findByDisplayValue('Fase 3');
  await user.click(within(dialog).getByRole('button', { name: text.editor.diet }));
  await user.click(within(dialog).getByRole('button', { name: diet.addMeal }));
  return { user, dialog };
};

describe('diet editor', () => {
  it('saves a meal with a food picked from the library', async () => {
    const { user, dialog } = await openDiet();
    await user.type(within(dialog).getByLabelText(diet.mealName), 'Desayuno');
    await user.type(within(dialog).getByRole('combobox', { name: diet.foodOf(1) }), 'av');
    await user.click(await within(dialog).findByRole('option', { name: /Avena/ }));
    await user.type(within(dialog).getByLabelText(diet.amountOf(1)), '1 1/2');
    await user.click(within(dialog).getByRole('button', { name: new RegExp(`^${diet.unitOf(1)}`) }));
    await user.click(within(dialog).getByRole('option', { name: messages.library.food.units.cup }));
    expect(within(dialog).getByLabelText(diet.amountOf(1))).toHaveValue('1 1/2');
    await user.click(within(dialog).getByRole('button', { name: text.editor.save }));
    expect(await screen.findByText(text.editor.saved)).toBeInTheDocument();
    expect(patches[0]).toMatchObject({
      diet: { days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 1/2 tazas' }] }] }] },
    });
  });

  it('keeps free text, and Escape closes only the suggestions', async () => {
    const { user, dialog } = await openDiet();
    const food = within(dialog).getByRole('combobox', { name: diet.foodOf(1) });
    await user.type(food, 'Mole');
    await within(dialog).findByRole('listbox');
    await user.keyboard('{Escape}');
    expect(within(dialog).queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: text.editor.discard.title })).not.toBeInTheDocument();
    expect(food).toHaveValue('Mole');
  });

  it('points at the meal without a name instead of saving', async () => {
    const { user, dialog } = await openDiet();
    await user.type(within(dialog).getByRole('combobox', { name: diet.foodOf(1) }), 'Mole');
    await user.click(within(dialog).getByRole('button', { name: text.editor.routine }));
    await user.click(within(dialog).getByRole('button', { name: text.editor.save }));
    expect(within(dialog).getByText(diet.errors.mealName)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(diet.mealName)).toHaveFocus();
    expect(patches).toEqual([]);
  });
});

describe('previous plans and PDF', () => {
  it('shows a previous plan without editing, and duplicates it', async () => {
    const user = show();
    await user.click(await screen.findByRole('button', { name: /^Ver Fase 1,/ }));
    const dialog = screen.getByRole('dialog', { name: 'Fase 1' });
    await user.click(await within(dialog).findByRole('button', { name: text.editor.diet }));
    expect(within(dialog).getByText('Atún')).toBeInTheDocument();
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: text.viewer.duplicate }));
    expect(screen.getByRole('dialog', { name: text.form.duplicateTitle })).toBeInTheDocument();
  });

  it('downloads the PDF of the active plan', async () => {
    const user = show();
    await user.click(await screen.findByRole('button', { name: text.pdfNamed('Fase 2') }));
    expect(saveFile).toHaveBeenCalledWith(expect.anything(), 'plan-2026-11-16.pdf');
  });

  it('says next to the button why there is no PDF', async () => {
    pdf = () => failure(429, 'Espera un momento antes de pedir otro PDF.');
    const user = show();
    await user.click(await screen.findByRole('button', { name: text.shareNamed('Fase 2') }));
    expect(await screen.findByText('Espera un momento antes de pedir otro PDF.')).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
  });
});

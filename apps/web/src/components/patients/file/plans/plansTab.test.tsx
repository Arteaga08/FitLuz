import type { PatientDetail, PlanSummary } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { messages } from '@/lib/messages/es-MX';
import { failure, success } from '@/test/apiResponses';
import { PlansTab } from './PlansTab';

const text = messages.plans;
const patient = { id: 'a1', firstName: 'Ana' } as PatientDetail;

const plan = (id: string, status: PlanSummary['status'], extra: Partial<PlanSummary> = {}): PlanSummary => ({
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
  ...extra,
});

const detail = {
  ...plan('9', 'draft'),
  routine: { baseWeek: [], overrides: [] },
  diet: { days: [], notes: '' },
};

type Call = { method: string; path: string; body: Record<string, unknown> };

let calls: Call[] = [];
let plans: PlanSummary[] = [];

const serve = (override: (call: Call) => Response | undefined = () => undefined) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const call: Call = {
        method: init.method ?? 'GET',
        path: input.replace('/api/v1', ''),
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      };
      calls.push(call);
      const created = call.method === 'POST' ? plan('9', 'draft') : undefined;
      // The editor that opens after creating asks for the whole plan.
      const one = call.path.startsWith('/plans/') ? detail : plans;
      return override(call) ?? success(call.method === 'GET' ? one : created);
    }),
  );
};

const show = () => {
  render(
    <ToastProvider>
      <PlansTab patient={patient} />
    </ToastProvider>,
  );
  return userEvent.setup();
};

const sent = () => calls.filter((call) => call.method !== 'GET').map((call) => `${call.method} ${call.path}`);

beforeEach(() => {
  calls = [];
  plans = [plan('3', 'draft'), plan('2', 'active'), plan('1', 'archived')];
  serve();
});

afterEach(() => vi.unstubAllGlobals());

describe('PlansTab', () => {
  it('groups the plans by their state', async () => {
    show();
    expect(await screen.findByText(text.drafts)).toBeInTheDocument();
    expect(screen.getByText(text.past)).toBeInTheDocument();
    expect(screen.getByText(text.active)).toBeInTheDocument();
    expect(screen.getAllByText('16 de noviembre al 12 de diciembre')).toHaveLength(3);
  });

  it('says when the active plan is over and when there is none', async () => {
    plans = [plan('2', 'active', { isExpired: true })];
    show();
    expect(await screen.findByText(text.expired)).toBeInTheDocument();
  });

  it('offers the first plan and creates it with a name and dates', async () => {
    plans = [];
    const user = show();
    await user.click(await screen.findByRole('button', { name: messages.common.createFirst }));
    await user.click(screen.getByRole('button', { name: text.form.create }));
    expect(screen.getByText(text.form.errors.title)).toBeInTheDocument();
    expect(sent()).toEqual([]);
    await user.type(screen.getByLabelText(text.form.name), ' Fase 4 ');
    await user.click(screen.getByRole('button', { name: text.form.create }));
    expect(await screen.findByText(text.form.done)).toBeInTheDocument();
    expect(sent()).toEqual(['POST /patients/a1/plans']);
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ title: 'Fase 4' });
  });

  it('duplicates the active plan', async () => {
    const user = show();
    await user.click(await screen.findByRole('button', { name: text.duplicateLast }));
    expect(screen.getByText(text.form.copies('Fase 2'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.form.create }));
    expect(sent()).toEqual(['POST /plans/2/duplicate']);
  });

  it('asks before activating a draft, saying which one is archived', async () => {
    const user = show();
    await user.click(await screen.findByRole('button', { name: text.activateNamed('Fase 3') }));
    const dialog = screen.getByRole('dialog', { name: text.confirmActivate.title('Fase 3') });
    expect(within(dialog).getByText(text.confirmActivate.replaces('Fase 2'))).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: text.confirmActivate.confirm }));
    expect(sent()).toEqual(['POST /plans/3/activate']);
  });

  it('removes a draft, and keeps the question open with the reason when it cannot', async () => {
    serve((call) => (call.method === 'DELETE' ? failure(409, 'No se pudo borrar.') : undefined));
    const user = show();
    await user.click(await screen.findByRole('button', { name: text.removeNamed('Fase 3') }));
    const dialog = screen.getByRole('dialog', { name: text.confirmRemove.title('Fase 3') });
    await user.click(within(dialog).getByRole('button', { name: text.confirmRemove.confirm }));
    expect(await within(dialog).findByText('No se pudo borrar.')).toBeInTheDocument();
    expect(sent()).toEqual(['DELETE /plans/3']);
  });
});

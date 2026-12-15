import type { PortalPlanDto } from '@app/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/test/apiResponses';
import { PlanPage } from './PlanPage';

const fetchMock = vi.fn<typeof fetch>();
const saveFile = vi.hoisted(() => vi.fn());
vi.mock('@/lib/files/saveFile', () => ({ saveFile }));

const plan: PortalPlanDto = {
  title: 'Definición',
  startDate: '2026-12-07',
  endDate: '2027-01-03',
  diet: {
    notes: 'Toma agua',
    days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: '2 huevos revueltos', portion: '' }], notes: '' }] }],
  },
  routine: {
    overrides: [],
    baseWeek: [{ weekday: 'mon', title: 'Empuje', exercises: [{ exerciseId: 'a'.repeat(24), nameSnapshot: 'Press de banca', categoryNameSnapshot: 'Pecho', equipmentNameSnapshot: 'Barra', measure: 'reps_weight', series: [{ type: 'working', reps: '10', load: '30 kg', durationSeconds: null }], rest: null, notes: '' }] }],
  },
};

const stub = (answer: 'plan' | 'none' | 'pdf-fails' = 'plan') =>
  fetchMock.mockImplementation(async (url) => {
    const path = String(url);
    if (path.includes('/portal/plan/pdf')) return answer === 'pdf-fails' ? failure(500, 'x') : new Response('pdf');
    if (path.includes('/portal/plan')) return answer === 'none' ? failure(404, 'Todavía no tienes un plan activo.') : success(plan);
    return failure(500, 'x');
  });

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  saveFile.mockReset();
  vi.unstubAllGlobals();
});

describe('Mi plan', () => {
  it('shows the diet first and switches to the routine inside the page', async () => {
    stub();
    const user = userEvent.setup();
    render(<PlanPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Mi plan' })).toBeInTheDocument();
    expect(screen.getByText(/Definición · del 7 de diciembre de 2026 al 3 de enero de 2027/)).toBeInTheDocument();
    expect(screen.getByText('2 huevos revueltos')).toBeInTheDocument();
    expect(screen.queryByText('Press de banca')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rutina' }));
    expect(screen.getByText('Press de banca')).toBeInTheDocument();
    expect(screen.queryByText('2 huevos revueltos')).not.toBeInTheDocument();
  });

  it('downloads the PDF of the plan', async () => {
    stub();
    const user = userEvent.setup();
    render(<PlanPage />);

    await user.click(await screen.findByRole('button', { name: 'Descargar PDF' }));
    await waitFor(() => expect(saveFile).toHaveBeenCalledWith(expect.anything(), 'mi-plan.pdf'));
  });

  it('says in plain words that the PDF could not be prepared', async () => {
    stub('pdf-fails');
    const user = userEvent.setup();
    render(<PlanPage />);

    await user.click(await screen.findByRole('button', { name: 'Descargar PDF' }));
    expect(await screen.findByText('No pudimos preparar el PDF, intenta de nuevo.')).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('shows the notice without a plan', async () => {
    stub('none');
    render(<PlanPage />);

    expect(await screen.findByRole('heading', { name: 'Aún no tienes plan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Descargar PDF' })).not.toBeInTheDocument();
  });
});

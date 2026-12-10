import type { MeasurementDto, PatientDetail } from '@app/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { failure, success } from '@/test/apiResponses';
import { TrackingTab } from './TrackingTab';

const patient = { id: 'a1', firstName: 'Ana' } as PatientDetail;

const record = (date: string, extra: Partial<MeasurementDto> = {}): MeasurementDto => ({
  id: date,
  patientId: 'a1',
  date,
  weightKg: 70,
  bmi: 26,
  heightCmSnapshot: 164,
  custom: [],
  notes: '',
  createdAt: `${date}T12:00:00.000Z`,
  updatedAt: `${date}T12:00:00.000Z`,
  ...extra,
});

// Newest first, as the API sends them.
const five = [
  record('2026-12-01', { weightKg: 68.4, bmi: 25.4, waistCm: 76, basalMetabolismKcal: 1431 }),
  record('2026-11-03', { weightKg: 70, waistCm: 78 }),
  record('2026-10-05', { weightKg: 72.1 }),
  record('2026-09-07', { weightKg: 74.2 }),
  record('2026-08-03', { weightKg: 75 }),
];

type Call = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> };

let calls: Call[] = [];
let records: MeasurementDto[] = [];

const serve = (override: (call: Call) => Response | undefined = () => undefined) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input, 'http://localhost');
      const call: Call = {
        method: init.method ?? 'GET',
        path: url.pathname.replace('/api/v1/patients/a1/measurements', ''),
        query: url.searchParams,
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      };
      calls.push(call);
      const custom = override(call);
      if (custom) return custom;
      if (call.method !== 'GET') return success(records[0]);
      if (call.path === '') {
        const meta = { total: records.length, page: 1, limit: 100, pages: 1 };
        return new Response(JSON.stringify({ status: 'success', message: 'OK', data: records, meta }));
      }
      if (call.path === '/series') {
        const key = call.query.get('metric') as 'weightKg';
        const points = [...records].reverse().flatMap((item) => (item[key] ? [{ date: item.date, value: item[key] }] : []));
        return success({ metric: { key, label: key, unit: '' }, points });
      }
      if (call.path === '/compare') {
        return success({
          from: call.query.get('from'),
          to: call.query.get('to'),
          rows: [{ key: 'weightKg', label: 'Peso', unit: 'kg', fromValue: 75, toValue: 68.4, diff: -6.6 }],
        });
      }
      return failure(404, 'No encontramos eso.');
    }),
  );
};

const show = () => {
  render(
    <ToastProvider>
      <TrackingTab patient={patient} />
    </ToastProvider>,
  );
  return userEvent.setup();
};

const sent = (method: string) => calls.filter((call) => call.method === method);

beforeEach(() => {
  calls = [];
  records = five;
  serve();
});
afterEach(() => vi.unstubAllGlobals());

describe('reading', () => {
  it('puts the last record against the previous one', async () => {
    show();

    const heading = await screen.findByRole('heading', { name: '1 de diciembre contra 3 de noviembre' });
    const latest = within(heading.closest('section')!);
    expect(latest.getByText('68.4')).toBeInTheDocument();
    expect(latest.getByText('−1.6')).toBeInTheDocument();
    expect(latest.getByText('1,431')).toBeInTheDocument();
    expect(latest.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Peso',
      'Grasa corporal',
      'Grasa visceral',
      'IMC',
      'Músculo',
      'Metabolismo basal',
      'Cintura',
      'Abdomen',
      'Cadera',
    ]);
  });

  it('says it is the first record and cannot compare yet', async () => {
    records = [five[0]!];
    show();

    expect(await screen.findByRole('heading', { name: 'Primer registro, 1 de diciembre' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comparar dos fechas' })).toBeDisabled();
    expect(await screen.findByText('Con dos registros de peso verás la gráfica.')).toBeInTheDocument();
  });

  it('invites to measure when there is nothing, without exports', async () => {
    records = [];
    show();

    expect(await screen.findByText('Todavía no hay mediciones.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nueva medición' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });

  it('pages the history four dates at a time, newest first', async () => {
    const user = show();
    const table = await screen.findByRole('table');
    const dates = () => within(table).getAllByRole('button').map((button) => button.getAttribute('aria-label'));

    expect(dates()).toHaveLength(4);
    expect(dates()[0]).toBe('Editar el registro del 1 de diciembre de 2026');
    expect(screen.getByRole('button', { name: 'Recientes' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Anteriores' }));

    expect(dates()).toEqual(['Editar el registro del 3 de agosto de 2026']);
    expect(screen.getByRole('button', { name: 'Anteriores' })).toBeDisabled();
  });

  it('draws the chosen measure', async () => {
    const user = show();
    expect(await screen.findByRole('img')).toHaveAccessibleName(
      'Peso: de 75.0 kg el 3 de agosto de 2026 a 68.4 kg el 1 de diciembre de 2026',
    );

    await user.click(screen.getByRole('button', { name: /Medida de la gráfica/ }));
    await user.click(screen.getByRole('option', { name: 'Cintura' }));

    expect(await screen.findByRole('img', { name: /^Cintura: de 78 cm/ })).toBeInTheDocument();
    expect(calls.at(-1)?.query.get('metric')).toBe('waistCm');
  });

  it('shows why a download failed', async () => {
    const refusal = 'Generaste varios PDF seguidos. Espera unos minutos e intenta de nuevo.';
    serve((call) => (call.path === '/export.pdf' ? failure(429, refusal) : undefined));
    const user = show();

    await user.click(await screen.findByRole('button', { name: 'PDF' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(refusal);
  });
});

describe('capturing', () => {
  const openNew = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Nueva medición' }));
    return within(screen.getByRole('dialog', { name: 'Nueva medición' }));
  };

  it('marks the wrong fields and sends nothing', async () => {
    const user = show();
    const form = await openNew(user);

    await user.type(form.getByRole('textbox', { name: 'Cintura (cm)' }), '900');
    await user.click(form.getByRole('button', { name: 'Guardar medición' }));

    expect(form.getByText('Escribe el peso (kg).')).toBeInTheDocument();
    expect(form.getByText('Debe estar entre 30 y 250.')).toBeInTheDocument();
    expect(sent('POST')).toHaveLength(0);
  });

  it('saves, says so and reads everything again', async () => {
    const user = show();
    const form = await openNew(user);

    await user.type(form.getByRole('textbox', { name: 'Peso (kg)' }), '67.9');
    const listReads = () => sent('GET').filter((call) => call.path === '').length;
    const reads = listReads();
    await user.click(form.getByRole('button', { name: 'Guardar medición' }));

    expect(await screen.findByText('Medición guardada.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent('POST')[0]?.body).toMatchObject({ weightKg: 67.9 });
    expect(listReads()).toBe(reads + 1);
  });

  it('keeps the form with the reason when that day already has a record', async () => {
    serve((call) => (call.method === 'POST' ? failure(409, 'Ya hay un registro de ese día; edítalo.') : undefined));
    const user = show();
    const form = await openNew(user);

    await user.type(form.getByRole('textbox', { name: 'Peso (kg)' }), '67.9');
    await user.click(form.getByRole('button', { name: 'Guardar medición' }));

    expect(await form.findByRole('alert')).toHaveTextContent('Ya hay un registro de ese día; edítalo.');
    expect(form.getByRole('textbox', { name: 'Peso (kg)' })).toHaveValue('67.9');
  });

  const openEdit = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Editar el registro del 3 de noviembre de 2026' }));
    return within(screen.getByRole('dialog', { name: 'Editar medición' }));
  };

  it('sends only what changed, with null for what was emptied', async () => {
    const user = show();
    const form = await openEdit(user);

    await user.clear(form.getByRole('textbox', { name: 'Cintura (cm)' }));
    await user.click(form.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(sent('PATCH')[0]).toMatchObject({ path: '/2026-11-03', body: { waistCm: null } });
    expect(Object.keys(sent('PATCH')[0]!.body)).toEqual(['waistCm']);
  });

  it('closes without asking the API when nothing changed', async () => {
    const user = show();
    const form = await openEdit(user);

    await user.click(form.getByRole('button', { name: 'Guardar cambios' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent('PATCH')).toHaveLength(0);
  });

  it('removes a record only after asking', async () => {
    const user = show();
    const form = await openEdit(user);

    await user.click(form.getByRole('button', { name: 'Borrar registro' }));
    const confirm = within(screen.getByRole('dialog', { name: '¿Borrar este registro?' }));
    expect(sent('DELETE')).toHaveLength(0);
    await user.click(confirm.getByRole('button', { name: 'Borrar' }));

    expect(await screen.findByText('Medición borrada.')).toBeInTheDocument();
    expect(sent('DELETE')[0]?.path).toBe('/2026-11-03');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('comparing two dates', () => {
  it('starts with the oldest against the newest and only offers days with a record', async () => {
    const user = show();
    await user.click(await screen.findByRole('button', { name: 'Comparar dos fechas' }));
    const compare = within(screen.getByRole('dialog', { name: 'Comparar dos fechas' }));

    expect(await compare.findByText('−6.6')).toBeInTheDocument();
    expect(calls.at(-1)?.query.toString()).toBe('from=2026-08-03&to=2026-12-01');
    expect(compare.getAllByRole('row')).toHaveLength(10);

    await user.click(compare.getByRole('button', { name: /Primera fecha/ }));
    const calendar = within(screen.getByRole('dialog', { name: 'Primera fecha' }));
    const empty = calendar.getByRole('button', { name: '4 de agosto de 2026' });
    expect(empty).toHaveAttribute('aria-disabled', 'true');
    await user.click(empty);

    expect(screen.getByRole('dialog', { name: 'Primera fecha' })).toBeInTheDocument();
  });

  it('asks for two different dates', async () => {
    records = five.slice(0, 2);
    const user = show();
    await user.click(await screen.findByRole('button', { name: 'Comparar dos fechas' }));
    const compare = within(screen.getByRole('dialog', { name: 'Comparar dos fechas' }));

    await user.click(compare.getByRole('button', { name: /Primera fecha/ }));
    const calendar = within(screen.getByRole('dialog', { name: 'Primera fecha' }));
    await user.click(calendar.getByRole('button', { name: 'Siguiente' }));
    await user.click(calendar.getByRole('button', { name: '1 de diciembre de 2026' }));

    expect(compare.getByRole('alert')).toHaveTextContent('Elige dos fechas distintas.');
  });
});

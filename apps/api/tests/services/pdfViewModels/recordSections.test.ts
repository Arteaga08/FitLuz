import type { PatientDetail } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { buildRecordView } from '../../../src/services/pdfViewModels/recordSections';
import { catalog, entry, plan } from './fixtures';

const patient: PatientDetail = {
  id: 'pa1',
  firstName: 'Ana',
  lastName: 'López',
  phone: '+525512345678',
  email: null,
  status: 'active',
  tagIds: [],
  consentStatus: 'accepted',
  createdAt: '2026-11-01T18:00:00.000Z',
  birthDate: '1990-05-10',
  sex: 'female',
  heightCm: 165,
  goal: 'Ganar fuerza',
  consent: { noticeVersion: 2, acceptedAt: '2026-11-02T18:00:00.000Z' },
  injuries: 'Rodilla',
  allergies: '',
  conditions: '',
  notes: 'Entrena temprano',
};

const input = {
  patient,
  tagNames: ['VIP', 'Online'],
  latest: entry('2026-12-01', { bodyFatPct: 22 }),
  plans: [plan],
  balance: { pendingCents: 50000, pendingCount: 1 },
  catalog,
  today: '2026-12-07',
};

const valueOf = (view: ReturnType<typeof buildRecordView>, title: string, label: string): string | undefined =>
  view.sections.find((section) => section.title === title)?.fields.find((field) => field.label === label)?.value;

describe('buildRecordView', () => {
  it('includes the whole record, clinical fields too', () => {
    const view = buildRecordView(input);
    expect(view.patientName).toBe('Ana López');
    expect(valueOf(view, 'Datos generales', 'Edad')).toBe('36 años');
    expect(valueOf(view, 'Datos generales', 'Sexo')).toBe('Mujer');
    expect(valueOf(view, 'Datos generales', 'Correo')).toBe('—');
    expect(valueOf(view, 'Datos generales', 'Etiquetas')).toBe('VIP, Online');
    expect(valueOf(view, 'Salud y notas', 'Lesiones')).toBe('Rodilla');
    expect(valueOf(view, 'Salud y notas', 'Alergias')).toBe('—');
    expect(valueOf(view, 'Consentimiento y cobros', 'Consentimiento')).toBe('Aceptado (versión 2, 2 nov 2026)');
    expect(valueOf(view, 'Consentimiento y cobros', 'Saldo pendiente')).toBe('$500.00 (1 cita)');
    expect(valueOf(view, 'Última medición · 1 dic 2026', 'Grasa corporal')).toBe('22 %');
    expect(view.plans?.rows).toEqual([['Fuerza', '7 dic 2026', '27 dic 2026', 'Activo']]);
  });

  it('works without measurements, plans, consent or balance', () => {
    const view = buildRecordView({
      ...input,
      patient: { ...patient, consent: null, consentStatus: 'pending' },
      latest: undefined,
      plans: [],
      balance: { pendingCents: 0, pendingCount: 0 },
    });
    expect(view.plans).toBeNull();
    expect(view.sections.some((section) => section.title.startsWith('Última medición'))).toBe(false);
    expect(valueOf(view, 'Consentimiento y cobros', 'Consentimiento')).toBe('Pendiente');
    expect(valueOf(view, 'Consentimiento y cobros', 'Saldo pendiente')).toBe('Sin adeudos');
  });
});

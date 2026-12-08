import { describe, expect, it } from 'vitest';
import { buildPatientPlanView } from '../../../src/services/pdfViewModels/patientPlanView';
import { catalog, entry, plan } from './fixtures';

const patient = { firstName: 'Ana', lastName: 'López', birthDate: '1992-03-01', heightCm: 165 };

describe('buildPatientPlanView', () => {
  it('puts the name, the plan and the two consultation dates up front', () => {
    const view = buildPatientPlanView({ plan, patient, history: [entry('2026-11-09', {}), entry('2026-12-07', {})], catalog, today: '2026-12-07' });
    expect(view.patientName).toBe('Ana López');
    expect(view.planTitle).toBe('Fuerza');
    expect(view.range).toBe('7 dic 2026 al 27 dic 2026');
    expect(view.generatedOn).toBe('7 dic 2026');
    expect(view.facts).toEqual([
      { label: 'Edad', value: '34 años' },
      { label: 'Estatura', value: '1.65 m' },
      { label: 'Consulta anterior', value: '9 nov 2026' },
      { label: 'Esta consulta', value: '7 dic 2026' },
    ]);
  });

  it('leaves the consultation dates out when there are no measurements', () => {
    const view = buildPatientPlanView({ plan, patient, history: [], catalog, today: '2026-12-07' });
    expect(view.progress).toBeNull();
    expect(view.facts.map((fact) => fact.label)).toEqual(['Edad', 'Estatura']);
  });
});

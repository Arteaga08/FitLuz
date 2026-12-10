import { describe, expect, it } from 'vitest';
import { PatientPlanDocument } from '../../src/pdf/documents/PatientPlanDocument';
import { PatientRecordDocument } from '../../src/pdf/documents/PatientRecordDocument';
import { TrackingHistoryDocument } from '../../src/pdf/documents/TrackingHistoryDocument';
import { renderPdf } from '../../src/pdf/renderPdf';
import { textOn } from '../../src/pdf/theme';
import { buildTrackingTables } from '../../src/services/pdfViewModels/trackingTable';
import { catalog } from '../services/pdfViewModels/fixtures';
import { branding, measurements, move, samplePlanView } from './sampleViews';

// react-pdf writes one "/Type /Page" object per sheet.
const sheets = (pdf: Buffer): number => pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;
const isPdf = (pdf: Buffer): boolean => pdf.subarray(0, 5).toString() === '%PDF-';

const logo = {
  data: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'),
  format: 'png' as const,
};

const renderPlan = (view = samplePlanView()) => renderPdf(<PatientPlanDocument view={view} branding={branding} />);

describe('PatientPlanDocument', () => {
  it('renders progress, diet and routine on three sheets', async () => {
    const pdf = await renderPlan();
    expect(isPdf(pdf)).toBe(true);
    expect(sheets(pdf)).toBe(3);
  });

  it('leaves out the sheets of empty sections', async () => {
    const view = samplePlanView({ diet: { days: [], notes: '' }, routine: { baseWeek: [], overrides: [] } });
    expect(sheets(await renderPlan(view))).toBe(1);
  });

  it.each([
    'María Guadalupe del Carmen Hernández Villaseñor',
    `${'Guadalupe '.repeat(8)}${'Villaseñor '.repeat(7)}`,
  ])('keeps the consultation on one sheet with a logo and the name %s', async (patientName) => {
    const view = { ...samplePlanView(), patientName, planTitle: 'Fuerza y resistencia '.repeat(4).slice(0, 80) };
    const withLogo = { ...branding, clinicName: 'Consultorio de nutrición '.repeat(5).slice(0, 120), logo };
    expect(sheets(await renderPdf(<PatientPlanDocument view={view} branding={withLogo} />))).toBe(3);
  });

  it('continues on more sheets when a week is very loaded', async () => {
    const exercises = Array.from({ length: 30 }, (_, index) => move(`Ejercicio ${index + 1}`, 'Barra', 'nota '.repeat(60)));
    const meals = Array.from({ length: 10 }, (_, index) => ({
      name: `Comida ${index + 1}`,
      items: Array.from({ length: 20 }, () => ({ foodName: 'Alimentoconunnombrelarguísimosinespacios', portion: '1 taza' })),
      notes: 'nota '.repeat(60),
    }));
    const view = samplePlanView({
      diet: { days: [{ weekday: 'mon', meals }], notes: 'indicación '.repeat(90) },
      routine: {
        baseWeek: [{ weekday: 'mon', title: 'Todo', exercises }],
        overrides: Array.from({ length: 26 }, (_, index) => ({
          weekNumber: index + 1,
          weekday: 'mon' as const,
          session: { title: 'Cambio', exercises: exercises.slice(0, 6) },
        })),
      },
    });
    const pdf = await renderPlan(view);
    expect(isPdf(pdf)).toBe(true);
    expect(sheets(pdf)).toBeGreaterThan(3);
  });
});

describe('practitioner documents', () => {
  it('renders the record', async () => {
    const view = {
      patientName: 'Ana López',
      sections: [{ title: 'Datos generales', fields: [{ label: 'Notas', value: 'texto largo '.repeat(400) }] }],
      plans: { columns: ['Plan', 'Inicio'], rows: [['Fuerza', '7 dic 2026']] },
    };
    expect(isPdf(await renderPdf(<PatientRecordDocument view={view} branding={branding} generatedOn="7 dic 2026" />))).toBe(true);
  });

  it('renders the history, with and without measurements', async () => {
    for (const tables of [buildTrackingTables(measurements, catalog), []]) {
      const pdf = await renderPdf(
        <TrackingHistoryDocument patientName="Ana López" tables={tables} branding={branding} generatedOn="7 dic 2026" />,
      );
      expect(isPdf(pdf)).toBe(true);
    }
  });
});

describe('history layout', () => {
  const table = (rows: number) => ({
    columns: ['Fecha', 'Peso (kg)'],
    rows: Array.from({ length: rows }, (_, index) => [`${index + 1} dic 2026`, '70']),
    footer: ['Cambio', '-1'],
  });
  const render = (rows: number) =>
    renderPdf(
      <TrackingHistoryDocument
        patientName="Ana López"
        tables={[table(rows), table(rows)]}
        branding={branding}
        generatedOn="7 dic 2026"
      />,
    );

  it('keeps a short history on one sheet', async () => {
    expect(sheets(await render(3))).toBe(1);
  });

  it('moves the continuation whole to the second sheet', async () => {
    expect(sheets(await render(15))).toBe(2);
  });

  it('starts a long continuation on its own sheet and lets it flow', async () => {
    expect(sheets(await render(52))).toBeGreaterThanOrEqual(5);
  });
});

describe('textOn', () => {
  it('picks the readable text color for any brand color', () => {
    expect(textOn('#1f4fd8')).toBe('#ffffff');
    expect(textOn('#ffe066')).toBe('#15191c');
  });
});

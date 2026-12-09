import type { ReactElement } from 'react';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { renderPdf } from '../../src/pdf/renderPdf';
import { AuditLog } from '../../src/models/AuditLog';
import { Settings } from '../../src/models/Settings';
import { createChargeService } from '../../src/services/chargeService';
import { createPatientRecordPdfService } from '../../src/services/patientRecordPdfService';
import { createPatientService } from '../../src/services/patientService';
import { createPdfRenderer } from '../../src/services/pdfRenderer';
import { createPlanPdfService } from '../../src/services/planPdfService';
import { createTrackingPdfService } from '../../src/services/trackingPdfService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { formatDay } from '../../src/utils/pdfFormat';
import { TEST_ACTOR, buildPatientInput } from '../helpers/patientFixtures';
import { createPlanServicesForTest, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { buildMeasurementInput, createTestPatient, createTrackingServicesForTest } from '../helpers/trackingFixtures';

useTestDatabase('pdf_services_test');

const NOW = () => new Date('2026-12-08T03:00:00Z'); // still 7 December in Mexico City
const LOGO = { data: Buffer.from('png'), format: 'png' as const };
const missingId = () => new Types.ObjectId().toString();

type Rendered = ReactElement<Record<string, any>>;

const setup = ({ render = vi.fn(renderPdf), logo = null as typeof LOGO | null } = {}) => {
  const tracking = createTrackingServicesForTest();
  const { planService } = createPlanServicesForTest();
  const { audit, measurementService, metricDefinitionService } = tracking;
  const logger = { warn: vi.fn() };
  const fetchLogo = vi.fn(async () => logo);
  const renderer = createPdfRenderer({ fetchLogo, logger, render });
  const shared = { renderer, measurements: measurementService, metrics: metricDefinitionService, audit, now: NOW };
  const patientService = createPatientService({
    cipher: createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical'),
    audit,
    logger: tracking.logger,
    currentNoticeVersion: async () => null,
    cascades: [],
  });
  return {
    render,
    fetchLogo,
    logger,
    measurementService,
    patientService,
    planPdf: createPlanPdfService({ ...shared, plans: planService }),
    recordPdf: createPatientRecordPdfService({ ...shared, patients: patientService, plans: planService, charges: createChargeService() }),
    trackingPdf: createTrackingPdfService(shared),
  };
};

const firstDocument = (render: { mock: { calls: unknown[][] } }): Rendered => render.mock.calls[0]![0] as Rendered;
const auditEntry = (action: string) => AuditLog.findOne({ action }).lean();

describe('planPdfService', () => {
  it('gives the patient the same file and audits it as theirs, with only ids', async () => {
    const { planPdf, render } = setup();
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);

    const file = await planPdf.generateForPatient(plan.id, { patientId: patient.id, ip: '10.0.0.1' });

    expect(file.filename).toBe('plan-2026-12-07.pdf');
    expect(firstDocument(render).props.view.patientName).toBe('María Pérez López');
    const entry = await auditEntry('export.plan_pdf');
    expect(entry).toMatchObject({ actorType: 'patient', module: 'exports', targetId: plan.id, ip: '10.0.0.1' });
    expect(String(entry!.actorId)).toBe(patient.id);
    expect(entry!.after).toEqual({ patientId: patient.id });
  });

  it("never renders another patient's plan for a patient", async () => {
    const { planPdf, render } = setup();
    const patient = await createTestPatient();
    const other = await createTestPatient({ email: 'otra@example.com' });
    const plan = await createTestPlan(other.id);

    await expect(planPdf.generateForPatient(plan.id, { patientId: patient.id })).rejects.toMatchObject({ statusCode: 404 });
    expect(render).not.toHaveBeenCalled();
  });

  it('builds the plan of that patient with her branding and audits only ids', async () => {
    const { planPdf, render, fetchLogo, measurementService } = setup();
    await Settings.create({ key: 'main', clinicName: 'Consultorio Sol', primaryColor: '#0F6B4F', logo: 'https://res.cloudinary.com/x/upload/a.png' });
    const patient = await createTestPatient();
    await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-11-09', weightKg: 72 }) as never, TEST_ACTOR);
    await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-12-07', weightKg: 70 }) as never, TEST_ACTOR);
    const plan = await createTestPlan(patient.id);

    const file = await planPdf.generate(plan.id, TEST_ACTOR);

    expect(file.filename).toBe('plan-2026-12-07.pdf');
    expect(file.pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(fetchLogo).toHaveBeenCalledWith('https://res.cloudinary.com/x/upload/a.png');
    const { view, branding } = firstDocument(render).props;
    expect(branding).toEqual({ clinicName: 'Consultorio Sol', color: '#0F6B4F', logo: null });
    expect(view.patientName).toBe('María Pérez López');
    expect(view.progress.rows[0]).toMatchObject({ before: '72', now: '70', change: '-2' });
    const entry = await auditEntry('export.plan_pdf');
    expect(entry).toMatchObject({ module: 'exports', targetId: plan.id, after: { patientId: patient.id } });
    expect(JSON.stringify(entry)).not.toContain('María');
  });

  it('uses the default color before there are any settings', async () => {
    const { planPdf, render } = setup();
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    await planPdf.generate(plan.id, TEST_ACTOR);
    expect(firstDocument(render).props.branding).toEqual({ clinicName: '', color: '#1f4fd8', logo: null });
    expect(await Settings.countDocuments()).toBe(0);
  });

  it('answers 404 for an unknown or malformed plan, without auditing', async () => {
    const { planPdf, render } = setup();
    for (const id of [missingId(), 'nope']) {
      await expect(planPdf.generate(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    }
    expect(render).not.toHaveBeenCalled();
    expect(await AuditLog.countDocuments({ module: 'exports' })).toBe(0);
  });

  it('retries without the logo when the image breaks the render', async () => {
    const render = vi.fn(async (document: Rendered) => {
      // The probe carries the logo as a prop; the real documents carry it inside the branding.
      if (document.props.logo ?? document.props.branding.logo) throw new Error('bad image');
      return Buffer.from('%PDF-ok');
    });
    const { planPdf, logger } = setup({ render: render as never, logo: LOGO });
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    const file = await planPdf.generate(plan.id, TEST_ACTOR);
    expect(file.pdf.toString()).toBe('%PDF-ok');
    expect(render).toHaveBeenCalledTimes(3);
    expect(logger.warn).toHaveBeenCalledWith({ errorName: 'Error' }, 'pdf rendered without logo');
  });

  it('does not render twice when the logo is fine and something else fails', async () => {
    const render = vi.fn(async (document: Rendered) => {
      if (document.props.logo) return Buffer.from('%PDF-probe');
      throw new Error('boom');
    });
    const { planPdf } = setup({ render: render as never, logo: LOGO });
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    await expect(planPdf.generate(plan.id, TEST_ACTOR)).rejects.toThrow('boom');
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('does not hide a failure that is not about the logo', async () => {
    const render = vi.fn(async () => {
      throw new Error('boom');
    });
    const { planPdf } = setup({ render: render as never });
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    await expect(planPdf.generate(plan.id, TEST_ACTOR)).rejects.toThrow('boom');
    expect(await AuditLog.countDocuments({ module: 'exports' })).toBe(0);
  });
});

describe('patientRecordPdfService', () => {
  it('includes the clinical data and audits only the id', async () => {
    const { recordPdf, patientService, render } = setup();
    const patient = await patientService.create({ ...buildPatientInput(), allergies: 'Nuez' } as never, TEST_ACTOR);
    const file = await recordPdf.generate(patient.id, TEST_ACTOR);
    expect(file.filename).toBe('expediente-2026-12-07.pdf');
    expect(JSON.stringify(firstDocument(render).props.view)).toContain('Nuez');
    const entry = await auditEntry('export.patient_record_pdf');
    expect(entry).toMatchObject({ module: 'exports', targetId: patient.id });
    expect(JSON.stringify(entry)).not.toContain('Nuez');
  });

  it('answers 404 for an unknown patient', async () => {
    await expect(setup().recordPdf.generate(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('trackingPdfService', () => {
  it('keeps only the latest 52 records and says so', async () => {
    const render = vi.fn(async () => Buffer.from('%PDF-'));
    const { trackingPdf, measurementService } = setup({ render });
    const patient = await createTestPatient();
    for (let index = 0; index < 53; index += 1) {
      const date = new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10);
      await measurementService.create(patient.id, buildMeasurementInput({ date }) as never, TEST_ACTOR);
    }
    await trackingPdf.generate(patient.id, TEST_ACTOR);
    const { tables, notice } = firstDocument(render).props;
    expect(tables[0].rows).toHaveLength(52);
    expect(tables[0].rows[0][0]).toBe(formatDay('2025-01-02'));
    expect(notice).toBe('Últimas 52 mediciones. El historial completo está en el CSV.');
    expect((await auditEntry('export.measurements_pdf'))?.after).toEqual({ count: 52 });
  });

  it('renders the whole history and audits the count', async () => {
    const { trackingPdf, measurementService, render } = setup();
    const patient = await createTestPatient();
    await measurementService.create(patient.id, buildMeasurementInput() as never, TEST_ACTOR);
    const file = await trackingPdf.generate(patient.id, TEST_ACTOR);
    expect(file.filename).toBe('seguimiento-2026-12-07.pdf');
    expect(firstDocument(render).props.tables[0].rows).toHaveLength(1);
    expect(await auditEntry('export.measurements_pdf')).toMatchObject({ targetId: patient.id, after: { count: 1 } });
  });

  it('answers 404 for a malformed patient id', async () => {
    await expect(setup().trackingPdf.generate('nope', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

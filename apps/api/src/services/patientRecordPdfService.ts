import { createElement } from 'react';
import { APP_TIMEZONE } from '../config/tracking';
import { Tag } from '../models/Tag';
import { PatientRecordDocument } from '../pdf/documents/PatientRecordDocument';
import { todayInZone } from '../utils/calendarDay';
import { formatDay } from '../utils/pdfFormat';
import type { Actor } from '../utils/requestActor';
import type { PdfFile } from '../utils/sendPdf';
import type { AuditService } from './auditService';
import type { ChargeService } from './chargeService';
import type { MeasurementService } from './measurementService';
import type { MetricDefinitionService } from './metricDefinitionService';
import type { PatientService } from './patientService';
import { buildRecordView } from './pdfViewModels/recordSections';
import type { PdfRenderer } from './pdfRenderer';
import type { PlanService } from './planService';

type PatientRecordPdfServiceDeps = {
  renderer: PdfRenderer;
  patients: Pick<PatientService, 'get'>;
  plans: Pick<PlanService, 'listForPatient'>;
  charges: Pick<ChargeService, 'balanceForPatient'>;
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

const createPatientRecordPdfService = ({
  renderer,
  patients,
  plans,
  charges,
  measurements,
  metrics,
  audit,
  now = () => new Date(),
}: PatientRecordPdfServiceDeps) => {
  const generate = async (patientId: string, actor: Actor): Promise<PdfFile> => {
    // Goes first: it answers 404 for unknown or malformed ids.
    const patient = await patients.get(patientId);
    const [tags, history, planList, balance, catalog] = await Promise.all([
      Tag.find({ _id: { $in: patient.tagIds } }).select('name').sort({ name: 1 }).lean(),
      measurements.history(patientId, {}, 1),
      plans.listForPatient(patientId),
      charges.balanceForPatient(patientId),
      metrics.catalog({ includeArchived: true }),
    ]);
    const today = todayInZone(now(), APP_TIMEZONE);
    const view = buildRecordView({
      patient,
      tagNames: tags.map((tag) => tag.name),
      latest: history.at(-1),
      plans: planList,
      balance,
      catalog,
      today,
    });
    const pdf = await renderer((branding) =>
      createElement(PatientRecordDocument, { view, branding, generatedOn: formatDay(today) }),
    );
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'export.patient_record_pdf',
      module: 'exports',
      targetId: patientId,
      ip: actor.ip,
    });
    return { pdf, filename: `expediente-${today}.pdf` };
  };

  return { generate };
};

type PatientRecordPdfService = ReturnType<typeof createPatientRecordPdfService>;

export { createPatientRecordPdfService };
export type { PatientRecordPdfService };

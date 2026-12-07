import { createElement } from 'react';
import { APP_TIMEZONE } from '../config/tracking';
import { Patient } from '../models/Patient';
import { PatientPlanDocument } from '../pdf/documents/PatientPlanDocument';
import { AppError } from '../utils/AppError';
import { formatCalendarDay, todayInZone } from '../utils/calendarDay';
import type { Actor } from '../utils/requestActor';
import type { PdfFile } from '../utils/sendPdf';
import type { AuditService } from './auditService';
import type { MeasurementService } from './measurementService';
import type { MetricDefinitionService } from './metricDefinitionService';
import { buildPatientPlanView } from './pdfViewModels/patientPlanView';
import type { PdfRenderer } from './pdfRenderer';
import type { PlanService } from './planService';

type PlanPdfServiceDeps = {
  renderer: PdfRenderer;
  plans: Pick<PlanService, 'findOwned' | 'toDetail'>;
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

const createPlanPdfService = ({ renderer, plans, measurements, metrics, audit, now = () => new Date() }: PlanPdfServiceDeps) => {
  // The file the patient receives: no clinical fields are even read from the database.
  const generate = async (planId: string, actor: Actor): Promise<PdfFile> => {
    const doc = await plans.findOwned(planId);
    const patientId = doc.patientId.toString();
    const patient = await Patient.findById(patientId).select('firstName lastName birthDate heightCm').lean();
    if (!patient) throw new AppError('No encontramos ese plan.', 404);
    const today = todayInZone(now(), APP_TIMEZONE);
    const view = buildPatientPlanView({
      plan: plans.toDetail(doc),
      patient: {
        firstName: patient.firstName,
        lastName: patient.lastName,
        birthDate: formatCalendarDay(patient.birthDate),
        heightCm: patient.heightCm,
      },
      // The last consultation and the one before it.
      history: await measurements.history(patientId, {}, 2),
      catalog: await metrics.catalog({ includeArchived: false }),
      today,
    });
    const pdf = await renderer((branding) => createElement(PatientPlanDocument, { view, branding }));
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'export.plan_pdf',
      module: 'exports',
      targetId: doc.id,
      ip: actor.ip,
      after: { patientId },
    });
    return { pdf, filename: `plan-${today}.pdf` };
  };

  return { generate };
};

type PlanPdfService = ReturnType<typeof createPlanPdfService>;

export { createPlanPdfService };
export type { PlanPdfService };

import { createElement } from 'react';
import { APP_TIMEZONE } from '../config/tracking';
import { Patient } from '../models/Patient';
import { PatientPlanDocument } from '../pdf/documents/PatientPlanDocument';
import { AppError } from '../utils/AppError';
import { formatCalendarDay, todayInZone } from '../utils/calendarDay';
import type { Actor } from '../utils/requestActor';
import type { PdfFile } from '../utils/sendPdf';
import type { AuditEntry, AuditService } from './auditService';
import type { MeasurementService } from './measurementService';
import type { MetricDefinitionService } from './metricDefinitionService';
import { buildPatientPlanView } from './pdfViewModels/patientPlanView';
import type { PdfRenderer } from './pdfRenderer';
import type { PlanService } from './planService';

const NOT_FOUND_MESSAGE = 'No encontramos ese plan.';

type PlanPdfServiceDeps = {
  renderer: PdfRenderer;
  plans: Pick<PlanService, 'findOwned' | 'toDetail'>;
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

const createPlanPdfService = ({ renderer, plans, measurements, metrics, audit, now = () => new Date() }: PlanPdfServiceDeps) => {
  type PlanDoc = Awaited<ReturnType<PlanService['findOwned']>>;
  type Requester = Pick<AuditEntry, 'actorType' | 'actorId' | 'ip'>;

  // The file the patient receives: no clinical fields are even read from the database.
  const build = async (doc: PlanDoc, requester: Requester): Promise<PdfFile> => {
    const patientId = doc.patientId.toString();
    const patient = await Patient.findById(patientId).select('firstName lastName birthDate heightCm').lean();
    if (!patient) throw new AppError(NOT_FOUND_MESSAGE, 404);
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
    await audit.record({ ...requester, action: 'export.plan_pdf', module: 'exports', targetId: doc.id, after: { patientId } });
    return { pdf, filename: `plan-${today}.pdf` };
  };

  const generate = async (planId: string, actor: Actor): Promise<PdfFile> =>
    build(await plans.findOwned(planId), { actorType: 'user', actorId: actor.actorId, ip: actor.ip });

  // From the portal. The caller resolves which plan; here it still has to be that patient's.
  const generateForPatient = async (planId: string, { patientId, ip }: { patientId: string; ip?: string | undefined }): Promise<PdfFile> => {
    const doc = await plans.findOwned(planId);
    if (doc.patientId.toString() !== patientId) throw new AppError(NOT_FOUND_MESSAGE, 404);
    return build(doc, { actorType: 'patient', actorId: patientId, ip });
  };

  return { generate, generateForPatient };
};

type PlanPdfService = ReturnType<typeof createPlanPdfService>;

export { createPlanPdfService };
export type { PlanPdfService };

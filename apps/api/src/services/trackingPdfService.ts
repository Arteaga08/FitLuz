import { createElement } from 'react';
import { APP_TIMEZONE } from '../config/tracking';
import { Patient } from '../models/Patient';
import { TrackingHistoryDocument } from '../pdf/documents/TrackingHistoryDocument';
import { todayInZone } from '../utils/calendarDay';
import { formatDay } from '../utils/pdfFormat';
import type { Actor } from '../utils/requestActor';
import type { PdfFile } from '../utils/sendPdf';
import type { AuditService } from './auditService';
import type { MeasurementService } from './measurementService';
import type { MetricDefinitionService } from './metricDefinitionService';
import { buildTrackingTables } from './pdfViewModels/trackingTable';
import type { PdfRenderer } from './pdfRenderer';

type TrackingPdfServiceDeps = {
  renderer: PdfRenderer;
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

const createTrackingPdfService = ({ renderer, measurements, metrics, audit, now = () => new Date() }: TrackingPdfServiceDeps) => {
  const generate = async (patientId: string, actor: Actor): Promise<PdfFile> => {
    // Goes first: it answers 404 for unknown or malformed ids.
    const history = await measurements.history(patientId);
    const catalog = await metrics.catalog({ includeArchived: true });
    const patient = await Patient.findById(patientId).select('firstName lastName').lean();
    const patientName = patient ? `${patient.firstName} ${patient.lastName}` : '';
    const tables = buildTrackingTables(history, catalog);
    const today = todayInZone(now(), APP_TIMEZONE);
    const pdf = await renderer((branding) =>
      createElement(TrackingHistoryDocument, { patientName, tables, branding, generatedOn: formatDay(today) }),
    );
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'export.measurements_pdf',
      module: 'exports',
      targetId: patientId,
      ip: actor.ip,
      after: { count: history.length },
    });
    return { pdf, filename: `seguimiento-${today}.pdf` };
  };

  return { generate };
};

type TrackingPdfService = ReturnType<typeof createTrackingPdfService>;

export { createTrackingPdfService };
export type { TrackingPdfService };

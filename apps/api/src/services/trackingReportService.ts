import { APP_TIMEZONE, CUSTOM_METRIC_PREFIX } from '../config/tracking';
import { toCsv } from '../utils/csv';
import type { CsvCell, CsvFile } from '../utils/csv';
import { todayInZone } from '../utils/calendarDay';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import type { MeasurementService } from './measurementService';
import type { MetricDefinitionService } from './metricDefinitionService';
import { readMetric } from './trackingAnalytics';

type TrackingReportServiceDeps = {
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  audit: Pick<AuditService, 'record'>;
};

const labelWithUnit = (label: string, unit: string): string => `${label} (${unit})`;

const createTrackingReportService = ({ measurements, metrics, audit }: TrackingReportServiceDeps) => {
  // Whole history, oldest first, one row per date. Built in memory and never stored.
  const exportCsv = async (patientId: string, actor: Actor): Promise<CsvFile> => {
    const history = await measurements.history(patientId);
    const catalog = await metrics.catalog({ includeArchived: true });
    // Only the custom metrics that actually appear in this patient's history get a column.
    const usedIds = new Set(history.flatMap(({ values }) => values.custom.map((entry) => entry.definitionId)));
    const customColumns = catalog.custom.filter((definition) => usedIds.has(definition.id));

    const headers = [
      'Fecha',
      ...catalog.builtin.map((metric) => labelWithUnit(metric.label, metric.unit)),
      'Estatura registrada (cm)',
      ...customColumns.map((definition) => labelWithUnit(definition.label, definition.unit)),
      'Notas',
    ];
    const rows: CsvCell[][] = history.map(({ date, values }) => [
      date,
      ...catalog.builtin.map((metric) => readMetric(values, metric.key)),
      values.heightCmSnapshot,
      ...customColumns.map((definition) => readMetric(values, `${CUSTOM_METRIC_PREFIX}${definition.id}`)),
      values.notes,
    ]);

    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'export.measurements_csv',
      module: 'exports',
      targetId: patientId,
      ip: actor.ip,
      after: { count: rows.length },
    });
    return { csv: toCsv(headers, rows), filename: `seguimiento-${todayInZone(new Date(), APP_TIMEZONE)}.csv` };
  };

  return { exportCsv };
};

type TrackingReportService = ReturnType<typeof createTrackingReportService>;

export { createTrackingReportService };
export type { TrackingReportService };

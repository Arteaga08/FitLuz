import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { Tag } from '../../src/models/Tag';
import { createPatientExportService } from '../../src/services/patientExportService';
import { createPatientService } from '../../src/services/patientService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { TEST_ACTOR, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('patient_export_service_test');

const exporter = (noticeVersion: number | null = null) =>
  createPatientExportService({ audit: createTestAudit(), currentNoticeVersion: async () => noticeVersion });
const lines = (csv: string) => csv.slice(1).split('\r\n').filter(Boolean);

describe('patientExportService.exportCsv', () => {
  it('exports the basic columns with Spanish headers, tag names and consent status', async () => {
    const tag = await Tag.create({ name: 'Diabetes' });
    await Patient.create(buildPatientInput({ tagIds: [tag.id], goal: 'Bajar de peso' }));
    const { csv, filename } = await exporter().exportCsv({}, TEST_ACTOR);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(filename).toMatch(/^pacientes-\d{4}-\d{2}-\d{2}\.csv$/);
    const [header, row] = lines(csv);
    expect(header).toBe(
      '"Nombre","Apellidos","Teléfono","Correo","Nacimiento","Sexo","Estatura (cm)","Objetivo","Estado","Etiquetas","Consentimiento","Alta"',
    );
    expect(row).toContain('"María","Pérez López","\'+525512345678","maria@example.com","1990-05-14","Mujer","165","Bajar de peso","Activo","Diabetes","Pendiente"');
  });

  it('applies the same filters as the list', async () => {
    await Patient.create(buildPatientInput({ firstName: 'Ana', lastName: 'Ruiz' }));
    await Patient.create(buildPatientInput({ firstName: 'Beto', lastName: 'Soto', status: 'inactive' }));
    const { csv } = await exporter().exportCsv({ status: 'inactive' }, TEST_ACTOR);
    expect(lines(csv)).toHaveLength(2);
    expect(csv).toContain('Beto');
    expect(csv).not.toContain('Ana');
    expect(lines((await exporter().exportCsv({ search: 'RUIZ' }, TEST_ACTOR)).csv)).toHaveLength(2);
  });

  it('never includes clinical text', async () => {
    const service = createPatientService({
      cipher: createFieldCipher('e'.repeat(48), 'clinical'),
      audit: createTestAudit(),
      logger: createSilentLogger(),
      currentNoticeVersion: async () => null,
      cascades: [],
    });
    await service.create(buildPatientInput({ allergies: 'ALERGIA-SECRETA', notes: 'NOTA-SECRETA' }), TEST_ACTOR);
    const { csv } = await exporter().exportCsv({}, TEST_ACTOR);
    expect(csv).not.toContain('SECRETA');
    expect(csv).not.toContain('v1:');
  });

  it('marks renewal_required against the current notice version', async () => {
    await Patient.create(
      buildPatientInput({ consent: { noticeVersion: 1, noticeHash: 'a'.repeat(64), acceptedAt: new Date() } }),
    );
    expect((await exporter(2).exportCsv({}, TEST_ACTOR)).csv).toContain('"Requiere renovar"');
    expect((await exporter(1).exportCsv({}, TEST_ACTOR)).csv).toContain('"Aceptado"');
  });

  it('audits only the count', async () => {
    await Patient.create(buildPatientInput());
    await Patient.create(buildPatientInput({ firstName: 'Luis' }));
    await exporter().exportCsv({}, TEST_ACTOR);
    expect(await AuditLog.findOne({ action: 'export.patients_csv' })).toMatchObject({ module: 'exports', after: { count: 2 } });
  });
});

import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Consent } from '../../src/models/Consent';
import { Patient } from '../../src/models/Patient';
import { Tag } from '../../src/models/Tag';
import { createPatientService } from '../../src/services/patientService';
import type { PatientCascade } from '../../src/services/patientService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { TEST_ACTOR, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('patient_service_test');

const ENCRYPTION_KEY = 'e'.repeat(48);
const missingId = () => new Types.ObjectId().toString();

const build = (noticeVersion: number | null = null, cascades: PatientCascade[] = [], logger = createSilentLogger()) =>
  createPatientService({
    cipher: createFieldCipher(ENCRYPTION_KEY, 'clinical'),
    audit: createTestAudit(),
    logger,
    currentNoticeVersion: async () => noticeVersion,
    cascades,
  });

describe('patientService.create', () => {
  it('stores clinical fields encrypted with AAD patient:<id>:<field> and returns the detail', async () => {
    const s = build();
    const created = await s.create(
      buildPatientInput({ allergies: 'Nueces', notes: 'Cena temprano', injuries: '', conditions: undefined }),
      TEST_ACTOR,
    );
    expect(created).toMatchObject({ firstName: 'María', allergies: 'Nueces', notes: 'Cena temprano', injuries: '' });
    const raw = await Patient.collection.findOne({ _id: new Types.ObjectId(created.id) });
    expect(raw?.allergies).toMatch(/^v1:/);
    expect(raw?.allergies).not.toContain('Nueces');
    expect(raw).not.toHaveProperty('injuries');
    const cipher = createFieldCipher(ENCRYPTION_KEY, 'clinical');
    expect(cipher.decrypt(raw?.allergies as string, `patient:${created.id}:allergies`)).toBe('Nueces');
  });

  it('rejects tags that do not exist and dedupes repeated ones', async () => {
    const s = build();
    const tag = await Tag.create({ name: 'Embarazo' });
    await expect(s.create(buildPatientInput({ tagIds: [missingId()] }), TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Alguna etiqueta ya no existe.',
    });
    const created = await s.create(buildPatientInput({ tagIds: [tag.id, tag.id] }), TEST_ACTOR);
    expect(created.tagIds).toEqual([tag.id]);
  });

  it('treats a blank email as no email', async () => {
    const created = await build().create(buildPatientInput({ email: '' }), TEST_ACTOR);
    expect(created.email).toBeNull();
  });

  it('audits with ids only', async () => {
    const created = await build().create(buildPatientInput({ notes: 'secreto' }), TEST_ACTOR);
    const entry = await AuditLog.findOne({ action: 'patient.created' });
    expect(entry?.targetId).toBe(created.id);
    expect(JSON.stringify(entry)).not.toMatch(/María|secreto|5512345678/);
  });
});

describe('patientService.setStatus and the patient access', () => {
  it('does not reactivate while the old access cannot be closed, and closes it on retry', async () => {
    const close = vi.fn().mockRejectedValue(new Error('db down'));
    const s = createPatientService({
      cipher: createFieldCipher(ENCRYPTION_KEY, 'clinical'),
      audit: createTestAudit(),
      logger: createSilentLogger(),
      currentNoticeVersion: async () => null,
      cascades: [],
      portalAccess: { close },
    });
    const { id } = await s.create(buildPatientInput(), TEST_ACTOR);
    await expect(s.setStatus(id, 'inactive', TEST_ACTOR)).rejects.toThrow('db down');
    await expect(s.setStatus(id, 'active', TEST_ACTOR)).rejects.toThrow('db down');
    expect((await Patient.findById(id))?.status).toBe('inactive');
    close.mockResolvedValue(undefined);
    await s.setStatus(id, 'active', TEST_ACTOR);
    expect(close).toHaveBeenCalledTimes(3);
    expect((await Patient.findById(id))?.status).toBe('active');
  });
});

describe('patientService.get', () => {
  it('returns the detail with decrypted clinical fields and a consent status', async () => {
    const s = build(1);
    const created = await s.create(buildPatientInput({ conditions: 'Hipotiroidismo' }), TEST_ACTOR);
    const detail = await s.get(created.id);
    expect(detail).toMatchObject({ conditions: 'Hipotiroidismo', birthDate: '1990-05-14', consentStatus: 'pending', consent: null });
  });

  it('answers 404 for a malformed, missing or foreign id', async () => {
    const s = build();
    await expect(s.get('not-an-id')).rejects.toMatchObject({ statusCode: 404 });
    await expect(s.get(missingId())).rejects.toMatchObject({ statusCode: 404 });
  });

  it('fails with a generic 500 when a stored field was tampered with or moved', async () => {
    const s = build();
    const a = await s.create(buildPatientInput({ notes: 'de A' }), TEST_ACTOR);
    const b = await s.create(buildPatientInput({ notes: 'de B' }), TEST_ACTOR);
    const stolen = (await Patient.collection.findOne({ _id: new Types.ObjectId(a.id) }))?.notes;
    await Patient.collection.updateOne({ _id: new Types.ObjectId(b.id) }, { $set: { notes: stolen } });
    await expect(s.get(b.id)).rejects.toMatchObject({ statusCode: 500, isOperational: false });
  });
});

describe('patientService.update', () => {
  it('edits sent fields only, re-encrypts clinical ones and refreshes the search name', async () => {
    const s = build();
    const created = await s.create(buildPatientInput({ allergies: 'Nueces', notes: 'Hola' }), TEST_ACTOR);
    const updated = await s.update(created.id, { lastName: 'Gómez', allergies: 'Mariscos' }, TEST_ACTOR);
    expect(updated).toMatchObject({ lastName: 'Gómez', allergies: 'Mariscos', notes: 'Hola', firstName: 'María' });
    expect((await Patient.findById(created.id))?.searchName).toBe('maria gomez');
  });

  it('clears a clinical field and an email when sent blank', async () => {
    const s = build();
    const created = await s.create(buildPatientInput({ allergies: 'Nueces' }), TEST_ACTOR);
    const updated = await s.update(created.id, { allergies: '', email: '' }, TEST_ACTOR);
    expect(updated).toMatchObject({ allergies: '', email: null });
    expect(await Patient.collection.findOne({ _id: new Types.ObjectId(created.id) })).not.toHaveProperty('allergies');
  });

  it('audits only the names of the fields that changed', async () => {
    const s = build();
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await s.update(created.id, { phone: '+525599999999', notes: 'x' }, TEST_ACTOR);
    const entry = await AuditLog.findOne({ action: 'patient.updated' });
    expect(entry?.after).toEqual({ fields: ['phone', 'notes'] });
  });

  it('encrypts with the canonical id even when the request id is uppercase', async () => {
    const s = build();
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await s.update(created.id.toUpperCase(), { allergies: 'Nueces' }, TEST_ACTOR);
    expect((await s.get(created.id)).allergies).toBe('Nueces');
  });

  it('answers 404 for a missing patient', async () => {
    await expect(build().update(missingId(), { goal: 'x' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('patientService.list', () => {
  const seed = async (s: ReturnType<typeof build>) => {
    const tag = await Tag.create({ name: 'Embarazo' });
    await s.create(buildPatientInput({ firstName: 'Ángela', lastName: 'Ruiz', phone: '+525511111111', tagIds: [tag.id], notes: 'privado' }), TEST_ACTOR);
    await s.create(buildPatientInput({ firstName: 'Beto', lastName: 'Zúñiga', phone: '+525522222222' }), TEST_ACTOR);
    const third = await s.create(buildPatientInput({ firstName: 'Carla', lastName: 'Mora', phone: '+525533333333' }), TEST_ACTOR);
    await s.setStatus(third.id, 'inactive', TEST_ACTOR);
    return tag;
  };

  it('never returns clinical or encrypted fields', async () => {
    const s = build();
    await seed(s);
    const { items } = await s.list({});
    expect(items).toHaveLength(3);
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(
        ['consentStatus', 'createdAt', 'email', 'firstName', 'goal', 'id', 'lastName', 'phone', 'status', 'tagIds'],
      );
    }
    expect(JSON.stringify(items)).not.toMatch(/v1:|privado/);
  });

  it('sorts by last name by default and paginates', async () => {
    const s = build();
    await seed(s);
    expect((await s.list({})).items.map((item) => item.lastName)).toEqual(['Mora', 'Ruiz', 'Zúñiga']);
    const page = await s.list({ page: '2', limit: '2' });
    expect(page.items).toHaveLength(1);
    expect(page.meta).toEqual({ total: 3, page: 2, limit: 2, pages: 2 });
    expect((await s.list({ sort: '-lastName' })).items[0]?.lastName).toBe('Zúñiga');
  });

  it('searches by name without accents or case, and by phone', async () => {
    const s = build();
    await seed(s);
    expect((await s.list({ search: 'angela' })).items.map((i) => i.firstName)).toEqual(['Ángela']);
    expect((await s.list({ search: 'ZUNIGA' })).items.map((i) => i.firstName)).toEqual(['Beto']);
    expect((await s.list({ search: '+52 55 2222' })).items.map((i) => i.firstName)).toEqual(['Beto']);
  });

  it('treats regex characters in the search as plain text', async () => {
    const s = build();
    await seed(s);
    expect((await s.list({ search: '.*' })).items).toHaveLength(0);
    expect((await s.list({ search: '(' })).items).toHaveLength(0);
  });

  it('filters by status and by tag', async () => {
    const s = build();
    const tag = await seed(s);
    expect((await s.list({ status: 'inactive' })).items.map((i) => i.firstName)).toEqual(['Carla']);
    expect((await s.list({ tagId: tag.id })).items.map((i) => i.firstName)).toEqual(['Ángela']);
  });

  it('derives the consent status from the current notice version', async () => {
    const created = await build().create(buildPatientInput(), TEST_ACTOR);
    await Patient.updateOne({ _id: created.id }, { consent: { noticeVersion: 1, acceptedAt: new Date() } });
    expect((await build(1).list({})).items[0]?.consentStatus).toBe('accepted');
    expect((await build(2).list({})).items[0]?.consentStatus).toBe('renewal_required');
    expect((await build(null).list({})).items[0]?.consentStatus).toBe('accepted');
  });
});

describe('patientService.setStatus', () => {
  it('toggles the status and audits the change', async () => {
    const s = build();
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    expect((await s.setStatus(created.id, 'inactive', TEST_ACTOR)).status).toBe('inactive');
    const entry = await AuditLog.findOne({ action: 'patient.status_changed' });
    expect(entry?.after).toEqual({ status: 'inactive' });
    await expect(s.setStatus(missingId(), 'active', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('patientService.remove', () => {
  it('refuses to delete an active patient', async () => {
    const s = build();
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await expect(s.remove(created.id, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Para eliminar a un paciente primero márcalo como inactivo.',
    });
    expect(await Patient.countDocuments()).toBe(1);
  });

  it('deletes an inactive patient, runs every cascade step and keeps the consent evidence', async () => {
    const onRemoved = vi.fn(async () => undefined);
    const s = build(null, [{ name: 'step', run: onRemoved }]);
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await s.setStatus(created.id, 'inactive', TEST_ACTOR);
    await Consent.create({ patientId: created.id, noticeVersion: 1, noticeHash: 'a'.repeat(64), acceptedAt: new Date() });
    await s.remove(created.id, TEST_ACTOR);
    expect(await Patient.countDocuments()).toBe(0);
    expect(onRemoved).toHaveBeenCalledWith(created.id);
    expect(await Consent.countDocuments()).toBe(1);
    expect(await AuditLog.findOne({ action: 'patient.deleted' })).toMatchObject({ targetId: created.id });
  });

  it('audits the deletion before the cascades, and a failing step does not stop the other nor the response', async () => {
    const logger = createSilentLogger();
    const order: string[] = [];
    const ok = vi.fn(async () => {
      order.push(`ok:${(await AuditLog.countDocuments({ action: 'patient.deleted' })) > 0 ? 'audited' : 'unaudited'}`);
    });
    const failing = vi.fn(async () => {
      throw new Error('detalle clínico que no debe loguearse');
    });
    const s = build(null, [{ name: 'broken', run: failing }, { name: 'fine', run: ok }], logger);
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await s.setStatus(created.id, 'inactive', TEST_ACTOR);
    await expect(s.remove(created.id, TEST_ACTOR)).resolves.toBeUndefined();
    expect(failing).toHaveBeenCalledWith(created.id);
    expect(ok).toHaveBeenCalledWith(created.id);
    expect(order).toEqual(['ok:audited']);
    expect(logger.error).toHaveBeenCalledWith({ patientId: created.id, step: 'broken' }, expect.any(String));
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('clínico');
    expect(await AuditLog.findOne({ action: 'patient.cascade_failed' })).toMatchObject({
      targetId: created.id,
      after: { steps: ['broken'] },
    });
  });

  it('records no cascade failure when every step succeeds', async () => {
    const s = build(null, [{ name: 'fine', run: async () => undefined }]);
    const created = await s.create(buildPatientInput(), TEST_ACTOR);
    await s.setStatus(created.id, 'inactive', TEST_ACTOR);
    await s.remove(created.id, TEST_ACTOR);
    expect(await AuditLog.countDocuments({ action: 'patient.cascade_failed' })).toBe(0);
  });

  it('answers 404 for a missing patient', async () => {
    await expect(build().remove(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

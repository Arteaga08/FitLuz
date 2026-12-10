import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Consent } from '../../src/models/Consent';
import { ConsentToken } from '../../src/models/ConsentToken';
import { Patient } from '../../src/models/Patient';
import { createConsentService } from '../../src/services/consentService';
import { createPrivacyNoticeService } from '../../src/services/privacyNoticeService';
import { NOTICE_TEXT, TEST_ACTOR, buildPatientInput, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('consent_service_test');

const CLIENT_URL = 'http://localhost:3000/';

const build = () => {
  const audit = createTestAudit();
  const notices = createPrivacyNoticeService({ audit });
  const consent = createConsentService({
    audit,
    notices,
    getClinicName: async () => 'Consultorio Luz',
    clientUrl: CLIENT_URL,
  });
  return { notices, consent };
};

const tokenFromUrl = (url: string): string => url.split('/').pop() ?? '';
const META = { ip: '203.0.113.9', userAgent: 'Mozilla/5.0 (test)' };

const seedPatient = () => Patient.create(buildPatientInput());

describe('consentService.createLink', () => {
  it('refuses to generate a link while there is no published notice', async () => {
    const { consent } = build();
    const patient = await seedPatient();
    await expect(consent.createLink(patient.id, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Publica el aviso de privacidad antes de generar enlaces.',
    });
  });

  it('answers 404 for a missing patient', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    await expect(consent.createLink(new Types.ObjectId().toString(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(consent.createLink('nope', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('returns a 7-day url, stores only the hash and audits without the token', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    const link = await consent.createLink(patient.id, TEST_ACTOR);
    const token = tokenFromUrl(link.url);
    expect(link.url).toBe(`http://localhost:3000/consentimiento/${token}`);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const days = (new Date(link.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThanOrEqual(7);
    const stored = await ConsentToken.findOne({ patientId: patient._id });
    expect(stored?.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(JSON.stringify(stored)).not.toContain(token);
    const entry = await AuditLog.findOne({ action: 'consent.link_generated' });
    expect(entry?.targetId).toBe(patient.id);
    expect(JSON.stringify(entry)).not.toContain(token);
  });

  it('keeps a single valid link per patient: a new one replaces the old one', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    const first = tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url);
    const second = tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url);
    expect(await ConsentToken.countDocuments()).toBe(1);
    await expect(consent.preview(first)).rejects.toMatchObject({ statusCode: 404 });
    await expect(consent.preview(second)).resolves.toBeDefined();
  });
});

describe('consentService.preview and getPublicNotice', () => {
  it('shows the clinic name and the notice, and nothing about the patient', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    const token = tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url);
    const view = await consent.preview(token);
    expect(view).toEqual({
      clinicName: 'Consultorio Luz',
      notice: { version: 1, text: NOTICE_TEXT, publishedAt: expect.any(String) },
    });
    expect(JSON.stringify(view)).not.toMatch(/María|5512345678/);
    expect(await ConsentToken.countDocuments()).toBe(1);
  });

  it('serves the current notice without a token, and 404 when none is published', async () => {
    const { consent, notices } = build();
    await expect(consent.getPublicNotice()).rejects.toMatchObject({ statusCode: 404 });
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    expect((await consent.getPublicNotice()).notice.version).toBe(1);
  });

  it('answers the same generic 404 for malformed, unknown and expired tokens', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    const token = tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url);
    await ConsentToken.collection.updateOne({ patientId: patient._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const messages = new Set<string>();
    for (const candidate of ['short', 'z'.repeat(64), 'a'.repeat(64), token]) {
      const error = await consent.preview(candidate).catch((caught: unknown) => caught);
      expect(error).toMatchObject({ statusCode: 404 });
      messages.add((error as Error).message);
    }
    expect([...messages]).toEqual(['Este enlace no es válido o ya venció.']);
  });
});

describe('consentService.purgeLink and the createLink race', () => {
  it('removes the pending link of a patient', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    await consent.createLink(patient.id, TEST_ACTOR);
    await consent.purgeLink(patient.id);
    expect(await ConsentToken.countDocuments()).toBe(0);
  });

  it('leaves no orphan link when the patient is deleted while the link is being created', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    await Patient.deleteOne({ _id: patient._id });
    // Simulates the patient still existing at the first check and being gone right after.
    vi.spyOn(Patient, 'exists').mockResolvedValueOnce({ _id: patient._id });
    await expect(consent.createLink(patient.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(await ConsentToken.countDocuments()).toBe(0);
    vi.restoreAllMocks();
  });
});

describe('consentService.accept', () => {
  const prepare = async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    const token = tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url);
    return { consent, notices, patient, token };
  };

  it('records the evidence, updates the patient and consumes the token', async () => {
    const { consent, patient, token } = await prepare();
    await consent.accept(token, { noticeVersion: 1, ...META });
    const record = await Consent.findOne({ patientId: patient._id });
    expect(record).toMatchObject({ noticeVersion: 1, ip: META.ip, userAgent: META.userAgent });
    expect(record?.noticeHash).toBe(createHash('sha256').update(NOTICE_TEXT).digest('hex'));
    const reloaded = await Patient.findById(patient.id);
    expect(reloaded?.consent?.noticeVersion).toBe(1);
    expect(await ConsentToken.countDocuments()).toBe(0);
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('truncates a very long user agent', async () => {
    const { consent, patient, token } = await prepare();
    await consent.accept(token, { noticeVersion: 1, ip: META.ip, userAgent: 'x'.repeat(2000) });
    expect((await Consent.findOne({ patientId: patient._id }))?.userAgent).toHaveLength(512);
  });

  it('lets only one of two simultaneous acceptances through', async () => {
    const { consent, token } = await prepare();
    const results = await Promise.allSettled([
      consent.accept(token, { noticeVersion: 1, ...META }),
      consent.accept(token, { noticeVersion: 1, ...META }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await Consent.countDocuments()).toBe(1);
  });

  it('answers 409 and keeps the token when the notice changed after the page was opened', async () => {
    const { consent, notices, token } = await prepare();
    await notices.publish(`${NOTICE_TEXT} Cambio.`, TEST_ACTOR);
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).rejects.toMatchObject({
      statusCode: 409,
      message: 'El aviso cambió. Recarga la página para leer la versión vigente.',
    });
    expect(await ConsentToken.countDocuments()).toBe(1);
    expect(await Consent.countDocuments()).toBe(0);
    await expect(consent.accept(token, { noticeVersion: 2, ...META })).resolves.toBeDefined();
  });

  it('answers the generic 404 for an expired token', async () => {
    const { consent, patient, token } = await prepare();
    await ConsentToken.collection.updateOne({ patientId: patient._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).rejects.toMatchObject({ statusCode: 404 });
    expect(await Consent.countDocuments()).toBe(0);
  });

  it('restores the link when the evidence cannot be stored, so the same link works on retry', async () => {
    const { consent, token } = await prepare();
    vi.spyOn(Consent, 'create').mockRejectedValueOnce(new Error('db down'));
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).rejects.toThrow('db down');
    expect(await ConsentToken.countDocuments()).toBe(1);
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).resolves.toBeDefined();
    expect(await Consent.countDocuments()).toBe(1);
    vi.restoreAllMocks();
  });

  it('retries the patient update once after the evidence is stored', async () => {
    const { consent, patient, token } = await prepare();
    vi.spyOn(Patient, 'updateOne').mockRejectedValueOnce(new Error('blip'));
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).resolves.toBeDefined();
    expect((await Patient.findById(patient.id))?.consent?.noticeVersion).toBe(1);
    expect(await Consent.countDocuments()).toBe(1);
    vi.restoreAllMocks();
  });

  it('answers the generic 404 when the patient was deleted after the claim (the evidence is kept)', async () => {
    const { consent, patient, token } = await prepare();
    await Patient.deleteOne({ _id: patient._id });
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).rejects.toMatchObject({ statusCode: 404 });
    expect(await Consent.countDocuments()).toBe(1);
  });

  it('never overwrites a newer accepted version with an older one', async () => {
    const { consent, patient, token } = await prepare();
    await Patient.updateOne({ _id: patient._id }, { $set: { consent: { noticeVersion: 5, acceptedAt: new Date() } } });
    await expect(consent.accept(token, { noticeVersion: 1, ...META })).resolves.toBeDefined();
    expect((await Patient.findById(patient.id))?.consent?.noticeVersion).toBe(5);
  });

  it('audits as the system with the IP, without token or patient data', async () => {
    const { consent, patient, token } = await prepare();
    await consent.accept(token, { noticeVersion: 1, ...META });
    const entry = await AuditLog.findOne({ action: 'consent.accepted' });
    expect(entry).toMatchObject({ actorType: 'system', targetId: patient.id, ip: META.ip });
    expect(entry?.after).toEqual({ noticeVersion: 1 });
    expect(JSON.stringify(entry)).not.toContain(token);
  });
});

describe('consentService.listConsents', () => {
  it('returns the history newest first and 404 for a missing patient', async () => {
    const { consent, notices } = build();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();
    await consent.accept(tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url), { noticeVersion: 1, ...META });
    await notices.publish(`${NOTICE_TEXT} Cambio.`, TEST_ACTOR);
    await consent.accept(tokenFromUrl((await consent.createLink(patient.id, TEST_ACTOR)).url), { noticeVersion: 2, ...META });
    const history = await consent.listConsents(patient.id);
    expect(history.map((item) => item.noticeVersion)).toEqual([2, 1]);
    expect(history[0]).toEqual({
      noticeVersion: 2,
      noticeHash: expect.any(String),
      acceptedAt: expect.any(String),
      ip: META.ip,
      userAgent: META.userAgent,
    });
    await expect(consent.listConsents(new Types.ObjectId().toString())).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('consentService.createLink with a provisional notice (development only)', () => {
  const PROVISIONAL = 'Aviso provisional de prueba. '.repeat(10).trim();

  const buildProvisional = () => {
    const audit = createTestAudit();
    const notices = createPrivacyNoticeService({ audit });
    const consent = createConsentService({
      audit,
      notices,
      getClinicName: async () => 'Consultorio Luz',
      clientUrl: CLIENT_URL,
      provisionalNotice: PROVISIONAL,
    });
    return { notices, consent };
  };

  it('publishes it when there is none, once, and the link works', async () => {
    const { notices, consent } = buildProvisional();
    const patient = await seedPatient();

    await consent.createLink(patient.id, TEST_ACTOR);
    const link = await consent.createLink(patient.id, TEST_ACTOR);

    expect(await notices.list()).toHaveLength(1);
    expect((await consent.preview(tokenFromUrl(link.url))).notice.text).toBe(PROVISIONAL);
  });

  it('never replaces a published notice', async () => {
    const { notices, consent } = buildProvisional();
    await notices.publish(NOTICE_TEXT, TEST_ACTOR);
    const patient = await seedPatient();

    await consent.createLink(patient.id, TEST_ACTOR);

    expect((await notices.getCurrent())?.text).toBe(NOTICE_TEXT);
  });
});

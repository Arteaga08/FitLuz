import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Patient } from '../../src/models/Patient';
import { PatientAccess } from '../../src/models/PatientAccess';
import { PortalSession } from '../../src/models/PortalSession';
import { PrivacyNotice } from '../../src/models/PrivacyNotice';
import { createCalendarEventCodec } from '../../src/services/calendarEventCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { NOTICE_TEXT } from '../helpers/patientFixtures';
import { DAY_MS, PIN } from '../helpers/portalFixtures';
import { BASE, PORTAL, buildTestApp, enroll, invite } from '../helpers/portalHttp';
import type { Context } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_closure_routes_test');

const seedRealAppointment = async (ctx: Context, patientId: string, startAt: Date) => {
  const _id = new Types.ObjectId();
  const codec = createCalendarEventCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
  await CalendarEvent.create({
    _id,
    kind: 'appointment',
    labelId: new Types.ObjectId(),
    patientId,
    content: codec.encrypt(_id.toString(), { title: '', notes: '' }),
    startAt,
    endAt: new Date(startAt.getTime() + 3_600_000),
    status: 'confirmed',
    paymentStatus: 'pending',
    feeCents: 0,
  });
  return _id.toString();
};

// Invited ten days ago with an appointment five days ago: the access already ran out, and nobody has knocked since.
const lapsed = async () => {
  const ctx = await buildTestApp();
  const session = await enroll(ctx);
  await PatientAccess.updateOne({ patientId: session.patient._id }, { $set: { issuedAt: new Date(Date.now() - 10 * DAY_MS) } });
  const eventId = await seedRealAppointment(ctx, session.patient.id, new Date(Date.now() - 5 * DAY_MS));
  return { ctx, eventId, ...session };
};

const me = (ctx: Context, access: string) => request(ctx.app).get(`${PORTAL}/me`).set('Cookie', access);
const status = async (ctx: Context, patientId: string) =>
  (await request(ctx.app).get(`${BASE}/patients/${patientId}/portal-access`).set('Cookie', ctx.owner)).body.data;
const actions = async () => (await AuditLog.find({ module: 'portal' }).sort({ _id: 1 }).lean()).map((entry) => entry.action);

describe('an expired access stays closed', () => {
  const future = () => ({
    startAt: new Date(Date.now() + 3 * DAY_MS).toISOString(),
    endAt: new Date(Date.now() + 3 * DAY_MS + 3_600_000).toISOString(),
  });

  const moves: Array<[string, (ctx: Context, eventId: string) => request.Test]> = [
    ['rescheduling', (ctx, id) => request(ctx.app).post(`${BASE}/calendar-events/${id}/reschedule`).set('Cookie', ctx.owner).send(future())],
    ['cancelling', (ctx, id) => request(ctx.app).post(`${BASE}/calendar-events/${id}/status`).set('Cookie', ctx.owner).send({ status: 'cancelled' })],
    ['deleting', (ctx, id) => request(ctx.app).delete(`${BASE}/calendar-events/${id}`).set('Cookie', ctx.owner)],
  ];

  it.each(moves)('even after %s the appointment that ended it', async (_name, move) => {
    const { ctx, eventId, patient, access, device } = await lapsed();
    expect((await move(ctx, eventId)).status).toBe(200);
    expect((await me(ctx, access)).status).toBe(403);
    const login = await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: PIN });
    expect(login.status).toBe(403);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'ended', endReason: 'expired', accessExpiresAt: null });
    expect(await PortalSession.countDocuments({ patientId: patient._id })).toBe(0);
  });

  it('closes for good the first time the patient knocks after it ran out', async () => {
    const { ctx, access, patient } = await lapsed();
    expect((await me(ctx, access)).status).toBe(403);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'ended', endReason: 'expired' });
    expect(await actions()).toEqual(['portal_access.invited', 'portal_access.ended']);
  });

  it('leaves an access that is still running alone when she reschedules', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    const eventId = await seedRealAppointment(ctx, patient.id, new Date(Date.now() + 2 * DAY_MS));
    await request(ctx.app).post(`${BASE}/calendar-events/${eventId}/reschedule`).set('Cookie', ctx.owner).send(future());
    expect((await me(ctx, access)).status).toBe(200);
  });

  it('opens again with a new invitation', async () => {
    const { ctx, access, patient } = await lapsed();
    await me(ctx, access);
    await CalendarEvent.deleteMany({});
    const token = await invite(ctx, patient.id);
    const res = await request(ctx.app).post(`${PORTAL}/invitations/${token}/accept`).send({ pin: PIN });
    expect(res.status).toBe(200);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'active', endReason: null });
  });
});

describe('deactivation and a lapsed consent close the access', () => {
  const setStatus = (ctx: Context, patientId: string, value: string) =>
    request(ctx.app).patch(`${BASE}/patients/${patientId}/status`).set('Cookie', ctx.owner).send({ status: value });

  it('reactivating does not give the old access back', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    expect((await setStatus(ctx, patient.id, 'inactive')).status).toBe(200);
    expect((await setStatus(ctx, patient.id, 'active')).status).toBe(200);
    expect((await me(ctx, access)).status).toBe(403);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'ended', endReason: 'patient_inactive' });
  });

  it('setting an active patient to active changes nothing', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    await setStatus(ctx, patient.id, 'active');
    expect((await me(ctx, access)).status).toBe(200);
  });

  it('accepting the new notice does not give the old access back', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    const published = await request(ctx.app).post(`${BASE}/privacy-notices`).set('Cookie', ctx.owner).send({ text: `${NOTICE_TEXT} Cambio.` });
    expect(published.status).toBe(201);
    await Patient.updateOne({ _id: patient._id }, { $set: { 'consent.noticeVersion': 2 } });
    expect((await me(ctx, access)).status).toBe(403);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'ended', endReason: 'consent' });
    expect(await PortalSession.countDocuments({ patientId: patient._id })).toBe(0);
  });
});

describe('a notice published without closing the accesses', () => {
  // As if publishing had failed halfway: the new version exists and nothing was closed.
  it('still ends the old access, even after the new notice is accepted', async () => {
    const ctx = await buildTestApp();
    const { patient, access, device } = await enroll(ctx);
    await PrivacyNotice.create({ version: 2, text: `${NOTICE_TEXT} Cambio.`, hash: 'h'.repeat(64), publishedAt: new Date() });
    await Patient.updateOne({ _id: patient._id }, { $set: { 'consent.noticeVersion': 2 } });
    expect((await me(ctx, access)).status).toBe(403);
    const login = await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: PIN });
    expect(login.status).toBe(403);
    expect(await status(ctx, patient.id)).toMatchObject({ status: 'ended', endReason: 'consent' });
  });
});

describe('access events in the audit log', () => {
  it('records invite, lock and revoke without secrets', async () => {
    const ctx = await buildTestApp();
    const { patient, device } = await enroll(ctx);
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: '999111' });
    }
    await request(ctx.app).delete(`${BASE}/patients/${patient.id}/portal-access`).set('Cookie', ctx.owner);
    expect(await actions()).toEqual(['portal_access.invited', 'portal_access.locked', 'portal_access.revoked']);
    const stored = JSON.stringify(await AuditLog.find({ module: 'portal' }).lean());
    expect(stored).not.toContain(PIN);
    expect(stored).not.toContain(device.split('=')[1]);
    expect(stored).not.toContain('invitacion');
  });
});

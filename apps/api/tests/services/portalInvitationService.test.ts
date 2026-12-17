import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Patient } from '../../src/models/Patient';
import { PatientAccess } from '../../src/models/PatientAccess';
import { PortalSession } from '../../src/models/PortalSession';
import { createPortalAccessRules } from '../../src/services/portalAccessRules';
import { createPortalInvitationService } from '../../src/services/portalInvitationService';
import { createPortalSessionService } from '../../src/services/portalSessionService';
import { createPrivacyNoticeService } from '../../src/services/privacyNoticeService';
import { createTestAudit, TEST_ACTOR } from '../helpers/patientFixtures';
import { DAY_MS, seedAppointment, seedPortalPatient, tokenFromUrl } from '../helpers/portalFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_invitation_service_test');

const build = () => {
  const notices = createPrivacyNoticeService({ audit: createTestAudit() });
  const sessions = createPortalSessionService();
  const rules = createPortalAccessRules({ currentNoticeVersion: notices.currentVersion });
  const invitations = createPortalInvitationService({ rules, sessions, audit: createTestAudit(), clientUrl: 'http://localhost:3000/' });
  return { invitations, sessions };
};

describe('portalInvitationService.invite', () => {
  it('returns a 7-day url and stores only the hash', async () => {
    const { invitations } = build();
    const patient = await seedPortalPatient();
    const link = await invitations.invite(patient.id, TEST_ACTOR);
    const token = tokenFromUrl(link.url);
    expect(link.url).toBe(`http://localhost:3000/mi-libreta/invitacion/${token}`);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect((new Date(link.expiresAt).getTime() - Date.now()) / DAY_MS).toBeCloseTo(7, 2);
    const stored = JSON.stringify(await PatientAccess.findOne().lean());
    expect(stored).not.toContain(token);
  });

  it('cuts the previous PIN, browsers and sessions', async () => {
    const { invitations, sessions } = build();
    const patient = await seedPortalPatient();
    await invitations.invite(patient.id, TEST_ACTOR);
    await PatientAccess.updateOne({}, { $set: { status: 'locked', pinHash: 'x', devices: [{ hash: 'y', createdAt: new Date(), lastUsedAt: new Date() }], failedPinAttempts: 5 } });
    await sessions.issue(patient.id, 1);
    await invitations.invite(patient.id, TEST_ACTOR);
    const access = await PatientAccess.findOne().lean();
    expect(access).toMatchObject({ status: 'invited', failedPinAttempts: 0, generation: 2 });
    expect(access?.pinHash).toBeUndefined();
    expect(access?.devices).toBeUndefined();
    expect(await PortalSession.countDocuments()).toBe(0);
  });

  it('refuses a missing, inactive or unconsented patient', async () => {
    const { invitations } = build();
    const inactive = await seedPortalPatient({ status: 'inactive' });
    const pending = await seedPortalPatient({ consent: undefined, email: 'otra@example.com' });
    await expect(invitations.invite(new Types.ObjectId().toString(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(invitations.invite(inactive.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await expect(invitations.invite(pending.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    expect(await PatientAccess.countDocuments()).toBe(0);
  });

  // Mongoose may leave an empty consent subdocument, which means "never accepted".
  it('refuses a patient with an empty consent subdocument', async () => {
    const { invitations } = build();
    const patient = await seedPortalPatient({ consent: {} });
    await expect(invitations.invite(patient.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('portalInvitationService.getStatus and revoke', () => {
  it('reports none before the first invitation', async () => {
    const { invitations } = build();
    const patient = await seedPortalPatient();
    expect(await invitations.getStatus(patient.id)).toEqual({
      status: 'none',
      endReason: null,
      isExpired: false,
      invitationExpiresAt: null,
      accessExpiresAt: null,
      lastLoginAt: null,
    });
  });

  it('follows the agenda: the next appointment moves the end, a cancelled one does not', async () => {
    const { invitations } = build();
    const patient = await seedPortalPatient();
    await invitations.invite(patient.id, TEST_ACTOR);
    const capped = (await invitations.getStatus(patient.id)).accessExpiresAt ?? '';
    await seedAppointment(patient.id, new Date(Date.now() + 5 * DAY_MS), 'cancelled');
    expect((await invitations.getStatus(patient.id)).accessExpiresAt).toBe(capped);
    await seedAppointment(patient.id, new Date(Date.now() + 10 * DAY_MS));
    const moved = (await invitations.getStatus(patient.id)).accessExpiresAt ?? '';
    expect((new Date(moved).getTime() - Date.now()) / DAY_MS).toBeGreaterThan(9.9);
    expect((new Date(moved).getTime() - Date.now()) / DAY_MS).toBeLessThan(11.1);
  });

  it('revokes the invitation and the sessions', async () => {
    const { invitations, sessions } = build();
    const patient = await seedPortalPatient();
    await invitations.invite(patient.id, TEST_ACTOR);
    await sessions.issue(patient.id, 1);
    await invitations.revoke(patient.id, TEST_ACTOR);
    const access = await PatientAccess.findOne().lean();
    expect(access).toMatchObject({ status: 'revoked', generation: 2 });
    expect(access?.invitationHash).toBeUndefined();
    expect(await PortalSession.countDocuments()).toBe(0);
  });

  it('answers 404 for a deleted patient and purges its access', async () => {
    const { invitations } = build();
    const patient = await seedPortalPatient();
    await invitations.invite(patient.id, TEST_ACTOR);
    await Patient.deleteOne({ _id: patient._id });
    await expect(invitations.getStatus(patient.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(invitations.revoke(patient.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await invitations.purgeForPatient(patient.id);
    expect(await PatientAccess.countDocuments()).toBe(0);
  });
});

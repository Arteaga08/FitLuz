import { describe, expect, it } from 'vitest';
import { Patient } from '../../src/models/Patient';
import { PatientAccess } from '../../src/models/PatientAccess';
import { PortalSession } from '../../src/models/PortalSession';
import { createJwtService } from '../../src/services/jwtService';
import { createPortalAccessClosure } from '../../src/services/portalAccessClosure';
import { createPortalAccessRules } from '../../src/services/portalAccessRules';
import { createPortalAuthService } from '../../src/services/portalAuthService';
import { createPortalInvitationService } from '../../src/services/portalInvitationService';
import { createPortalSessionService } from '../../src/services/portalSessionService';
import { createPrivacyNoticeService } from '../../src/services/privacyNoticeService';
import { NOTICE_TEXT, TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { DAY_MS, PIN, seedAppointment, seedPortalPatient, tokenFromUrl } from '../helpers/portalFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('portal_auth_service_test');

const build = (now?: () => Date) => {
  const notices = createPrivacyNoticeService({ audit: createTestAudit() });
  const clock = now ? { now } : {};
  const sessions = createPortalSessionService(clock);
  const rules = createPortalAccessRules({ currentNoticeVersion: notices.currentVersion, ...clock });
  const invitations = createPortalInvitationService({ rules, sessions, audit: createTestAudit(), clientUrl: 'http://localhost:3000', ...clock });
  const jwt = createJwtService({ env: createTestEnv() });
  const auth = createPortalAuthService({ jwt, sessions, rules, closure: createPortalAccessClosure({ rules, sessions, audit: createTestAudit(), ...clock }), audit: createTestAudit(), ...clock });
  return { notices, invitations, auth };
};

const invited = async (context = build()) => {
  const patient = await seedPortalPatient();
  const token = tokenFromUrl((await context.invitations.invite(patient.id, TEST_ACTOR)).url);
  return { ...context, patient, token };
};

const enrolled = async (context = build()) => {
  const base = await invited(context);
  return { ...base, session: await base.auth.acceptInvitation(base.token, PIN) };
};

describe('portalAuthService.acceptInvitation', () => {
  it('opens a session, recognizes the phone and stores neither PIN nor tokens', async () => {
    const { auth, patient, session } = await enrolled();
    expect(await auth.authenticate(session.accessToken)).toMatchObject({ patientId: patient.id, firstName: 'María' });
    expect(session.deviceToken).toMatch(/^[a-f0-9]{64}$/);
    const stored = JSON.stringify([await PatientAccess.findOne().lean(), await PortalSession.find().lean()]);
    expect(stored).not.toContain(PIN);
    expect(stored).not.toContain(session.deviceToken);
    expect(stored).not.toContain(session.refresh.token);
  });

  it('creates the PIN only once, even with two simultaneous requests', async () => {
    const { auth, token } = await invited();
    const results = await Promise.allSettled([auth.acceptInvitation(token, PIN), auth.acceptInvitation(token, PIN)]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    await expect(auth.acceptInvitation(token, PIN)).rejects.toMatchObject({ statusCode: 404 });
  });

  it.each(['12345', '1234567', 'abcdef', '000000', '123456', '654321'])('rejects the PIN %s and keeps the link', async (pin) => {
    const { auth, token } = await invited();
    await expect(auth.acceptInvitation(token, pin)).rejects.toMatchObject({ statusCode: 400 });
    await expect(auth.acceptInvitation(token, PIN)).resolves.toBeDefined();
  });

  it('rejects an unknown, malformed or expired link with the same answer', async () => {
    let at = new Date();
    const { auth, token } = await invited(build(() => at));
    await expect(auth.acceptInvitation('a'.repeat(64), PIN)).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.acceptInvitation('zzz', PIN)).rejects.toMatchObject({ statusCode: 404 });
    at = new Date(at.getTime() + 8 * DAY_MS);
    await expect(auth.acceptInvitation(token, PIN)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('portalAuthService.login', () => {
  it('opens a new session with the right PIN on the recognized phone', async () => {
    const { auth, session } = await enrolled();
    await expect(auth.login(session.deviceToken, PIN)).resolves.toMatchObject({ accessToken: expect.any(String) });
  });

  it('refuses an unknown phone', async () => {
    const { auth } = await enrolled();
    await expect(auth.login('b'.repeat(64), PIN)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('locks after 5 consecutive failures and kills the sessions', async () => {
    const { auth, session } = await enrolled();
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await expect(auth.login(session.deviceToken, '999111')).rejects.toMatchObject({ statusCode: 401 });
    }
    await expect(auth.login(session.deviceToken, '999111')).rejects.toMatchObject({ statusCode: 423 });
    await expect(auth.login(session.deviceToken, PIN)).rejects.toMatchObject({ statusCode: 423 });
    await expect(auth.authenticate(session.accessToken)).rejects.toMatchObject({ statusCode: 403 });
    expect(await PortalSession.countDocuments()).toBe(0);
  });

  // A restart between the fifth attempt and the lock leaves the counter full with the access still active.
  it('finishes a lock that was left halfway', async () => {
    const { auth, session } = await enrolled();
    await PatientAccess.updateOne({}, { $set: { failedPinAttempts: 5 } });
    await expect(auth.login(session.deviceToken, PIN)).rejects.toMatchObject({ statusCode: 423 });
    expect((await PatientAccess.findOne().lean())?.status).toBe('locked');
    expect(await PortalSession.countDocuments()).toBe(0);
  });

  it('resets the count after a good PIN', async () => {
    const { auth, session } = await enrolled();
    for (let attempt = 1; attempt <= 4; attempt += 1) await auth.login(session.deviceToken, '999111').catch(() => undefined);
    await auth.login(session.deviceToken, PIN);
    expect((await PatientAccess.findOne().lean())?.failedPinAttempts).toBe(0);
  });

  it('never checks more than 5 PINs when they arrive together', async () => {
    const { auth, session } = await enrolled();
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => auth.login(session.deviceToken, '999111')));
    const wrongPin = results.filter((result) => result.status === 'rejected' && result.reason.statusCode === 401);
    expect(wrongPin.length).toBeLessThanOrEqual(4);
    expect((await PatientAccess.findOne().lean())?.status).toBe('locked');
  });

  it('a new invitation unlocks and replaces the old phone', async () => {
    const { auth, invitations, patient, session } = await enrolled();
    for (let attempt = 1; attempt <= 5; attempt += 1) await auth.login(session.deviceToken, '999111').catch(() => undefined);
    const token = tokenFromUrl((await invitations.invite(patient.id, TEST_ACTOR)).url);
    const fresh = await auth.acceptInvitation(token, '730264');
    await expect(auth.login(fresh.deviceToken, '730264')).resolves.toBeDefined();
    await expect(auth.login(session.deviceToken, PIN)).rejects.toMatchObject({ statusCode: 403 });
    await expect(auth.authenticate(session.accessToken)).rejects.toMatchObject({ statusCode: 403 });
  });
});

// A browser that is not recognized yet enters with the link and the PIN.
const secondBrowser = async (context: Awaited<ReturnType<typeof enrolled>>) => ({
  ...context,
  other: await context.auth.loginWithLink(context.token, PIN),
});

const statusOf = async (promise: Promise<unknown>) =>
  promise.then(
    () => 200,
    (error: { statusCode: number }) => error.statusCode,
  );

describe('portalAuthService.lookupLink', () => {
  it('asks to create the PIN first and for the PIN afterwards, saying nothing about the patient', async () => {
    const { auth, token } = await invited();
    expect(await auth.lookupLink(token)).toEqual({ step: 'create' });
    await auth.acceptInvitation(token, PIN);
    expect(await auth.lookupLink(token)).toEqual({ step: 'pin' });
  });

  it('says a locked access is locked', async () => {
    const { auth, token, session } = await enrolled();
    for (let attempt = 1; attempt <= 5; attempt += 1) await auth.login(session.deviceToken, '999111').catch(() => undefined);
    await expect(auth.lookupLink(token)).rejects.toMatchObject({ statusCode: 423 });
    await expect(auth.loginWithLink(token, PIN)).rejects.toMatchObject({ statusCode: 423 });
  });

  it('answers the same 404 to a malformed, unknown or expired link', async () => {
    let at = new Date();
    const { auth, token } = await invited(build(() => at));
    await expect(auth.lookupLink('zzz')).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.lookupLink('a'.repeat(64))).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.loginWithLink(token, PIN)).rejects.toMatchObject({ statusCode: 404 });
    at = new Date(at.getTime() + 8 * DAY_MS);
    await expect(auth.lookupLink(token)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('keeps the link alive past 7 days once the PIN exists', async () => {
    let at = new Date();
    const context = await enrolled(build(() => at));
    await seedAppointment(context.patient.id, new Date(at.getTime() + 30 * DAY_MS));
    at = new Date(at.getTime() + 20 * DAY_MS);
    expect(await context.auth.lookupLink(context.token)).toEqual({ step: 'pin' });
    await expect(context.auth.loginWithLink(context.token, PIN)).resolves.toBeDefined();
  });

  it('kills the old link when a new one is issued', async () => {
    const { auth, invitations, patient, token } = await enrolled();
    await invitations.invite(patient.id, TEST_ACTOR);
    await expect(auth.lookupLink(token)).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.loginWithLink(token, PIN)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('portalAuthService.loginWithLink', () => {
  const storedDevices = async () => (await PatientAccess.findOne().lean())?.devices ?? [];

  it('recognizes a second browser without forgetting the first', async () => {
    const { auth, session, other } = await secondBrowser(await enrolled());
    expect(other.deviceToken).toMatch(/^[a-f0-9]{64}$/);
    expect(other.deviceToken).not.toBe(session.deviceToken);
    await expect(auth.login(other.deviceToken, PIN)).resolves.toBeDefined();
    await expect(auth.login(session.deviceToken, PIN)).resolves.toBeDefined();
    await expect(auth.authenticate(session.accessToken)).resolves.toBeDefined();
    await expect(auth.authenticate(other.accessToken)).resolves.toBeDefined();
    expect(JSON.stringify(await storedDevices())).not.toContain(other.deviceToken);
  });

  it('does not add a browser that is already recognized', async () => {
    const { auth, token, session } = await enrolled();
    const again = await auth.loginWithLink(token, PIN, session.deviceToken);
    expect(again.deviceToken).toBe(session.deviceToken);
    expect(await storedDevices()).toHaveLength(1);
  });

  it('replaces the cookie of a browser that another patient was using', async () => {
    const context = build();
    const first = await enrolled(context);
    const second = await invited(context);
    await context.auth.acceptInvitation(second.token, '730264');
    const own = await context.auth.loginWithLink(second.token, '730264', first.session.deviceToken);
    expect(own.deviceToken).not.toBe(first.session.deviceToken);
    await expect(context.auth.login(first.session.deviceToken, PIN)).resolves.toBeDefined();
  });

  it('keeps at most 5 browsers, dropping the least recently used', async () => {
    let at = new Date();
    const context = await enrolled(build(() => at));
    const tick = () => (at = new Date(at.getTime() + 1000));
    const tokens = [context.session.deviceToken];
    for (let index = 0; index < 4; index += 1) {
      tick();
      tokens.push((await context.auth.loginWithLink(context.token, PIN)).deviceToken);
    }
    tick();
    await context.auth.login(tokens[0]!, PIN);
    tick();
    await context.auth.loginWithLink(context.token, PIN);
    expect(await storedDevices()).toHaveLength(5);
    await expect(context.auth.login(tokens[1]!, PIN)).rejects.toMatchObject({ statusCode: 403 });
    await expect(context.auth.login(tokens[0]!, PIN)).resolves.toBeDefined();
  });

  it('shares the 5 attempts with the recognized browser', async () => {
    const { auth, token, session } = await enrolled();
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      expect(await statusOf(auth.login(session.deviceToken, '999111'))).toBe(401);
      expect(await statusOf(auth.loginWithLink(token, '999111'))).toBe(401);
    }
    expect(await statusOf(auth.loginWithLink(token, '999111'))).toBe(423);
    expect(await statusOf(auth.login(session.deviceToken, PIN))).toBe(423);
    expect(await PortalSession.countDocuments()).toBe(0);
  });

  it('never checks more than 5 PINs when they arrive together', async () => {
    const { auth, token } = await enrolled();
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => auth.loginWithLink(token, '999111')));
    const wrongPin = results.filter((result) => result.status === 'rejected' && result.reason.statusCode === 401);
    expect(wrongPin.length).toBeLessThanOrEqual(4);
    expect((await PatientAccess.findOne().lean())?.status).toBe('locked');
  });
});

describe('portalAuthService.login refusals', () => {
  it('tells an unrecognized browser apart from an access that ended', async () => {
    let at = new Date();
    const context = await enrolled(build(() => at));
    await expect(context.auth.login('', PIN)).rejects.toMatchObject({ statusCode: 403, code: 'portal_device_unknown' });
    await expect(context.auth.login('b'.repeat(64), PIN)).rejects.toMatchObject({ statusCode: 403, code: 'portal_device_unknown' });
    at = new Date(at.getTime() + 61 * DAY_MS);
    await expect(context.auth.login(context.session.deviceToken, PIN)).rejects.toMatchObject({ statusCode: 403, code: 'portal_access_ended' });
  });
});

describe('portalAuthService immediate cuts', () => {
  const expectCut = async ({ auth, session, token }: Awaited<ReturnType<typeof enrolled>>) => {
    await expect(auth.lookupLink(token)).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.loginWithLink(token, PIN)).rejects.toMatchObject({ statusCode: 404 });
    await expect(auth.authenticate(session.accessToken)).rejects.toMatchObject({ statusCode: 403 });
    await expect(auth.login(session.deviceToken, PIN)).rejects.toMatchObject({ statusCode: 403 });
    await expect(auth.refresh(session.refresh.token)).rejects.toMatchObject({ statusCode: expect.any(Number) });
  };

  it('on revocation', async () => {
    const context = await enrolled();
    await context.invitations.revoke(context.patient.id, TEST_ACTOR);
    await expectCut(context);
  });

  it('on deactivation', async () => {
    const context = await enrolled();
    await Patient.updateOne({ _id: context.patient._id }, { $set: { status: 'inactive' } });
    await expectCut(context);
  });

  it('on deletion', async () => {
    const context = await enrolled();
    await Patient.deleteOne({ _id: context.patient._id });
    await expectCut(context);
  });

  it('while the consent needs renewal', async () => {
    const context = await enrolled();
    await context.notices.publish(`${NOTICE_TEXT} Cambio.`, TEST_ACTOR);
    await expectCut(context);
  });

  it('after the day of the next appointment', async () => {
    let at = new Date();
    const context = await enrolled(build(() => at));
    await seedAppointment(context.patient.id, new Date(at.getTime() + 2 * DAY_MS));
    await expect(context.auth.authenticate(context.session.accessToken)).resolves.toBeDefined();
    at = new Date(at.getTime() + 4 * DAY_MS);
    await expectCut(context);
  });
});

describe('portalAuthService.refresh and logout', () => {
  it('rotates the session', async () => {
    const { auth, session } = await enrolled();
    const next = await auth.refresh(session.refresh.token);
    expect(next.refresh.token).not.toBe(session.refresh.token);
  });

  it('asks for the PIN again once logged out, keeping the phone', async () => {
    const { auth, session } = await enrolled();
    await auth.logout(session.refresh.token);
    await expect(auth.refresh(session.refresh.token)).rejects.toMatchObject({ statusCode: 401 });
    await expect(auth.login(session.deviceToken, PIN)).resolves.toBeDefined();
  });
});

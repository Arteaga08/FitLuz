import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { PortalSession } from '../../src/models/PortalSession';
import { createPortalSessionService } from '../../src/services/portalSessionService';
import { DAY_MS } from '../helpers/portalFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_session_service_test');

const patientId = () => new Types.ObjectId().toString();

describe('portalSessionService', () => {
  it('stores only the hash and lasts 7 days', async () => {
    const sessions = createPortalSessionService();
    const issued = await sessions.issue(patientId(), 1);
    const stored = await PortalSession.findOne().lean();
    expect(stored?.tokenHash).not.toBe(issued.token);
    expect((issued.expiresAt.getTime() - Date.now()) / DAY_MS).toBeCloseTo(7, 2);
  });

  it('rotates once and keeps the patient and generation', async () => {
    const sessions = createPortalSessionService();
    const id = patientId();
    const first = await sessions.issue(id, 2);
    const rotated = await sessions.rotate(first.token);
    expect(rotated).toMatchObject({ patientId: id, generation: 2 });
    expect(rotated?.refresh.token).not.toBe(first.token);
  });

  it('revokes the whole family when a spent token comes back', async () => {
    const sessions = createPortalSessionService();
    const first = await sessions.issue(patientId(), 1);
    const rotated = await sessions.rotate(first.token);
    expect(await sessions.rotate(first.token)).toBeNull();
    expect(await sessions.rotate(rotated?.refresh.token ?? '')).toBeNull();
  });

  it('rejects an expired or unknown token', async () => {
    let at = new Date();
    const sessions = createPortalSessionService({ now: () => at });
    const issued = await sessions.issue(patientId(), 1);
    at = new Date(at.getTime() + 8 * DAY_MS);
    expect(await sessions.rotate(issued.token)).toBeNull();
    expect(await sessions.rotate('nope')).toBeNull();
  });

  it('does not survive a logout that lands in the middle of a rotation', async () => {
    const sessions = createPortalSessionService();
    const first = await sessions.issue(patientId(), 1);
    const create = PortalSession.create.bind(PortalSession);
    const spy = vi.spyOn(PortalSession, 'create').mockImplementationOnce((async (doc: Parameters<typeof create>[0]) => {
      await sessions.revokeFamilyOf(first.token);
      return create(doc);
    }) as never);
    expect(await sessions.rotate(first.token)).toBeNull();
    expect(await PortalSession.countDocuments({ revokedAt: null })).toBe(0);
    spy.mockRestore();
  });

  it('logs out one family and purges every session of a patient', async () => {
    const sessions = createPortalSessionService();
    const id = patientId();
    const one = await sessions.issue(id, 1);
    await sessions.issue(id, 1);
    await sessions.revokeFamilyOf(one.token);
    expect(await sessions.rotate(one.token)).toBeNull();
    await sessions.purgeForPatient(id);
    expect(await PortalSession.countDocuments()).toBe(0);
  });
});

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { PrivacyNotice } from '../../src/models/PrivacyNotice';
import { createPrivacyNoticeService } from '../../src/services/privacyNoticeService';
import { NOTICE_TEXT, TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('privacy_notice_service_test');

const service = () => createPrivacyNoticeService({ audit: createTestAudit() });

describe('privacyNoticeService', () => {
  it('has no current notice until one is published', async () => {
    const s = service();
    expect(await s.getCurrent()).toBeNull();
    expect(await s.currentVersion()).toBeNull();
    expect(await s.list()).toEqual([]);
  });

  it('publishes sequential versions with the SHA-256 of the exact text', async () => {
    const s = service();
    const first = await s.publish(NOTICE_TEXT, TEST_ACTOR);
    const second = await s.publish(`${NOTICE_TEXT} Cambio.`, TEST_ACTOR);
    expect(first.version).toBe(1);
    expect(second.version).toBe(2);
    expect(first.hash).toBe(createHash('sha256').update(NOTICE_TEXT).digest('hex'));
    expect((await s.getCurrent())?.version).toBe(2);
    expect(await s.currentVersion()).toBe(2);
  });

  it('lists versions newest first without the text', async () => {
    const s = service();
    await s.publish(NOTICE_TEXT, TEST_ACTOR);
    await s.publish(`${NOTICE_TEXT} Cambio.`, TEST_ACTOR);
    const list = await s.list();
    expect(list.map((item) => item.version)).toEqual([2, 1]);
    expect(list[0]).not.toHaveProperty('text');
  });

  it('refuses to publish the same text as the current version', async () => {
    const s = service();
    await s.publish(NOTICE_TEXT, TEST_ACTOR);
    await expect(s.publish(NOTICE_TEXT, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ese texto ya es el aviso vigente.',
    });
    expect(await PrivacyNotice.countDocuments()).toBe(1);
  });

  it('answers 409 when two publishes race for the same version', async () => {
    const s = service();
    const results = await Promise.allSettled([
      s.publish(`${NOTICE_TEXT} A`, TEST_ACTOR),
      s.publish(`${NOTICE_TEXT} B`, TEST_ACTOR),
    ]);
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(await PrivacyNotice.countDocuments()).toBe(results.length - rejected.length);
    for (const result of rejected) {
      expect((result as PromiseRejectedResult).reason).toMatchObject({ statusCode: 409 });
    }
  });

  it('audits the publication with the version only', async () => {
    await service().publish(NOTICE_TEXT, TEST_ACTOR);
    const entry = await AuditLog.findOne({ action: 'privacy_notice.published' });
    expect(entry?.targetId).toBe('1');
    expect(entry?.after).toEqual({ version: 1 });
  });
});

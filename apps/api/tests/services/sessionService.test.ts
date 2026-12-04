import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshToken } from '../../src/models/RefreshToken';
import { createSessionService } from '../../src/services/sessionService';
import { hashToken } from '../../src/utils/tokenHash';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('session_service_test');

const DAY = 86_400_000;
const START = new Date('2026-12-03T12:00:00.000Z').getTime();
const at = (days: number): Date => new Date(START + days * DAY);

const audit = { record: vi.fn().mockResolvedValue(undefined) };
let current = at(0);
const sessions = createSessionService({ audit, now: () => current });
const newUserId = (): string => new mongoose.Types.ObjectId().toString();

beforeEach(() => {
  audit.record.mockClear();
  current = at(0);
});

describe('issue', () => {
  it('stores only the hash of the token and expires it in 7 days', async () => {
    const userId = newUserId();
    const refresh = await sessions.issue(userId);
    expect(refresh.token).toMatch(/^[0-9a-f]{64}$/);
    expect(refresh.expiresAt).toEqual(at(7));
    const stored = await RefreshToken.findOne({ tokenHash: hashToken(refresh.token) });
    expect(String(stored?.userId)).toBe(userId);
    expect(stored?.familyExpiresAt).toEqual(at(30));
    expect(await RefreshToken.countDocuments({ tokenHash: refresh.token })).toBe(0);
  });
});

describe('rotate', () => {
  it('revokes the presented token and issues a new one in the same family', async () => {
    const userId = newUserId();
    const first = await sessions.issue(userId);
    current = at(1);
    const rotated = await sessions.rotate(first.token, { ip: '1.2.3.4' });
    expect(rotated?.userId).toBe(userId);
    expect(rotated?.refresh.token).not.toBe(first.token);
    const old = await RefreshToken.findOne({ tokenHash: hashToken(first.token) });
    const next = await RefreshToken.findOne({ tokenHash: hashToken(rotated?.refresh.token ?? '') });
    expect(old?.revokedAt).toEqual(at(1));
    expect(old?.replacedByHash).toBe(next?.tokenHash);
    expect(next?.familyId).toBe(old?.familyId);
    expect(next?.revokedAt).toBeNull();
  });

  it('answers null for an unknown token without raising any alarm', async () => {
    expect(await sessions.rotate('f'.repeat(64), {})).toBeNull();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('answers null for an expired token without revoking anything', async () => {
    const first = await sessions.issue(newUserId());
    current = at(8);
    expect(await sessions.rotate(first.token, {})).toBeNull();
    expect(audit.record).not.toHaveBeenCalled();
    const stored = await RefreshToken.findOne({ tokenHash: hashToken(first.token) });
    expect(stored?.revokedAt).toBeNull();
  });

  it('slides the window: every rotation grants 7 more days', async () => {
    const first = await sessions.issue(newUserId());
    current = at(6);
    const rotated = await sessions.rotate(first.token, {});
    expect(rotated?.refresh.expiresAt).toEqual(at(13));
  });

  it('never extends the family past 30 days from login', async () => {
    let token = (await sessions.issue(newUserId())).token;
    for (const day of [6, 12, 18, 24]) {
      current = at(day);
      const rotated = await sessions.rotate(token, {});
      expect(rotated).not.toBeNull();
      token = rotated?.refresh.token ?? '';
    }
    current = at(29);
    const last = await sessions.rotate(token, {});
    expect(last?.refresh.expiresAt).toEqual(at(30));
    current = new Date(at(30).getTime() + 1000);
    expect(await sessions.rotate(last?.refresh.token ?? '', {})).toBeNull();
  });

  it('lets exactly one of two simultaneous rotations of the same token win', async () => {
    const first = await sessions.issue(newUserId());
    const results = await Promise.all([sessions.rotate(first.token, {}), sessions.rotate(first.token, {})]);
    expect(results.filter((result) => result !== null)).toHaveLength(1);
  });

  it('revokes the whole family and raises an alarm when a spent token is presented again', async () => {
    const userId = newUserId();
    const first = await sessions.issue(userId);
    const second = await sessions.rotate(first.token, {});
    expect(second).not.toBeNull();

    expect(await sessions.rotate(first.token, { ip: '9.9.9.9' })).toBeNull();

    expect(audit.record).toHaveBeenCalledWith({
      actorType: 'system',
      action: 'auth.refresh_reuse_detected',
      module: 'auth',
      targetId: userId,
      ip: '9.9.9.9',
    });
    // The legitimate successor died with the family.
    expect(await sessions.rotate(second?.refresh.token ?? '', {})).toBeNull();
  });
});

describe('revokeFamilyOf (logout)', () => {
  it('revokes the family without making later requests look like a theft', async () => {
    const first = await sessions.issue(newUserId());
    const second = await sessions.rotate(first.token, {});
    await sessions.revokeFamilyOf(second?.refresh.token ?? '');
    expect(await sessions.rotate(second?.refresh.token ?? '', {})).toBeNull();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('ignores a token it does not know', async () => {
    await expect(sessions.revokeFamilyOf('f'.repeat(64))).resolves.toBeUndefined();
  });
});

describe('revokeAll', () => {
  it('revokes every family of one user and leaves other users alone', async () => {
    const userId = newUserId();
    const laptop = await sessions.issue(userId);
    const phone = await sessions.issue(userId);
    const other = await sessions.issue(newUserId());
    await sessions.revokeAll(userId);
    expect(await sessions.rotate(laptop.token, {})).toBeNull();
    expect(await sessions.rotate(phone.token, {})).toBeNull();
    expect(await sessions.rotate(other.token, {})).not.toBeNull();
  });
});

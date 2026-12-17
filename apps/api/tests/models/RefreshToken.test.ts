import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { RefreshToken } from '../../src/models/RefreshToken';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('refresh_token_model_test');

const buildToken = (overrides: Record<string, unknown> = {}) => ({
  userId: new mongoose.Types.ObjectId(),
  tokenHash: 'a'.repeat(64),
  familyId: 'family-1',
  sessionVersion: 0,
  expiresAt: new Date(Date.now() + 1000),
  familyExpiresAt: new Date(Date.now() + 5000),
  ...overrides,
});

describe('RefreshToken model', () => {
  it('starts unrevoked and records its creation time', async () => {
    const token = await RefreshToken.create(buildToken());
    expect(token.revokedAt).toBeNull();
    expect(token.createdAt).toBeInstanceOf(Date);
  });

  it('refuses two documents with the same token hash', async () => {
    await RefreshToken.create(buildToken());
    await expect(RefreshToken.create(buildToken())).rejects.toMatchObject({ code: 11000 });
  });

  it('lets MongoDB expire documents on their own with a TTL index on expiresAt', async () => {
    const indexes = await RefreshToken.collection.indexes();
    const ttl = indexes.find((index) => index.key.expiresAt === 1);
    expect(ttl?.expireAfterSeconds).toBe(0);
  });
});

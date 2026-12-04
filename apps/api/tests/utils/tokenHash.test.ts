import { describe, expect, it } from 'vitest';
import { generateToken, hashToken } from '../../src/utils/tokenHash';

describe('generateToken', () => {
  it('returns 32 random bytes as 64 hex characters by default', () => {
    expect(generateToken()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('honors a custom size and never repeats', () => {
    expect(generateToken(16)).toMatch(/^[0-9a-f]{32}$/);
    expect(generateToken()).not.toBe(generateToken());
  });
});

describe('hashToken', () => {
  it('is a deterministic sha256 hex digest that never equals the raw token', () => {
    const raw = generateToken();
    expect(hashToken(raw)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(raw)).toBe(hashToken(raw));
    expect(hashToken(raw)).not.toBe(raw);
    expect(hashToken(raw)).not.toBe(hashToken(generateToken()));
  });
});

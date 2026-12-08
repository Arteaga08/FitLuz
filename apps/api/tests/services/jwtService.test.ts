import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { createJwtService } from '../../src/services/jwtService';
import { AppError } from '../../src/utils/AppError';
import { createTestEnv } from '../helpers/testEnv';

const env = createTestEnv();
const service = createJwtService({ env });

const base64Url = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('jwtService', () => {
  it('round-trips an access token with the user id and session version', () => {
    const token = service.signAccess('user-1', 4);
    expect(service.verifyAccess(token)).toEqual({ userId: 'user-1', sessionVersion: 4 });
  });

  it('expires the access token in 15 minutes and the challenge in 5', () => {
    const access = jwt.decode(service.signAccess('user-1', 0)) as { iat: number; exp: number };
    const challenge = jwt.decode(service.signChallenge('2fa_challenge', 'user-1', 0)) as { iat: number; exp: number };
    expect(access.exp - access.iat).toBe(15 * 60);
    expect(challenge.exp - challenge.iat).toBe(5 * 60);
  });

  it('round-trips both challenge purposes and keeps them apart', () => {
    const verifyChallenge = service.signChallenge('2fa_challenge', 'user-1', 2);
    const enrollChallenge = service.signChallenge('2fa_enroll', 'user-1', 2);
    expect(service.verifyChallenge(verifyChallenge, '2fa_challenge')).toEqual({ userId: 'user-1', sessionVersion: 2 });
    expect(service.verifyChallenge(enrollChallenge, '2fa_enroll')).toEqual({ userId: 'user-1', sessionVersion: 2 });
    expect(() => service.verifyChallenge(verifyChallenge, '2fa_enroll')).toThrow(AppError);
    expect(() => service.verifyChallenge(enrollChallenge, '2fa_challenge')).toThrow(AppError);
  });

  it('never accepts a challenge as an access token or the other way around', () => {
    expect(() => service.verifyAccess(service.signChallenge('2fa_challenge', 'user-1', 0))).toThrow(AppError);
    expect(() => service.verifyChallenge(service.signAccess('user-1', 0), '2fa_challenge')).toThrow(AppError);
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({ sub: 'user-1', sv: 0, purpose: 'access' }, env.jwtSecret, { expiresIn: -10 });
    expect(() => service.verifyAccess(expired)).toThrow(expect.objectContaining({ name: 'TokenExpiredError' }));
  });

  it('rejects a token signed with another secret or with a tampered payload', () => {
    const foreign = jwt.sign({ sub: 'user-1', sv: 0, purpose: 'access' }, 'x'.repeat(48), { expiresIn: 60 });
    expect(() => service.verifyAccess(foreign)).toThrow(expect.objectContaining({ name: 'JsonWebTokenError' }));
    const [header, , signature] = service.signAccess('user-1', 0).split('.');
    const forgedPayload = base64Url({ sub: 'attacker', sv: 0, purpose: 'access', exp: 9_999_999_999 });
    expect(() => service.verifyAccess(`${header}.${forgedPayload}.${signature}`)).toThrow(
      expect.objectContaining({ name: 'JsonWebTokenError' }),
    );
  });

  it('rejects an unsigned token (alg none)', () => {
    const unsigned = `${base64Url({ alg: 'none', typ: 'JWT' })}.${base64Url({ sub: 'user-1', sv: 0, purpose: 'access' })}.`;
    expect(() => service.verifyAccess(unsigned)).toThrow(expect.objectContaining({ name: 'JsonWebTokenError' }));
  });

  it('rejects a token without a numeric session version', () => {
    const legacy = jwt.sign({ sub: 'user-1', purpose: 'access' }, env.jwtSecret, { expiresIn: 60 });
    expect(() => service.verifyAccess(legacy)).toThrow(AppError);
  });
});

describe('jwtService portal tokens', () => {
  it('round-trips the patient id and the access generation, for 15 minutes', () => {
    const token = service.signPortalAccess('patient-1', 3);
    expect(service.verifyPortalAccess(token)).toEqual({ patientId: 'patient-1', generation: 3 });
    const { iat, exp } = jwt.decode(token) as { iat: number; exp: number };
    expect(exp - iat).toBe(15 * 60);
  });

  it('never accepts a token of one side on the other', () => {
    const portal = service.signPortalAccess('patient-1', 3);
    expect(() => service.verifyAccess(portal)).toThrow(AppError);
    expect(() => service.verifyChallenge(portal, '2fa_challenge')).toThrow(AppError);
    expect(() => service.verifyPortalAccess(service.signAccess('user-1', 3))).toThrow(AppError);
    expect(() => service.verifyPortalAccess(service.signChallenge('2fa_enroll', 'user-1', 3))).toThrow(AppError);
  });
});

import { describe, expect, it } from 'vitest';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const SECRET = 's'.repeat(48);
const OTHER_SECRET = 'o'.repeat(48);
const AAD = 'user:abc123:twoFactor.secret';

const flip = (hex: string) => (hex.startsWith('0') ? '1' : '0') + hex.slice(1);

describe('createFieldCipher', () => {
  it('round-trips plain text, including accents and empty strings', () => {
    const cipher = createFieldCipher(SECRET, 'clinical');
    for (const text of ['Alergia a la penicilina', 'Dolor de rodilla ñandú ✓', '']) {
      expect(cipher.decrypt(cipher.encrypt(text, AAD), AAD)).toBe(text);
    }
  });

  it('outputs v1:ivHex:authTagHex:cipherHex with a 12-byte IV and 16-byte tag', () => {
    const payload = createFieldCipher(SECRET, 'totp').encrypt('hola', AAD);
    const [version, iv, tag, data] = payload.split(':');
    expect(payload.startsWith('v1:')).toBe(true);
    expect(payload.split(':')).toHaveLength(4);
    expect(version).toBe('v1');
    expect(iv).toMatch(/^[0-9a-f]{24}$/);
    expect(tag).toMatch(/^[0-9a-f]{32}$/);
    expect(data).toMatch(/^[0-9a-f]+$/);
  });

  it('produces a different payload and IV every time (random IV)', () => {
    const cipher = createFieldCipher(SECRET, 'totp');
    const first = cipher.encrypt('igual', AAD);
    const second = cipher.encrypt('igual', AAD);
    expect(first).not.toBe(second);
    expect(first.split(':')[1]).not.toBe(second.split(':')[1]);
  });

  it('does not contain the plain text in the payload', () => {
    const payload = createFieldCipher(SECRET, 'clinical').encrypt('diabetes tipo 2', AAD);
    expect(payload).not.toContain('diabetes');
  });

  it('fails to decrypt with a different secret', () => {
    const payload = createFieldCipher(SECRET, 'totp').encrypt('secreto', AAD);
    expect(() => createFieldCipher(OTHER_SECRET, 'totp').decrypt(payload, AAD)).toThrow();
  });

  it('fails to decrypt when the AAD differs', () => {
    const cipher = createFieldCipher(SECRET, 'totp');
    const payload = cipher.encrypt('secreto', AAD);
    expect(() => cipher.decrypt(payload, 'user:abc123:twoFactor.other')).toThrow();
    expect(() => cipher.decrypt(payload, '')).toThrow();
  });

  it('fails when a payload is copied to another record or another field', () => {
    const cipher = createFieldCipher(SECRET, 'clinical');
    const payload = cipher.encrypt('diabetes', 'patient:111:clinical.notes');
    expect(() => cipher.decrypt(payload, 'patient:222:clinical.notes')).toThrow();
    expect(() => cipher.decrypt(payload, 'patient:111:clinical.allergies')).toThrow();
    expect(cipher.decrypt(payload, 'patient:111:clinical.notes')).toBe('diabetes');
  });

  it('fails to decrypt with a different purpose', () => {
    const payload = createFieldCipher(SECRET, 'totp').encrypt('secreto', AAD);
    expect(() => createFieldCipher(SECRET, 'clinical').decrypt(payload, AAD)).toThrow();
  });

  it('detects tampering with the IV, the auth tag or the ciphertext', () => {
    const cipher = createFieldCipher(SECRET, 'totp');
    const [v, iv, tag, data] = cipher.encrypt('secreto', AAD).split(':') as [string, string, string, string];
    expect(() => cipher.decrypt(`${v}:${iv}:${tag}:${flip(data)}`, AAD)).toThrow();
    expect(() => cipher.decrypt(`${v}:${iv}:${flip(tag)}:${data}`, AAD)).toThrow();
    expect(() => cipher.decrypt(`${v}:${flip(iv)}:${tag}:${data}`, AAD)).toThrow();
  });

  it('rejects the legacy payload format without the v1 prefix', () => {
    const cipher = createFieldCipher(SECRET, 'totp');
    const legacy = `${'a'.repeat(24)}:${'b'.repeat(32)}:${'c'.repeat(8)}`;
    expect(() => cipher.decrypt(legacy, AAD)).toThrow(/Unsupported encrypted payload format/);
    expect(() => cipher.decrypt('v2:aa:bb:cc', AAD)).toThrow(/Unsupported encrypted payload format/);
  });

  it('rejects malformed payloads', () => {
    const cipher = createFieldCipher(SECRET, 'totp');
    expect(() => cipher.decrypt('not-a-payload', AAD)).toThrow(/Unsupported|Malformed/);
    expect(() => cipher.decrypt('v1:aa:bb:cc', AAD)).toThrow(/Malformed/);
    expect(() => cipher.decrypt('v1:aa:bb', AAD)).toThrow(/Malformed/);
    expect(() => cipher.decrypt('v1:aa:bb:cc:dd', AAD)).toThrow(/Malformed/);
    expect(() => cipher.decrypt('', AAD)).toThrow();
  });

  it('rejects secrets shorter than 48 characters', () => {
    expect(() => createFieldCipher('s'.repeat(47), 'totp')).toThrow(/at least 48/);
    expect(() => createFieldCipher('s'.repeat(48), 'totp')).not.toThrow();
    expect(() => createFieldCipher('short', 'clinical')).toThrow(/at least 48/);
  });
});

import { describe, expect, it } from 'vitest';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const SECRET = 's'.repeat(48);
const OTHER_SECRET = 'o'.repeat(48);

describe('createFieldCipher', () => {
  it('round-trips plain text, including accents and empty strings', () => {
    const cipher = createFieldCipher(SECRET);
    for (const text of ['Alergia a la penicilina', 'Dolor de rodilla ñandú ✓', '']) {
      expect(cipher.decrypt(cipher.encrypt(text))).toBe(text);
    }
  });

  it('outputs ivHex:authTagHex:cipherHex with a 12-byte IV and 16-byte tag', () => {
    const payload = createFieldCipher(SECRET).encrypt('hola');
    const [iv, tag, data] = payload.split(':');
    expect(payload.split(':')).toHaveLength(3);
    expect(iv).toMatch(/^[0-9a-f]{24}$/);
    expect(tag).toMatch(/^[0-9a-f]{32}$/);
    expect(data).toMatch(/^[0-9a-f]+$/);
  });

  it('produces a different payload every time (random IV)', () => {
    const cipher = createFieldCipher(SECRET);
    expect(cipher.encrypt('igual')).not.toBe(cipher.encrypt('igual'));
  });

  it('does not contain the plain text in the payload', () => {
    const payload = createFieldCipher(SECRET).encrypt('diabetes tipo 2');
    expect(payload).not.toContain('diabetes');
  });

  it('fails to decrypt with a different secret', () => {
    const payload = createFieldCipher(SECRET).encrypt('secreto');
    expect(() => createFieldCipher(OTHER_SECRET).decrypt(payload)).toThrow();
  });

  it('detects tampering with the ciphertext or the auth tag', () => {
    const cipher = createFieldCipher(SECRET);
    const [iv, tag, data] = cipher.encrypt('secreto').split(':') as [string, string, string];
    const flip = (hex: string) => (hex.startsWith('0') ? '1' : '0') + hex.slice(1);
    expect(() => cipher.decrypt(`${iv}:${tag}:${flip(data)}`)).toThrow();
    expect(() => cipher.decrypt(`${iv}:${flip(tag)}:${data}`)).toThrow();
  });

  it('rejects malformed payloads', () => {
    const cipher = createFieldCipher(SECRET);
    expect(() => cipher.decrypt('not-a-payload')).toThrow(/Malformed/);
    expect(() => cipher.decrypt('aa:bb:cc')).toThrow(/Malformed/);
  });

  it('rejects secrets shorter than 48 characters', () => {
    expect(() => createFieldCipher('s'.repeat(47))).toThrow(/at least 48/);
    expect(() => createFieldCipher('s'.repeat(48))).not.toThrow();
    expect(() => createFieldCipher('short')).toThrow(/at least 48/);
  });
});

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const MIN_SECRET_LENGTH = 48;
// Fixed, public HKDF salt. It only domain-separates this application; the secrecy lives in ENCRYPTION_KEY.
// Changing it invalidates every stored payload, so treat it as part of the v1 format.
const HKDF_SALT = 'fitluz/field-cipher/v1';

// Each purpose derives its own key: a key for one purpose can never decrypt data of another.
type CipherPurpose = 'totp' | 'clinical';

type FieldCipher = {
  // aad binds the payload to its location, formatted "collection:id:field" (e.g. "user:<id>:twoFactor.secret").
  encrypt: (plainText: string, aad: string) => string;
  decrypt: (payload: string, aad: string) => string;
};

const HEX_PATTERN = /^[0-9a-f]*$/;

const parseHex = (hex: string, expectedBytes?: number): Buffer => {
  const valid = HEX_PATTERN.test(hex) && hex.length % 2 === 0;
  const buffer = valid ? Buffer.from(hex, 'hex') : null;
  if (!buffer || (expectedBytes !== undefined && buffer.length !== expectedBytes)) {
    throw new Error('Malformed encrypted payload');
  }
  return buffer;
};

// AES-256-GCM with a per-purpose HKDF-SHA256 key. Payload format: v1:ivHex:authTagHex:cipherHex.
const createFieldCipher = (secret: string, purpose: CipherPurpose): FieldCipher => {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`Encryption secret must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  const key = Buffer.from(hkdfSync('sha256', secret, HKDF_SALT, `fitluz:field-cipher:${purpose}`, KEY_BYTES));

  const encrypt = (plainText: string, aad: string): string => {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, iv);
    cipher.setAAD(Buffer.from(aad, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    return [VERSION, iv.toString('hex'), cipher.getAuthTag().toString('hex'), encrypted.toString('hex')].join(':');
  };

  const decrypt = (payload: string, aad: string): string => {
    const parts = payload.split(':');
    if (parts[0] !== VERSION) throw new Error('Unsupported encrypted payload format');
    if (parts.length !== 4) throw new Error('Malformed encrypted payload');
    const [, ivHex, tagHex, dataHex] = parts as [string, string, string, string];
    const iv = parseHex(ivHex, IV_BYTES);
    const authTag = parseHex(tagHex, TAG_BYTES);
    const data = parseHex(dataHex);
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  };

  return { encrypt, decrypt };
};

export { createFieldCipher };
export type { CipherPurpose, FieldCipher };

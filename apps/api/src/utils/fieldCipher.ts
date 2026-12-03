import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MIN_SECRET_LENGTH = 32;

type FieldCipher = {
  encrypt: (plainText: string) => string;
  decrypt: (payload: string) => string;
};

// AES-256-GCM. Payload format: ivHex:authTagHex:cipherHex. The key is sha256(secret).
const createFieldCipher = (secret: string): FieldCipher => {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`Encryption secret must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  const key = createHash('sha256').update(secret).digest();

  const encrypt = (plainText: string): string => {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex')].join(':');
  };

  const decrypt = (payload: string): string => {
    const parts = payload.split(':');
    if (parts.length !== 3) throw new Error('Malformed encrypted payload');
    const [ivHex, tagHex, dataHex] = parts as [string, string, string];
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    if (iv.length !== IV_BYTES || authTag.length !== TAG_BYTES) {
      throw new Error('Malformed encrypted payload');
    }
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  };

  return { encrypt, decrypt };
};

export { createFieldCipher };
export type { FieldCipher };

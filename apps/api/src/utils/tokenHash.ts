import { createHash, randomBytes } from 'node:crypto';

// CSPRNG token handed to the client. Only its hash is ever stored, so a database leak yields nothing usable.
const generateToken = (bytes = 32): string => randomBytes(bytes).toString('hex');

const hashToken = (rawToken: string): string => createHash('sha256').update(rawToken).digest('hex');

export { generateToken, hashToken };

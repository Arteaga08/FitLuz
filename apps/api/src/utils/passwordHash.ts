import { randomBytes } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { BCRYPT_ROUNDS } from '../config/auth';

let decoyHash: Promise<string> | undefined;

const hashPassword = (plain: string): Promise<string> => hash(plain, BCRYPT_ROUNDS);

const verifyPassword = (plain: string, hashed: string): Promise<boolean> => compare(plain, hashed);

// A real bcrypt hash of a random value nobody knows. Login compares against it when the email does not
// exist, so both branches spend the same time and response timing cannot reveal which emails are registered.
const getDecoyHash = (): Promise<string> => {
  decoyHash ??= hash(randomBytes(16).toString('hex'), BCRYPT_ROUNDS);
  return decoyHash;
};

export { getDecoyHash, hashPassword, verifyPassword };

import { emailSchema } from '../validators/authValidators';
import { AppError } from './AppError';

// The admin scripts read their input from environment variables (Railway variables in production,
// .env.<env>.local in development). Errors never include the values.
const readAdminEmail = (source: NodeJS.ProcessEnv): string => {
  const { value, error } = emailSchema.validate(source.ADMIN_EMAIL);
  if (error) throw new AppError('Falta ADMIN_EMAIL o no parece un correo válido.', 400);
  return value as string;
};

const readAdminCredentials = (source: NodeJS.ProcessEnv): { email: string; password: string } => {
  const email = readAdminEmail(source);
  const password = source.ADMIN_PASSWORD;
  if (!password) throw new AppError('Falta ADMIN_PASSWORD.', 400);
  return { email, password };
};

export { readAdminCredentials, readAdminEmail };

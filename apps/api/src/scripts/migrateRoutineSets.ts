import { createAuthServices } from '../config/container';
import { createRoutineSetsMigration } from '../services/routineSetsMigration';
import { AppError } from '../utils/AppError';
import { createFieldCipher } from '../utils/fieldCipher';
import { runScript } from './runScript';

// Converts the routines saved before B10c-1 to the list of sets. Run it once before starting the new version;
// running it again changes nothing.
void runScript(async ({ env, logger }) => {
  const { audit } = createAuthServices({ env, logger });
  const cipher = createFieldCipher(env.encryptionKey, 'clinical');
  const { templates, plans, skipped, failed } = await createRoutineSetsMigration({ cipher, audit, logger }).run();
  const summary = `${templates} plantillas y ${plans} planes convertidos (${skipped} ya estaban al día)`;
  if (failed > 0) {
    throw new AppError(`${summary}. ${failed} no se pudieron convertir: revisa los registros y vuelve a correrlo.`, 500);
  }
  return `Listo: ${summary}.`;
});

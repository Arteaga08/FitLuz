import mongoose from 'mongoose';
import { createPortalDevicesMigration, OLD_INDEX_NAME } from '../services/portalDevicesMigration';
import { AppError } from '../utils/AppError';
import { runScript } from './runScript';

// Personal link: moves the recognized phone of each patient access into the list of browsers.
// `--dry-run` only reads and prints what would change. Running it again changes nothing.
const dryRun = process.argv.includes('--dry-run');

void runScript(async () => {
  const db = mongoose.connection.db;
  if (!db) throw new AppError('No hay conexión con la base de datos.', 500);
  const result = await createPortalDevicesMigration(db.collection('patientaccesses')).run({ dryRun });
  const state = [
    `  accesos con el formato viejo: ${result.pending}`,
    `  índice viejo (${OLD_INDEX_NAME}): ${result.hadOldIndex ? 'existe' : 'no existe'}`,
  ];
  if (dryRun) return ['Simulacro (no se escribió nada).', ...state].join('\n');
  if (result.converted === 0 && !result.dropped) return 'Nada que migrar: los accesos ya están al día.';
  return ['Listo.', `  accesos convertidos: ${result.converted}`, result.dropped && '  índice viejo borrado'].filter(Boolean).join('\n');
});

import mongoose from 'mongoose';
import { createWorkoutLogIndexMigration, NEW_INDEX_NAME, OLD_INDEX_NAME } from '../services/workoutLogIndexMigration';
import { AppError } from '../utils/AppError';
import { runScript } from './runScript';

// F7x block 3: moves the unique index of workout logs from patientId + date to patientId + date + sessionDay.
// `--dry-run` only reads and prints what would change. Running it again changes nothing.
const dryRun = process.argv.includes('--dry-run');

void runScript(async () => {
  const db = mongoose.connection.db;
  if (!db) throw new AppError('No hay conexión con la base de datos.', 500);
  const result = await createWorkoutLogIndexMigration(db.collection('workoutlogs')).run({ dryRun });
  const state = [
    `  índice viejo (${OLD_INDEX_NAME}): ${result.hadOldIndex ? 'existe' : 'no existe'}`,
    `  índice nuevo (${NEW_INDEX_NAME}): ${result.hadNewIndex ? 'existe' : 'no existe'}`,
    `  registros duplicados con la llave nueva: ${result.duplicates}`,
  ];
  if (result.duplicates > 0) throw new AppError(`Hay ${result.duplicates} duplicados con la llave nueva; no se cambió nada.`, 1);
  if (dryRun) {
    const plan = [!result.hadNewIndex && 'crearía el índice nuevo', result.hadOldIndex && 'borraría el índice viejo'].filter(Boolean);
    return [`Simulacro (no se escribió nada): ${plan.length > 0 ? plan.join(' y ') : 'nada que migrar'}.`, ...state].join('\n');
  }
  if (!result.created && !result.dropped) return 'Nada que migrar: los índices ya están al día.';
  return ['Listo.', result.created && '  índice nuevo creado', result.dropped && '  índice viejo borrado'].filter(Boolean).join('\n');
});

import mongoose from 'mongoose';
import { createExerciseMeasureMigration } from '../services/exerciseMeasureMigration';
import { AppError } from '../utils/AppError';
import { runScript } from './runScript';

// F7x: gives every exercise that has no `measure` yet its value (time for the sample ones measured by time,
// reps_weight for the rest). `--dry-run` only reads and prints what would change. Running it again changes nothing.
const dryRun = process.argv.includes('--dry-run');

void runScript(async () => {
  const db = mongoose.connection.db;
  if (!db) throw new AppError('No hay conexión con la base de datos.', 500);
  const result = await createExerciseMeasureMigration(db.collection('exercises')).run({ dryRun });
  const lines = result.changes.map((change) => `  ${change.measure === 'time' ? 'time       ' : 'reps_weight'}  ${change.name}`);
  const summary = `${result.toTime} a time y ${result.toRepsWeight} a reps_weight`;
  if (result.changes.length === 0) return 'Nada que migrar: todos los ejercicios ya tienen measure.';
  return [dryRun ? `Simulacro (no se escribió nada): ${summary}.` : `Listo: ${summary}.`, ...lines].join('\n');
});

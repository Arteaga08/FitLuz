import { createAuthServices } from '../config/container';
import { createCalendarDefaultsService } from '../services/calendarDefaultsService';
import { createLibraryDefaultsService } from '../services/libraryDefaultsService';
import { runScript } from './runScript';

// Loads the base categories, equipment and sample exercises, plus the agenda labels. Safe to run again: it never
// duplicates and never overwrites the practitioner's edits.
void runScript(async ({ env, logger }) => {
  const { audit } = createAuthServices({ env, logger });
  const { categories, equipment, exercises, skipped } = await createLibraryDefaultsService({ audit }).seed();
  const labels = await createCalendarDefaultsService({ audit }).seed();
  return `Listo: ${categories} categorías, ${equipment} equipos y ${exercises} ejercicios nuevos (${skipped} omitidos) y ${labels.created} etiquetas de agenda nuevas.`;
});

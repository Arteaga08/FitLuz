// Sample plans for the mockup. Days are indexes, Monday = 0.
import { routines, diets } from './libraryData.js';

const content = () => structuredClone({ routine: { days: routines[0].days }, diet: { days: diets[0].days, notes: diets[0].notes } });
const plan = (id, title, start, end, status) => ({ id, title, start, end, status, ...content() });

const samplePlans = () => [
  plan('p2', 'Definición · Fase 2', '2026-11-16', '2026-12-12', 'active'),
  plan('p3', 'Definición · Fase 3', '2026-12-14', '2027-01-10', 'draft'),
  plan('p1', 'Definición · Fase 1', '2026-10-12', '2026-11-15', 'archived'),
];

export { samplePlans };

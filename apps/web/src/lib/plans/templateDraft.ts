import type { DietTemplateDto, RoutineTemplateDto } from '@app/shared';
import { toBaseWeek, toDietContent, toDietDraft, toRoutineDraft } from './planDraft';
import type { DietDraft } from './dietDraft';
import type { RoutineDraft } from './routineDraft';

type TemplateKind = 'routine' | 'diet';

/** What the editor of a template holds: a name and the same drafts a plan edits. */
type RoutineTemplateDraft = { name: string; routine: RoutineDraft };
type DietTemplateDraft = { name: string; diet: DietDraft };

type RoutineTemplateBody = { name: string; baseWeek: ReturnType<typeof toBaseWeek> };
type DietTemplateBody = { name: string; days: ReturnType<typeof toDietContent>['days']; notes: string };

const emptyRoutineTemplate = (): RoutineTemplateDraft => ({ name: '', routine: {} });
const emptyDietTemplate = (): DietTemplateDraft => ({ name: '', diet: { days: {}, notes: '' } });

const toRoutineTemplateDraft = (template: RoutineTemplateDto): RoutineTemplateDraft => ({
  name: template.name,
  routine: toRoutineDraft(template.baseWeek),
});

const toDietTemplateDraft = (template: DietTemplateDto): DietTemplateDraft => ({
  name: template.name,
  diet: toDietDraft(template.days, template.notes),
});

const toRoutineTemplateBody = ({ name, routine }: RoutineTemplateDraft): RoutineTemplateBody => ({
  name: name.trim(),
  baseWeek: toBaseWeek(routine),
});

const toDietTemplateBody = ({ name, diet }: DietTemplateDraft): DietTemplateBody => ({ name: name.trim(), ...toDietContent(diet) });

type TemplateSummary = { days: number; things: number };

/** "3 días · 12 ejercicios" counts: days with something in them, and the exercises or meals of them all. */
const routineSummary = (template: RoutineTemplateDto): TemplateSummary => ({
  days: template.baseWeek.length,
  things: template.baseWeek.reduce((total, day) => total + day.exercises.length, 0),
});

const dietSummary = (template: DietTemplateDto): TemplateSummary => ({
  days: template.days.length,
  things: template.days.reduce((total, day) => total + day.meals.length, 0),
});

export {
  dietSummary,
  emptyDietTemplate,
  emptyRoutineTemplate,
  routineSummary,
  toDietTemplateBody,
  toDietTemplateDraft,
  toRoutineTemplateBody,
  toRoutineTemplateDraft,
};
export type { DietTemplateBody, DietTemplateDraft, RoutineTemplateBody, RoutineTemplateDraft, TemplateKind, TemplateSummary };

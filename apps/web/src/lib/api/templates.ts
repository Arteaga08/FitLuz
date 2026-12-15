import type { DietTemplateDto, RoutineTemplateDto } from '@app/shared';
import type { DietTemplateBody, RoutineTemplateBody } from '@/lib/plans/templateDraft';
import { api, type Page } from './client';

const PAGE_SIZE = 20;

const crud = <Dto, Body>(base: string) => {
  const one = (id: string) => `${base}/${encodeURIComponent(id)}`;
  return {
    list: ({ search, page }: { search: string; page: number }) => {
      const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (search) query.set('search', search);
      return api.page<Dto>(`${base}?${query}`);
    },
    create: (body: Body) => api.post<Dto>(base, body),
    update: (id: string, body: Body) => api.patch<Dto>(one(id), body),
    remove: (id: string) => api.delete(one(id)),
  };
};

const routineTemplatesApi = crud<RoutineTemplateDto, RoutineTemplateBody>('/routine-templates');
const dietTemplatesApi = crud<DietTemplateDto, DietTemplateBody>('/diet-templates');

// Both kinds read the same way: the one on screen carries its own kind.
type TemplateItem = { kind: 'routine'; dto: RoutineTemplateDto } | { kind: 'diet'; dto: DietTemplateDto };

const listTemplates = async (kind: TemplateItem['kind'], query: { search: string; page: number }): Promise<Page<TemplateItem>> => {
  if (kind === 'routine') {
    const found = await routineTemplatesApi.list(query);
    return { ...found, items: found.items.map((dto) => ({ kind, dto })) };
  }
  const found = await dietTemplatesApi.list(query);
  return { ...found, items: found.items.map((dto) => ({ kind, dto })) };
};

const removeTemplate = ({ kind, dto }: TemplateItem) => (kind === 'routine' ? routineTemplatesApi : dietTemplatesApi).remove(dto.id);

export { dietTemplatesApi, listTemplates, removeTemplate, routineTemplatesApi };
export type { TemplateItem };

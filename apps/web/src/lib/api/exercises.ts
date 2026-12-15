import type { ExerciseDto, ExerciseMeasure } from '@app/shared';
import { api } from './client';

const PAGE_SIZE = 20;
// The most the API hands out in one page.
const COUNT_PAGE_SIZE = 100;

type ExerciseQuery = {
  search: string;
  categoryId: string;
  equipmentId: string;
  includeArchived: boolean;
  page: number;
};
type ExerciseInput = { name: string; measure: ExerciseMeasure; categoryId: string; equipmentId: string };

const one = (id: string) => `/exercises/${encodeURIComponent(id)}`;

const list = ({ search, categoryId, equipmentId, includeArchived, page }: ExerciseQuery) => {
  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (search) query.set('search', search);
  if (categoryId) query.set('categoryId', categoryId);
  if (equipmentId) query.set('equipmentId', equipmentId);
  if (includeArchived) query.set('includeArchived', 'true');
  return api.page<ExerciseDto>(`/exercises?${query}`);
};

// The whole library, archived included: the API does not count exercises by category or equipment.
const all = async () => {
  const load = (page: number) =>
    api.page<ExerciseDto>(`/exercises?includeArchived=true&page=${page}&limit=${COUNT_PAGE_SIZE}`);
  const first = await load(1);
  const rest = await Promise.all(Array.from({ length: Math.max(first.meta.pages - 1, 0) }, (_, index) => load(index + 2)));
  return [first, ...rest].flatMap((page) => page.items);
};

const exercisesApi = {
  list,
  all,
  create: (input: ExerciseInput) => api.post<ExerciseDto>('/exercises', input),
  update: (id: string, changes: Partial<ExerciseInput> & { active?: boolean }) =>
    api.patch<ExerciseDto>(one(id), changes),
  setImage: (id: string, file: File) => {
    const body = new FormData();
    body.append('image', file);
    return api.upload<ExerciseDto>(`${one(id)}/image`, body);
  },
  removeImage: (id: string) => api.delete<ExerciseDto>(`${one(id)}/image`),
};

export { exercisesApi, PAGE_SIZE };
export type { ExerciseInput };

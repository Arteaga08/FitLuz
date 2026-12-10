import type { FoodDto } from '@app/shared';
import { api } from './client';

const PAGE_SIZE = 20;

type FoodInput = { name: string; defaultPortion: string };

const one = (id: string) => `/foods/${encodeURIComponent(id)}`;

const foodsApi = {
  list: ({ search, page }: { search: string; page: number }) => {
    const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) query.set('search', search);
    return api.page<FoodDto>(`/foods?${query}`);
  },
  create: (input: FoodInput) => api.post<FoodDto>('/foods', input),
  update: (id: string, input: FoodInput) => api.patch<FoodDto>(one(id), input),
  remove: (id: string) => api.delete(one(id)),
};

export { foodsApi };
export type { FoodInput };

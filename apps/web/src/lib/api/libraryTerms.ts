import type { LibraryTermDto } from '@app/shared';
import { api } from './client';

type LibraryTermChanges = { name?: string; active?: boolean };

// Categories and equipment share their shape; only the address changes. Archived ones come too: old
// exercises still point to them.
const createTermsApi = (base: string) => ({
  list: () => api.get<LibraryTermDto[]>(`${base}?includeArchived=true`),
  create: (name: string) => api.post<LibraryTermDto>(base, { name }),
  update: (id: string, changes: LibraryTermChanges) =>
    api.patch<LibraryTermDto>(`${base}/${encodeURIComponent(id)}`, changes),
});

const categoriesApi = createTermsApi('/exercise-categories');
const equipmentApi = createTermsApi('/exercise-equipment');

export { categoriesApi, equipmentApi };

'use client';

import { categoriesApi, equipmentApi } from '@/lib/api/libraryTerms';
import { useResource } from '@/lib/api/useResource';

const useLibraryTerms = (revision: number) =>
  useResource(
    'library-terms',
    async () => {
      const [categories, equipment] = await Promise.all([categoriesApi.list(), equipmentApi.list()]);
      return { categories, equipment };
    },
    String(revision),
  );

export { useLibraryTerms };

type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type ApiResponse<T = unknown> = {
  status: 'success' | 'error';
  message: string;
  data?: T;
  meta?: PaginationMeta;
};

export type { ApiResponse, PaginationMeta };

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

// What the login endpoint asks the client to do next.
type AuthNextStep = 'verify' | 'setup';

// Shape returned by GET /auth/me.
type AuthUser = {
  id: string;
  email: string;
  twoFactorEnabled: boolean;
};

export type { ApiResponse, AuthNextStep, AuthUser, PaginationMeta };

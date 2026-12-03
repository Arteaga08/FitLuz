import type { ApiResponse, PaginationMeta } from '@app/shared';
import type { Response } from 'express';

type SendResponseOptions<T> = {
  statusCode?: number;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
};

// Single response envelope: controllers never build the JSON by hand.
const sendResponse = <T>(res: Response, options: SendResponseOptions<T> = {}): Response => {
  const { statusCode = 200, message = 'OK', data, meta } = options;
  const body: ApiResponse<T> = { status: 'success', message };
  if (data !== undefined) body.data = data;
  if (meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
};

export { sendResponse };

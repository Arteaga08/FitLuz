import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/utils/AppError';
import { asyncHandler } from '../../src/utils/asyncHandler';
import { sendResponse } from '../../src/utils/sendResponse';

const createMockResponse = () => {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe('AppError', () => {
  it('is operational by default and keeps its status code', () => {
    const error = new AppError('No encontramos eso.', 404);
    expect(error.statusCode).toBe(404);
    expect(error.isOperational).toBe(true);
    expect(error.message).toBe('No encontramos eso.');
    expect(error).toBeInstanceOf(Error);
  });

  it('defaults to 500 and can be marked non-operational', () => {
    const error = new AppError('boom', undefined, false);
    expect(error.statusCode).toBe(500);
    expect(error.isOperational).toBe(false);
  });
});

describe('sendResponse', () => {
  it('wraps data in the standard envelope with status 200 by default', () => {
    const res = createMockResponse();
    sendResponse(res as unknown as Response, { data: { id: 1 } });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'OK', data: { id: 1 } });
  });

  it('includes meta and a custom status code and message when given', () => {
    const res = createMockResponse();
    const meta = { total: 1, page: 1, limit: 20, pages: 1 };
    sendResponse(res as unknown as Response, { statusCode: 201, message: 'Creado', data: [], meta });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'Creado', data: [], meta });
  });

  it('omits data and meta when they are not provided', () => {
    const res = createMockResponse();
    sendResponse(res as unknown as Response);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'OK' });
  });
});

describe('asyncHandler', () => {
  it('forwards a rejected promise to next', async () => {
    const error = new Error('fail');
    const next = vi.fn();
    const handler = asyncHandler(async () => {
      throw error;
    });
    handler({} as Request, {} as Response, next as NextFunction);
    await new Promise((resolve) => setImmediate(resolve));
    expect(next).toHaveBeenCalledWith(error);
  });

  it('does not call next when the handler succeeds', async () => {
    const next = vi.fn();
    const handler = asyncHandler(async () => undefined);
    handler({} as Request, {} as Response, next as NextFunction);
    await new Promise((resolve) => setImmediate(resolve));
    expect(next).not.toHaveBeenCalled();
  });
});

class AppError extends Error {
  readonly statusCode: number;
  readonly isOperational: boolean;

  // Only for the few errors the web has to tell apart beyond the status.
  readonly code?: string;

  constructor(message: string, statusCode = 500, isOperational = true, code?: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    if (code) this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

export { AppError };

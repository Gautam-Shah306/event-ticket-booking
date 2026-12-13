import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

export type ErrorLogger = (err: unknown) => void;

const defaultErrorLogger: ErrorLogger = (err) => {
  console.error('Unhandled error:', err);
};

interface HttpLikeError {
  status?: number;
  statusCode?: number;
  type?: string;
}

function asHttpError(err: unknown): HttpLikeError {
  return typeof err === 'object' && err !== null ? (err as HttpLikeError) : {};
}

function isMalformedJsonError(err: unknown): boolean {
  if (err instanceof SyntaxError && 'body' in err) {
    return true;
  }
  return asHttpError(err).type === 'entity.parse.failed';
}

function isPayloadTooLargeError(err: unknown): boolean {
  const { status, statusCode, type } = asHttpError(err);
  return type === 'entity.too.large' || status === 413 || statusCode === 413;
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
}

export function createErrorHandler(logger: ErrorLogger = defaultErrorLogger) {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      const errorPayload: { code: string; message: string; details?: unknown } = {
        code: err.code,
        message: err.message,
      };
      if (err.details !== undefined) {
        errorPayload.details = err.details;
      }
      res.status(err.statusCode).json({ error: errorPayload });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
      return;
    }

    if (isPayloadTooLargeError(err)) {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request payload too large',
        },
      });
      return;
    }

    if (isMalformedJsonError(err)) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON request body',
        },
      });
      return;
    }

    logger(err);

    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  };
}

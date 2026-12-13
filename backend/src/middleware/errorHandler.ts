import type { NextFunction, Request, Response } from 'express';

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

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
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

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  });
}

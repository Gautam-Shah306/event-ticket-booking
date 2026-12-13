import type { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { healthRouter } from './routes/health.routes';

export interface AuthGuards {
  authenticate: RequestHandler;
  requireAdmin: RequestHandler;
}

export interface CreateAppOptions {
  registerExtraRoutes?: (app: Express, guards: AuthGuards) => void;
  corsOrigin?: string;
  prisma?: PrismaClient;
  jwtSecret?: string;
  jwtExpiresIn?: string;
}

export function createApp(options?: CreateAppOptions): Express {
  const app = express();
  const rawOrigin = options?.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const allowedOrigins = rawOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);
  const noopGuard: RequestHandler = (_req, _res, next) => next();
  options?.registerExtraRoutes?.(app, { authenticate: noopGuard, requireAdmin: noopGuard });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

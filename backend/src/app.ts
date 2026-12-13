import cors from 'cors';
import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { healthRouter } from './routes/health.routes';

export interface CreateAppOptions {
  registerExtraRoutes?: (app: Express) => void;
  corsOrigin?: string;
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
  options?.registerExtraRoutes?.(app);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

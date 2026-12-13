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
  app.use(cors());
  app.use(express.json());

  app.use('/api/health', healthRouter);
  options?.registerExtraRoutes?.(app);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

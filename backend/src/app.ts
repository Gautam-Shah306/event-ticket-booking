import express, { type Express } from 'express';

export interface CreateAppOptions {
  registerExtraRoutes?: (app: Express) => void;
}

export function createApp(options?: CreateAppOptions): Express {
  const app = express();
  options?.registerExtraRoutes?.(app);
  return app;
}

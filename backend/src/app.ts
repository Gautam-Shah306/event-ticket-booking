import type { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { createAuthenticateMiddleware, requireAdmin } from './middleware/auth.middleware';
import { createErrorHandler, notFoundHandler, type ErrorLogger } from './middleware/errorHandler';
import { PrismaBookingRepository } from './repositories/booking.repository';
import { PrismaEventRepository } from './repositories/event.repository';
import { getPrismaClient } from './repositories/prisma';
import { PrismaUserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { healthRouter } from './routes/health.routes';
import {
  AuthService,
  BcryptPasswordHasher,
  JwtTokenService,
} from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import type { Clock } from './types/auth';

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
  clock?: Clock;
  logger?: ErrorLogger;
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

  const prisma = options?.prisma ?? getPrismaClient();
  const clock = options?.clock ?? (() => new Date());
  const jwtSecret = options?.jwtSecret ?? process.env.JWT_SECRET ?? '';
  const jwtExpiresIn = options?.jwtExpiresIn ?? process.env.JWT_EXPIRES_IN ?? '1d';

  const userRepo = new PrismaUserRepository(prisma);
  const passwordHasher = new BcryptPasswordHasher();
  const tokenService = new JwtTokenService(jwtSecret, jwtExpiresIn);
  const authService = new AuthService(userRepo, passwordHasher, tokenService, clock);
  const authController = new AuthController(authService);

  const eventRepo = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepo, clock);
  const eventController = new EventController(eventService);

  const bookingRepo = new PrismaBookingRepository(prisma);
  const bookingService = new BookingService(bookingRepo, clock);
  const bookingController = new BookingController(bookingService);

  const authenticate = createAuthenticateMiddleware(tokenService);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter(authController));
  app.use(
    '/api/events',
    createEventRouter(eventController, bookingController, authenticate, requireAdmin),
  );
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));
  options?.registerExtraRoutes?.(app, { authenticate, requireAdmin });

  app.use(notFoundHandler);
  app.use(createErrorHandler(options?.logger));

  return app;
}

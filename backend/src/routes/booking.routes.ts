import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/booking.controller';

export function createBookingRouter(
  bookingController: BookingController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);
  router.get('/me', bookingController.listMine);
  router.post('/:id/cancel', bookingController.cancel);

  return router;
}

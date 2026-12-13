import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/booking.controller';
import type { EventController } from '../controllers/event.controller';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  // Register /search before /:id routes so 'search' is never captured as an id parameter.
  router.get('/search', eventController.search);
  router.get('/', eventController.list);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.remove);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  router.post('/:id/book', bookingController.book);

  return router;
}

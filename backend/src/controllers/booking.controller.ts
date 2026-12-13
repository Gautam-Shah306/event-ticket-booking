import type { Request, Response } from 'express';
import type { BookingService } from '../services/booking.service';
import { UnauthorizedError } from '../utils/errors';
import { bookTicketsSchema } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const { tickets } = bookTicketsSchema.parse(req.body);
    const booking = await this.bookingService.bookTickets(
      req.user.sub,
      String(req.params.id),
      tickets,
    );
    res.status(201).json({ booking });
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const bookings = await this.bookingService.getMyBookings(req.user.sub);
    res.status(200).json({ bookings });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const booking = await this.bookingService.cancelBooking(
      req.user.sub,
      String(req.params.id),
    );
    res.status(200).json({ booking });
  };
}

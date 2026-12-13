import type { BookingRepository } from '../repositories/booking.repository';
import type { Clock } from '../types/auth';
import type { BookingRecord } from '../types/booking';

export class BookingService {
  constructor(
    private readonly _bookingRepo: BookingRepository,
    private readonly _clock: Clock = () => new Date(),
  ) {}

  async bookTickets(
    _userId: string,
    _eventId: string,
    _tickets: number,
  ): Promise<BookingRecord> {
    throw new Error('Not implemented');
  }
}

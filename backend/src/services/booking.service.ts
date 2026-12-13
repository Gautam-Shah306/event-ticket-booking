import { MAX_SEATS } from '../config/limits';
import type { BookingRepository } from '../repositories/booking.repository';
import type { Clock } from '../types/auth';
import type { BookingRecord } from '../types/booking';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';

export class BookingService {
  constructor(
    private readonly bookingRepo: BookingRepository,
    private readonly clock: Clock = () => new Date(),
  ) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingRecord> {
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > MAX_SEATS) {
      throw new ValidationError(`tickets must be an integer between 1 and ${MAX_SEATS}`);
    }

    const now = this.clock();

    return this.bookingRepo.withTransaction(async (tx) => {
      const event = await tx.findEventById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.startsAt.getTime() <= now.getTime()) {
        throw new ConflictError('Event has already started');
      }

      if (event.seatsAvailable < tickets) {
        throw new ConflictError('Insufficient seats available');
      }

      const decremented = await tx.decrementSeatsIfAvailableAndUpcoming(eventId, tickets, now);
      if (!decremented) {
        const latest = await tx.findEventById(eventId);
        if (!latest) {
          throw new NotFoundError('Event not found');
        }
        if (latest.startsAt.getTime() <= now.getTime()) {
          throw new ConflictError('Event has already started');
        }
        throw new ConflictError('Insufficient seats available');
      }

      const totalPricePaise = decremented.pricePaise * tickets;
      return tx.createBooking({
        userId,
        eventId,
        tickets,
        totalPricePaise,
        status: 'CONFIRMED',
        bookedAt: now,
      });
    });
  }

  async getMyBookings(userId: string): Promise<BookingRecord[]> {
    return this.bookingRepo.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingRecord> {
    const now = this.clock();

    return this.bookingRepo.withTransaction(async (tx) => {
      const booking = await tx.findBookingById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the booking owner can cancel this booking');
      }

      if (booking.status !== 'CONFIRMED') {
        throw new ConflictError('Booking is already cancelled');
      }

      if (booking.event.startsAt.getTime() <= now.getTime()) {
        throw new ConflictError('Cannot cancel booking after event has started');
      }

      const cancelled = await tx.cancelBookingIfConfirmed(bookingId, now);
      if (!cancelled) {
        throw new ConflictError('Booking is already cancelled');
      }

      await tx.incrementEventSeats(booking.eventId, booking.tickets);
      return cancelled;
    });
  }
}

import type { PrismaClient } from '@prisma/client';
import type { BookingRecord, CreateBookingRepoInput } from '../types/booking';
import type { EventRecord } from '../types/event';

export interface BookingTxRepository {
  findEventById(id: string): Promise<EventRecord | null>;
  decrementSeatsIfAvailableAndUpcoming(
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<EventRecord | null>;
  createBooking(input: CreateBookingRepoInput): Promise<BookingRecord>;
}

export interface BookingRepository {
  withTransaction<T>(fn: (tx: BookingTxRepository) => Promise<T>): Promise<T>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async withTransaction<T>(_fn: (tx: BookingTxRepository) => Promise<T>): Promise<T> {
    throw new Error('Not implemented');
  }
}

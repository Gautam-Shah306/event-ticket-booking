import type { BookingStatus as PrismaBookingStatus, Prisma, PrismaClient } from '@prisma/client';
import type { BookingEventSummary, BookingRecord, CreateBookingRepoInput } from '../types/booking';
import type { EventRecord } from '../types/event';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bookingEventSelect = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  pricePaise: true,
} as const;

interface BookingWithEventRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: bigint;
  status: PrismaBookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: BookingEventSummary;
}

function mapBookingRow(row: BookingWithEventRow): BookingRecord {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPricePaise: Number(row.totalPricePaise),
    status: row.status,
    bookedAt: row.bookedAt,
    cancelledAt: row.cancelledAt,
    event: row.event,
  };
}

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

class PrismaBookingTxRepository implements BookingTxRepository {
  constructor(private readonly tx: Prisma.TransactionClient) {}

  async findEventById(id: string): Promise<EventRecord | null> {
    if (!UUID_REGEX.test(id)) {
      return null;
    }
    return this.tx.event.findUnique({ where: { id } });
  }

  async decrementSeatsIfAvailableAndUpcoming(
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<EventRecord | null> {
    if (!UUID_REGEX.test(eventId)) {
      return null;
    }
    const rows = await this.tx.$queryRaw<EventRecord[]>`
      UPDATE "Event"
      SET "seatsAvailable" = "seatsAvailable" - ${tickets},
          "updatedAt" = NOW()
      WHERE "id" = ${eventId}::uuid
        AND "seatsAvailable" >= ${tickets}
        AND "startsAt" > ${now}
      RETURNING *
    `;
    return rows[0] ?? null;
  }

  async createBooking(input: CreateBookingRepoInput): Promise<BookingRecord> {
    const created = await this.tx.booking.create({
      data: {
        userId: input.userId,
        eventId: input.eventId,
        tickets: input.tickets,
        totalPricePaise: BigInt(input.totalPricePaise),
        status: input.status,
        bookedAt: input.bookedAt,
      },
      include: { event: { select: bookingEventSelect } },
    });
    return mapBookingRow(created);
  }
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async withTransaction<T>(fn: (tx: BookingTxRepository) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => fn(new PrismaBookingTxRepository(tx)));
  }
}

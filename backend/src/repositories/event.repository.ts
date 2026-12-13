import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchQuery,
  UpdateEventInput,
} from '../types/event';
import { ConflictError } from '../utils/errors';

export type AddSeatsResult =
  | { status: 'UPDATED'; event: EventRecord }
  | { status: 'NOT_FOUND' }
  | { status: 'LIMIT_EXCEEDED' };

export interface EventRepository {
  create(input: CreateEventInput): Promise<EventRecord>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findById(id: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  searchUpcoming(now: Date, query: EventSearchQuery): Promise<EventRecord[]>;
  update(id: string, input: UpdateEventInput): Promise<EventRecord | null>;
  hasBookings(id: string): Promise<boolean>;
  delete(id: string): Promise<boolean>;
  addSeats(id: string, seats: number, maxSeats: number): Promise<AddSeatsResult>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPrismaError(err: unknown, code: string): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}

function isNotFoundPrismaError(err: unknown): boolean {
  return isPrismaError(err, 'P2025') || isPrismaError(err, 'P2023');
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateEventInput): Promise<EventRecord> {
    try {
      return await this.prisma.event.create({
        data: {
          eventCode: input.eventCode.trim().toUpperCase(),
          name: input.name,
          venue: input.venue,
          category: input.category,
          startsAt: input.startsAt,
          pricePaise: input.pricePaise,
          seatsAvailable: input.seatsAvailable,
        },
      });
    } catch (err) {
      if (isPrismaError(err, 'P2002')) {
        throw new ConflictError('Event code already exists');
      }
      throw err;
    }
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({
      where: { eventCode: eventCode.trim().toUpperCase() },
    });
  }

  async findById(id: string): Promise<EventRecord | null> {
    try {
      return await this.prisma.event.findUnique({ where: { id } });
    } catch (err) {
      if (isPrismaError(err, 'P2023')) {
        return null;
      }
      throw err;
    }
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.prisma.event.findMany({
      where: { startsAt: { gt: now } },
      orderBy: { startsAt: 'asc' },
    });
  }

  async searchUpcoming(now: Date, query: EventSearchQuery): Promise<EventRecord[]> {
    const conditions: Prisma.EventWhereInput[] = [{ startsAt: { gt: now } }];

    if (query.name) {
      conditions.push({ name: { contains: query.name, mode: 'insensitive' } });
    }
    if (query.venue) {
      conditions.push({ venue: { contains: query.venue, mode: 'insensitive' } });
    }
    if (query.category) {
      conditions.push({ category: { equals: query.category, mode: 'insensitive' } });
    }
    if (query.from) {
      conditions.push({ startsAt: { gte: query.from } });
    }
    if (query.to) {
      conditions.push({ startsAt: { lte: query.to } });
    }
    if (query.minPrice !== undefined) {
      conditions.push({ pricePaise: { gte: query.minPrice } });
    }
    if (query.maxPrice !== undefined) {
      conditions.push({ pricePaise: { lte: query.maxPrice } });
    }

    return this.prisma.event.findMany({
      where: { AND: conditions },
      orderBy: { startsAt: 'asc' },
    });
  }

  async update(id: string, input: UpdateEventInput): Promise<EventRecord | null> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data: input,
      });
    } catch (err) {
      if (isNotFoundPrismaError(err)) {
        return null;
      }
      if (isPrismaError(err, 'P2002')) {
        throw new ConflictError('Event code already exists');
      }
      throw err;
    }
  }

  async hasBookings(id: string): Promise<boolean> {
    if (!UUID_REGEX.test(id)) {
      return false;
    }
    const count = await this.prisma.booking.count({ where: { eventId: id } });
    return count > 0;
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.event.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isNotFoundPrismaError(err)) {
        return false;
      }
      if (isPrismaError(err, 'P2003')) {
        throw new ConflictError('Cannot delete event with existing bookings');
      }
      throw err;
    }
  }

  async addSeats(id: string, seats: number, maxSeats: number): Promise<AddSeatsResult> {
    if (!UUID_REGEX.test(id)) {
      return { status: 'NOT_FOUND' };
    }

    const updatedRows = await this.prisma.$queryRaw<EventRecord[]>`
      UPDATE "Event"
      SET "seatsAvailable" = "seatsAvailable" + ${seats},
          "updatedAt" = NOW()
      WHERE "id" = ${id}::uuid
        AND "seatsAvailable" + ${seats} <= ${maxSeats}
      RETURNING *
    `;

    const updated = updatedRows[0];
    if (updated) {
      return { status: 'UPDATED', event: updated };
    }

    const existing = await this.findById(id);
    return existing ? { status: 'LIMIT_EXCEEDED' } : { status: 'NOT_FOUND' };
  }
}

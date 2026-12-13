import { MAX_SEATS } from '../config/limits';
import type { EventRepository } from '../repositories/event.repository';
import type { Clock } from '../types/auth';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchQuery,
  UpdateEventInput,
} from '../types/event';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';

export class EventService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly clock: Clock = () => new Date(),
  ) {}

  async createEvent(input: CreateEventInput): Promise<EventRecord> {
    const now = this.clock();
    if (input.startsAt.getTime() <= now.getTime()) {
      throw new ValidationError('Event start time must be in the future');
    }

    const normalizedCode = input.eventCode.trim().toUpperCase();
    const existing = await this.eventRepo.findByEventCode(normalizedCode);
    if (existing) {
      throw new ConflictError('Event code already exists');
    }

    return this.eventRepo.create({
      ...input,
      eventCode: normalizedCode,
    });
  }

  async listUpcomingEvents(): Promise<EventRecord[]> {
    return this.eventRepo.findUpcoming(this.clock());
  }

  async searchUpcomingEvents(query: EventSearchQuery): Promise<EventRecord[]> {
    if (query.from && query.to && query.from > query.to) {
      throw new ValidationError('from must not be after to');
    }
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new ValidationError('minPrice must not exceed maxPrice');
    }
    return this.eventRepo.searchUpcoming(this.clock(), query);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.startsAt !== undefined && input.startsAt.getTime() <= this.clock().getTime()) {
      throw new ValidationError('Event start time must be in the future');
    }

    const updateData: UpdateEventInput = { ...input };
    if (input.eventCode !== undefined) {
      const normalizedCode = input.eventCode.trim().toUpperCase();
      if (normalizedCode !== existing.eventCode) {
        const duplicate = await this.eventRepo.findByEventCode(normalizedCode);
        if (duplicate) {
          throw new ConflictError('Event code already exists');
        }
      }
      updateData.eventCode = normalizedCode;
    }

    const updated = await this.eventRepo.update(id, updateData);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    if (await this.eventRepo.hasBookings(id)) {
      throw new ConflictError('Cannot delete event with existing bookings');
    }
    const deleted = await this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS) {
      throw new ValidationError(`seats must be an integer between 1 and ${MAX_SEATS}`);
    }
    const result = await this.eventRepo.addSeats(id, seats, MAX_SEATS);
    if (result.status === 'NOT_FOUND') {
      throw new NotFoundError('Event not found');
    }
    if (result.status === 'LIMIT_EXCEEDED') {
      throw new ConflictError(`seatsAvailable cannot exceed ${MAX_SEATS}`);
    }
    return result.event;
  }
}

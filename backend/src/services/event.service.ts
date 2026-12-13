import type { EventRepository } from '../repositories/event.repository';
import type { Clock } from '../types/auth';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchQuery,
  UpdateEventInput,
} from '../types/event';

export class EventService {
  constructor(
    private readonly _eventRepo: EventRepository,
    private readonly _clock: Clock = () => new Date(),
  ) {}

  async createEvent(_input: CreateEventInput): Promise<EventRecord> {
    throw new Error('Not implemented');
  }

  async listUpcomingEvents(): Promise<EventRecord[]> {
    throw new Error('Not implemented');
  }

  async searchUpcomingEvents(_query: EventSearchQuery): Promise<EventRecord[]> {
    throw new Error('Not implemented');
  }

  async updateEvent(_id: string, _input: UpdateEventInput): Promise<EventRecord> {
    throw new Error('Not implemented');
  }

  async deleteEvent(_id: string): Promise<void> {
    throw new Error('Not implemented');
  }

  async addSeats(_id: string, _seats: number): Promise<EventRecord> {
    throw new Error('Not implemented');
  }
}

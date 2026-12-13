import type { PrismaClient } from '@prisma/client';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchQuery,
  UpdateEventInput,
} from '../types/event';

export interface EventRepository {
  create(input: CreateEventInput): Promise<EventRecord>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findById(id: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  searchUpcoming(now: Date, query: EventSearchQuery): Promise<EventRecord[]>;
  update(id: string, input: UpdateEventInput): Promise<EventRecord | null>;
  delete(id: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async create(_input: CreateEventInput): Promise<EventRecord> {
    throw new Error('Not implemented');
  }

  async findByEventCode(_eventCode: string): Promise<EventRecord | null> {
    throw new Error('Not implemented');
  }

  async findById(_id: string): Promise<EventRecord | null> {
    throw new Error('Not implemented');
  }

  async findUpcoming(_now: Date): Promise<EventRecord[]> {
    throw new Error('Not implemented');
  }

  async searchUpcoming(_now: Date, _query: EventSearchQuery): Promise<EventRecord[]> {
    throw new Error('Not implemented');
  }

  async update(_id: string, _input: UpdateEventInput): Promise<EventRecord | null> {
    throw new Error('Not implemented');
  }

  async delete(_id: string): Promise<boolean> {
    throw new Error('Not implemented');
  }

  async addSeats(_id: string, _seats: number): Promise<EventRecord | null> {
    throw new Error('Not implemented');
  }
}

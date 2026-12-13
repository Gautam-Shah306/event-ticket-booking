import type {
  AuthResponse,
  BookingDto,
  EventDto,
  SearchEventsParams,
} from '../types/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  getToken: () => string | null;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface ApiClient {
  register(input: { name: string; email: string; password: string }): Promise<AuthResponse>;
  login(input: { email: string; password: string }): Promise<AuthResponse>;
  listEvents(): Promise<EventDto[]>;
  searchEvents(params: SearchEventsParams): Promise<EventDto[]>;
  bookTickets(eventId: string, tickets: number): Promise<BookingDto>;
  getMyBookings(): Promise<BookingDto[]>;
  cancelBooking(bookingId: string): Promise<BookingDto>;
}

export function createApiClient(_options: ApiClientOptions): ApiClient {
  throw new Error('Not implemented');
}

import type {
  ApiErrorPayload,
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

function extractErrorMessage(payload: unknown, fallbackStatus: number): { code: string; message: string } {
  if (typeof payload === 'object' && payload !== null && 'error' in payload) {
    const err = (payload as ApiErrorPayload).error;
    if (err && typeof err === 'object') {
      const detailMessages = Array.isArray(err.details)
        ? err.details.map((d) => d.message).filter(Boolean)
        : [];
      const message =
        detailMessages.length > 0
          ? detailMessages.join('; ')
          : typeof err.message === 'string' && err.message
            ? err.message
            : `Request failed (${fallbackStatus})`;
      return {
        code: typeof err.code === 'string' ? err.code : 'UNKNOWN_ERROR',
        message,
      };
    }
  }
  return { code: 'UNKNOWN_ERROR', message: `Request failed (${fallbackStatus})` };
}

function buildSearchQuery(params: SearchEventsParams): string {
  const qs = new URLSearchParams();
  if (params.name?.trim()) qs.set('name', params.name.trim());
  if (params.venue?.trim()) qs.set('venue', params.venue.trim());
  if (params.category?.trim()) qs.set('category', params.category.trim());
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.minPrice !== undefined) qs.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) qs.set('maxPrice', String(params.maxPrice));
  const query = qs.toString();
  return query ? `?${query}` : '';
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const rawBase =
    options.baseUrl ?? import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:4000/api';
  const baseUrl = rawBase.replace(/\/+$/, '');
  const fetchFn = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = options.getToken();
    const headers: Record<string, string> = {};
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetchFn(`${baseUrl}${path}`, {
      ...init,
      headers: {
        ...headers,
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    if (!res.ok) {
      let payload: unknown;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }
      if (res.status === 401 && token) {
        options.onUnauthorized?.();
      }
      const { code, message } = extractErrorMessage(payload, res.status);
      throw new ApiError(res.status, code, message);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  return {
    register(input) {
      return request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    login(input) {
      return request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    async listEvents() {
      const data = await request<{ events: EventDto[] }>('/events', { method: 'GET' });
      return data.events;
    },
    async searchEvents(params) {
      const data = await request<{ events: EventDto[] }>(
        `/events/search${buildSearchQuery(params)}`,
        { method: 'GET' },
      );
      return data.events;
    },
    async bookTickets(eventId, tickets) {
      const data = await request<{ booking: BookingDto }>(
        `/events/${encodeURIComponent(eventId)}/book`,
        {
          method: 'POST',
          body: JSON.stringify({ tickets }),
        },
      );
      return data.booking;
    },
    async getMyBookings() {
      const data = await request<{ bookings: BookingDto[] }>('/bookings/me', {
        method: 'GET',
      });
      return data.bookings;
    },
    async cancelBooking(bookingId) {
      const data = await request<{ booking: BookingDto }>(
        `/bookings/${encodeURIComponent(bookingId)}/cancel`,
        { method: 'POST' },
      );
      return data.booking;
    },
  };
}

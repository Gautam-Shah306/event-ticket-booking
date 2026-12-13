export type UserRole = 'USER' | 'ADMIN';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  pricePaise: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  pricePaise: number;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummary;
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

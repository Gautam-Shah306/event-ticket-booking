export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  pricePaise: number;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: BookingEventSummary;
}

export interface CreateBookingRepoInput {
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: Date;
}

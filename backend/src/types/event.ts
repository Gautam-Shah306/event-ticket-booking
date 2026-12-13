export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  pricePaise: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  pricePaise: number;
  seatsAvailable: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: Date;
  pricePaise?: number;
}

export interface EventSearchQuery {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

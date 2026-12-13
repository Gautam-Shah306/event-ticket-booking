import { BookingService } from '../../src/services/booking.service';
import type {
  BookingRepository,
  BookingTxRepository,
} from '../../src/repositories/booking.repository';
import type { EventRecord } from '../../src/types/event';
import { ConflictError, NotFoundError, ValidationError } from '../../src/utils/errors';

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'evt-1',
    eventCode: 'CONF-1',
    name: 'Conf',
    venue: 'Hall',
    category: 'conference',
    startsAt: new Date('2027-06-01T10:00:00.000Z'),
    pricePaise: 10000,
    seatsAvailable: 10,
    createdAt: new Date('2027-01-01T00:00:00.000Z'),
    updatedAt: new Date('2027-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('BookingService unit tests', () => {
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');

  it('validates ticket count bounds before starting transaction', async () => {
    const repo: BookingRepository = {
      withTransaction: jest.fn(),
    };
    const service = new BookingService(repo);

    await expect(service.bookTickets('u-1', 'evt-1', 0)).rejects.toThrow(ValidationError);
    await expect(service.bookTickets('u-1', 'evt-1', 1.5)).rejects.toThrow(ValidationError);
    await expect(service.bookTickets('u-1', 'evt-1', 100001)).rejects.toThrow(ValidationError);
    expect(repo.withTransaction).not.toHaveBeenCalled();
  });

  it('handles concurrent deletion or start-time expiry when conditional decrement returns null', async () => {
    const futureEvent = makeEvent();
    const txDeleted: jest.Mocked<BookingTxRepository> = {
      findEventById: jest
        .fn()
        .mockResolvedValueOnce(futureEvent)
        .mockResolvedValueOnce(null),
      decrementSeatsIfAvailableAndUpcoming: jest.fn().mockResolvedValueOnce(null),
      createBooking: jest.fn(),
    };
    const serviceDeleted = new BookingService(
      { withTransaction: (fn) => fn(txDeleted) },
      () => fixedNow,
    );
    await expect(serviceDeleted.bookTickets('u-1', 'evt-1', 2)).rejects.toThrow(NotFoundError);

    const startedLater = makeEvent({ startsAt: new Date('2027-01-01T00:00:00.000Z') });
    const txStarted: jest.Mocked<BookingTxRepository> = {
      findEventById: jest
        .fn()
        .mockResolvedValueOnce(futureEvent)
        .mockResolvedValueOnce(startedLater),
      decrementSeatsIfAvailableAndUpcoming: jest.fn().mockResolvedValueOnce(null),
      createBooking: jest.fn(),
    };
    const serviceStarted = new BookingService(
      { withTransaction: (fn) => fn(txStarted) },
      () => fixedNow,
    );
    await expect(serviceStarted.bookTickets('u-1', 'evt-1', 2)).rejects.toThrow(ConflictError);
  });
});

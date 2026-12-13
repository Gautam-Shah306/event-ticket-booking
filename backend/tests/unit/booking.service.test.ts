import { BookingService } from '../../src/services/booking.service';
import type {
  BookingRepository,
  BookingTxRepository,
} from '../../src/repositories/booking.repository';
import type { BookingRecord } from '../../src/types/booking';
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

function makeTxStub(overrides: Partial<jest.Mocked<BookingTxRepository>> = {}): jest.Mocked<BookingTxRepository> {
  return {
    findEventById: jest.fn(),
    decrementSeatsIfAvailableAndUpcoming: jest.fn(),
    createBooking: jest.fn(),
    findBookingById: jest.fn(),
    cancelBookingIfConfirmed: jest.fn(),
    incrementEventSeats: jest.fn(),
    ...overrides,
  };
}

describe('BookingService unit tests', () => {
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');

  it('validates ticket count bounds before starting transaction', async () => {
    const repo: BookingRepository = {
      withTransaction: jest.fn(),
      findByUserId: jest.fn(),
    };
    const service = new BookingService(repo);

    await expect(service.bookTickets('u-1', 'evt-1', 0)).rejects.toThrow(ValidationError);
    await expect(service.bookTickets('u-1', 'evt-1', 1.5)).rejects.toThrow(ValidationError);
    await expect(service.bookTickets('u-1', 'evt-1', 100001)).rejects.toThrow(ValidationError);
    expect(repo.withTransaction).not.toHaveBeenCalled();
  });

  it('handles concurrent deletion or start-time expiry when conditional decrement returns null', async () => {
    const futureEvent = makeEvent();
    const txDeleted = makeTxStub({
      findEventById: jest
        .fn()
        .mockResolvedValueOnce(futureEvent)
        .mockResolvedValueOnce(null),
      decrementSeatsIfAvailableAndUpcoming: jest.fn().mockResolvedValueOnce(null),
    });
    const serviceDeleted = new BookingService(
      { withTransaction: (fn) => fn(txDeleted), findByUserId: jest.fn() },
      () => fixedNow,
    );
    await expect(serviceDeleted.bookTickets('u-1', 'evt-1', 2)).rejects.toThrow(NotFoundError);

    const startedLater = makeEvent({ startsAt: new Date('2027-01-01T00:00:00.000Z') });
    const txStarted = makeTxStub({
      findEventById: jest
        .fn()
        .mockResolvedValueOnce(futureEvent)
        .mockResolvedValueOnce(startedLater),
      decrementSeatsIfAvailableAndUpcoming: jest.fn().mockResolvedValueOnce(null),
    });
    const serviceStarted = new BookingService(
      { withTransaction: (fn) => fn(txStarted), findByUserId: jest.fn() },
      () => fixedNow,
    );
    await expect(serviceStarted.bookTickets('u-1', 'evt-1', 2)).rejects.toThrow(ConflictError);
  });

  it('handles concurrent cancellation race when cancelBookingIfConfirmed returns null', async () => {
    const booking: BookingRecord & { event: NonNullable<BookingRecord['event']> } = {
      id: 'b-1',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 2,
      totalPricePaise: 20000,
      status: 'CONFIRMED',
      bookedAt: fixedNow,
      cancelledAt: null,
      event: {
        id: 'evt-1',
        eventCode: 'CONF-1',
        name: 'Conf',
        venue: 'Hall',
        category: 'conference',
        startsAt: new Date('2027-06-01T10:00:00.000Z'),
        pricePaise: 10000,
      },
    };
    const txRace = makeTxStub({
      findBookingById: jest.fn().mockResolvedValueOnce(booking),
      cancelBookingIfConfirmed: jest.fn().mockResolvedValueOnce(null),
    });
    const service = new BookingService(
      { withTransaction: (fn) => fn(txRace), findByUserId: jest.fn() },
      () => fixedNow,
    );

    await expect(service.cancelBooking('u-1', 'b-1')).rejects.toThrow(ConflictError);
    expect(txRace.incrementEventSeats).not.toHaveBeenCalled();
  });
});

import { EventService } from '../../src/services/event.service';
import type { EventRepository } from '../../src/repositories/event.repository';
import type { EventRecord } from '../../src/types/event';
import { ConflictError, NotFoundError, ValidationError } from '../../src/utils/errors';

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'evt-1',
    eventCode: 'CONF-2027',
    name: 'Tech Conf',
    venue: 'Hall A',
    category: 'conference',
    startsAt: new Date('2027-06-01T10:00:00.000Z'),
    pricePaise: 10000,
    seatsAvailable: 50,
    createdAt: new Date('2027-01-01T00:00:00.000Z'),
    updatedAt: new Date('2027-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function makeMockRepo(initial: EventRecord[] = []): jest.Mocked<EventRepository> {
  const items = new Map(initial.map((e) => [e.id, e]));
  return {
    create: jest.fn(async (input) => {
      const rec = makeEvent({ ...input, id: `evt-${items.size + 1}` });
      items.set(rec.id, rec);
      return rec;
    }),
    findByEventCode: jest.fn(async (code) => {
      return [...items.values()].find((e) => e.eventCode === code) ?? null;
    }),
    findById: jest.fn(async (id) => items.get(id) ?? null),
    findUpcoming: jest.fn(async (now) => [...items.values()].filter((e) => e.startsAt > now)),
    searchUpcoming: jest.fn(async (now, _query) => [...items.values()].filter((e) => e.startsAt > now)),
    update: jest.fn(async (id, input) => {
      const existing = items.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...input };
      items.set(id, updated);
      return updated;
    }),
    hasBookings: jest.fn(async (_id: string) => false),
    delete: jest.fn(async (id) => items.delete(id)),
    addSeats: jest.fn(async (id, seats, maxSeats) => {
      const existing = items.get(id);
      if (!existing) return { status: 'NOT_FOUND' as const };
      if (existing.seatsAvailable + seats > maxSeats) {
        return { status: 'LIMIT_EXCEEDED' as const };
      }
      const updated = { ...existing, seatsAvailable: existing.seatsAvailable + seats };
      items.set(id, updated);
      return { status: 'UPDATED' as const, event: updated };
    }),
  };
}

describe('EventService unit tests', () => {
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');

  it('rejects search with from > to or minPrice > maxPrice', async () => {
    const service = new EventService(makeMockRepo());
    await expect(
      service.searchUpcomingEvents({
        from: new Date('2027-05-01T00:00:00.000Z'),
        to: new Date('2027-04-01T00:00:00.000Z'),
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      service.searchUpcomingEvents({ minPrice: 200, maxPrice: 100 }),
    ).rejects.toThrow(ValidationError);

    await expect(service.searchUpcomingEvents({ minPrice: 100, maxPrice: 200 })).resolves.toEqual(
      [],
    );
  });

  it('updateEvent allows keeping same eventCode and handles concurrent deletion returning null', async () => {
    const existing = makeEvent({ id: 'evt-1', eventCode: 'SAME-1' });
    const repo = makeMockRepo([existing]);
    const service = new EventService(repo, () => fixedNow);

    const updatedSameCode = await service.updateEvent('evt-1', {
      eventCode: 'same-1',
      name: 'Renamed',
    });
    expect(updatedSameCode.eventCode).toBe('SAME-1');
    expect(updatedSameCode.name).toBe('Renamed');

    const other = makeEvent({ id: 'evt-2', eventCode: 'OTHER-1' });
    repo.findByEventCode.mockResolvedValueOnce(other);
    await expect(service.updateEvent('evt-1', { eventCode: 'OTHER-1' })).rejects.toThrow(
      ConflictError,
    );

    repo.update.mockResolvedValueOnce(null);
    await expect(service.updateEvent('evt-1', { name: 'Race Deleted' })).rejects.toThrow(
      NotFoundError,
    );
  });

  it('addSeats rejects invalid values, handles missing event, and enforces 100000 cap', async () => {
    const repo = makeMockRepo([makeEvent({ id: 'evt-1', seatsAvailable: 10 })]);
    const service = new EventService(repo, () => fixedNow);

    await expect(service.addSeats('evt-1', 0)).rejects.toThrow(ValidationError);
    await expect(service.addSeats('evt-1', 1.5)).rejects.toThrow(ValidationError);
    await expect(service.addSeats('evt-1', 100001)).rejects.toThrow(ValidationError);
    await expect(service.addSeats('missing', 5)).rejects.toThrow(NotFoundError);

    const added = await service.addSeats('evt-1', 5);
    expect(added.seatsAvailable).toBe(15);

    const nearCapRepo = makeMockRepo([makeEvent({ id: 'evt-cap', seatsAvailable: 99990 })]);
    const nearCapService = new EventService(nearCapRepo, () => fixedNow);
    await expect(nearCapService.addSeats('evt-cap', 11)).rejects.toThrow(ConflictError);
  });

  it('deleteEvent refuses deletion when event has bookings', async () => {
    const repo = makeMockRepo([makeEvent({ id: 'evt-1' })]);
    repo.hasBookings.mockResolvedValueOnce(true);
    const service = new EventService(repo, () => fixedNow);

    await expect(service.deleteEvent('evt-1')).rejects.toThrow(ConflictError);
    expect(repo.delete).not.toHaveBeenCalled();
  });
});

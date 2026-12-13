import request from 'supertest';
import { createApp } from '../../src/app';
import { seedAdmin } from '../../prisma/seed';
import { PrismaUserRepository } from '../../src/repositories/user.repository';
import { BcryptPasswordHasher } from '../../src/services/auth.service';
import {
  disconnectTestDb,
  getTestPrisma,
  resetEventsAndBookingsDb,
  resetTestDb,
} from '../helpers/testDb';

const TEST_JWT_SECRET = 'test-jwt-secret-key-at-least-16-chars';

describe('Events API (Part C)', () => {
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');
  let adminToken: string;
  let userToken: string;

  function buildApp(now: Date = fixedNow) {
    return createApp({
      prisma: getTestPrisma(),
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
      clock: () => now,
    });
  }

  async function seedAndLoginTokens() {
    const prisma = getTestPrisma();
    await seedAdmin(new PrismaUserRepository(prisma), new BcryptPasswordHasher(), {
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'AdminPassword123!',
      ADMIN_NAME: 'Admin',
    });

    const app = buildApp();
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.token;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userToken = userReg.body.token;
  }

  async function createSampleEvent(overrides: Record<string, unknown> = {}) {
    const app = buildApp();
    return request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'conf-2027',
        name: 'Tech Summit',
        venue: 'Bengaluru Hall',
        category: 'conference',
        startsAt: '2027-03-15T10:00:00.000Z',
        pricePaise: 150000,
        seatsAvailable: 100,
        ...overrides,
      });
  }

  beforeAll(async () => {
    await resetTestDb();
    await seedAndLoginTokens();
  });

  beforeEach(async () => {
    await resetEventsAndBookingsDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('1. admin creates an event: returns 201 and uppercases eventCode', async () => {
    const res = await createSampleEvent({ eventCode: '  rock-2027  ' });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      id: expect.any(String),
      eventCode: 'ROCK-2027',
      name: 'Tech Summit',
      venue: 'Bengaluru Hall',
      category: 'conference',
      startsAt: '2027-03-15T10:00:00.000Z',
      pricePaise: 150000,
      seatsAvailable: 100,
    });
  });

  it('2. duplicate eventCode in any case returns 409 on create, update, and concurrent creates', async () => {
    const first = await createSampleEvent({ eventCode: 'EVT-100' });
    expect(first.status).toBe(201);

    const dupCreate = await createSampleEvent({ eventCode: 'evt-100' });
    expect(dupCreate.status).toBe(409);
    expect(dupCreate.body.error.code).toBe('CONFLICT');

    const second = await createSampleEvent({ eventCode: 'EVT-200' });
    expect(second.status).toBe(201);

    const app = buildApp();
    const dupUpdate = await request(app)
      .put(`/api/events/${second.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'evt-100' });
    expect(dupUpdate.status).toBe(409);
    expect(dupUpdate.body.error.code).toBe('CONFLICT');

    const [c1, c2] = await Promise.all([
      createSampleEvent({ eventCode: 'RACE-1' }),
      createSampleEvent({ eventCode: 'race-1' }),
    ]);
    expect([c1.status, c2.status].sort()).toEqual([201, 409]);
  });

  it('3. past startsAt returns 400 on create and update', async () => {
    const pastCreate = await createSampleEvent({
      eventCode: 'PAST-1',
      startsAt: '2026-12-31T23:59:59.000Z',
    });
    expect(pastCreate.status).toBe(400);
    expect(pastCreate.body.error.code).toBe('VALIDATION_ERROR');

    const valid = await createSampleEvent({ eventCode: 'FUT-1' });
    expect(valid.status).toBe(201);

    const app = buildApp();
    const pastUpdate = await request(app)
      .put(`/api/events/${valid.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startsAt: '2027-01-01T00:00:00.000Z' });
    expect(pastUpdate.status).toBe(400);
    expect(pastUpdate.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('4. negative or non-integer price or seats returns 400', async () => {
    const negPrice = await createSampleEvent({ eventCode: 'P-1', pricePaise: -10 });
    expect(negPrice.status).toBe(400);

    const floatPrice = await createSampleEvent({ eventCode: 'P-2', pricePaise: 99.5 });
    expect(floatPrice.status).toBe(400);

    const zeroSeats = await createSampleEvent({ eventCode: 'S-0', seatsAvailable: 0 });
    expect(zeroSeats.status).toBe(400);

    const negSeats = await createSampleEvent({ eventCode: 'S-1', seatsAvailable: -5 });
    expect(negSeats.status).toBe(400);

    const floatSeats = await createSampleEvent({ eventCode: 'S-2', seatsAvailable: 2.5 });
    expect(floatSeats.status).toBe(400);

    const overMaxPriceCreate = await createSampleEvent({
      eventCode: 'P-MAX',
      pricePaise: 10000001,
    });
    expect(overMaxPriceCreate.status).toBe(400);
    expect(overMaxPriceCreate.body.error.code).toBe('VALIDATION_ERROR');

    const overMaxSeatsCreate = await createSampleEvent({
      eventCode: 'S-MAX',
      seatsAvailable: 100001,
    });
    expect(overMaxSeatsCreate.status).toBe(400);
    expect(overMaxSeatsCreate.body.error.code).toBe('VALIDATION_ERROR');

    const validForUpdate = await createSampleEvent({ eventCode: 'MAX-UPD' });
    const overMaxPriceUpdate = await request(buildApp())
      .put(`/api/events/${validForUpdate.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pricePaise: 10000001 });
    expect(overMaxPriceUpdate.status).toBe(400);
    expect(overMaxPriceUpdate.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('5. list returns only upcoming events, soonest first', async () => {
    await createSampleEvent({
      eventCode: 'LATER',
      name: 'Later Event',
      startsAt: '2027-06-01T10:00:00.000Z',
    });
    await createSampleEvent({
      eventCode: 'SOONER',
      name: 'Sooner Event',
      startsAt: '2027-02-01T10:00:00.000Z',
    });

    // Insert an event that has already passed relative to fixedNow directly via Prisma
    await getTestPrisma().event.create({
      data: {
        eventCode: 'EXPIRED',
        name: 'Past Event',
        venue: 'Old Hall',
        category: 'concert',
        startsAt: new Date('2026-12-01T10:00:00.000Z'),
        pricePaise: 5000,
        seatsAvailable: 10,
      },
    });

    const app = buildApp();
    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SOONER',
      'LATER',
    ]);
  });

  describe('6. search filters and range validation', () => {
    beforeEach(async () => {
      await createSampleEvent({
        eventCode: 'E1',
        name: 'Jazz Night Live',
        venue: 'Blue Note Club',
        category: 'concert',
        startsAt: '2027-02-10T18:00:00.000Z',
        pricePaise: 10000,
      });
      await createSampleEvent({
        eventCode: 'E2',
        name: 'TypeScript Conf',
        venue: 'Metro Convention Center',
        category: 'conference',
        startsAt: '2027-04-20T09:00:00.000Z',
        pricePaise: 50000,
      });
      await createSampleEvent({
        eventCode: 'E3',
        name: 'Symphony Gala',
        venue: 'Grand Opera House',
        category: 'concert',
        startsAt: '2027-06-15T19:00:00.000Z',
        pricePaise: 120000,
      });
      await getTestPrisma().event.create({
        data: {
          eventCode: 'PAST-JAZZ',
          name: 'Past Jazz Night',
          venue: 'Blue Note Club',
          category: 'concert',
          startsAt: new Date('2026-11-01T18:00:00.000Z'),
          pricePaise: 10000,
          seatsAvailable: 20,
        },
      });
    });

    it('filters by name (case-insensitive substring, upcoming only)', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E1']);
    });

    it('filters by venue (case-insensitive substring)', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?venue=convention')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E2']);
    });

    it('filters by category (case-insensitive)', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?category=CONCERT')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E1', 'E3']);
    });

    it('filters by from date', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?from=2027-04-01T00:00:00.000Z')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E2', 'E3']);
    });

    it('filters by to date', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?to=2027-05-01T00:00:00.000Z')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E1', 'E2']);
    });

    it('filters by minPrice', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?minPrice=50000')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E2', 'E3']);
    });

    it('filters by maxPrice', async () => {
      const res = await request(buildApp())
        .get('/api/events/search?maxPrice=50000')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E1', 'E2']);
    });

    it('combines multiple filters together', async () => {
      const res = await request(buildApp())
        .get(
          '/api/events/search?category=concert&minPrice=50000&from=2027-05-01T00:00:00.000Z&venue=opera',
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['E3']);
    });

    it('returns 400 when from > to or minPrice > maxPrice', async () => {
      const badDates = await request(buildApp())
        .get(
          '/api/events/search?from=2027-06-01T00:00:00.000Z&to=2027-02-01T00:00:00.000Z',
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDates.status).toBe(400);
      expect(badDates.body.error.code).toBe('VALIDATION_ERROR');

      const badPrices = await request(buildApp())
        .get('/api/events/search?minPrice=50000&maxPrice=10000')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrices.status).toBe(400);
      expect(badPrices.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  it('7. PUT updates the given fields; seatsAvailable or an empty body returns 400', async () => {
    const created = await createSampleEvent({ eventCode: 'UPD-1', seatsAvailable: 40 });
    const id = created.body.event.id;
    const app = buildApp();

    const updated = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Summit', pricePaise: 200000 });
    expect(updated.status).toBe(200);
    expect(updated.body.event).toMatchObject({
      id,
      eventCode: 'UPD-1',
      name: 'Updated Summit',
      pricePaise: 200000,
      seatsAvailable: 40,
    });

    const withSeats = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsAvailable: 500 });
    expect(withSeats.status).toBe(400);
    expect(withSeats.body.error.code).toBe('VALIDATION_ERROR');

    const emptyBody = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body.error.code).toBe('VALIDATION_ERROR');

    const unknown = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Nope' });
    expect(unknown.status).toBe(404);

    const invalidPut = await request(app)
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Nope' });
    expect(invalidPut.status).toBe(404);

    // Direct repository P2002 guard check on duplicate eventCode insert & update
    const { PrismaEventRepository } = await import('../../src/repositories/event.repository');
    const repo = new PrismaEventRepository(getTestPrisma());
    await expect(
      repo.create({
        eventCode: 'UPD-1',
        name: 'Dup',
        venue: 'V',
        category: 'concert',
        startsAt: new Date('2027-05-01T10:00:00.000Z'),
        pricePaise: 1000,
        seatsAvailable: 10,
      }),
    ).rejects.toThrow('Event code already exists');

    const second = await createSampleEvent({ eventCode: 'UPD-2' });
    await expect(repo.update(second.body.event.id, { eventCode: 'UPD-1' })).rejects.toThrow(
      'Event code already exists',
    );
  });

  it('8. DELETE returns 204; unknown id returns 404', async () => {
    const created = await createSampleEvent({ eventCode: 'DEL-1' });
    const id = created.body.event.id;
    const app = buildApp();

    const delRes = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(204);

    const missing = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const invalidUuid = await request(app)
      .delete('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidUuid.status).toBe(404);
    expect(invalidUuid.body.error.code).toBe('NOT_FOUND');
  });

  it('9. add-seats increases seats atomically; invalid values return 400; unknown id returns 404', async () => {
    const created = await createSampleEvent({ eventCode: 'SEAT-1', seatsAvailable: 10 });
    const id = created.body.event.id;
    const app = buildApp();

    const [a1, a2] = await Promise.all([
      request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 15 }),
      request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 }),
    ]);
    expect(a1.status).toBe(200);
    expect(a2.status).toBe(200);

    const list = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(list.body.events[0].seatsAvailable).toBe(50);

    for (const invalid of [0, -3, 1.5, '10', 100001]) {
      const bad = await request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: invalid });
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    }

    const cappedEvent = await createSampleEvent({ eventCode: 'CAP-1', seatsAvailable: 99990 });
    const exceedCap = await request(app)
      .post(`/api/events/${cappedEvent.body.event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 11 });
    expect(exceedCap.status).toBe(409);
    expect(exceedCap.body.error.code).toBe('CONFLICT');

    // Concurrent add-seats racing near the 100000 cap must never exceed 100000
    const raceCap = await createSampleEvent({ eventCode: 'CAP-RACE', seatsAvailable: 99990 });
    const [rCap1, rCap2] = await Promise.all([
      request(app)
        .post(`/api/events/${raceCap.body.event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 8 }),
      request(app)
        .post(`/api/events/${raceCap.body.event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 8 }),
    ]);
    expect([rCap1.status, rCap2.status].sort()).toEqual([200, 409]);

    const afterCap = await getTestPrisma().event.findUnique({
      where: { id: raceCap.body.event.id },
    });
    expect(afterCap?.seatsAvailable).toBe(99998);

    const unknown = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(unknown.status).toBe(404);

    const invalidAddSeats = await request(app)
      .post('/api/events/not-a-uuid/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(invalidAddSeats.status).toBe(404);
  });

  it('10. every event route returns 401 without token; every admin route returns 403 for USER', async () => {
    const created = await createSampleEvent({ eventCode: 'AUTH-1' });
    const id = created.body.event?.id ?? '00000000-0000-4000-8000-000000000000';
    const app = buildApp();

    const unauthResponses = await Promise.all([
      request(app).post('/api/events').send({}),
      request(app).get('/api/events'),
      request(app).get('/api/events/search'),
      request(app).put(`/api/events/${id}`).send({ name: 'X' }),
      request(app).delete(`/api/events/${id}`),
      request(app).post(`/api/events/${id}/add-seats`).send({ seats: 5 }),
    ]);
    for (const res of unauthResponses) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }

    const forbiddenResponses = await Promise.all([
      request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({}),
      request(app)
        .put(`/api/events/${id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'X' }),
      request(app)
        .delete(`/api/events/${id}`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 5 }),
    ]);
    for (const res of forbiddenResponses) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  describe('Event deletion with bookings (Part E)', () => {
    it('1. deleting an event with any booking, confirmed or cancelled, returns 409', async () => {
      const app = buildApp();

      const evConfirmed = await createSampleEvent({ eventCode: 'DEL-CONF', seatsAvailable: 5 });
      const bookConf = await request(app)
        .post(`/api/events/${evConfirmed.body.event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(bookConf.status).toBe(201);

      const delConfirmed = await request(app)
        .delete(`/api/events/${evConfirmed.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delConfirmed.status).toBe(409);
      expect(delConfirmed.body.error.code).toBe('CONFLICT');

      const evCancelled = await createSampleEvent({ eventCode: 'DEL-CANC', seatsAvailable: 5 });
      const bookCanc = await request(app)
        .post(`/api/events/${evCancelled.body.event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(bookCanc.status).toBe(201);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookCanc.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelRes.status).toBe(200);

      const delCancelled = await request(app)
        .delete(`/api/events/${evCancelled.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delCancelled.status).toBe(409);
      expect(delCancelled.body.error.code).toBe('CONFLICT');
    });

    it('2. a delete racing a booking never returns 500', async () => {
      const app = buildApp();

      for (let i = 0; i < 6; i++) {
        const ev = await createSampleEvent({
          eventCode: `RACE-DEL-${i}`,
          seatsAvailable: 10,
        });
        const eventId = ev.body.event.id;

        const [delRes, bookRes] =
          i % 2 === 0
            ? await Promise.all([
                request(app)
                  .delete(`/api/events/${eventId}`)
                  .set('Authorization', `Bearer ${adminToken}`),
                request(app)
                  .post(`/api/events/${eventId}/book`)
                  .set('Authorization', `Bearer ${userToken}`)
                  .send({ tickets: 1 }),
              ])
            : await Promise.all([
                request(app)
                  .post(`/api/events/${eventId}/book`)
                  .set('Authorization', `Bearer ${userToken}`)
                  .send({ tickets: 1 }),
                request(app)
                  .delete(`/api/events/${eventId}`)
                  .set('Authorization', `Bearer ${adminToken}`),
              ]).then(([b, d]) => [d, b] as const);

        expect(delRes.status).not.toBe(500);
        expect(bookRes.status).not.toBe(500);

        if (delRes.status === 204) {
          expect(bookRes.status).toBe(404);
        } else {
          expect(delRes.status).toBe(409);
          expect(bookRes.status).toBe(201);
        }
      }
    });
  });
});

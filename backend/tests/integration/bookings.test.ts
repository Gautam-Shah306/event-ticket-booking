import request from 'supertest';
import { createApp } from '../../src/app';
import { seedAdmin } from '../../prisma/seed';
import { PrismaBookingRepository } from '../../src/repositories/booking.repository';
import { PrismaUserRepository } from '../../src/repositories/user.repository';
import { BcryptPasswordHasher } from '../../src/services/auth.service';
import { BookingService } from '../../src/services/booking.service';
import {
  disconnectTestDb,
  getTestPrisma,
  resetEventsAndBookingsDb,
  resetTestDb,
} from '../helpers/testDb';

const TEST_JWT_SECRET = 'test-jwt-secret-key-at-least-16-chars';

describe('Bookings — Book Tickets (Part B)', () => {
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');
  let adminToken: string;
  let userToken: string;
  let userId: string;

  function buildApp(now: Date = fixedNow) {
    return createApp({
      prisma: getTestPrisma(),
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
      clock: () => now,
      logger: jest.fn(),
    });
  }

  async function createEvent(overrides: Record<string, unknown> = {}) {
    const res = await request(buildApp())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Live Concert',
        venue: 'City Arena',
        category: 'concert',
        startsAt: '2027-06-01T18:00:00.000Z',
        pricePaise: 25000,
        seatsAvailable: 10,
        ...overrides,
      });
    expect(res.status).toBe(201);
    return res.body.event as { id: string; seatsAvailable: number; pricePaise: number };
  }

  beforeAll(async () => {
    await resetTestDb();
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
      name: 'Booker One',
      email: 'booker1@example.com',
      password: 'UserPassword123!',
    });
    userToken = userReg.body.token;
    userId = userReg.body.user.id;
  });

  beforeEach(async () => {
    await resetEventsAndBookingsDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('1. success returns 201, CONFIRMED, and seats decrease by the ticket count', async () => {
    const event = await createEvent({ seatsAvailable: 10, pricePaise: 25000 });
    const res = await request(buildApp())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      id: expect.any(String),
      userId,
      eventId: event.id,
      tickets: 3,
      totalPricePaise: 75000,
      status: 'CONFIRMED',
      cancelledAt: null,
    });

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(7);
  });

  it('2. totalPricePaise is stored at booking time and unchanged by a later price update', async () => {
    const event = await createEvent({ pricePaise: 15000, seatsAvailable: 5 });
    const app = buildApp();

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPricePaise).toBe(30000);

    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pricePaise: 99000 });
    expect(updateRes.status).toBe(200);

    const dbBooking = await getTestPrisma().booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(Number(dbBooking?.totalPricePaise)).toBe(30000);
  });

  it('3. tickets 0, negative, decimal, string, or missing returns 400 and leaves seats unchanged', async () => {
    const event = await createEvent({ seatsAvailable: 8 });
    const app = buildApp();

    for (const body of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(8);
  });

  it('4. more tickets than available returns 409; seats unchanged and no booking row created', async () => {
    const event = await createEvent({ seatsAvailable: 4 });
    const res = await request(buildApp())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(4);
    const bookingsCount = await getTestPrisma().booking.count({ where: { eventId: event.id } });
    expect(bookingsCount).toBe(0);
  });

  it('5. booking exactly the remaining seats succeeds', async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    const res = await request(buildApp())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking.tickets).toBe(3);

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(0);
  });

  it('6. booking a started event returns 409 using the injected clock', async () => {
    const event = await createEvent({
      startsAt: '2027-02-01T12:00:00.000Z',
      seatsAvailable: 5,
    });

    const appAfterStart = buildApp(new Date('2027-02-01T12:00:00.000Z'));
    const res = await request(appAfterStart)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(5);
  });

  it('7. unknown or malformed event id returns 404; missing token returns 401', async () => {
    const app = buildApp();

    const unknownRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.body.error.code).toBe('NOT_FOUND');

    const malformedRes = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(malformedRes.status).toBe(404);
    expect(malformedRes.body.error.code).toBe('NOT_FOUND');

    const unauthRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .send({ tickets: 1 });
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('8. a client-sent userId or price is ignored', async () => {
    const event = await createEvent({ pricePaise: 20000, seatsAvailable: 5 });
    const res = await request(buildApp())
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        tickets: 2,
        userId: '00000000-0000-4000-8000-000000000001',
        pricePaise: 1,
        totalPricePaise: 1,
      });

    expect(res.status).toBe(201);
    expect(res.body.booking.userId).toBe(userId);
    expect(res.body.booking.totalPricePaise).toBe(40000);
  });

  it('9. concurrent requests for the last seats never oversell', async () => {
    const event = await createEvent({ seatsAvailable: 5, pricePaise: 10000 });
    const app = buildApp();

    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 2 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(2);
    expect(conflicts).toHaveLength(4);

    const dbEvent = await getTestPrisma().event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(1);
    const bookingCount = await getTestPrisma().booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(2);
  });

  it('10. a failure while creating the booking rolls back the seat decrement', async () => {
    const event = await createEvent({ seatsAvailable: 7 });
    const prisma = getTestPrisma();
    const service = new BookingService(new PrismaBookingRepository(prisma), () => fixedNow);

    // Non-existent userId triggers FK failure in booking insert after seat decrement SQL runs
    await expect(
      service.bookTickets('00000000-0000-4000-8000-000000000099', event.id, 3),
    ).rejects.toThrow(/Foreign key constraint|P2003|Booking_userId_fkey/i);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.seatsAvailable).toBe(7);
    const bookingCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(0);
  });
});

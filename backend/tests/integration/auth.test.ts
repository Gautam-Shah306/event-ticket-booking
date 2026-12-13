import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { seedAdmin } from '../../prisma/seed';
import { disconnectTestDb, getTestPrisma, resetTestDb } from '../helpers/testDb';
import type { UserRepository } from '../../src/repositories/user.repository';
import type { PasswordHasher } from '../../src/services/auth.service';

const TEST_JWT_SECRET = 'test-jwt-secret-key-at-least-16-chars';

function buildTestApp() {
  return createApp({
    prisma: getTestPrisma(),
    jwtSecret: TEST_JWT_SECRET,
    jwtExpiresIn: '1h',
    registerExtraRoutes: (app, { authenticate, requireAdmin }) => {
      app.get('/api/test-protected', authenticate, (_req, res) => {
        res.status(200).json({ ok: true });
      });
      app.get('/api/test-admin', authenticate, requireAdmin, (_req, res) => {
        res.status(200).json({ admin: true });
      });
    },
  });
}

describe('Authentication & Seed (Part B)', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('1. register returns 201, a token, and the user without passwordHash', async () => {
    const app = buildTestApp();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.length).toBeGreaterThan(20);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('2. password is stored hashed', async () => {
    const app = buildTestApp();
    const rawPassword = 'MySecretPassword123!';
    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: rawPassword,
    });

    const user = await getTestPrisma().user.findUnique({
      where: { email: 'bob@example.com' },
    });
    expect(user).not.toBeNull();
    expect(user?.passwordHash).not.toBe(rawPassword);
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('3. duplicate email in a different case returns 409', async () => {
    const app = buildTestApp();
    const first = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(first.status).toBe(201);

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@Example.COM',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');

    // Concurrent duplicate registration hits DB unique constraint (P2002 -> 409)
    const [r1, r2] = await Promise.all([
      request(app).post('/api/auth/register').send({
        name: 'Race One',
        email: 'race@example.com',
        password: 'Password123!',
      }),
      request(app).post('/api/auth/register').send({
        name: 'Race Two',
        email: 'RACE@example.com',
        password: 'Password123!',
      }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
  });

  it('4. invalid name, email, or password (min 8 chars, max 72 bytes) returns 400', async () => {
    const app = buildTestApp();

    const emptyName = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'a@example.com',
      password: 'Password123!',
    });
    expect(emptyName.status).toBe(400);
    expect(emptyName.body.error.code).toBe('VALIDATION_ERROR');

    const badEmail = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

    const shortPass = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'a2@example.com',
      password: 'short',
    });
    expect(shortPass.status).toBe(400);
    expect(shortPass.body.error.code).toBe('VALIDATION_ERROR');

    const over72BytesAscii = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice',
        email: 'a3@example.com',
        password: 'a'.repeat(73),
      });
    expect(over72BytesAscii.status).toBe(400);
    expect(over72BytesAscii.body.error.code).toBe('VALIDATION_ERROR');

    // 25 3-byte UTF-8 characters = 75 bytes (> 72 bytes even though length is 25 chars)
    const over72BytesMultibyte = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice',
        email: 'a4@example.com',
        password: '€'.repeat(25),
      });
    expect(over72BytesMultibyte.status).toBe(400);
    expect(over72BytesMultibyte.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('5. a role sent by the client never creates an admin', async () => {
    const app = buildTestApp();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');

    const dbUser = await getTestPrisma().user.findUnique({
      where: { email: 'sneaky@example.com' },
    });
    expect(dbUser?.role).toBe('USER');
  });

  it('6. login returns 200 and a token', async () => {
    const app = buildTestApp();
    await request(app).post('/api/auth/register').send({
      name: 'Charlie',
      email: 'charlie@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'CHARLIE@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Charlie',
      email: 'charlie@example.com',
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('7. wrong password and unknown email return the same 401', async () => {
    const app = buildTestApp();
    await request(app).post('/api/auth/register').send({
      name: 'Dana',
      email: 'dana@example.com',
      password: 'Password123!',
    });

    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: 'dana@example.com',
      password: 'WrongPassword!',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.code).toBe('UNAUTHORIZED');
  });

  it('8. missing, malformed, expired, wrongly signed, or non-HS256 token returns 401', async () => {
    const app = buildTestApp();

    const missing = await request(app).get('/api/test-protected');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHORIZED');

    const malformed = await request(app)
      .get('/api/test-protected')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe('UNAUTHORIZED');

    const expiredToken = jwt.sign(
      { sub: 'u1', email: 'u1@example.com', role: 'USER' },
      TEST_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 },
    );
    const expired = await request(app)
      .get('/api/test-protected')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
    expect(expired.body.error.code).toBe('UNAUTHORIZED');

    const wrongSecretToken = jwt.sign(
      { sub: 'u1', email: 'u1@example.com', role: 'USER' },
      'different-secret-key',
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const wrongSig = await request(app)
      .get('/api/test-protected')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(wrongSig.status).toBe(401);
    expect(wrongSig.body.error.code).toBe('UNAUTHORIZED');

    const hs384Token = jwt.sign(
      { sub: 'u1', email: 'u1@example.com', role: 'USER' },
      TEST_JWT_SECRET,
      { algorithm: 'HS384', expiresIn: '1h' },
    );
    const nonHs256 = await request(app)
      .get('/api/test-protected')
      .set('Authorization', `Bearer ${hs384Token}`);
    expect(nonHs256.status).toBe(401);
    expect(nonHs256.body.error.code).toBe('UNAUTHORIZED');
  });

  it('9. a USER on an admin route returns 403', async () => {
    const app = buildTestApp();
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Eve',
      email: 'eve@example.com',
      password: 'Password123!',
    });

    const res = await request(app)
      .get('/api/test-admin')
      .set('Authorization', `Bearer ${reg.body.token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('10. seed script creates the admin from env vars and is safe to run twice', async () => {
    const prisma = getTestPrisma();
    const { PrismaUserRepository } = await import('../../src/repositories/user.repository');
    const { BcryptPasswordHasher } = await import('../../src/services/auth.service');

    const userRepo: UserRepository = new PrismaUserRepository(prisma);
    const hasher: PasswordHasher = new BcryptPasswordHasher();
    const seedEnv = {
      ADMIN_EMAIL: 'Admin@Example.com',
      ADMIN_PASSWORD: 'AdminPassword123!',
      ADMIN_NAME: 'Root Admin',
    };

    const first = await seedAdmin(userRepo, hasher, seedEnv);
    expect(first.created).toBe(true);
    expect(first.email).toBe('admin@example.com');

    const second = await seedAdmin(userRepo, hasher, seedEnv);
    expect(second.created).toBe(false);
    expect(second.email).toBe('admin@example.com');

    const admins = await prisma.user.findMany({ where: { email: 'admin@example.com' } });
    expect(admins).toHaveLength(1);
    expect(admins[0]?.role).toBe('ADMIN');
    expect(admins[0]?.name).toBe('Root Admin');
  });
});

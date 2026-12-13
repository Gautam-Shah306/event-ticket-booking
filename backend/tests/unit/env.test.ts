import { parseEnv } from '../../src/config/env';
import { assertTestDatabaseUrl } from '../../src/config/testDbGuard';

describe('Environment validation', () => {
  const validEnv = {
    PORT: '4000',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public',
    JWT_SECRET: 'super-secret-jwt-key-1234',
    JWT_EXPIRES_IN: '1d',
    CORS_ORIGIN: 'http://localhost:5173',
  };

  it('parses valid required environment variables', () => {
    const parsed = parseEnv(validEnv);
    expect(parsed).toEqual({
      PORT: 4000,
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public',
      JWT_SECRET: 'super-secret-jwt-key-1234',
      JWT_EXPIRES_IN: '1d',
      CORS_ORIGIN: 'http://localhost:5173',
    });
  });

  it('throws when required environment variables are missing or invalid', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow(
      'Invalid environment configuration',
    );
    expect(() => parseEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow(
      'Invalid environment configuration',
    );
    expect(() => parseEnv({ ...validEnv, CORS_ORIGIN: '' })).toThrow(
      'Invalid environment configuration',
    );
  });
});

describe('Test database guard', () => {
  it('accepts a PostgreSQL URL targeting a _test database', () => {
    const url = 'postgresql://postgres:postgres@localhost:5432/event_booking_test?schema=public';
    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it('refuses missing or non-test database URLs', () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(
      'Refusing to run integration tests',
    );
    expect(() =>
      assertTestDatabaseUrl('postgresql://postgres:postgres@localhost:5432/event_booking_dev'),
    ).toThrow('Refusing to run integration tests');
    expect(() =>
      assertTestDatabaseUrl('postgresql://postgres:postgres@localhost:5432/production'),
    ).toThrow('Refusing to run integration tests');
  });
});

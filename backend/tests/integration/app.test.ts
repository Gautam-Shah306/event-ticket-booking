import request from 'supertest';
import { createApp } from '../../src/app';

describe('Walking skeleton', () => {
  it('GET /api/health returns 200 { status: "ok" }', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns 404 in the standard error shape for an unknown route', async () => {
    const app = createApp();
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  it('returns 500 without internal details on an unexpected error and logs server-side', async () => {
    const logger = jest.fn();
    const thrown = new Error('secret-db-connection-string');
    const app = createApp({
      logger,
      registerExtraRoutes: (expressApp) => {
        expressApp.get('/api/boom', () => {
          throw thrown;
        });
      },
    });

    const res = await request(app).get('/api/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret-db-connection-string');
    expect(JSON.stringify(res.body)).not.toContain('stack');
    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger).toHaveBeenCalledWith(thrown);
  });

  it('returns 400 VALIDATION_ERROR for malformed JSON', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body',
      },
    });
  });

  it('returns 413 for oversized request bodies', async () => {
    const app = createApp();
    const oversizedPayload = JSON.stringify({ data: 'a'.repeat(150 * 1024) });
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(oversizedPayload);

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload too large',
      },
    });
  });

  it('allows configured CORS_ORIGIN and omits CORS headers for other origins', async () => {
    const app = createApp({ corsOrigin: 'http://localhost:5173' });

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});

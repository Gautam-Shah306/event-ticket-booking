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

  it('returns 500 without internal details on an unexpected error', async () => {
    const app = createApp({
      registerExtraRoutes: (expressApp) => {
        expressApp.get('/api/boom', () => {
          throw new Error('secret-db-connection-string');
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
  });
});

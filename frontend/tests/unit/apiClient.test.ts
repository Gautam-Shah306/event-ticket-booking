import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from '../../src/api/client';

describe('API client', () => {
  it('sends requests with base URL, bearer token, and parses responses', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const client = createApiClient({
      baseUrl: 'http://127.0.0.1:4000/api',
      getToken: () => 'jwt-abc',
      fetchImpl: fetchMock,
    });

    const events = await client.listEvents();
    expect(events).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:4000/api/events',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-abc',
        }),
      }),
    );
  });

  it('invokes onUnauthorized on 401 and extracts validation detail messages', async () => {
    const onUnauthorized = vi.fn();
    const fetch401 = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Token expired' } }),
        { status: 401 },
      ),
    ) as unknown as typeof fetch;

    const client401 = createApiClient({
      baseUrl: 'http://127.0.0.1:4000/api',
      getToken: () => 'expired',
      onUnauthorized,
      fetchImpl: fetch401,
    });

    await expect(client401.listEvents()).rejects.toThrow(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    const fetch400 = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: [{ path: 'minPrice', message: 'minPrice must not exceed maxPrice' }],
          },
        }),
        { status: 400 },
      ),
    ) as unknown as typeof fetch;

    const client400 = createApiClient({
      baseUrl: 'http://127.0.0.1:4000/api',
      getToken: () => 'jwt-abc',
      fetchImpl: fetch400,
    });

    await expect(client400.searchEvents({ minPrice: 2000, maxPrice: 1000 })).rejects.toThrow(
      'minPrice must not exceed maxPrice',
    );
  });
});
